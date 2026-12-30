import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

/** What a server owner ran into who opened the pack of somebody else and made it their own. */
type Any = Record<string, any>
const pages = (p: Page) => p.evaluate(() => window.ws.scenes.map((s: Any) => [s.name, s.title, ...s.buttons.map((b: Any) => [b.text, b.to ?? ''].join('|'))]))
const key = async (p: Page, k: string) => (await p.locator('.stage').focus(), p.keyboard.press(k))
const start = async (p: Page, name = 'Blue lobby') => {
  await p.goto('/app/')
  await p.getByRole('button', { name: 'New pack' }).click()
  await p.keyboard.type(name)
  await p.getByRole('button', { name: 'Create pack', exact: true }).click()
  await p.waitForFunction(() => window.ws?.pack)
}
const addMenu = async (p: Page, name: RegExp) => {
  await p.getByRole('button', { name: 'Add menu' }).first().click()
  await p.getByRole('dialog').getByRole('button', { name }).first().click()
  await expect(p.getByRole('dialog')).toBeHidden()
}
const flow = (p: Page) => p.locator('[data-tour=flow]').click()
const at = (p: Page, name: string, nth = 0): Promise<[number, number]> => p.evaluate(([name, nth]) => {
  const s = window.stage, e = s.screen.all.filter((x: Any) => x.name === name && s.reallyShown(x) && s.boxOf(x))[nth as number], b = s.boxOf(e), r = s.host.getBoundingClientRect()
  return [r.x + s.pan.x + (b.x + b.w / 2) * s.zoom, r.y + s.pan.y + (b.y + b.h / 2) * s.zoom]
}, [name, nth] as const)
const exported = async (p: Page): Promise<{ name: string; bytes: Buffer }> => {
  await p.getByRole('button', { name: 'Menu', exact: true }).first().click()
  const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('menuitem', { name: 'Export .mcpack', exact: true }).click()])
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}
const openFile = async (p: Page, f: { name: string; bytes: Buffer }) => {
  await p.goto('/app/')
  await p.locator('input[type=file][accept*=mcpack]').setInputFiles({ name: f.name, mimeType: 'application/zip', buffer: f.bytes })
  await p.waitForFunction(() => window.ws?.pack)
}

test.beforeEach(({ page }) => void page.on('pageerror', (e) => { throw e }))

test('an exported pack brings its words, menus and arrows back', async ({ page }) => {
  await start(page, 'Toms Würfel เมนู')
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await flow(page)
  await addMenu(page, /^Quests/)
  await addMenu(page, /^Blank menu/)
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, 1); ws.changeScene((s: Any) => ({ ...s, buttons: s.buttons.map((b: Any, i: number) => (i ? b : { ...b, text: 'Find Tom', to: 'Menu 2' })) })) })
  const before = await pages(page), file = await exported(page)
  expect(file.name).toBe('Toms-Würfel-เมนู-1.0.0.mcpack')
  await openFile(page, file)
  expect(await pages(page)).toEqual(before)
  expect(await page.evaluate(() => window.ws.pack.has('sponge.json'))).toBe(false)
  // the same after a reload
  await page.reload()
  await page.waitForFunction(() => window.ws?.pack)
  expect(await pages(page)).toEqual(before)
})

test('an exported pack and a copy keep the layers of a drawing', async ({ page }) => {
  await start(page)
  await page.evaluate(async () => {
    const { ws } = window
    ws.open('pack_icon.png')
    const doc = await ws.doc('pack_icon.png')
    const px = new Uint32Array(doc.width * doc.height)
    px[70] = 0x80ffffff
    doc.addLayer('Shine', { width: doc.width, height: doc.height, px })
    ws.flushAll()
  })
  const layers = () => page.evaluate(async () => (await window.ws.doc('pack_icon.png')).layers.map((l: Any) => [l.name, l.bitmap.px.reduce((a: number, c: number) => (a * 31 + c) >>> 0, 7)])), before = await layers()
  expect(before.map((l: Any) => l[0])).toContain('Shine')
  await openFile(page, await exported(page))
  expect(await layers()).toEqual(before)
  await page.goto('/app/')
  await page.getByRole('button', { name: 'More for Blue lobby' }).first().click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await page.getByRole('button', { name: /^Blue lobby copy/ }).click()
  await page.waitForFunction(() => window.ws?.pack)
  expect(await layers()).toEqual(before)
})

