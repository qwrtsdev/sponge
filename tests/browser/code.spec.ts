import { expect, test, type Page } from '@playwright/test'

const FILE = 'ui/menus.json', text = (p: Page) => p.evaluate((f) => window.ws.pack.text(f) as string, FILE)
/** Writes something wrong into the file and shows the place. */
const spoil = (p: Page, from: string, to: string) => p.evaluate(([f, a, b]) => {
  window.ws.pack.editText(f, 'x', window.ws.pack.text(f).replace(a, b))
  window.ws.show(f, ['window', 'controls', 2, 'title', 'type'])
}, [FILE, from, to])

test.beforeEach(async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await page.getByRole('button', { name: 'Preview and code' }).click()
  await expect(page.locator('.cm-content')).toBeVisible()
})

test('shows what fits on the current line, and a click writes it', async ({ page }) => {
  await page.evaluate((f) => window.ws.show(f, ['window', 'controls', 2, 'title', 'text']), FILE)
  const fits = page.getByRole('region', { name: 'Fits here' })
  await expect(fits).toContainText('Add to "title"')
  await fits.getByRole('button', { name: 'text_alignment', exact: true }).click()
  await expect.poll(() => text(page)).toContain('"text_alignment": "center"')
  // the cursor is there now, so the panel offers the values
  await expect(fits).toContainText('Values for "text_alignment"')
  await fits.getByRole('button', { name: 'right', exact: true }).click()
  await expect.poll(() => text(page)).toContain('"text_alignment": "right"')
  await expect(page.locator('footer')).toContainText('No mistakes found')
  await fits.getByRole('button', { name: 'Close' }).click()
  await expect(fits).toHaveCount(0)
})

test('a mistake is solved from the code, and all clear ones at once from the list', async ({ page }) => {
  const before = await text(page)
  await spoil(page, '"type": "label"', '"type": "text"')
  await page.locator('.cm-lintRange-error').first().hover()
  await page.getByRole('button', { name: 'Change to "label"' }).click()
  await expect.poll(() => text(page)).toBe(before)

  await spoil(page, '"type": "label"', '"type": "text"')
  await spoil(page, '"offset": [11, 9]', '"offset": ["11", 9]')
  await page.locator('footer').getByText('2 mistakes').click()
  await page.getByRole('button', { name: 'Solve 2 at once' }).click()
  await expect.poll(() => text(page)).toBe(before)
  await expect(page.locator('footer')).toContainText('No mistakes found')
})

test('names lead to what they mean', async ({ page }) => {
  const picture = page.locator('.cm-line', { hasText: 'textures/ui/menus/window' }).first()
  await page.evaluate((f) => window.ws.show(f, ['window', 'controls', 0, 'back', 'texture']), FILE)
  await picture.getByText('textures/ui/menus/window').hover()
  await expect(page.locator('.explain canvas')).toBeVisible()
  await page.keyboard.press('F12')
  await expect(page.locator('.tab[data-on=true]')).toContainText('window.png')
})

test('a color is chosen beside its numbers', async ({ page }) => {
  await page.evaluate((f) => window.ws.show(f, ['window', 'controls', 2, 'title', 'color']), FILE)
  const field = page.locator('.swatch-in-text').first()
  await field.evaluate((e: HTMLInputElement) => {
    e.value = '#ff8000'
    e.dispatchEvent(new Event('change'))
  })
  await expect.poll(() => text(page)).toContain('"color": [1, 0.502, 0]')
})

test('the selected element is highlighted in its code, with a way back to its line', async ({ page }) => {
  const GRID = 'main_screen_content/menus_factory/menus_root[0]/grid', marked = page.locator('.cm-chosen'), inSight = async () => {
    const t = (await page.locator('.cm-scroller').boundingBox())!, m = await marked.first().boundingBox()
    return !!m && m.y >= t.y && m.y < t.y + t.height
  }
  await page.evaluate((id) => window.ws.select([id]), `${GRID}/title`)
  await expect(marked.first()).toContainText('"title"')
  await expect(marked.last()).toContainText('}')
  expect(await inSight()).toBe(true)
  // another element: the code follows
  await page.evaluate((id) => window.ws.select([id]), `${GRID}/bar`)
  await expect(marked.first()).toContainText('"bar"')
  await expect.poll(inSight).toBe(true)
  await expect(page.getByRole('region', { name: 'Fits here' })).toContainText('Add to "bar"')

  // scrolled away: a button leads back
  const back = page.getByRole('button', { name: /^bar, line \d+$/ })
  await expect(back).toHaveCount(0)
  await page.locator('.cm-scroller').evaluate((e) => e.scrollTo(0, 0))
  await back.click()
  await expect.poll(inSight).toBe(true)
  await expect(back).toHaveCount(0)

  // chosen in the preview alone, then the code is opened
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.evaluate((id) => window.ws.select([id]), `${GRID}/title`)
  await page.waitForTimeout(200)
  await page.getByRole('button', { name: 'Code', exact: true }).click()
  await expect(marked.first()).toContainText('"title"')
  await expect.poll(inSight).toBe(true)

  // nothing selected, nothing marked
  await page.evaluate(() => window.ws.select([]))
  await expect(marked).toHaveCount(0)
})

