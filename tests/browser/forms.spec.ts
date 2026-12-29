import { expect, test, type Page } from '@playwright/test'

type Any = Record<string, any>
const form = (p: Page, name: string): Promise<Any> => p.evaluate((n) => JSON.parse(window.ws.pack.text(`forms/${n}.json`) ?? 'null'), name)

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e })
  await page.goto('/app/')
  await page.getByText('Data-driven forms').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tabs')).toContainText('settings.json')
  await expect(page.locator('.dd-form')).toBeVisible()
})

test('a data-driven form changes while it is open, and its buttons lead on', async ({ page }) => {
  await page.getByRole('button', { name: 'Try it' }).click()
  const slider = page.getByRole('slider', { name: 'Volume' })
  await slider.fill('80')
  await expect(page.getByText('Music: 80 %, particles: Normal')).toBeVisible()
  // the row for the volume belongs to the music
  await page.getByRole('switch').click()
  await expect(slider).toHaveCount(0)
  await page.getByRole('button', { name: 'Normal' }).click()
  await page.getByRole('option', { name: 'Many' }).click()
  await expect(page.getByText('particles: Many')).toBeVisible()
  await page.locator('.dd-form').getByRole('button', { name: 'Shop' }).click()
  await expect(page.locator('.tabs')).toContainText('shop.json')
  await expect(page.getByText('You have 340 coins.')).toBeVisible()
  await page.locator('.dd-form').getByRole('button', { name: 'Buy' }).click()
  await expect(page.getByText('Wool for 16 coins.', { exact: false })).toBeVisible()
  // nothing of this was a change of the plan
  expect(await page.evaluate(() => window.ws.pack.unsaved.size)).toBe(0)
})

test('titles and headers have the letters of the game, and what these lack stays text', async ({ page }) => {
  await page.evaluate(() => window.ws.pack.editText('forms/settings.json', 'x', JSON.stringify({ kind: 'custom', title: 'My §eshop ร้าน', close: true, rows: [{ kind: 'header', text: 'Two words' }, { kind: 'label', text: 'Label' }] })))
  const title = page.locator('.dd-form .dd-title')
  await expect(title.locator('svg')).toHaveCount(2)
  await expect(title).toHaveText('My shop ร้าน')
  await expect(page.locator('.dd-form .dd-header svg')).toHaveCount(2)
  // 8.45 of the 180 that the form is wide, and 2 below the row
  const at = await page.evaluate(() => { const box = (s: string) => document.querySelector(s)!.getBoundingClientRect(), u = box('.dd-form').width / 180; return [box('.dd-title svg').height / u, (box('.dd-title svg').y - box('.dd-form').y) / u] })
  expect(at[0]).toBeCloseTo(8.45, 1)
  expect(at[1]).toBeCloseTo(10, 1)
})

test('forms are as high as in photos of the game, and every button stands where it does there', async ({ page }) => {
  const button = (text: string) => ({ kind: 'button', text, to: '' }), answers = (n: number) => ['Yes', 'No', 'Later'].slice(0, n).map((text) => ({ text, to: 'close' }))
  /** The height of the form, then left and top of each button. All in the units of the game, of which a form is 180 wide. */
  const measured = async (f: object): Promise<number[]> => {
    await page.evaluate((t) => window.ws.pack.editText('forms/settings.json', 'x', t), JSON.stringify(f))
    await page.addStyleTag({ content: '.dd-form { --u: 2px !important; max-height: none !important }' })
    await page.waitForTimeout(150)
    return page.evaluate(() => { const f = document.querySelector('.dd-form')!.getBoundingClientRect(), r = (n: number) => Math.round(n * 4) / 4; return [r(f.height / 2), ...[...document.querySelectorAll('.dd-form .dd-button')].flatMap((b) => { const q = b.getBoundingClientRect(); return [r((q.x - f.x) / 2), r((q.y - f.y) / 2)] })] })
  }
  expect(await measured({ kind: 'message', title: 'Three answers', text: 'Three of them.', answers: answers(3) })).toEqual([162, 14, 49.5, 14, 88.5, 14, 127.5])
  expect(await measured({ kind: 'message', title: 'Side by side', text: 'The answers stand beside each other.', side: true, answers: answers(2) })).toEqual([93, 14, 58.5, 90.5, 58.5])
  expect(await measured({ kind: 'message', title: 'Two answers', text: 'A question with a text that is long enough for a second line, to see where it breaks.', answers: answers(2) })).toEqual([141, 14, 67.5, 14, 106.5])
  expect(await measured({ kind: 'custom', title: 'Rows', close: true, rows: [{ kind: 'buttons', buttons: ['One', 'Two', 'Three'].map(button) }, { kind: 'buttons', buttons: ['Left', 'Right'].map(button) }, button('One more'), { kind: 'divider' }, button('Below')] })).toEqual([182, 14, 25.5, 65.25, 25.5, 115.75, 25.5, 14, 50.5, 90.5, 50.5, 14, 75.5, 14, 114.5, 14, 147.5])
  expect(await measured({ kind: 'custom', title: 'Colors', close: true, rows: [1, 2, 3, 4].map((n) => ({ kind: 'label', text: `Line ${n}` })) })).toEqual([100, 14, 65.5])
})