test('a pack that says nothing about its menus still shows all of them', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await flow(page)
  await addMenu(page, /^Quests/)
  await addMenu(page, /^Free menu/)
  // like one from somewhere else
  await page.evaluate(() => { const { ws } = window; localStorage.removeItem(`sponge:scenes:${ws.project.id}`); ws.settle() })
  await page.reload()
  await page.waitForFunction(() => window.ws?.pack)
  const found = await pages(page)
  expect(found.map((s: string[]) => s[1]).sort()).toEqual(['ui:free2:My menu', 'ui:free:My menu', 'ui:quests:Quests'])
  expect(found.find((s: string[]) => s[1] === 'ui:free2:My menu')!.slice(2)).toEqual(['Button 1|', 'Button 2|', 'Button 3|', 'Button 4|', 'Button 5|'])
})

test('keys change nothing that lies under the flow, and Delete takes an arrow away', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await flow(page)
  await addMenu(page, /^Free menu/)
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await page.evaluate(() => { const { ws, stage } = window; ws.changeScene((s: Any) => ({ ...s, buttons: s.buttons.map((b: Any, i: number) => (i ? b : { ...b, to: 'Menu' })) })); ws.select([stage.screen.all.find((e: Any) => e.name === 'content' && stage.reallyShown(e)).id]) })
  await flow(page)
  const text = () => page.evaluate(() => window.ws.pack.text('ui/menus.json')), before = await text(), menus = await pages(page)
  await page.keyboard.press('Delete')
  await page.keyboard.press('b')
  expect(await text()).toBe(before)
  expect(await pages(page)).toEqual(menus)
  const [x, y] = await page.evaluate(() => { const l = document.querySelector<SVGPathElement>('.sheet-of g path')!, p = l.getPointAtLength(l.getTotalLength() / 2), m = l.getScreenCTM()!; return [p.x * m.a + m.e, p.y * m.d + m.f] as const })
  await page.mouse.click(x, y)
  await page.keyboard.press('Delete')
  expect((await pages(page))[1]![2]).toMatch(/\|$/)
  await page.keyboard.press('Control+z')
  expect(await pages(page)).toEqual(menus)
  // the second click of a double click lands on the menu
  await page.locator('.shot-of').last().dblclick()
  await expect(page.locator('.flow')).toBeHidden()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.ws.active)).toBe('ui/menus.json')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('letters in Try it are no tools, and what a key hides comes back', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await key(page, 'p')
  await page.keyboard.type('Hello Bob')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Button', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => [window.stage.drawing, window.ws.hidden.size])).toEqual([null, 0])
  await page.evaluate(() => { const { ws, stage } = window; ws.select([stage.screen.all.find((e: Any) => e.name === 'content' && stage.reallyShown(e)).id]) })
  await key(page, 'Shift+H')
  await page.getByRole('button', { name: 'Undo', exact: true }).last().click()
  expect(await page.evaluate(() => window.ws.hidden.size)).toBe(0)
})

