import { expect, test, type Page } from '@playwright/test'

type Any = Record<string, any>
declare global {
  interface Window { ws: Any }
}
const FILE = 'ui/menus.json', GRID = 'main_screen_content/menus_factory/menus_root[0]/grid'
const text = (p: Page) => p.evaluate((f) => window.ws.pack.text(f) as string, FILE)
const controls = (p: Page) => p.evaluate((f) => window.ws.pack.json(f).window.controls as Any[], FILE)
const bar = async (p: Page) => (await controls(p)).find((c) => c.bar)?.bar as Any
const key = async (p: Page, k: string) => {
  await p.locator('.stage').focus()
  await p.keyboard.press(k)
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tree').nth(1)).toContainText('menus_factory')
  await page.evaluate((id) => window.ws.select([id]), `${GRID}/bar`)
  await expect(page.locator('.right')).toContainText('Shows a picture')
})

const ACTIONS: [string, (p: Page) => Promise<void>, (p: Page) => Promise<boolean>][] = [
  ['duplicate', (p) => key(p, 'Control+d'), async (p) => (await controls(p)).some((c) => c.bar2)],
  ['delete', (p) => key(p, 'Delete'), async (p) => !(await bar(p))],
  ['arrow keys', async (p) => (await key(p, 'ArrowDown'), key(p, 'Shift+ArrowRight')), async (p) => JSON.stringify((await bar(p)).offset) === '[10,5]'],
  ['put into a panel', (p) => menu(p, 'Put into a panel'), async (p) => (await controls(p)).some((c) => c.panel?.controls?.[0].bar)],
  ['make it reusable', (p) => menu(p, 'Make it reusable'), async (p) => (await controls(p)).some((c) => c['bar@menus.bar'])],
  ['in front', (p) => menu(p, 'In front of the others'), async (p) => (await bar(p)).layer === 7],
]
async function menu(p: Page, name: string): Promise<void> {
  await p.locator('.node[aria-selected=true]').last().click({ button: 'right' })
  await p.getByRole('menuitem', { name }).click()
}
for (const [name, act, worked] of ACTIONS) {
  test(`${name}, and one undo gives the old file`, async ({ page }) => {
    const before = await text(page)
    await act(page)
    await expect.poll(() => worked(page)).toBe(true)
    await key(page, 'Control+z')
    await expect.poll(() => text(page)).toBe(before)
  })
}

test('dragging and resizing change numbers and keep percentages', async ({ page }) => {
  const b = (await page.locator('.stage').boundingBox())!, z = 1.75, at = (x: number, y: number) => [b.x + (b.width - 480 * z) / 2 + x * z, b.y + (b.height - 270 * z) / 2 + y * z] as const
  await page.mouse.move(...at(376, 63))
  await page.mouse.down()
  await page.mouse.move(...at(366, 73), { steps: 6 })
  await page.mouse.up()
  await expect.poll(async () => String((await bar(page)).size[0])).toMatch(/^100% - 1\d/)
  const y = (await bar(page)).offset[1] as number
  await page.mouse.move(...at(200, 50))
  await page.mouse.down()
  await page.mouse.move(...at(200, 90), { steps: 6 })
  await page.mouse.up()
  await expect.poll(async () => (await bar(page)).offset[1] as number).toBeGreaterThan(y + 30)
})

test('unsaved work survives a closed tab', async ({ page }) => {
  await key(page, 'Control+d')
  await page.waitForTimeout(700)
  await page.reload()
  await page.locator('.recent .item').first().click()
  await expect.poll(async () => (await controls(page)).some((c) => c.bar2)).toBe(true)
})

test('an exported pack opens again with the same files', async ({ page }) => {
  const files = () => page.evaluate(() => [...window.ws.pack.entries()].map(([k, v]: [string, Uint8Array]) => `${k} ${v.reduce((a, c) => (a * 31 + c) >>> 0, v.length)}`).sort().join('\n'))
  const before = await files(), download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Menu', exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'Export as .mcpack', exact: true }).click()
  const path = await (await download).path()
  await page.getByRole('button', { name: 'Menu', exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'All packs' }).click()
  await page.setInputFiles('input[accept*=mcpack]', { name: 'x.mcpack', mimeType: 'application/zip', buffer: (await import('node:fs')).readFileSync(path) })
  await expect(page.locator('.tabs')).toContainText('menus.json')
  expect(await files()).toBe(before)
})

test('no mistakes are reported in the ready-made menus', async ({ page }) => {
  await expect(page.locator('footer')).toContainText('No mistakes found')
})

test('the elements are still listed after the files were closed and opened', async ({ page }) => {
  const files = page.getByRole('button', { name: 'Files', exact: true })
  await files.click()
  await expect(page.locator('.tree')).toHaveCount(0)
  await files.click()
  await expect(page.locator('.tree').nth(1)).toContainText('menus_factory')
})

test('the preview fits itself again beside the code, unless it was zoomed by hand', async ({ page }) => {
  const seen = () => page.locator('.stage canvas').first().evaluate((c: HTMLCanvasElement) => {
    // the landscape behind the menu: is there an empty edge on both sides of it?
    const p = c.getContext('2d')!, y = Math.round(c.height / 2), at = (x: number) => [...p.getImageData(x, y, 1, 1).data].join()
    return at(2) === at(c.width - 3)
  })
  await expect.poll(seen).toBe(true)
  await page.getByRole('button', { name: 'Preview and code' }).click()
  await expect(page.locator('.cm-content')).toBeVisible()
  await expect.poll(seen).toBe(true)
})
