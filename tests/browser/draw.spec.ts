import { expect, test, type Page } from '@playwright/test'

/** What somebody ran into who draws every day, and uses the program in Thai. */
type Any = Record<string, any>
const doc = <T>(p: Page, what: string): Promise<T> => p.evaluate(async (w) => new Function('d', `return ${w}`)(await window.ws.doc(window.ws.active)) as T, what)
const key = async (p: Page, k: string) => (await p.locator('.stage').focus(), p.keyboard.press(k))
async function place(p: Page): Promise<(x: number, y: number) => [number, number]> {
  const b = (await p.locator('.stage').boundingBox())!, w = await doc<number>(p, 'd.width'), h = await doc<number>(p, 'd.height'), z = Math.floor(Math.min((b.width - 48) / w, (b.height - 48) / h))
  return (x, y) => [b.x + Math.round((b.width - w * z) / 2) + (x + 0.5) * z, b.y + Math.round((b.height - h * z) / 2) + (y + 0.5) * z]
}
async function drag(p: Page, a: [number, number], b: [number, number]): Promise<void> {
  await p.mouse.move(...a)
  await p.mouse.down()
  await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 3 })
  await p.mouse.move(...b, { steps: 3 })
  await p.mouse.up()
}
/** A picture of 16 by 16 pixels with a red block in one corner. */
const picture = (p: Page, path = 'textures/items/sword.png') => p.evaluate(async (path) => {
  const { ws } = window, png = await new Promise<Blob>((done) => { const c = document.createElement('canvas'); c.width = c.height = 16; const pen = c.getContext('2d')!; pen.fillStyle = '#f00'; pen.fillRect(2, 2, 4, 4); c.toBlob((b) => done(b!)) })
  ws.pack.write(path, new Uint8Array(await png.arrayBuffer()))
  ws.open(path)
}, path)

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e })
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New blank pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.waitForFunction(() => window.ws?.pack)
})

test('what is pasted moves as a whole, and undo brings the frame back with the pixels', async ({ page }) => {
  await picture(page)
  await expect(page.locator('.paint')).toBeVisible()
  const at = await place(page)
  await key(page, 'm')
  await drag(page, at(2, 2), at(5, 5))
  const frame = () => doc<Any | null>(page, 'd.selectionRect()')
  expect(await frame()).toEqual({ x: 2, y: 2, w: 4, h: 4 })
  // moved and taken back
  await key(page, 'v')
  await drag(page, at(3, 3), at(9, 9))
  expect(await frame()).toEqual({ x: 8, y: 8, w: 4, h: 4 })
  await key(page, 'Control+z')
  expect(await frame()).toEqual({ x: 2, y: 2, w: 4, h: 4 })
  await key(page, 'Control+c')
  await key(page, 'Control+v')
  await expect.poll(() => doc(page, 'd.layers.length')).toBe(2)
  const red = () => doc<number[]>(page, '[...d.layer.bitmap.px].flatMap((c, i) => (c ? [i] : []))'), before = await red()
  expect(before).toHaveLength(16)
  await drag(page, at(8, 8), at(10, 9))
  expect(await red()).toEqual(before.map((i) => i + 16 + 2))
})

test('a copy of a picture has its layers, and an animation keeps its speed', async ({ page }) => {
  await picture(page)
  await expect(page.locator('.paint')).toBeVisible()
  await page.evaluate(async () => { const d = await window.ws.doc(window.ws.active), px = new Uint32Array(256); px[0] = 0xff00ff00; d.addLayer('Shine', { width: 16, height: 16, px }) })
  await page.getByRole('button', { name: 'More for sword.png' }).click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.active)).toBe('textures/items/sword_2.png')
  expect(await doc(page, 'd.layers.map((l) => l.name)')).toEqual(['Layer 1', 'Shine'])
  await page.getByRole('button', { name: 'Add frames' }).click()
  await page.getByRole('button', { name: 'Copy frame' }).click()
  await page.getByLabel('Speed').fill('23')
  await page.waitForTimeout(500)
  await page.evaluate(() => window.ws.open('manifest.json'))
  await page.evaluate(() => window.ws.open('textures/items/sword_2.png'))
  await expect(page.getByLabel('Speed')).toHaveValue('23')
  await page.reload()
  await page.waitForFunction(() => window.ws?.pack)
  await expect(page.getByLabel('Speed')).toHaveValue('23')
})