test('the send button and a row of a form stand for themselves', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await flow(page)
  await addMenu(page, /^Form with fields/)
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await page.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => e.name === 'send'))
  await page.mouse.dblclick(...(await at(page, 'send')))
  await page.locator('.right').getByRole('button', { name: 'Write my own' }).click()
  const words = page.locator('.right textarea').first()
  await expect(words).toHaveValue('Send')
  await words.fill('Send report')
  await page.locator('.stage').focus()
  expect(await page.evaluate(() => [...window.ws.pack.paths()].filter((p: string) => p.startsWith('ui/')).sort())).toEqual(['ui/_ui_defs.json', 'ui/menus.json', 'ui/server_form.json'])
  expect(await page.evaluate(() => window.ws.pack.text('ui/menus.json'))).toMatch(/"\$button_text": "Send report"/)
  // what a player would do there, in words
  await key(page, 'p')
  const field = await page.evaluate(() => { const s = window.stage, e = s.screen.all.find((x: Any) => x.type === 'label' && s.reallyShown(x) && s.boxOf(x)?.text === 'Your name'), b = s.boxOf(e), r = s.host.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + b.w / 2) * s.zoom, r.y + s.pan.y + (b.y + b.h / 2) * s.zoom] as [number, number] })
  await page.mouse.click(...field)
  await expect(page.getByText('Players type here')).toBeVisible()
  await key(page, 'p')
  // one of two switches
  const rows = () => page.evaluate(() => window.ws.currentScene.inputs.map((r: Any) => r.text)), before = await rows()
  await page.evaluate(() => { const s = window.stage, e = s.screen.all.find((x: Any) => x.type === 'label' && s.reallyShown(x) && s.boxOf(x)?.text?.includes('Invitations')); window.ws.select([e.id]) })
  await key(page, 'Delete')
  expect(await rows()).toEqual(before.filter((t: string) => !t.includes('Invitations')))
  await page.keyboard.press('Control+z')
  expect(await rows()).toEqual(before)
})

test('one of several quests goes alone, and a part of all of them says so', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await flow(page)
  await addMenu(page, /^Quests/)
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await page.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => e.name === 'quest_line'))
  const quests = () => page.evaluate(() => window.ws.currentScene.buttons.map((b: Any) => b.text.replace(/§./g, '').split('\n')[0])), before = await quests()
  await page.evaluate(() => { const s = window.stage; window.ws.select([s.screen.all.filter((e: Any) => e.name === 'press' && s.reallyShown(e))[1].id]) })
  await key(page, 'Delete')
  expect(await quests()).toEqual(before.filter((_: string, i: number) => i !== 1))
  await key(page, 'Control+z')
  expect(await quests()).toEqual(before)
  await page.evaluate(() => { const s = window.stage; window.ws.select([s.screen.all.find((e: Any) => e.name === 'icon' && s.reallyShown(e)).id]) })
  await key(page, 'Delete')
  await expect(page.getByText(/It was in \d+ places/)).toBeVisible()
})

test('a picture is dragged from the list of files into the menu, and moves at the next press', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await page.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => e.name === 'content' && window.stage.reallyShown(e)))
  const from = (await page.getByRole('button', { name: 'pack_icon.png', exact: true }).boundingBox())!, to = await at(page, 'content'), images = () => page.evaluate(() => { const s = window.stage; return s.screen.all.filter((e: Any) => e.props.texture === 'pack_icon' && s.reallyShown(e)).map((e: Any) => { const b = s.boxOf(e); return [Math.round(b.x), Math.round(b.y)] }) })
  await page.mouse.move(from.x + 40, from.y + 8)
  await page.mouse.down()
  await page.mouse.move(to[0], to[1], { steps: 8 })
  await expect(page.locator('body > .shot.carried')).toBeVisible()
  await page.mouse.up()
  await expect.poll(async () => (await images()).length).toBe(1)
  const [was] = await images()
  await page.mouse.move(...to)
  await page.mouse.down()
  await page.mouse.move(to[0] + 60, to[1] + 40, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await images())[0]![0]! - was![0]!).toBeGreaterThan(5)
})

