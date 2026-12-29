import { expect, test, type Page } from '@playwright/test'

type Any = Record<string, any>
test.use({ hasTouch: true, isMobile: true, viewport: { width: 1194, height: 834 } })

/** Fingers or a pencil on the drawing area: each step is a kind of event, the finger, and its place from the middle. */
const touch = (p: Page, kind: 'touch' | 'pen', steps: ['down' | 'move' | 'up', number, number, number][], wait = 0) => p.evaluate(async ([kind, steps, wait]) => {
  const host = document.querySelector<HTMLElement>('.stage, .canvas')!, r = host.getBoundingClientRect()
  host.setPointerCapture = () => {}
  for (const [what, id, x, y] of steps) {
    host.dispatchEvent(new PointerEvent(`pointer${what}`, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: kind, isPrimary: id === 1, buttons: what === 'up' ? 0 : 1, button: what === 'move' ? -1 : 0, clientX: r.x + r.width / 2 + x, clientY: r.y + r.height / 2 + y }))
    if (wait) await new Promise((ok) => setTimeout(ok, wait))
  }
}, [kind, steps, wait] as const)
const tap = (fingers: number): ['down' | 'up', number, number, number][] => [...Array.from({ length: fingers }, (_, i) => ['down', i + 1, i * 60, 0] as ['down', number, number, number]), ...Array.from({ length: fingers }, (_, i) => ['up', i + 1, i * 60, 0] as ['up', number, number, number])]

test.beforeEach(async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tree').nth(1)).toContainText('menus_factory')
})

test('two fingers take a step back, three do it again, a finger that stays opens the menu', async ({ page }) => {
  const text = () => page.evaluate(() => window.ws.pack.text('ui/menus.json') as string), before = await text()
  await page.evaluate(() => { const { ws, stage } = window; ws.select([stage.screen.all.find((e: Any) => e.name === 'bar' && e.type === 'image').id]) })
  await page.locator('.stage').focus()
  await page.keyboard.press('ArrowDown')
  const after = await text()
  expect(after).not.toBe(before)
  await touch(page, 'touch', tap(2))
  await expect.poll(text).toBe(before)
  await touch(page, 'touch', tap(3))
  await expect.poll(text).toBe(after)
  // two fingers that move only move the view
  await touch(page, 'touch', [['down', 1, 0, 0], ['down', 2, 60, 0], ['move', 1, 30, 30], ['move', 2, 90, 30], ['up', 1, 30, 30], ['up', 2, 90, 30]])
  expect(await text()).toBe(after)
  await touch(page, 'touch', [['down', 1, 0, 0]])
  await expect(page.getByRole('menuitem', { name: 'Duplicate' })).toBeVisible()
  await touch(page, 'touch', [['up', 1, 0, 0]])
  await expect(page.getByRole('menuitem', { name: 'Duplicate' })).toBeVisible()
  expect(await text()).toBe(after)
})

test('after a pencil was used, a finger moves the picture instead of drawing on it', async ({ page }) => {
  await page.evaluate(() => window.ws.open('textures/ui/icons/crown.png'))
  await expect(page.getByRole('button', { name: 'Pencil' })).toBeVisible()
  const sum = () => page.evaluate(async () => (await window.ws.doc('textures/ui/icons/crown.png')).flatten().px.reduce((a: number, c: number, i: number) => (a * 31 + c + i) >>> 0, 0) as number)
  const line = (id: number, y: number): ['down' | 'move' | 'up', number, number, number][] => [['down', id, -60, y], ['move', id, 0, y], ['move', id, 60, y], ['up', id, 60, y]]
  const first = await sum()
  await touch(page, 'touch', line(1, 0), 20)
  const finger = await sum()
  expect(finger).not.toBe(first)
  await touch(page, 'pen', line(7, 40), 20)
  const pencil = await sum()
  expect(pencil).not.toBe(finger)
  await touch(page, 'touch', line(1, -50), 20)
  expect(await sum()).toBe(pencil)
})

test('fields have letters that Safari does not zoom into', async ({ page }) => {
  await page.evaluate(() => { const { ws, stage } = window; ws.select([stage.screen.all.find((e: Any) => e.name === 'bar' && e.type === 'image').id]) })
  await expect(page.locator('.right input:visible').first()).toBeVisible()
  expect(await page.locator('input:not([type=range]):not([type=checkbox]):not([type=color]), select, textarea').evaluateAll((all) => all.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.getAttribute('aria-label')))).toEqual([])
})

test('on an iPad the left side of the start screen fits, only the packs scroll', async ({ page }) => {
  // like Safari: no folders, and not the longer hint for Brave
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'showDirectoryPicker')
    Reflect.deleteProperty(Navigator.prototype, 'brave')
    Reflect.deleteProperty(navigator, 'brave')
  })
  // iPad and iPad mini, with and without the bars of the browser
  for (const [width, height] of [[1180, 788], [1180, 687], [1133, 610], [1024, 650]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/app/')
    await expect(page.locator('.legal')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => [...document.querySelectorAll('.start > section')].map((s) => s.scrollHeight > s.clientHeight)), `${width}x${height}`).toEqual([false, true])
  }
})

test('the start page of a phone shows what one came for, and nothing is wider than the screen', async ({ page }) => {
  for (const [width, height] of [[390, 844], [320, 640]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/app/')
    const cards = page.locator('.kits .card'), at = async (l: ReturnType<typeof page.locator>) => (await l.boundingBox())!
    await expect(cards.first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    // two side by side, and the first ones begin on the first screen
    expect((await at(cards.nth(1))).y).toBe((await at(cards.first())).y)
    expect((await at(cards.first())).y).toBeLessThan(height - 60)
    // the signs at the top still have a name and room for a finger
    for (const name of ['Learn', 'Settings', 'Discord']) expect((await at(page.getByRole('button', { name }))).height).toBeGreaterThanOrEqual(44)
    expect((await at(page.locator('.legal'))).y).toBeGreaterThan((await at(cards.last())).y)
  }
})
