import { expect, test } from '@playwright/test'

test('settings open from the start page and with the keyboard, and work at once', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'Settings' }).click()
  const box = page.getByRole('dialog', { name: 'Settings' })
  await expect(box.getByRole('button', { name: 'Pack', exact: true })).toHaveCount(0)
  await box.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await box.getByRole('button', { name: 'Done' }).click()
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tabs')).toContainText('menus.json')

  await page.keyboard.press('Control+,')
  await box.getByLabel('Name', { exact: true }).fill('Renamed')
  await box.getByLabel('Name', { exact: true }).press('Enter')
  await expect(page).toHaveTitle('* Renamed - Sponge')
  await box.getByRole('button', { name: 'Editors' }).click()
  await box.getByLabel('Outlines').check()
  await box.getByLabel('Screen size').selectOption('phone')
  await box.getByLabel('Kind of server').selectOption('js')
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  // the toolbar shows the same choices
  await page.locator('.bar').getByRole('button', { name: 'View', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Outlines' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('menuitem', { name: 'Screen size', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Phone, 2400 x 1080' })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await expect(page.locator('.log')).toContainText('ActionFormData')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  // the title of a pack goes away with it
  await expect(page).toHaveTitle('Sponge')
  await page.locator('.recent .item').first().click()
  await page.waitForFunction(() => window.ws.pack)
  await expect(page).toHaveTitle('* Renamed - Sponge')
  await page.keyboard.press('Control+s')
  await expect(page).toHaveTitle('Renamed - Sponge')
  await page.getByRole('button', { name: 'Menu', exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'All packs' }).click()
  await expect(page).toHaveTitle('Sponge')
})

test('buttons with depth sink without changing their size, also when pressed on the upper rim', async ({ page }) => {
  await page.goto('/app/')
  const button = page.getByRole('button', { name: 'New pack' }), look = () => button.evaluate((e) => ({ box: JSON.stringify(e.getBoundingClientRect()), text: e.lastChild!.parentElement!.querySelector('.icon')!.getBoundingClientRect().top })), up = await look()
  const b = (await button.boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + 0.5)
  await page.mouse.down()
  const down = await look()
  expect(down.box).toBe(up.box)
  expect(down.text - up.text).toBe(2)
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('Thai can be chosen, and the pack with its unsaved work is open again afterwards', async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tabs')).toContainText('menus.json')
  await page.keyboard.press('Control+,')
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill('Kept')
  await page.getByRole('dialog').getByLabel('Name', { exact: true }).press('Enter')
  await page.getByRole('dialog').getByRole('button', { name: 'Look' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'ไทย' }).click()
  await expect(page.getByRole('button', { name: 'บันทึก', exact: true })).toBeEnabled()
  await expect(page).toHaveTitle('* Kept - Sponge')
  await expect(page.locator('html')).toHaveAttribute('lang', 'th')
  await page.keyboard.press('Control+,')
  await page.getByRole('dialog').getByRole('button', { name: 'หน้าตา' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'English' }).click()
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
})

test.describe('in a Thai browser', () => {
  test.use({ locale: 'th-TH' })
  test('Thai comes by itself', async ({ page }) => {
    await page.goto('/app/')
    await expect(page.getByRole('button', { name: 'สร้างแพ็กใหม่' })).toBeVisible()
  })
})

test('saves by itself when asked to, and does not try again and again when it fails', async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tabs')).toContainText('menus.json')
  await expect(page.getByRole('dialog')).toHaveCount(0) // creating ends with a save
  const type = (n: number) => page.evaluate((n) => window.ws.pack.editText('notes.txt', 'Typing', `note ${n}`), n), state = page.locator('.bottom')
  await type(1)
  await page.waitForTimeout(1_600)
  await expect(state).toContainText('1 file not saved')
  await page.keyboard.press('Control+,')
  await page.getByRole('dialog').getByRole('button', { name: 'Storage' }).click()
  await page.getByRole('dialog').getByLabel('Save by itself').check()
  await page.keyboard.press('Escape')
  await expect(state).toContainText('Everything is saved')
  // a store that refuses is asked once, until there is something new
  await page.evaluate(() => {
    Object.assign(window, { asked: 0 })
    window.ws.store.save = async () => { (window as any).asked++; throw new Error('The disk is full') }
  })
  const asked = () => page.evaluate(() => (window as any).asked)
  await type(2)
  await expect(page.getByText('The disk is full')).toBeVisible()
  await page.waitForTimeout(3_000)
  expect(await asked()).toBe(1)
  await type(3)
  await expect.poll(asked).toBe(2)
})

