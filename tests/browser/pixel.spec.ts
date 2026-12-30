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
  await expect.poll(() => page.evaluate(() => window.ws.scenes.length)).toBeGreaterThan(1) // and nothing opens by itself any more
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
  for (const [group, name] of [['Rotate and flip', 'Flip horizontal'], ['Rotate and flip', 'Rotate 45°'], ['Effects', 'Outline'], ['Effects', 'Shadow'], ['Color', 'Invert']]) {
    const before = await sum(page)
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await page.getByRole('menuitem', { name: group! }).click()
    await page.getByRole('menuitem', { name: name! }).click()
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
  const box = page.locator('label', { hasText: 'Nine-slice borders' }).locator('input'), there = () => page.evaluate(() => window.ws.pack.has('textures/ui/icons/crown.json') as boolean)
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

test('text is written with the letters of the game, and used colors come back', async ({ page }) => {
  const at = await place(page), click = (x: number, y: number) => page.mouse.click(...at(x, y))
  await key(page, 't')
  await page.getByLabel('Text to write').fill('Hi')
  await page.getByRole('button', { name: 'With a shadow' }).click()
  await page.getByLabel('Hex color').fill('#ff8800')
  await page.getByLabel('Hex color').press('Enter')
  const pixels = (color: number) => doc(page, `d.layer.bitmap.px.filter((c) => c === ${color}).length`)
  await click(4, 16)
  expect(await pixels(0xff0088ff)).toBeGreaterThan(20)
  expect(await pixels(0xff00223f)).toBeGreaterThan(5) // the shadow
  await key(page, 'Control+z')
  expect(await pixels(0xff0088ff)).toBe(0)
  const lately = page.getByRole('group', { name: 'Recent colors' })
  await expect(lately.getByRole('button').first()).toHaveAccessibleName('#ff8800')
  // nine steps from dark to light, the color itself in the middle
  const ramp = page.getByRole('group', { name: 'Shades' }).getByRole('button')
  await expect(ramp).toHaveCount(9)
  await expect(ramp.nth(4)).toHaveAttribute('aria-pressed', 'true')
  await ramp.nth(2).click()
  await key(page, 'b')
  await click(3, 3)
  await expect(lately.getByRole('button').nth(1)).toHaveAccessibleName('#ff8800')
  // what the font does not have is said
  await key(page, 't')
  await page.getByLabel('Text to write').fill('a漢')
  await click(4, 16)
  await expect(page.getByText('The pixel font has no 漢')).toBeVisible()
})

test('the text tool writes in Noto Sans and in a font file, and says who made the letters', async ({ page }) => {
  const box = page.locator('.bar .face'), at = async (y: number) => { const b = (await page.locator('.stage').boundingBox())!; await page.mouse.click(b.x + b.width / 2 - 60, b.y + b.height * y) }
  await key(page, 't')
  await page.getByLabel('Text to write').fill('Hที่')
  const before = await sum(page)
  await expect(box).toHaveAttribute('title', /Makham/)
  await box.getByLabel('Font', { exact: true }).selectOption({ label: 'Noto Sans' })
  await expect(box).toHaveAttribute('title', /Cadson Demak, as in THLanguage Bedrock by MineGarp/)
  await at(0.4)
  const noto = await sum(page)
  expect(noto).not.toBe(before)
  await box.locator('input').setInputFiles({ name: 'broken.ttf', mimeType: 'font/ttf', buffer: Buffer.from('no') })
  await expect(page.getByText('broken.ttf is not a font')).toBeVisible()
  await box.locator('input').setInputFiles('src/app/fonts/game.otf')
  await expect(box.locator('select')).toHaveValue('own')
  await at(0.7)
  expect(await sum(page)).not.toBe(noto)
  // the file is gone after a new start, so the letters of the game are back
  await page.reload()
  await page.waitForFunction(() => window.ws?.pack)
  await key(page, 't')
  await expect(box.locator('select')).toHaveValue('pixel')
})

test('a whole folder is recolored at once, also what is open, and undo brings it back', async ({ page }) => {
  const all = () => page.evaluate(() => window.ws.pack.paths().filter((p: string) => p.startsWith('textures/ui/icons/')).map((p: string) => window.ws.pack.bitmap(p).px.join()) as string[]), before = await all()
  // the open picture has a second layer
  await page.getByRole('button', { name: 'New layer' }).click()
  await key(page, 'b')
  const at = await place(page)
  await page.mouse.click(...at(1, 1))
  await page.waitForTimeout(900)
  const drawn = await all()
  await page.locator('.node', { hasText: /^icons$/ }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Recolor pictures…' }).click()
  const box = page.getByRole('dialog', { name: 'Recolor the pictures in icons' }), go = box.getByRole('button', { name: /^Recolor \d+$/ })
  const gold = await box.getByRole('group', { name: 'This color' }).getByRole('button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')!).find((c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number]; return r > 200 && g > 150 && b < 120 }))
  await box.getByRole('button', { name: gold! }).first().click()
  await box.getByRole('button', { name: '#55dcd3' }).click()
  await expect(box.getByText('Layers will be merged: 1.')).toBeVisible()
  const count = Number(/\d+/.exec((await go.textContent())!)![0])
  expect(count).toBeGreaterThan(1)
  // one is left out
  await box.getByTitle('textures/ui/icons/chest.png').getByRole('checkbox').uncheck()
  await expect(go).toHaveText(`Recolor ${count - 1}`)
  await go.click()
  await expect(box).toHaveCount(0)
  const after = await all()
  expect(after.filter((p, i) => p !== drawn[i])).toHaveLength(count - 1)
  // the editor shows the new picture, and one undo takes everything back
  expect(await doc(page, 'd.layers.length')).toBe(1)
  expect(await doc(page, 'd.flatten().px.join()')).toBe(await page.evaluate(() => window.ws.pack.bitmap('textures/ui/icons/crown.png').px.join()))
  await key(page, 'Control+z')
  await expect.poll(all).toEqual(drawn)
  expect(await doc(page, 'd.layers.length')).toBe(2)
  expect(before).toHaveLength(12)
  // a deleted file comes back too
  await page.locator('.node', { hasText: 'archer.png' }).last().click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete file' }).click()
  await expect.poll(async () => (await all()).length).toBe(11)
  await page.evaluate(() => window.ws.open('ui/menus.json'))
  await page.keyboard.press('Control+z')
  await expect.poll(all).toEqual(drawn)
})

