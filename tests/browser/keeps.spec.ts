import { expect, test, type Page } from '@playwright/test'

type Any = Record<string, any>
const pages = (p: Page) => p.evaluate(() => window.ws.scenes.map((s: Any) => [s.name, ...s.buttons.map((b: Any) => [b.text, b.picture, b.to ?? ''].join('|'))]))
const key = async (p: Page, k: string) => (await p.locator('.stage').focus(), p.keyboard.press(k))
/** Draws with a tool into the open menu, from one place to another, as parts of the window. */
const draw = async (p: Page, tool: string, from: [number, number], to: [number, number]): Promise<void> => {
  await p.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => e.name === 'content' && window.stage.reallyShown(e)))
  await p.evaluate(() => window.ws.select([]))
  await key(p, tool)
  const [x, y, w, h] = await p.evaluate(() => { const s = window.stage, b = s.boxOf(s.screen.all.find((e: Any) => e.name === 'content' && s.reallyShown(e))), r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + b.x * s.zoom, r.y + s.pan.y + b.y * s.zoom, b.w * s.zoom, b.h * s.zoom] as [number, number, number, number] })
  await p.mouse.move(x + w * from[0], y + h * from[1])
  await p.mouse.down()
  await p.mouse.move(x + w * to[0], y + h * to[1], { steps: 6 })
  await p.mouse.up()
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e })
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New blank pack' }).click()
  await page.keyboard.type('Blue lobby')
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await expect(page.getByRole('heading', { name: 'Blue lobby' })).toBeVisible()
})

test('a name is written over at once, and counts when the mouse goes on', async ({ page }) => {
  await page.locator('.example').click()
  const name = page.getByLabel('Name of this example')
  await name.fill('Lobby')
  await page.mouse.click(700, 700)
  await expect.poll(async () => (await pages(page))[0]![0]).toBe('Lobby')
})

test('a text is typed as soon as it is drawn', async ({ page }) => {
  await draw(page, 't', [0.2, 0.2], [0.6, 0.3])
  await expect(page.locator('.right textarea').first()).toBeFocused()
  await page.keyboard.type('Best games')
  await page.locator('.stage').focus()
  await expect.poll(() => page.evaluate(() => window.stage.items.some((i: Any) => window.stage.boxOf(i.el).text === 'Best games'))).toBe(true)
})

test('a button takes its words, picture and action to another page, and Delete takes only what is selected', async ({ page }) => {
  await draw(page, 'b', [0.1, 0.1], [0.9, 0.3])
  await expect.poll(() => pages(page)).toEqual([['Menu', 'Button 1||']])
  await page.evaluate(() => { const { ws } = window; ws.changeScene((s: Any) => ({ ...s, buttons: [{ ...s.buttons[0], text: 'Shop', to: '<' }] })) })
  // a picture gets its place, beside the text in a wide button
  const face = () => page.evaluate(() => { const s = window.stage; return String(s.screen.all.find((e: Any) => e.name === 'button' && s.reallyShown(e)).scope.get('$face')).split('.').pop() })
  expect(await face()).toBe('plain_face')
  await page.locator('.right').getByRole('button', { name: 'Choose picture' }).first().click()
  await page.getByRole('group', { name: 'Pictures of Sponge' }).getByRole('button').first().click()
  await expect.poll(face).toBe('line_face')
  const [, made] = (await pages(page))[0]!
  expect(made).toMatch(/^Shop\|textures\/.+\|<$/)
  await page.evaluate(() => { const s = window.stage; window.ws.select([s.screen.all.find((e: Any) => e.name === 'button' && s.reallyShown(e)).id]) })
  await key(page, 'Control+c')
  await page.locator('[data-tour=flow]').click()
  await page.getByRole('button', { name: 'Add menu' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Blank menu/ }).click()
  await page.getByRole('button', { name: 'Edit Menu 2' }).click()
  await page.waitForFunction(() => window.ws.currentScene.name === 'Menu 2' && window.stage.screen?.root)
  // nothing of the other page is still selected
  expect(await page.evaluate(() => window.ws.selected)).toEqual([])
  await draw(page, 'b', [0.1, 0.5], [0.5, 0.7])
  await key(page, 'Control+v')
  await expect.poll(async () => (await pages(page))[1]).toEqual(['Menu 2', 'Button 1||', made])
  await key(page, 'Delete')
  await key(page, 'Delete')
  await expect.poll(async () => (await pages(page))[1]).toEqual(['Menu 2', 'Button 1||'])
  // one step each
  await key(page, 'Control+z')
  await key(page, 'Control+z')
  await expect.poll(async () => (await pages(page))[1]).toEqual(['Menu 2', 'Button 1||'])
})

test('Ctrl Z works right after a switch', async ({ page }) => {
  await draw(page, 'b', [0.1, 0.1], [0.5, 0.3])
  const state = () => page.evaluate(() => JSON.stringify(window.ws.scenes) + window.ws.pack.text('ui/menus.json')), was = await state(), box = page.locator('.right input[type=checkbox]').first()
  await box.click()
  await expect.poll(state).not.toBe(was)
  await page.keyboard.press('Control+z')
  await expect.poll(state).toBe(was)
})

test('an arrow that ends in the empty asks where to go, and can make the next page', async ({ page }) => {
  await draw(page, 'b', [0.1, 0.1], [0.5, 0.3])
  await page.locator('[data-tour=flow]').click()
  const port = (await page.getByRole('button', { name: 'Button 1 opens' }).boundingBox())!, table = (await page.getByRole('region', { name: 'Flow' }).boundingBox())!
  await page.mouse.move(port.x + port.width / 2, port.y + port.height / 2)
  await page.mouse.down()
  await page.mouse.move(table.x + table.width - 40, table.y + table.height - 40, { steps: 6 })
  await page.mouse.up()
  await page.getByRole('menuitem', { name: 'New blank menu' }).click()
  await expect.poll(() => pages(page)).toEqual([['Menu', 'Button 1||Menu 2'], ['Menu 2']])
})

test('after a reload the pack is there again, and who leaves it sees the start', async ({ page }) => {
  await draw(page, 'b', [0.1, 0.1], [0.5, 0.3])
  await expect.poll(() => pages(page)).toEqual([['Menu', 'Button 1||']])
  await page.waitForTimeout(400)
  await page.reload()
  await expect.poll(() => page.evaluate(() => window.ws.pack && window.ws.scenes.map((s: Any) => s.buttons.length))).toEqual([1])
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/app/')
  await expect(page.getByRole('button', { name: 'New blank pack' })).toBeVisible()
})