test('a submenu stays while the mouse goes to it on a slant, and a shared part says so', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await flow(page)
  await addMenu(page, /^Free menu/)
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await page.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => e.name === 'play' && window.stage.reallyShown(e)))
  await page.mouse.click(...(await at(page, 'play')), { button: 'right' })
  const middle = async (name: string): Promise<[number, number]> => { const b = (await page.getByRole('menuitem', { name, exact: true }).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] }
  await page.mouse.move(...(await middle('Wrap in')))
  await expect(page.getByRole('menuitem', { name: 'Unwrap', exact: true })).toBeVisible()
  // slowly, over the entry below
  await page.mouse.move(...(await middle('Unwrap')), { steps: 60 })
  await expect(page.getByRole('menuitem', { name: 'Unwrap', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Make reusable' })).toBeHidden()
  await page.keyboard.press('Escape')
})

test('a copy does not hide its original, and a new name is in the list of packs', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await flow(page)
  await addMenu(page, /^Free menu/)
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await page.waitForFunction(() => window.stage?.screen?.all.some((e: Any) => /^button/.test(e.name)))
  const boxes = () => page.evaluate(() => { const s = window.stage; return s.screen.all.filter((e: Any) => typeof e.props.collection_index === 'number' && s.reallyShown(e) && s.boxOf(e)).map((e: Any) => { const b = s.boxOf(e); return [Math.round(b.x), Math.round(b.y)].join() }) })
  await page.evaluate(() => { const s = window.stage; window.ws.select([s.screen.all.find((e: Any) => typeof e.props.collection_index === 'number' && s.reallyShown(e)).id]) })
  const many = (await boxes()).length
  await key(page, 'Control+d')
  await expect.poll(async () => (await boxes()).length).toBe(many + 1)
  expect(new Set(await boxes()).size).toBe(many + 1)
  await key(page, 'Control+z')
  await expect.poll(async () => (await boxes()).length).toBe(many)
  await page.evaluate(() => { const { pack } = window.ws; pack.editText('manifest.json', 'x', pack.text('manifest.json').replace('Blue lobby', 'Toms lobby')) })
  await page.waitForTimeout(400)
  await page.goto('/app/')
  await expect(page.locator('.recent')).toContainText('Toms lobby')
  await expect(page.locator('.recent')).toContainText(/opened at \d/)
})