test('rows are added, changed, sorted and undone, and the code follows', async ({ page }) => {
  const rows = page.locator('.dd-row'), kinds = async () => (await form(page, 'settings')).rows.map((r: Any) => r.kind)
  await rows.nth(2).click()
  await page.getByRole('textbox', { name: 'Label' }).fill('Sounds')
  await expect(rows.nth(2)).toContainText('Sounds')
  await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Text field' }).click()
  await expect.poll(kinds).toEqual(['label', 'spacer', 'toggle', 'textField', 'slider', 'dropdown', 'spacer', 'label', 'spacer', 'button'])
  await page.getByRole('textbox', { name: 'Name in the code' }).fill('nick')
  await page.getByRole('textbox', { name: 'Name in the code' }).press('Enter')
  await page.getByRole('combobox', { name: 'Visible when' }).selectOption({ label: 'Sounds is off' })
  // up over the toggle, by dragging
  const from = (await rows.nth(3).boundingBox())!, to = (await rows.nth(2).boundingBox())!
  await page.mouse.move(from.x + 20, from.y + 12)
  await page.mouse.down()
  await page.mouse.move(to.x + 20, to.y + 8, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await kinds()).slice(2, 4)).toEqual(['textField', 'toggle'])
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await page.getByRole('dialog').getByRole('combobox').selectOption('js')
  const code = page.locator('.log')
  await expect(code).toContainText(".textField('Text field', nick, { visible: musicOff })")
  await expect(code).toContainText('export async function openShop(player)')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => (await kinds()).slice(2, 4)).toEqual(['toggle', 'textField'])
})

test('mistakes are shown before the game refuses the form, and new forms begin with something', async ({ page }) => {
  await page.evaluate(() => { const { ws } = window, f = JSON.parse(ws.pack.text('forms/settings.json')); f.rows[8].text = '§aShop'; f.rows[8].to = 'gone'; ws.pack.editText('forms/settings.json', 'x', JSON.stringify(f)) })
  await page.getByRole('button', { name: 'There is no form "gone"' }).click()
  await expect(page.locator('.dd-row[aria-selected=true]')).toContainText('§aShop')
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'Menu or form…' }).click()
  await page.getByRole('button', { name: 'Minecraft forms' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Message box/ }).click()
  await expect(page.locator('.tabs')).toContainText('question.json')
  await expect(page.getByText('Are you sure?')).toBeVisible()
  await page.getByRole('button', { name: 'Add button' }).click()
  await expect(page.locator('.dd-answers .dd-button')).toHaveCount(3)
})

test('a new project can begin with a data-driven form, and forms can leave as code', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New blank pack' }).click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await page.getByRole('button', { name: 'Menu or form…' }).click()
  await page.getByRole('button', { name: 'Minecraft forms' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Form/ }).click()
  await expect(page.locator('.dd-form')).toBeVisible()
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Export forms as code' }).click()
  expect((await file).suggestedFilename()).toMatch(/^forms\.js$|^Forms\.java$/)
})