test('a picture with frames plays in a menu, from its own button and from the list', async ({ page }) => {
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await page.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => e.name === 'content'))
  await picture(page)
  await page.getByRole('button', { name: 'Add frames' }).click()
  await page.getByRole('button', { name: 'Copy frame' }).click()
  await expect.poll(() => doc(page, 'd.cellCount')).toBe(2)
  await page.getByRole('button', { name: 'Use in a menu' }).click()
  const there = () => page.evaluate(() => window.stage?.screen?.all.filter((e: Any) => /^sword\d*$/.test(e.name)).map((e: Any) => [e.motions.length > 0, window.stage.boxOf(e).h]))
  await expect.poll(there).toEqual([[true, 16]])
  expect(await page.evaluate(() => window.ws.active)).toBe('ui/menus.json')
  await page.evaluate(() => window.ws.select([]))
  const from = (await page.locator('.node', { hasText: 'sword.png' }).last().boundingBox())!, stage = (await page.locator('.stage').boundingBox())!
  await page.mouse.move(from.x + 30, from.y + 8)
  await page.mouse.down()
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2 + 40, { steps: 8 })
  await page.mouse.up()
  await expect.poll(there).toEqual([[true, 16], [true, 16]])
})

test('pixels are pasted into a menu, and a picture of a menu into the pixel editor', async ({ page }) => {
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await page.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => e.name === 'content'))
  await picture(page)
  await expect(page.locator('.paint')).toBeVisible()
  await key(page, 'm')
  const at = await place(page)
  await drag(page, at(2, 2), at(5, 5))
  await key(page, 'Control+c')
  await page.evaluate(() => window.ws.open('ui/menus.json'))
  await page.waitForFunction(() => window.stage?.screen?.root)
  await key(page, 'Control+v')
  const pictures = () => page.evaluate(() => window.stage.screen.all.filter((e: Any) => e.type === 'image' && /pasted|image/.test(String(e.props.texture))).map((e: Any) => window.stage.boxOf(e).w))
  await expect.poll(pictures).toEqual([4])
  // and the other way: the picture that is selected now
  await key(page, 'Control+c')
  await page.evaluate(() => window.ws.open('pack_icon.png'))
  await expect(page.locator('.paint')).toBeVisible()
  await key(page, 'Control+v')
  await expect.poll(() => doc(page, 'd.layers.length')).toBe(2)
  expect(await doc(page, '[...d.layer.bitmap.px].filter(Boolean).length')).toBe(16)
})

test('letters that the pixel font lacks are not drawn in half', async ({ page }) => {
  await picture(page)
  await expect(page.locator('.paint')).toBeVisible()
  const at = await place(page), sum = () => doc<number>(page, 'd.flatten().px.reduce((a, c, i) => (a * 31 + c + i) >>> 0, 0)'), before = await sum()
  await key(page, 't')
  await page.getByLabel('Text to write').fill('Hi หมี')
  await page.mouse.click(...at(1, 12))
  await expect(page.getByText(/The pixel font has no/)).toBeVisible()
  expect(await sum()).toBe(before)
})

test('the scoreboard is found where menus are made', async ({ page }) => {
  await page.getByRole('button', { name: /^(Add menu|Menu or form…)$/ }).first().click()
  await page.getByRole('dialog').getByRole('searchbox').fill('scoreboard')
  await page.getByRole('dialog').getByRole('button', { name: /^Screen texts/ }).click()
  await expect.poll(() => page.evaluate(() => [window.ws.active, window.ws.currentScene.kind])).toEqual(['ui/hud_screen.json', 'hud'])
  await expect(page.locator('.stage')).toBeVisible()
})