test('a glyph sheet begins with letters, takes several pictures, and another sheet gives more characters', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const create = async (letters: boolean, field: string) => {
    const box = page.getByRole('dialog', { name: 'New glyph sheet' })
    if (letters) await box.getByRole('button', { name: 'Letters' }).click()
    await box.getByLabel('Cell size').selectOption(field)
    await box.getByRole('button', { name: 'Create' }).click()
    await expect(box).toHaveCount(0)
  }
  const size = (n: string) => page.evaluate((n) => { const b = window.ws.pack.bitmap(`font/glyph_${n}.png`); return [b.width, b.height] }, n)
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'Glyph sheet' }).click()
  await create(true, '8')
  // the first sheet that the game does not use itself
  await expect.poll(() => page.evaluate(() => window.ws.active)).toBe('font/glyph_E2.png')
  expect(await size('E2')).toEqual([128, 128])
  await expect(page.getByText('94 of 256 used')).toBeVisible()
  await page.getByLabel('Write with this sheet').last().fill('Go!')
  await page.getByRole('button', { name: 'Copy it for your server' }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('\ue247\ue26f\ue221')
  // one more sheet, empty and with bigger fields
  await page.getByRole('button', { name: 'More characters' }).click()
  await create(false, '16')
  await expect.poll(() => page.evaluate(() => window.ws.active)).toBe('font/glyph_E3.png')
  expect(await size('E3')).toEqual([256, 256])
  await expect(page.getByText('0 of 256 used')).toBeVisible()
  await expect(page.getByLabel('Write with this sheet')).toHaveCount(0)
  // two pictures go into the first two fields, the big one is made smaller, and one undo takes both away
  const png = async (w: number, h: number) => Buffer.from(await page.evaluate(([w, h]) => { const c = document.createElement('canvas'); [c.width, c.height] = [w!, h!]; const p = c.getContext('2d')!; p.fillStyle = '#f00'; p.fillRect(0, 0, w!, h!); return c.toDataURL().split(',')[1]! }, [w, h]), 'base64')
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add pictures…' }).click()])
  await chooser.setFiles([{ name: 'a.png', mimeType: 'image/png', buffer: await png(16, 16) }, { name: 'b.png', mimeType: 'image/png', buffer: await png(64, 32) }])
  await expect(page.getByText('2 of 256 used')).toBeVisible()
  // the letters for comparison can be switched off
  await page.getByRole('button', { name: 'Reference letters' }).click()
  await expect(page.getByRole('button', { name: 'Reference letters' })).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Control+z')
  await expect(page.getByText('0 of 256 used')).toBeVisible()
  await expect(page.locator('footer')).toContainText('No mistakes found')
})

test('the hand moves a picture without drawing on it', async ({ page }) => {
  const before = await sum(page), box = (await page.locator('.canvas, .stage').first().boundingBox())!, at = [box.x + box.width / 2, box.y + box.height / 2] as const
  const place = () => page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => c.toDataURL().length).join())
  await key(page, 'h')
  await expect(page.getByRole('button', { name: 'Hand tool' })).toHaveAttribute('aria-pressed', 'true')
  const seen = await place()
  await page.mouse.move(...at)
  await page.mouse.down()
  await page.mouse.move(at[0] + 70, at[1] + 20, { steps: 5 })
  await page.mouse.up()
  await expect.poll(place).not.toBe(seen)
  expect(await sum(page)).toBe(before)
})

test('a line has no holes, also when a pattern is chosen, and the pattern is forgotten afterwards', async ({ page }) => {
  const at = await place(page), pattern = page.getByRole('button', { name: 'Dithering', exact: true })
  await pattern.click()
  await page.getByRole('menuitem', { name: 'Dither 75%' }).click()
  await expect(pattern).toHaveText('Dither 75%')
  await key(page, 'l')
  // a line has no use for it, so it is not offered either
  await expect(pattern).toHaveCount(0)
  await drag(page, at(1, 1), at(14, 8))
  // one pixel in every column, all of them in the same color
  const columns = await doc<number[]>(page, '(() => { const p = d.flatten().px, ink = p[d.width + 1]; return Array.from({ length: 14 }, (_, x) => Array.from({ length: 9 }, (_, y) => p[(y + 1) * d.width + x + 1] === ink ? 1 : 0).reduce((a, b) => a + b, 0)) })()')
  expect(columns.every((n) => n >= 1), columns.join()).toBe(true)
  // filled shapes do have one, outlines do not
  await key(page, 'u')
  await expect(pattern).toHaveCount(0)
  await page.getByRole('button', { name: 'Filled' }).click()
  await expect(pattern).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/app/')
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('sponge:pixels')!) as { dither: number }).dither)).toBe(0.75)
  await page.locator('.recent .item').first().click()
  await page.evaluate(() => window.ws.open('textures/ui/icons/crown.png'))
  await expect(pattern).not.toHaveAttribute('aria-pressed', 'true')
})