test('a tab is dragged along the bar, the others make room, and the pack keeps the order', async ({ page }) => {
  await start(page)
  await page.evaluate(() => { for (const p of ['pack_icon.png', 'manifest.json']) window.ws.open(p) })
  await page.evaluate(() => { window.ws.pack.write('texts/en_US.lang', new TextEncoder().encode('a=b\n')); window.ws.open('texts/en_US.lang') })
  const tabs = () => page.evaluate(() => window.ws.tabs.map((t: string) => t.split('/').pop())), tab = (name: string) => page.locator('.tab', { hasText: name })
  const middle = async (name: string): Promise<[number, number]> => { const b = (await tab(name).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] }
  const before = await tabs(), first = before[0]!, last = before.at(-1)!
  expect(before.slice(-3)).toEqual(['pack_icon.png', 'manifest.json', 'en_US.lang'])
  // the last one to the front
  const [x, y] = await middle(last), [fx] = await middle(first)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(fx - 30, y + 4, { steps: 8 })
  await expect.poll(async () => (await middle(first))[0]).toBeGreaterThan(fx + 40)
  expect(await tabs()).toEqual(before)
  await page.mouse.up()
  expect(await tabs()).toEqual([last, ...before.slice(0, -1)])
  expect(await page.locator('.tab').evaluateAll((all) => all.map((t) => (t as HTMLElement).style.translate).join(''))).toBe('')
  // Escape leaves everything as it was, and a click only opens
  await page.mouse.move(...(await middle(last)))
  await page.mouse.down()
  await page.mouse.move(x, y, { steps: 6 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await tab('manifest.json').locator('.name').click()
  expect(await tabs()).toEqual([last, ...before.slice(0, -1)])
  await expect(page.locator('.tab[data-on=true]')).toContainText('manifest.json')
  // the keys do the same, several times in a row
  await page.keyboard.press('Control+Shift+ArrowLeft')
  await page.keyboard.press('Control+Shift+ArrowLeft')
  const now = await tabs()
  expect(now.indexOf('manifest.json')).toBe([last, ...before.slice(0, -1)].indexOf('manifest.json') - 2)
  await page.waitForTimeout(400)
  await page.reload()
  await page.waitForFunction(() => window.ws?.pack)
  expect(await tabs()).toEqual(now)
})

const menus = async (page: Page) => {
  await page.goto('/app/')
  await page.locator('.kits').getByText('Server menus', { exact: true }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.waitForFunction(() => window.ws.pack?.has('textures/ui/icons/crown.png') && window.stage?.screen?.root)
}
test('files are dragged into folders, what names them follows, and a wrong place has a sign', async ({ page }) => {
  await menus(page)
  const file = (name: string) => page.locator('.side .node', { has: page.getByText(name, { exact: true }) }).first(), has = (...p: string[]) => page.evaluate((p) => p.map((x) => window.ws.pack.has(x)), p)
  const drag = async (name: string, to: string, drop = true) => {
    const a = (await file(name).boundingBox())!, b = (await file(to).boundingBox())!
    await page.mouse.move(a.x + 60, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + 70, b.y + b.height / 2, { steps: 6 })
    if (drop) await page.mouse.up()
  }
  // only what is needed is unfolded
  for (const f of ['art', 'menus']) await file(f).getByRole('button').first().click()
  await page.evaluate(() => window.ws.open('textures/ui/icons/crown.png'))
  await drag('crown.png', 'art', false)
  await expect(file('art')).toHaveClass(/into/)
  await page.mouse.up()
  expect(await has('textures/ui/icons/crown.png', 'textures/ui/art/crown.png')).toEqual([false, true])
  await expect(page.locator('.tab[data-on=true]')).toHaveAttribute('title', 'textures/ui/art/crown.png')
  await expect(page.locator('.sign')).toHaveCount(0)
  await page.evaluate(() => window.ws.undo())
  expect(await has('textures/ui/icons/crown.png', 'textures/ui/art/crown.png')).toEqual([true, false])
  await expect(page.locator('.tab[data-on=true]')).toHaveAttribute('title', 'textures/ui/icons/crown.png')
  // a folder with everything in it, and the menus that show its pictures
  const named = () => page.evaluate(() => window.ws.pack.paths().filter((p: string) => p.endsWith('.json')).map((p: string) => window.ws.pack.text(p).split('textures/ui/menus/').length - 1).reduce((a: number, b: number) => a + b, 0)), before = await named()
  expect(before).toBeGreaterThan(5)
  const fold = (name = 'icons') => file(name).getByRole('button').first().click()
  await fold('art')
  await fold()
  await drag('menus', 'icons')
  expect(await has('textures/ui/icons/menus/window.png', 'textures/ui/menus/window.png')).toEqual([true, false])
  expect(await named()).toBe(0)
  await page.evaluate(() => window.ws.undo())
  expect([await named(), await has('textures/ui/menus/window.png')]).toEqual([before, [true]])
  await fold()
  // the icon of the pack where the game does not look: a sign, and the way back
  await drag('pack_icon.png', 'icons')
  const status = page.getByRole('status')
  await expect(status).toContainText('pack_icon.png belongs outside of all folders')
  await file('pack_icon.png').locator('.sign').hover()
  await expect(page.getByRole('tooltip')).toHaveText('pack_icon.png belongs outside of all folders')
  await fold()
  await expect(file('icons').locator('.sign')).toHaveCount(1)
  await status.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('.sign')).toHaveCount(0)
  // without this one there is no pack
  await drag('manifest.json', 'icons')
  await expect(status).toContainText('manifest.json belongs outside of all folders')
  expect(await has('manifest.json')).toEqual([true])
})

test('a button says what is in it: the menu of the right button selects inside, and many buttons are a list', async ({ page }) => {
  await menus(page)
  await page.mouse.click(...(await at(page, 'press')), { button: 'right' })
  await expect(page.getByRole('menuitem', { name: 'Ungroup' })).toHaveCount(0)
  await page.getByRole('menuitem', { name: 'Select inside' }).click()
  await page.getByRole('menuitem', { name: 'bedwars' }).click()
  expect(await page.evaluate(() => window.ws.selected.map((id: string) => id.split('/').pop()))).toEqual(['icon'])
  // everything of the window
  await page.evaluate(() => { const s = window.stage; window.ws.select([s.screen.all.find((e: Any) => e.name === 'content' && s.reallyShown(e)).id]) })
  const rows = page.locator('.sent .one')
  await expect(rows).toHaveCount(9)
  await expect(page.locator('.sent textarea')).toHaveCount(0)
  await rows.last().locator('summary').click()
  await page.locator('.sent textarea').fill('Options')
  await expect(rows.last().locator('summary')).toHaveText('Options')
  expect(await page.evaluate(() => window.ws.currentScene.buttons.at(-1).text)).toBe('Options')
  await page.evaluate(() => window.ws.select([window.stage.screen.all.find((e: Any) => e.name === 'press' && window.stage.reallyShown(e)).id]))
  await page.locator('.stage').focus()
  await page.keyboard.press('Control+Shift+G')
  await expect(page.getByRole('status')).toContainText('A button is one element')
})

test('the list of packs shows the icon of each, also one that is not saved yet', async ({ page }) => {
  await start(page)
  const face = page.locator('.recent .face').first(), color = () => face.locator('img').evaluate((i: HTMLImageElement) => { const c = document.createElement('canvas').getContext('2d')!; c.drawImage(i, 0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].map((n) => Math.round(n / 50) * 50) }) // some browsers change colors by a little
  const home = async () => { await page.evaluate(async () => { await window.ws.settled(); window.ws.close() }) }
  await home()
  await expect.poll(() => face.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  const open = async () => { await page.locator('.recent .item').first().click(); await page.waitForFunction(() => window.ws?.pack) }
  await open()
  await page.evaluate(() => window.ws.pack.writeBitmap('pack_icon.png', { width: 1, height: 1, px: new Uint32Array([0xff0000ff]) }))
  await page.waitForTimeout(300)
  await home()
  await expect.poll(color).toEqual([250, 0, 0, 250])
  // none at all: the sign for a pack
  await open()
  await page.evaluate(() => window.ws.pack.delete('pack_icon.png'))
  await page.waitForTimeout(300)
  await home()
  await expect(face.locator('svg')).toBeVisible()
})

test('a pack from a newer Sponge says so, and one of the same version does not', async ({ page }) => {
  await start(page)
  const bring = (made: string) => page.evaluate(async (made) => {
    const files = new Map(window.ws.pack.entries())
    files.set('sponge.json', new TextEncoder().encode(JSON.stringify({ sponge: made, menus: [{ name: 'Later', kind: 'form', title: 'x' }, { name: 'New', kind: 'hologram', title: 'y' }] })))
    await window.ws.import('x.mcpack', files)
  }, made)
  const note = page.getByRole('dialog', { name: 'Made with a newer Sponge' })
  await bring('99.0.0')
  await expect(note).toContainText('from Sponge 99.0.0')
  await note.getByRole('button', { name: 'Continue here' }).click()
  await expect(note).toBeHidden()
  expect(await page.evaluate(() => window.ws.scenes.map((s: Any) => s.name))).toEqual(['Later'])
  await bring('1.12.0')
  await page.waitForTimeout(400)
  await expect(note).toHaveCount(0)
})
