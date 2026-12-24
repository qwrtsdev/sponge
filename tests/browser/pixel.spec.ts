import { expect, test, type Page } from '@playwright/test'

const doc = <T>(p: Page, what: string): Promise<T> => p.evaluate(async (w) => new Function('d', `return ${w}`)(await window.ws.doc(window.ws.active)) as T, what)
const sum = (p: Page) => doc<number>(p, 'd.flatten().px.reduce((a, c, i) => (a * 31 + c + i) >>> 0, 0)')
const key = async (p: Page, k: string) => {
  await p.locator('.stage').focus()
  await p.keyboard.press(k)
}
/** Middle of a pixel on the screen. */
async function place(p: Page): Promise<(x: number, y: number) => [number, number]> {
  const b = (await p.locator('.stage').boundingBox())!, w = await doc<number>(p, 'd.width'), h = await doc<number>(p, 'd.height'), z = Math.floor(Math.min((b.width - 48) / w, (b.height - 48) / h))
  return (x, y) => [b.x + Math.round((b.width - w * z) / 2) + (x + 0.5) * z, b.y + Math.round((b.height - h * z) / 2) + (y + 0.5) * z]
}
async function drag(p: Page, a: [number, number], b: [number, number]): Promise<void> {
  await p.mouse.move(...a)
  await p.mouse.down()
  await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
  await p.mouse.move(...b)
  await p.mouse.up()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  // the pack is there once its first file is open
  await expect(page.locator('.tabs')).toContainText('menus.json')
  await expect.poll(() => page.evaluate(() => window.ws.scenes.length)).toBe(4) // and nothing opens by itself any more
  await page.evaluate(() => window.ws.open('textures/ui/icons/crown.png'))
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
})

test('drawing, filling and undo', async ({ page }) => {
  const at = await place(page), before = await sum(page)
  await drag(page, at(1, 1), at(9, 5))
  await key(page, 'u')
  await drag(page, at(12, 12), at(20, 20))
  await key(page, 'g')
  await page.mouse.click(...at(16, 16))
  expect(await doc(page, 'd.history.steps.map((s) => s.label).join()')).toBe('Pencil,Rectangle,Fill')
  const after = await sum(page)
  for (let i = 0; i < 3; i++) await key(page, 'Control+z')
  expect(await sum(page)).toBe(before)
  for (let i = 0; i < 3; i++) await key(page, 'Control+Shift+z')
  expect(await sum(page)).toBe(after)
})

test('selecting and moving', async ({ page }) => {
  const at = await place(page)
  await key(page, 'm')
  await drag(page, at(4, 4), at(11, 11))
  await key(page, 'v')
  await drag(page, at(8, 8), at(10, 8))
  expect(await doc(page, 'd.selectionRect()')).toEqual({ x: 6, y: 4, w: 8, h: 8 })
})

test('every entry of the edit menu can be undone', async ({ page }) => {
  for (const name of ['Mirror left and right', 'Turn by 45°', 'Outline', 'Drop shadow', 'Invert']) {
    const before = await sum(page)
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await page.getByRole('menuitem', { name }).click()
    await expect.poll(() => sum(page)).not.toBe(before)
    await key(page, 'Control+z')
    expect(await sum(page)).toBe(before)
  }
})

test('frames become an animation for menus', async ({ page }) => {
  await page.getByRole('button', { name: 'Add frames' }).click()
  await page.getByRole('button', { name: 'Copy frame' }).click()
  await page.getByRole('button', { name: 'Use in a menu' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.pack.json('ui/animations.json')?.crown_frames?.frame_count)).toBe(2)
  await expect(page.locator('footer')).toContainText('No mistakes found')
})

test('borders write and remove the file beside the picture', async ({ page }) => {
  const box = page.locator('label', { hasText: 'Borders keep their size' }).locator('input'), there = () => page.evaluate(() => window.ws.pack.has('textures/ui/icons/crown.json') as boolean)
  await box.check()
  await expect.poll(there).toBe(true)
  await box.uncheck()
  await expect.poll(there).toBe(false)
})

test.describe('with fingers', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 780 } })
  test('one draws, two zoom and leave the picture alone', async ({ page }) => {
    const at = await place(page), before = await sum(page), cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...spots: [number, number][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: spots.map(([x, y], id) => ({ x, y, id })) })
    const a = at(10, 10), b = at(20, 20), shown = () => page.locator('.center .bottom').innerText(), small = await shown()
    await touch('touchStart', a)
    await touch('touchStart', a, b)
    for (let i = 1; i <= 5; i++) await touch('touchMove', [a[0] - i * 6, a[1] - i * 6], [b[0] + i * 6, b[1] + i * 6])
    await touch('touchEnd')
    await expect.poll(shown).not.toBe(small)
    expect(await sum(page)).toBe(before)
    await touch('touchStart', a)
    await touch('touchEnd')
    await expect.poll(() => sum(page)).not.toBe(before)
    // nothing is out of reach on a phone
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })
})