test('a row goes with the pointer, the others make room, and the scroll bar is the one of the game', async ({ page }) => {
  const rows = page.locator('.dd-row'), box = async (i: number) => (await rows.nth(i).boundingBox())!, kinds = () => page.evaluate(() => JSON.parse(window.ws.pack.text(window.ws.active)).rows.map((r: { kind: string }) => r.kind))
  // as wide as the form, whether it scrolls or not
  for (let i = 0; i < 6; i++) { await page.getByRole('button', { name: 'Add', exact: true }).first().click(); await page.getByRole('menuitem', { name: 'Slider', exact: true }).click() }
  await page.locator('.dd-rows').evaluate((e) => { e.scrollTop = 0 })
  expect(await page.locator('.dd-rows').evaluate((e) => [e.scrollHeight > e.clientHeight, (e as HTMLElement).offsetWidth - e.clientWidth])).toEqual([true, 0])
  await expect(page.locator('.dd-bar')).toBeVisible()
  const before = await kinds(), one = before.indexOf('toggle'), from = await box(one), under = await box(one + 1)
  await page.mouse.move(from.x + 30, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + 30, from.y + from.height / 2 + 7)
  await page.mouse.move(from.x + 30, from.y + from.height / 2 + 23)
  expect((await box(one)).y).toBeCloseTo(from.y + 23, 0)
  await page.mouse.move(from.x + 30, from.y + from.height / 2 + under.height, { steps: 4 })
  await expect.poll(async () => Math.round((await box(one + 1)).y)).toBe(Math.round(from.y))
  expect(await kinds()).toEqual(before)
  await page.mouse.up()
  const after = [...before]
  after.splice(one + 1, 0, after.splice(one, 1)[0])
  await expect.poll(kinds).toEqual(after)
  await expect.poll(async () => Math.round((await box(one)).y)).toBe(Math.round(from.y))
})

test('the knob of a slider goes with the pointer and ends on a step', async ({ page }) => {
  await page.evaluate(() => { const { ws } = window, f = JSON.parse(ws.pack.text(ws.active)); f.rows = [{ kind: 'slider', name: 'speed', text: 'Speed', value: '0', min: 0, max: 100, step: 25 }]; ws.pack.editText(ws.active, 'x', JSON.stringify(f)) })
  await page.getByRole('button', { name: 'Try it' }).click()
  const track = page.locator('.dd-track'), t = (await track.boundingBox())!, part = () => track.evaluate((e) => Number(getComputedStyle(e).getPropertyValue('--part'))), at = (p: number) => t.x + ((7 + 136 * p) / 152) * t.width, value = () => page.getByRole('slider', { name: 'Speed' }).inputValue()
  await page.mouse.move(at(0), t.y + t.height / 2)
  await page.mouse.down()
  await page.mouse.move(at(0.4), t.y + t.height / 2, { steps: 4 })
  expect([await part(), await value()]).toEqual([expect.closeTo(0.4, 2), '50'])
  await page.mouse.up()
  await expect.poll(part).toBeCloseTo(0.5, 3)
  await page.keyboard.press('ArrowRight')
  await expect.poll(value).toBe('75')
})

test('a button gets a name for the code', async ({ page }) => {
  await page.locator('.dd-row').filter({ hasText: 'Shop' }).click()
  await expect(page.getByLabel('Name in the code')).toHaveAttribute('placeholder', 'shop')
  await page.getByLabel('Name in the code').fill('openShop')
  await page.getByLabel('Name in the code').press('Enter')
  await expect(page.locator('.right')).toContainText('A press calls onOpenShop in the code')
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await page.getByLabel('Server software').selectOption('js')
  await expect(page.locator('.log')).toContainText('function onOpenShop(player, values)')
})