test('a pack opens where one left it: tabs, zoom and selection', async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tabs')).toContainText('menus.json')
  await page.evaluate(() => {
    const { ws, stage } = window
    ws.open('manifest.json')
    ws.open('textures/ui/icons/crown.png')
    ws.open('ui/menus.json')
    ws.setScenes(ws.scenes, ws.scenes.findIndex((s: { name: string }) => s.name === 'Shop'))
    ws.select(['main_screen_content/menus_factory/menus_root[0]/shop/bar'])
    void stage
  })
  await expect(page.locator('.right')).toContainText('bar')
  await page.evaluate(() => window.stage.setZoom(3.5, { x: 100, y: 80 }))
  const now = () => page.evaluate(() => {
    const { ws, stage } = window, round = (n: number) => Math.round(n * 10) / 10
    return { tabs: ws.tabs, active: ws.active, selected: ws.selected, scene: ws.scene, zoom: stage.zoom, pan: [round(stage.pan.x), round(stage.pan.y)] }
  })
  const before = await now()
  expect(before.tabs).toHaveLength(3)
  await page.waitForTimeout(400)
  await page.reload()
  await page.locator('.recent .item').first().click()
  await page.waitForFunction(() => window.ws.pack)
  await expect(page.locator('.right')).toContainText('bar')
  expect(await now()).toEqual(before)
  // files that are gone are left out
  await page.evaluate(() => window.ws.pack.delete('manifest.json'))
  await page.waitForTimeout(500)
  await page.reload()
  await page.locator('.recent .item').first().click()
  await page.waitForFunction(() => window.ws.pack)
  await expect.poll(() => page.evaluate(() => window.ws.tabs)).toEqual(['ui/menus.json', 'textures/ui/icons/crown.png'])
})

test('nothing has to be scrolled sideways: the new pack dialog and the toolbar, on a phone too', async ({ page }) => {
  const wide = (selector: string) => page.locator(selector).evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className))
  await page.goto('/app/')
  for (const [width, height] of [[1300, 800], [390, 800], [340, 640]] as const) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => window.ws.close())
    await page.getByText('Server menus').first().click()
    const box = page.getByRole('dialog')
    for (const look of ['Sponge', 'Minecraft']) {
      await box.getByRole('button', { name: look, exact: true }).click()
      await expect(box.locator('canvas')).toBeVisible()
      expect([width, look, await wide('dialog[open], dialog[open] *')]).toEqual([width, look, []])
    }
    await box.getByRole('button', { name: 'Sponge', exact: true }).click()
    await box.getByRole('button', { name: 'Create pack' }).click()
    await expect(page.locator('.stage')).toBeVisible()
    // one row, and everything in it is in sight
    expect([width, await wide('.bar')]).toEqual([width, []])
    expect((await page.locator('.bar').first().boundingBox())!.height).toBeLessThan(62)
  }
  // what the toolbar of a phone has no room for is in its menus
  await page.locator('.bar').getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Code for the server' }).click()
  await expect(page.locator('.log')).toContainText('SimpleForm')
})

for (const [name, width, height] of [['computer', 1300, 800], ['iPad upright', 834, 1194], ['phone', 390, 800]] as const) {
  test(`the dock is put away by a tap or by pulling, and comes back as it was: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/app/')
    await page.getByText('Server menus').first().click()
    await page.getByRole('button', { name: 'Create pack' }).click()
    const dock = page.locator('.right'), edge = page.locator('.edge.dock'), lying = width <= 900, size = async () => { const r = (await dock.boundingBox())!; return Math.round(lying ? r.height : r.width) }
    await expect(dock).toBeVisible()
    const before = await size(), stage = (await page.locator('.stage').boundingBox())!
    await edge.hover()
    await edge.getByRole('button', { name: 'Hide the panel' }).click()
    await expect(dock).toBeHidden()
    const bigger = (await page.locator('.stage').boundingBox())!
    expect(lying ? bigger.height > stage.height + 100 : bigger.width > stage.width + 100).toBe(true)
    // it stays away after a reload, until the grip is tapped
    await page.reload()
    await page.locator('.recent .item').first().click()
    await expect(edge).toBeVisible()
    await expect(dock).toBeHidden()
    await edge.getByRole('button', { name: 'Show the panel' }).click()
    await expect(dock).toBeVisible()
    expect(await size()).toBe(before)
    // pulled together
    const r = (await edge.boundingBox())!, x = r.x + r.width / 2, y = lying ? r.y + r.height / 2 : r.y + 40
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(lying ? x : width - 15, lying ? height - 40 : y, { steps: 8 })
    await page.mouse.up()
    await expect(dock).toBeHidden()
    await edge.getByRole('button', { name: 'Show the panel' }).click()
    await expect(dock).toBeVisible()
    expect(Math.abs((await size()) - before)).toBeLessThan(2)
  })
}

test('the code stands beside or below the preview', async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Server menus').first().click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  const box = async (s: string) => (await page.locator(s).first().boundingBox())!
  await page.getByRole('button', { name: 'Code below the preview' }).click()
  await expect(page.locator('.cm-editor')).toBeVisible()
  let [stage, code] = [await box('.stage'), await box('.code')]
  expect([code.y >= stage.y + stage.height - 2, stage.height > 150, Math.abs(code.width - stage.width) < 3]).toEqual([true, true, true])
  await page.getByRole('button', { name: 'Code beside the preview' }).click()
  ;[stage, code] = [await box('.stage'), await box('.code')]
  expect([code.x >= stage.x + stage.width - 2, stage.width > 150, Math.abs(code.height - stage.height) < 3]).toEqual([true, true, true])
})