test('all files can be searched, and hits replaced one by one or all at once', async ({ page }) => {
  const text = () => page.evaluate(() => window.ws.pack.text('ui/menus.json') as string), before = await text(), times = async (s: string) => (await text()).split(s).length - 1
  await page.keyboard.press('Control+Shift+F')
  const box = page.getByRole('region', { name: 'Search in all files' }), hits = box.locator('.hit')
  await box.getByLabel('Search in all files').fill('menus.window')
  await expect(hits).toHaveCount(await times('menus.window'))
  // a click leads to the place in the code
  await hits.nth(1).click()
  await expect(page.locator('.cm-activeLine')).toContainText('menus.window')
  await box.getByRole('button', { name: /Replace this one/ }).first().click() // with nothing: it is taken out
  expect(await times('menus.window')).toBe((before.split('menus.window').length - 1) - 1)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await text()).toBe(before)
  await box.getByRole('button', { name: 'Regular expression' }).click()
  await box.getByLabel('Search in all files').fill('"(offset|size)": ')
  await box.getByLabel('Replace with').fill('"$1":  ')
  await expect.poll(() => hits.count()).toBeGreaterThan(10)
  await box.getByRole('button', { name: 'Replace all' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Replace all' }).click()
  await expect(page.getByText(/places replaced/)).toBeVisible()
  expect(await times('"offset":  ')).toBe(before.split('"offset": ').length - 1)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await text()).toBe(before)
  await box.getByLabel('Search in all files').fill('(')
  await expect(box.getByText(/This pattern does not work/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
})

test('texts of all languages stand side by side, missing ones are marked', async ({ page }) => {
  const file = (l: string) => page.evaluate((l) => window.ws.pack.text(`texts/${l}.lang`) as string, l)
  await page.evaluate(() => {
    const { ws } = window
    ws.pack.editTexts('x', [['texts/en_US.lang', '## Menu\nmenu.title=Games\t## big\nmenu.back=Back\n'], ['texts/languages.json', '["en_US"]']])
    ws.open('texts/en_US.lang')
  })
  await page.getByRole('button', { name: 'Language', exact: true }).click()
  await page.getByPlaceholder('Find a language').fill('th_')
  await page.getByRole('option').first().click()
  await expect(page.getByText('Only missing ones (2)')).toBeVisible()
  await expect(page.locator('.texts .missing')).toHaveCount(2)
  await page.getByLabel('menu.back, th_TH').fill('กลับ')
  await page.getByLabel('menu.back, th_TH').press('Enter')
  await expect(page.getByText('Only missing ones (1)')).toBeVisible()
  expect(await file('th_TH')).toBe('menu.back=กลับ\n')
  await page.getByLabel('menu.title, en_US').fill('Play')
  await page.getByLabel('menu.title, en_US').press('Enter')
  expect(await file('en_US')).toBe('## Menu\nmenu.title=Play\t## big\nmenu.back=Back\n')
  expect(await page.evaluate(() => window.ws.pack.json('texts/languages.json'))).toEqual(['en_US', 'th_TH'])
  // the game has no Thai itself, so it needs the name, and then nothing is wrong
  expect(await page.evaluate(() => window.ws.pack.json('texts/language_names.json'))).toEqual([['th_TH', 'ไทย']])
  await expect(page.locator('.bottom')).not.toContainText('mistakes,')
  await page.getByRole('button', { name: 'Delete menu.back in all languages' }).click()
  await expect(page.locator('.texts tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'Text', exact: true }).click()
  await expect(page.locator('.cm-content')).toContainText('menu.title=Play')
})