test('with the editor in Thai, what goes into a pack is English', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, lang: 'th' })))
  await page.goto('/app/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'th')
  const THAI = /[\u0E00-\u0E7F]/
  // everything that is ready to be added
  const ready = await page.evaluate(async () => {
    const load = (path: string): Promise<Any> => import(/* @vite-ignore */ path)
    const [pieces, hud, skins, kits, parts, form] = (await Promise.all(['templates/pieces', 'templates/hud', 'templates/skins', '../app/start/kits', 'templates/parts', 'forms/form'].map((n) => load(new URL(`/src/core/${n}.ts`, location.href).pathname)))) as [Any, Any, Any, Any, Any, Any]
    const skin = skins.SKINS.sponge
    return { pieces: pieces.PIECES.map((p: Any) => JSON.stringify(p.make(1, skin))), hud: hud.HUD_PIECES.map((p: Any) => String(p.value)), kits: kits.KITS.flatMap((k: Any) => k.scenes.map((s: Any) => JSON.stringify(s))), alone: [kits.HUD, kits.TOAST, kits.NPC, kits.LOADING].map((s: Any) => JSON.stringify(s)), parts: parts.GAME_PARTS.map((p: Any) => JSON.stringify([p.changes(skin), p.own?.(skin)])), rows: ['header', 'label', 'button', 'buttons', 'toggle', 'slider', 'dropdown', 'textField'].map((k) => JSON.stringify(form.newRow(k, { rows: [] }))), empty: [JSON.stringify(form.EMPTY_FORM)] }
  })
  for (const [kind, all] of Object.entries(ready)) for (const text of all as string[]) expect(text, kind).not.toMatch(THAI)
  // and what is drawn by hand
  await page.locator('.kits button, .kits a').first().click()
  await page.locator('dialog button[type=submit], dialog .main').last().click()
  await expect(page.locator('.stage')).toBeVisible()
  await page.waitForTimeout(600)
  const b = (await page.locator('.stage').boundingBox())!
  for (const key of ['t', 'b']) {
    await page.keyboard.press(key)
    await page.mouse.move(b.x + b.width / 2 - 60, b.y + b.height / 2 - 30)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2 + 20, { steps: 4 })
    await page.mouse.up()
    await page.waitForTimeout(200)
  }
  const made = await page.evaluate(() => ({ files: window.ws.pack.paths().filter((p: string) => /^(ui|forms)\//.test(p)).map((p: string) => window.ws.pack.text(p)).join('\n'), scenes: JSON.stringify(window.ws.scenes), steps: window.ws.pack.history.done }))
  expect(made.steps).toBeGreaterThan(0)
  expect(made.files).not.toMatch(THAI)
  expect(made.scenes).not.toMatch(THAI)
})

test('in the flow, a button is dragged to the form that it opens', async ({ page }) => {
  await page.getByRole('button', { name: 'Flow', exact: true }).click()
  const flow = page.getByRole('region', { name: 'Flow' }), card = (name: string) => flow.getByRole('article', { name, exact: true }), port = (of: string, text: string) => card(of).getByRole('button', { name: `${text} opens` })
  await expect(flow.getByRole('article')).toHaveCount(3)
  const arrows = flow.locator('svg > path'), before = await arrows.count()
  // Back in the shop opened the settings, now it opens the question
  const from = (await port('shop', 'Back').boundingBox())!, to = (await card('confirm').boundingBox())!
  await page.mouse.move(from.x + 12, from.y + 12)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + 60, { steps: 6 })
  await expect(card('confirm')).toHaveAttribute('data-over', 'true')
  await page.mouse.up()
  await expect.poll(async () => (await form(page, 'shop')).rows.find((r: Any) => r.text === 'Back').to).toBe('confirm')
  expect(await arrows.count()).toBe(before)
  // dropped on the table it opens nothing, and one undo brings the arrow back
  const again = (await port('shop', 'Back').boundingBox())!, table = (await flow.locator('.table').boundingBox())!
  await page.mouse.move(again.x + 12, again.y + 12)
  await page.mouse.down()
  await page.mouse.move(table.x + 8, table.y + table.height - 8, { steps: 6 })
  await page.mouse.up()
  await expect(arrows).toHaveCount(before - 1)
  await page.evaluate(() => window.ws.undo())
  await expect(arrows).toHaveCount(before)
  // a click offers the same as a list
  await port('shop', 'Back').click()
  await page.getByRole('menuitem', { name: 'Closes the form' }).click()
  await expect.poll(async () => (await form(page, 'shop')).rows.find((r: Any) => r.text === 'Back').to).toBe('close')
  // from here it can be tried, and opened
  await card('shop').getByRole('button', { name: 'Try from shop' }).click()
  await expect(page.getByRole('button', { name: 'Editing' })).toBeVisible()
  await expect(page.locator('.tabs')).toContainText('shop.json')
})
