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
  await page.getByRole('menuitem', { name: 'Data-driven form' }).click()
  await page.getByRole('menuitem', { name: 'Message box' }).click()
  await expect(page.locator('.tabs')).toContainText('question.json')
  await expect(page.getByText('Are you sure?')).toBeVisible()
  await page.getByRole('button', { name: 'Add button' }).click()
  await expect(page.locator('.dd-answers .dd-button')).toHaveCount(3)
})

test('a new project asks for its type, and forms can leave as code', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  // menus are the usual thing
  await expect(page.getByRole('radio', { name: /^Menus/ })).toBeChecked()
  await page.getByRole('radio', { name: /^Data-driven forms/ }).check()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.dd-form')).toBeVisible()
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Export forms as code' }).click()
  expect((await file).suggestedFilename()).toMatch(/^forms\.js$|^Forms\.java$/)
})
