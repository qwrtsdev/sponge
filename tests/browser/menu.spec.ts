import { readdirSync, readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { expect, test, type Page } from '@playwright/test'

type Any = Record<string, any>
declare global {
  interface Window { ws: Any; stage: Any }
}
const FILE = 'ui/menus.json', GRID = 'main_screen_content/menus_factory/menus_root[0]/grid'
const text = (p: Page) => p.evaluate((f) => window.ws.pack.text(f) as string, FILE)
const controls = (p: Page) => p.evaluate((f) => window.ws.pack.json(f).window.controls as Any[], FILE)
const bar = async (p: Page) => (await controls(p)).find((c) => c.bar)?.bar as Any
const key = async (p: Page, k: string) => {
  await p.locator('.stage').focus()
  await p.keyboard.press(k)
}

/** A new pack from a card of the start screen, with one of its examples open. */
const starter = async (page: Page, card: string, example: string): Promise<void> => {
  await page.locator('.kits').getByText(card, { exact: true }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  // a pack has two plain examples until the ones of the starter are in place
  await page.waitForFunction((n) => window.ws.scenes.some((s: { name: string }) => s.name === n), example)
  await page.evaluate((n) => { const { ws } = window; ws.setScenes([ws.scenes.find((s: { name: string }) => s.name === n)], 0) }, example)
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto('/app/')
  await page.getByText('Server menus').click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.locator('.tree').nth(1)).toContainText('menus_factory')
  await page.evaluate((id) => window.ws.select([id]), `${GRID}/bar`)
  await expect(page.locator('.right')).toContainText('Image')
})

const ACTIONS: [string, (p: Page) => Promise<void>, (p: Page) => Promise<boolean>][] = [
  ['duplicate', (p) => key(p, 'Control+d'), async (p) => (await controls(p)).some((c) => c.bar2)],
  ['delete', (p) => key(p, 'Delete'), async (p) => !(await bar(p))],
  ['arrow keys', async (p) => (await key(p, 'ArrowDown'), key(p, 'Shift+ArrowRight')), async (p) => JSON.stringify((await bar(p)).offset) === '[10,5]'],
  ['put into a panel', (p) => menu(p, 'Wrap in', 'Panel'), async (p) => (await controls(p)).some((c) => c.panel?.controls?.[0].bar)],
  ['made into a button', (p) => menu(p, 'Wrap in', 'Button'), async (p) => (await controls(p)).some((c) => c['button@common.button']?.controls?.[0].content.controls[0].bar)],
  ['make it reusable', (p) => menu(p, 'Reuse', 'Make reusable'), async (p) => (await controls(p)).some((c) => c['bar@menus.bar'])],
  ['in front', (p) => menu(p, 'Order', 'Bring to front'), async (p) => (await bar(p)).layer === 7],
]
async function menu(p: Page, ...names: string[]): Promise<void> {
  await p.locator('.node[aria-selected=true]').last().click({ button: 'right' })
  for (const name of names) await p.getByRole('menuitem', { name }).click()
}
for (const [name, act, worked] of ACTIONS) {
  test(`${name}, and one undo gives the old file`, async ({ page }) => {
    const before = await text(page)
    await act(page)
    await expect.poll(() => worked(page)).toBe(true)
    await key(page, 'Control+z')
    await expect.poll(() => text(page)).toBe(before)
  })
}

test('the list sorted by layer changes only what lies in front, and warns when it reaches further', async ({ page }) => {
  await page.evaluate(() => {
    const { ws } = window, img = (layer: number, more = {}) => ({ type: 'image', texture: 'textures/ui/White', size: [40, 40], layer, ...more })
    ws.pack.editText('ui/layers.json', 'x', JSON.stringify({ namespace: 'layers', root: { type: 'panel', size: [200, 100], controls: [{ box: { type: 'panel', size: [90, 90], controls: [{ low: img(1) }, { mid: img(2) }, { high: img(6) }] } }, { badge: img(5) }] } }, null, 2))
    ws.setScenes([{ ...ws.currentScene, name: 'Layers', kind: 'element', element: 'layers.root', title: '' }], 0)
    ws.open('ui/layers.json')
  })
  const row = (name: string) => page.locator('.node').filter({ has: page.locator('[data-name]', { hasText: new RegExp(`^${name}$`) }) }), rows = () => page.locator('.node [data-name]').allTextContents()
  const numbers = () => page.evaluate(() => { const c = JSON.parse(window.ws.pack.text('ui/layers.json')).root.controls; return [...c[0].box.controls.map((x: Any) => `${Object.keys(x)[0]}${(Object.values(x)[0] as Any).layer}`), `box${c[0].box.layer ?? 0}`].join(' ') })
  await expect.poll(rows).toEqual(['root', 'box', 'badge'])
  await row('box').getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Sort by layer' }).click()
  await expect.poll(rows).toEqual(['root', 'badge', 'box', 'high', 'mid', 'low'])
  const drag = async (name: string, to: string, part: number) => {
    const a = (await row(name).boundingBox())!, b = (await row(to).boundingBox())!
    await page.mouse.move(a.x + 60, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + 60, b.y + b.height * part, { steps: 5 })
    await page.mouse.up()
  }
  await drag('low', 'mid', 0.2)
  await expect.poll(rows).toEqual(['root', 'badge', 'box', 'high', 'low', 'mid'])
  expect(await numbers()).toBe('low3 mid2 high6 box0')
  // it cannot leave its box this way
  await drag('low', 'badge', 0.2)
  await expect(page.locator('.toast')).toContainText('in the same box')
  expect(await numbers()).toBe('low3 mid2 high6 box0')
  // keys, and what they reach outside of the box
  await row('low').click()
  await page.keyboard.press(']')
  await expect(page.locator('.toast')).toContainText('"box" now covers "badge"')
  expect(await numbers()).toBe('low7 mid2 high6 box0')
  await page.locator('.toast').getByRole('button', { name: 'Undo' }).click()
  await expect.poll(numbers).toBe('low3 mid2 high6 box0')
  await page.keyboard.press('Control+[')
  await expect.poll(rows).toEqual(['root', 'badge', 'box', 'high', 'mid', 'low'])
  await page.keyboard.press('[')
  await expect(page.locator('.toast')).toContainText('nothing lies behind it')
})

test('a button of a free menu goes in front of the others, whatever part of it is selected', async ({ page }) => {
  await page.goto('/app/')
  await starter(page, 'Server menus', 'Free menu')
  const lies = () => page.evaluate(() => window.stage.screen.all.filter((e: Any) => ['play', 'shop'].includes(e.name) && window.stage.reallyShown(e)).map((e: Any) => `${e.name}${e.props.layer ?? 0}`).join(' '))
  await expect.poll(lies).toBe('play0 shop0')
  await page.evaluate(() => window.ws.select([window.stage.screen.all.find((e: Any) => e.name === 'press' && e.parent.name === 'play').id]))
  await key(page, ']')
  // above the text inside the other one too
  await expect.poll(lies).toBe('play3 shop0')
})

test('dragging and resizing change numbers and keep percentages', async ({ page }) => {
  const b = (await page.locator('.stage').boundingBox())!, z = 1.75, at = (x: number, y: number) => [b.x + (b.width - 480 * z) / 2 + x * z, b.y + (b.height - 270 * z) / 2 + y * z] as const
  await page.mouse.move(...at(376, 63))
  await page.mouse.down()
  await page.mouse.move(...at(366, 73), { steps: 6 })
  await page.mouse.up()
  await expect.poll(async () => String((await bar(page)).size[0])).toMatch(/^100% - 1\d/)
  const y = (await bar(page)).offset[1] as number
  await page.mouse.move(...at(200, 50))
  await page.mouse.down()
  await page.mouse.move(...at(200, 90), { steps: 6 })
  await page.mouse.up()
  await expect.poll(async () => (await bar(page)).offset[1] as number).toBeGreaterThan(y + 30)
})

test('unsaved work survives a closed tab', async ({ page }) => {
  await key(page, 'Control+d')
  await page.waitForTimeout(700)
  await page.goto('/app/')
  await page.locator('.recent .item').first().click()
  await page.waitForFunction(() => window.ws.pack)
  await expect.poll(async () => (await controls(page)).some((c) => c.bar2)).toBe(true)
})

test('an exported pack opens again with the same files', async ({ page }) => {
  const files = () => page.evaluate(() => [...window.ws.pack.entries()].map(([k, v]: [string, Uint8Array]) => `${k} ${v.reduce((a, c) => (a * 31 + c) >>> 0, v.length)}`).sort().join('\n'))
  const before = await files(), download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Menu', exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'Export .mcpack', exact: true }).click()
  const path = await (await download).path()
  await page.getByRole('button', { name: 'Menu', exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'All packs' }).click()
  await page.setInputFiles('input[accept*=mcpack]', { name: 'x.mcpack', mimeType: 'application/zip', buffer: (await import('node:fs')).readFileSync(path) })
  await page.getByRole('dialog', { name: /already here/ }).getByRole('button', { name: 'Keep both' }).click()
  await expect(page.locator('.tabs')).toContainText('menus.json')
  expect(await files()).toBe(before)
})

test('no mistakes are reported in the ready-made menus', async ({ page }) => {
  await expect(page.locator('footer')).toContainText('No mistakes found')
})

test('the elements are still listed after the files were closed and opened', async ({ page }) => {
  const files = page.getByRole('button', { name: 'Files', exact: true })
  await files.click()
  await expect(page.locator('.tree')).toHaveCount(0)
  await files.click()
  await expect(page.locator('.tree').nth(1)).toContainText('menus_factory')
})

test('the preview fits itself again beside the code, unless it was zoomed by hand', async ({ page }) => {
  const seen = () => page.locator('.stage canvas').first().evaluate((c: HTMLCanvasElement) => {
    // the landscape behind the menu: is there an empty edge on both sides of it?
    const p = c.getContext('2d')!, y = Math.round(c.height / 2), at = (x: number) => [...p.getImageData(x, y, 1, 1).data].join()
    return at(2) === at(c.width - 3)
  })
  await expect.poll(seen).toBe(true)
  await page.getByRole('button', { name: 'Code beside the preview' }).click()
  await expect(page.locator('.cm-content')).toBeVisible()
  await expect.poll(seen).toBe(true)
})

test('a list scrolls with the wheel, its bar and the selection, and is cut only at its window', async ({ page }) => {
  await page.evaluate(() => {
    const s = structuredClone(window.ws.scenes.find((s: Any) => s.name === 'List with a text'))
    s.buttons = Array.from({ length: 12 }, (_, i) => ({ text: `Line ${i}`, picture: '' }))
    window.ws.setScenes([s], 0)
  })
  const b = (await page.locator('.stage').boundingBox())!, z = 1.75, at = (x: number, y: number) => [b.x + (b.width - 480 * z) / 2 + x * z, b.y + (b.height - 270 * z) / 2 + y * z] as const
  /** Where a line and the window of the list are, and what is left of the line after cutting. */
  const line = (n: number) => page.evaluate((n) => {
    const s = window.stage, all = s.screen.all.filter((e: Any) => e.name === 'press' && e.id.includes(']/list/body/')), box = s.boxOf(all[n]), c = box.clip
    return { id: all[n].id as string, end: Math.round(c.y + c.h), seen: Math.round(Math.min(box.y + box.h, c.y + c.h) - Math.max(box.y, c.y)) }
  }, n)
  const { end } = await line(0)
  await page.locator('[data-tour=try]').click()
  await page.mouse.move(...at(170, 140))
  await page.mouse.wheel(0, 80)
  await expect.poll(async () => (await line(0)).seen).toBeLessThan(20)
  // the window stays where it is, so the lines are drawn down to its end
  expect((await line(5)).end).toBe(end)
  expect((await line(5)).seen).toBeGreaterThan(10)

  await page.mouse.wheel(0, -900)
  await expect.poll(async () => (await line(0)).seen).toBe(29)
  await page.mouse.move(...at(258, 90))
  await page.mouse.down()
  await page.mouse.move(...at(258, 260), { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await line(11)).seen).toBe(29)

  await page.locator('[data-tour=try]').click()
  await expect.poll(async () => (await line(11)).seen).toBeLessThan(0)
  await page.evaluate((id) => window.ws.select([id]), (await line(9)).id)
  await expect.poll(async () => (await line(9)).seen).toBe(29)
})

test('deep elements can be seen: the list scrolls sideways and the panel can be pulled wider', async ({ page }) => {
  await page.evaluate(() => window.ws.setScenes(window.ws.scenes, window.ws.scenes.findIndex((s: Any) => s.name === 'List with a text')))
  await page.waitForTimeout(300)
  const id = await page.evaluate(() => window.stage.screen.all.findLast((e: Any) => e.name === 'text' && e.id.includes('list_line') && window.stage.reallyShown(e)).id as string)
  await page.evaluate((id) => window.ws.select([id]), id)
  const tree = page.locator('.tree').nth(1), row = tree.locator('.node[aria-selected=true]'), name = row.locator('.cut').first()
  const inSight = async () => {
    const t = (await tree.boundingBox())!, n = (await name.boundingBox())!, cut = await name.evaluate((e) => e.scrollWidth > e.clientWidth)
    return !cut && n.x >= t.x && n.x + n.width <= t.x + t.width
  }
  await expect(name).toHaveText('text')
  await expect.poll(inSight).toBe(true)

  const edge = page.locator('.edge.side'), e = (await edge.boundingBox())!, before = (await tree.boundingBox())!.width
  await page.mouse.move(e.x + 4, 500)
  await page.mouse.down()
  await page.mouse.move(e.x + 160, 500, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await tree.boundingBox())!.width).toBeGreaterThan(before + 140)
  await edge.dblclick()
  await expect.poll(async () => (await tree.boundingBox())!.width).toBe(before)
})

test('nothing blinks while the panel is pulled', async ({ page }) => {
  for (const picture of [false, true]) {
    if (picture) {
      await page.evaluate(() => window.ws.open('textures/ui/icons/crown.png'))
      await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
      await page.waitForTimeout(300)
    }
    // looks at the middle of the drawing right after every frame was shown
    await page.evaluate(() => {
      const w = window as Any, c = document.querySelector<HTMLCanvasElement>('.stage canvas')!, after = new MessageChannel(), look = () => requestAnimationFrame(() => after.port2.postMessage(0))
      Object.assign(w, { frames: 0, blank: 0, looking: true })
      after.port1.onmessage = () => {
        w.frames++
        if (!c.getContext('2d')!.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3]) w.blank++
        if (w.looking) look()
      }
      look()
    })
    const e = (await page.locator('.edge.side').boundingBox())!
    await page.mouse.move(e.x + 4, 400)
    await page.mouse.down()
    for (let i = 1; i <= 40; i++) await page.mouse.move(e.x + 4 + i * 4, 400)
    await page.mouse.up()
    const seen = await page.evaluate(() => {
      const w = window as Any
      w.looking = false
      return { frames: w.frames as number, blank: w.blank as number }
    })
    expect(seen.frames).toBeGreaterThan(5)
    expect(seen.blank).toBe(0)
    await page.locator('.edge.side').dblclick()
  }
})

test('Shift and a drawn box select what is seen in it', async ({ page }) => {
  await page.evaluate(() => window.ws.select([]))
  const b = (await page.locator('.stage').boundingBox())!, z = 1.75, at = (x: number, y: number) => [b.x + (b.width - 480 * z) / 2 + x * z, b.y + (b.height - 270 * z) / 2 + y * z] as const
  const box = async (x: number, y: number, x2: number, y2: number) => {
    await page.keyboard.down('Shift')
    await page.mouse.move(...at(x, y))
    await page.mouse.down()
    await page.mouse.move(...at(x2, y2), { steps: 6 })
    await page.mouse.up()
    await page.keyboard.up('Shift')
    return page.evaluate(() => (window.ws.selected as string[]).map((s) => s.split('/').slice(-2).join('/')))
  }
  // three buttons, not the row that holds them
  expect(await box(106, 64, 374, 118)).toEqual(['row0/tile0', 'row0/tile1', 'row0/tile2'])
  // another box adds to it
  expect(await box(106, 118, 198, 172)).toEqual(['row0/tile0', 'row0/tile1', 'row0/tile2', 'row1/tile0'])
  await page.evaluate(() => window.ws.select([]))
  // the whole window is one thing
  expect(await box(92, 32, 388, 240)).toEqual(['menus_root[0]/grid'])
  // a click with Shift still adds and takes away single ones
  await page.evaluate(() => window.ws.select([]))
  await page.keyboard.down('Shift')
  await page.mouse.click(...at(240, 48))
  await expect.poll(() => page.evaluate(() => window.ws.selected.length)).toBe(1)
  await page.mouse.click(...at(240, 48))
  await expect.poll(() => page.evaluate(() => window.ws.selected.length)).toBe(0)
  await page.keyboard.up('Shift')
})

test('a double click on a picture opens it in the pixel editor', async ({ page }) => {
  const at = async (x: number, y: number) => {
    const b = (await page.locator('.stage').boundingBox())!, z = 1.75
    return [b.x + (b.width - 480 * z) / 2 + x * z, b.y + (b.height - 270 * z) / 2 + y * z] as const
  }
  const tab = page.locator('.tab[data-on=true]'), back = () => page.locator('.tab button.name', { hasText: 'menus.json' }).click()
  // the first click selects, the second one opens
  await page.mouse.click(...(await at(240, 134)))
  await expect.poll(() => page.evaluate(() => (window.ws.selected as string[])[0])).toMatch(/tile1.*press$/)
  await expect(tab).toContainText('menus.json')
  await page.waitForTimeout(600)
  await page.mouse.dblclick(...(await at(240, 134)))
  await expect(tab).toContainText('crown.png')
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()

  // beside the letters is the picture of the button, and the letters themselves can be written anew
  await back()
  await page.mouse.dblclick(...(await at(206, 134)))
  await expect(tab).toContainText('button.png')
  await back()
  await page.mouse.dblclick(...(await at(240, 157)))
  await expect(page.getByLabel('Example: Button', { exact: true })).toBeFocused()
  await expect(tab).toContainText('menus.json')

  // from the menu of the right button, and with Enter
  await back()
  await page.mouse.click(...(await at(152, 134)), { button: 'right' })
  await page.getByRole('menuitem', { name: 'Edit picture' }).click()
  await expect(tab).toContainText('lobby.png')
  await back()
  await page.mouse.click(...(await at(328, 134)))
  await page.keyboard.press('Enter')
  await expect(tab).toContainText('chest.png')

  // a picture of the game: an own one can take its place
  await back()
  await page.evaluate(() => window.ws.setScenes(window.ws.scenes, window.ws.scenes.findIndex((s: Any) => s.name === 'Shop')))
  await page.waitForTimeout(300)
  await page.mouse.dblclick(...(await at(206, 98)))
  await page.getByRole('dialog', { name: 'Draw your own stone_sword?' }).getByRole('button', { name: 'Create picture' }).click()
  await expect(tab).toContainText('stone_sword.png')
  expect(await page.evaluate(() => window.ws.pack.has('textures/items/stone_sword.png'))).toBe(true)
})

test('the right panel can be pulled wider in both editors, and keeps its width', async ({ page }) => {
  const width = () => page.locator('.right').evaluate((e) => Math.round(e.getBoundingClientRect().width)), edge = page.locator('.edge.dock')
  expect(await width()).toBe(300)
  const pull = async (by: number) => {
    const e = (await edge.boundingBox())!
    await page.mouse.move(e.x + 4, 400)
    await page.mouse.down()
    await page.mouse.move(e.x + 4 - by, 400, { steps: 4 })
    await page.mouse.up()
  }
  await pull(120)
  await expect.poll(width).toBe(420)
  await page.evaluate(() => window.ws.open('textures/ui/icons/crown.png'))
  await expect(page.getByRole('toolbar', { name: 'Tools' })).toBeVisible()
  await expect.poll(width).toBe(420)
  // with the keyboard too: to the left makes it wider
  await edge.focus()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(width).toBe(440)
  await page.goto('/app/')
  await page.locator('.recent .item').first().click()
  await page.waitForFunction(() => window.ws.pack)
  await expect.poll(width).toBe(440)
  await edge.dblclick()
  await expect.poll(width).toBe(272) // the drawing was open the last time, and its panel is narrower
  await page.evaluate(() => window.ws.open('ui/menus.json'))
  await expect.poll(width).toBe(300)
  // never so wide that the drawing is gone, and every button of the bar stays in sight
  await pull(1000)
  await expect.poll(width).toBe(630)
  await page.locator('.tab button.name', { hasText: 'menus.json' }).click()
  await expect(page.getByRole('button', { name: 'Code', exact: true })).toBeInViewport({ ratio: 1 })
  const bar = (await page.locator('.center > .bar').boundingBox())!, last = (await page.getByRole('button', { name: 'Code', exact: true }).boundingBox())!
  expect(last.x + last.width).toBeLessThanOrEqual(bar.x + bar.width)
})

test('the history shows every step and goes to any of them', async ({ page }) => {
  const before = await text(page)
  await key(page, 'ArrowRight')
  await key(page, 'Control+d')
  await key(page, 'Delete')
  await page.getByRole('button', { name: 'History' }).click()
  const steps = page.locator('.step')
  await expect(steps).toHaveText([/^Delete/, /^Duplicate/, /^Move with the arrow keys/, 'How it was opened'])
  await expect(steps.first()).toHaveAttribute('aria-current', 'step')
  await steps.nth(2).click()
  expect((await controls(page)).some((c) => c.bar2)).toBe(false)
  expect((await bar(page)).offset).toEqual([1, 4])
  await steps.last().click()
  expect(await text(page)).toBe(before)
  await steps.nth(1).click()
  expect((await controls(page)).some((c) => c.bar2)).toBe(true)
  // the step that is on the disk has a mark
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+s')
  await expect(page.getByText('Everything is saved')).toBeVisible()
  await page.getByRole('button', { name: 'History' }).click()
  await expect(steps.nth(1).getByTitle('Saved')).toBeVisible()
})

test('locked elements let clicks through, hidden ones are not drawn while editing', async ({ page }) => {
  const at = (id: string) => page.evaluate((id) => {
    const { stage } = window, b = stage.boxOf(stage.find(id)), r = document.querySelector('.stage')!.getBoundingClientRect()
    return { x: r.x + stage.pan.x + (b.x + 4) * stage.zoom, y: r.y + stage.pan.y + (b.y + 4) * stage.zoom }
  }, id)
  const click = async (id: string) => {
    const p = await at(id)
    await page.mouse.click(p.x, p.y)
    return page.evaluate(() => window.ws.selected.at(-1) as string | undefined)
  }
  const id = `${GRID}/bar`, drawn = () => page.evaluate((id) => window.stage.items.some((i: Any) => i.el.id === id), id)
  expect(await click(id)).toBe(id)
  await key(page, 'l')
  expect(await click(id)).not.toBe(id)
  // the list on the left can still pick it, but it does not move and cannot be deleted
  await page.evaluate((id) => window.ws.select([id]), id)
  const before = await text(page)
  await key(page, 'ArrowRight')
  await key(page, 'Delete')
  await expect(page.getByText('"bar" is locked')).toBeVisible()
  expect(await text(page)).toBe(before)
  await page.getByRole('button', { name: 'Unlock: bar' }).click()
  await key(page, 'ArrowRight')
  expect((await bar(page)).offset).toEqual([1, 4])

  await key(page, 'Shift+H')
  await expect.poll(drawn).toBe(false)
  await page.getByRole('button', { name: 'Try it' }).click()
  await expect.poll(drawn).toBe(true)
  await page.keyboard.press('Escape')
  await expect.poll(drawn).toBe(false)
  await page.getByRole('button', { name: 'Show: bar' }).click()
  await expect.poll(drawn).toBe(true)
  // the pack does not know about any of it
  expect(await text(page)).not.toMatch(/"(locked|hidden)": true/)
})

test('elements line up on every side and get the same gaps, as one step', async ({ page }) => {
  const boxes = () => page.evaluate((ids) => ids.map((id) => { const b = window.stage.boxOf(window.stage.find(id)); return [b.x, b.y, b.w, b.h].map(Math.round) }), ['panel', 'panel2', 'panel3'].map((n) => `${GRID}/${n}`))
  // three boxes at different places
  await page.evaluate((grid) => {
    const { ws } = window, text = ws.pack.text('ui/menus.json')
    const add = [[10, 40, 20, 10], [47, 50, 30, 20], [150, 70, 10, 10]].map(([x, y, w, h], i) => `{ "panel${i ? i + 1 : ''}": { "type": "panel", "size": [${w}, ${h}], "anchor_from": "top_left", "anchor_to": "top_left", "offset": [${x}, "0% + ${y}px"] } }`).join(', ')
    ws.pack.editText('ui/menus.json', 'Typing', text.replace(/("window": \{[^]*?"controls": \[)/, `$1 ${add}, `))
    ws.select(['panel', 'panel2', 'panel3'].map((n) => `${grid}/${n}`))
  }, GRID)
  await expect(page.locator('.right')).toContainText('3 elements')
  const start = await boxes(), [x] = start[0]!, press = (name: string) => page.locator('.arrange').getByRole('button', { name, exact: true }).click()
  await press('Distribute horizontally')
  // 150 pixels from the first to the last, 60 of them in boxes
  await expect.poll(async () => (await boxes()).map((b) => b[0]! - x!)).toEqual([0, 65, 140])
  await press('Align bottom')
  await expect.poll(async () => new Set((await boxes()).map((b) => b[1]! + b[3]!)).size).toBe(1)
  expect(await text(page)).toContain('"0% + 60px"') // what was written as a sum stays one
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  await expect.poll(boxes).toEqual(start)
  // all as wide as the one that was selected last
  await press('Same width')
  await expect.poll(async () => (await boxes()).map(([, , w, h]) => [w, h])).toEqual([[10, 10], [10, 20], [10, 10]])
  await page.keyboard.press('Control+z')
  await expect.poll(boxes).toEqual(start)
  // one alone goes to the middle of what is around it
  await page.evaluate((id) => window.ws.select([id]), `${GRID}/panel3`)
  await expect(page.locator('.arrange').getByRole('button')).toHaveCount(6)
  await press('Align horizontal centers')
  const [px, , pw] = await page.evaluate((id) => { const b = window.stage.boxOf(window.stage.find(id)); return [b.x, b.y, b.w] }, GRID)
  await expect.poll(async () => { const b = (await boxes())[2]!; return Math.abs(b[0]! + b[2]! / 2 - (px! + pw! / 2)) }).toBeLessThanOrEqual(1)
})

test('texts get colors, formats and icons without writing codes', async ({ page }) => {
  await page.evaluate(() => window.ws.setScenes(window.ws.scenes, 0))
  // a glyph sheet with one icon, seven pixels wide
  await page.evaluate(() => {
    const px = new Uint32Array(256 * 256)
    for (let y = 4; y < 12; y++) for (let x = 5; x < 12; x++) px[y * 256 + 16 + x] = 0xff00ffff
    window.ws.pack.writeBitmap('font/glyph_E1.png', { width: 256, height: 256, px })
  })
  await page.locator('.bar').getByRole('button', { name: /Choose a game/ }).click()
  const open = () => page.getByRole('button', { name: 'Colors and icons: Text of button 1' }).click(), box = page.getByRole('dialog', { name: 'Text of button 1' }), field = box.getByRole('textbox')
  const value = () => page.evaluate(() => window.ws.currentScene.buttons[1].text as string)
  await open()
  await expect(field).toHaveValue('Duels\n8 playing') // the codes are not in the way
  await field.press('Control+a')
  await field.pressSequentially('Hi you')
  await field.press('Control+a')
  await box.getByRole('button', { name: 'Clear formatting' }).click()
  await page.keyboard.press('Shift+Home')
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft')
  await field.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(0, 2))
  await box.getByRole('button', { name: '§a', exact: true }).click()
  await field.press('Control+b')
  await field.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(6, 6))
  await box.getByRole('button', { name: 'U+E101' }).click()
  await field.pressSequentially('§c!') // typed codes work too
  await expect(field).toHaveValue('Hi you\ue101!')
  await box.getByRole('button', { name: 'Apply' }).click()
  expect(await value()).toBe('§a§lHi §ryou\ue101§c!')
  // the preview draws the icon, as wide as its visible part
  await page.keyboard.press('Escape')
  const icon = () => page.evaluate(() => window.stage.items.flatMap((i: Any) => i.box.lines?.flatMap((l: Any) => l.glyphs) ?? []).find((g: Any) => g.char === '\ue101')?.advance)
  await expect.poll(icon).toBe(8)
  const yellow = await page.locator('.stage canvas').first().evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 0) n++; return n })
  expect(yellow).toBeGreaterThan(100)
  // cancel changes nothing
  await page.locator('.bar').getByRole('button', { name: /Choose a game/ }).click()
  await open()
  await field.fill('gone')
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await expect(page.getByLabel('Text of button 1', { exact: true })).toBeVisible() // the panel behind stays open
  expect(await value()).toBe('§a§lHi §ryou\ue101§c!')
  // a small picture that the game has
  await open()
  await box.getByRole('button', { name: 'Jump, U+E084' }).click()
  await box.getByRole('button', { name: 'Apply' }).click()
  await expect.poll(async () => (await value()).includes('\ue084')).toBe(true)
})

test('the preview can be saved and copied as a picture', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const size = (bytes: Buffer) => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)], pick = async (name: string) => {
    await page.locator('.bar').getByRole('button', { name: 'More' }).click()
    if (name !== 'Copy picture') await page.getByRole('menuitem', { name: 'Save as picture' }).click()
    await page.getByRole('menuitem', { name }).click()
  }
  const save = async (name: string) => {
    const [file] = await Promise.all([page.waitForEvent('download'), pick(name)])
    return { name: file.suggestedFilename(), bytes: await import('node:fs/promises').then(async (fs) => fs.readFile(await file.path())) }
  }
  // what is only hidden for editing is in the picture
  await page.evaluate((id) => window.ws.toggleMark('hidden', [id]), GRID)
  const whole = await save('Whole screen')
  expect([whole.name, size(whole.bytes)]).toEqual(['Choose a game.png', [1920, 1080]])
  const [w, h] = size((await save('Menu only')).bytes)
  const box = await page.evaluate((id) => { const b = window.stage.boxOf(window.stage.find(id)); return [b.w * 4, b.h * 4] }, GRID)
  expect([w, h]).toEqual(box)
  await pick('Copy picture')
  await expect(page.getByText('Picture copied')).toBeVisible()
  expect(await page.evaluate(async () => (await navigator.clipboard.read())[0]!.types)).toContain('image/png')
})

test('a reference picture lies over the preview, comes back with the pack and never goes into it', async ({ page }) => {
  const before = await page.evaluate(() => window.ws.pack.paths().length as number)
  const middle = () => page.locator('.stage canvas').first().evaluate((c: HTMLCanvasElement) => [...c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data].slice(0, 3))
  // browsers round a little when they mix colors
  const like = (want: number[]) => expect.poll(async () => { const is = await middle(); return is.every((v, i) => Math.abs(v - want[i]!) <= 3) ? 'like it' : is.join() }).toBe('like it')
  const plain = await middle(), choose = async () => {
    await page.locator('.bar').getByRole('button', { name: 'More' }).click()
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Reference picture/ }).click()])
    // red, in the shape of the screen
    const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 480; c.height = 270; const p = c.getContext('2d')!; p.fillStyle = '#f00'; p.fillRect(0, 0, 480, 270); return c.toDataURL('image/png').split(',')[1]! })
    await chooser.setFiles({ name: 'screen.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  }
  await choose()
  const bar = page.getByRole('group', { name: 'Reference picture' })
  await expect(bar).toBeVisible()
  await expect.poll(async () => (await middle())[0]).toBeGreaterThan(plain[0]! + 60)
  await bar.getByRole('slider').fill('100')
  await like([255, 0, 0])
  // the slider does not move the preview behind it, and clicks on the bar select nothing
  expect(await page.evaluate(() => window.ws.selected.length)).toBe(1)
  await bar.getByRole('button', { name: 'Difference only' }).click()
  await like([255 - plain[0]!, plain[1]!, plain[2]!])
  expect(await page.evaluate(() => window.ws.pack.paths().length)).toBe(before)
  await page.waitForTimeout(300)
  await page.goto('/app/')
  await page.locator('.recent .item').first().click()
  await page.waitForFunction(() => window.ws.pack)
  await bar.getByRole('button', { name: 'Show the reference picture' }).click()
  await expect.poll(async () => (await middle())[0]).toBeGreaterThan(plain[0]! + 60)
  await bar.getByRole('button', { name: 'Remove reference' }).click()
  await page.getByRole('button', { name: 'Remove reference image' }).click()
  await expect(bar).toHaveCount(0)
  await like(plain)
})

test('changes since the last save are shown line by line and can be taken back one by one', async ({ page }) => {
  const saved = await text(page)
  await key(page, 'ArrowRight')
  await page.evaluate((id) => {
    const { ws } = window
    ws.pack.editText('ui/menus.json', 'Typing', ws.pack.text('ui/menus.json').replace('"namespace": "menus"', '"namespace": "menus",\n  "extra": { "type": "panel" }'))
    ws.pack.editTexts('Recolor', [['textures/ui/icons/crown.png', ws.pack.bytes('textures/ui/icons/chest.png').slice()], ['notes.txt', 'hello']])
    ws.select([id])
  }, `${GRID}/bar`)
  await page.getByRole('button', { name: '3 files not saved' }).click()
  const box = page.getByRole('dialog', { name: 'Unsaved changes' }), file = (name: string) => box.getByRole('group', { name: 'Files' }).getByRole('button', { name }).click()
  await file('menus.json')
  await expect(box.locator('.lines section')).toHaveCount(2)
  await expect(box.locator('.lines .new')).toHaveText([/"extra"/, /"offset": \[1, 4\]/])
  await expect(box.locator('.lines .gone')).toHaveText([/"offset": \[0, 4\]/])
  await box.getByRole('region', { name: 'Change 2' }).getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(box.locator('.lines section')).toHaveCount(1)
  expect((await bar(page)).offset).toEqual([0, 4])
  await file('crown.png')
  await expect(box.locator('.pictures canvas')).toHaveCount(2)
  await box.getByRole('button', { name: 'Discard file changes' }).click()
  await expect(box.getByRole('group', { name: 'Files' }).getByRole('button')).toHaveCount(2)
  await file('notes.txt')
  await box.getByRole('button', { name: 'Delete the new file' }).click()
  await box.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(box.getByText('No unsaved changes.')).toBeVisible()
  expect(await text(page)).toBe(saved)
  // taking back is a step too
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+z')
  expect(await text(page)).toContain('"extra"')
})

test('all screen sizes can be seen at once, and tell where something is cut off', async ({ page }) => {
  const open = async () => {
    await page.locator('.bar').getByRole('button', { name: 'View', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Screen size', exact: true }).click()
    await page.getByRole('menuitem', { name: 'All screen sizes' }).click()
  }
  await open()
  const all = page.locator('.device')
  await expect(all).toHaveCount(7)
  await expect(all.getByText('over the edge')).toHaveCount(0)
  await page.keyboard.press('Escape')
  // as wide as a computer allows, but too wide for a phone
  await page.evaluate((id) => {
    const { ws } = window
    ws.pack.editText('ui/menus.json', 'Typing', ws.pack.text('ui/menus.json').replace(/("offset": )\[11, 9\]/, '$1[-70, 9]'))
    ws.select([id])
  }, GRID)
  await open()
  await expect(page.getByRole('button', { name: /^Smallest phone/ })).toContainText('1 thing reaches over the edge')
  await expect(page.getByRole('button', { name: /^Computer/ })).toContainText('480 x 270')
  await page.getByRole('button', { name: /^Smallest phone/ }).click()
  await expect.poll(() => page.evaluate(() => [window.stage.view.width, window.stage.view.height])).toEqual([320, 210])
})

test('what the server sends is written where it is seen, and rows are sorted by dragging', async ({ page }) => {
  const seen = () => page.evaluate(() => window.stage.items.filter((i: Any) => i.kind === 'label').map((i: Any) => window.stage.boxOf(i.el).text.replace(/§./g, '')).join('|'))
  const at = (word: string) => page.evaluate((w) => { const s = window.stage, b = s.items.find((i: Any) => i.kind === 'label' && s.boxOf(i.el).text?.includes(w)).box, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + b.w / 2) * s.zoom, r.y + s.pan.y + (b.y + b.h / 2) * s.zoom] as [number, number] }, word)
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, ws.scenes.findIndex((s: Any) => s.kind === 'confirm')); ws.select([]) })
  // nothing is selected: the way into the game
  await expect(page.locator('.way li')).toHaveCount(5)
  await expect.poll(seen).toContain('Delete this home?')
  await page.mouse.dblclick(...(await at('Delete this')))
  await expect(page.getByLabel('Example: Title', { exact: true })).toBeFocused()
  // every letter counts, without Enter, and the mark in front of the title stays
  await page.keyboard.type('Leave?')
  await expect.poll(seen).toContain('Leave?')
  expect(await page.evaluate(() => window.ws.currentScene.title)).toBe('ui:confirm:Leave?')
  // all letters are one step back
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(seen).toContain('Delete this home?')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect.poll(seen).toContain('Leave?')
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes.map((s: Any, i: number) => (i === ws.scene ? { ...s, kind: 'form', title: 'Menu', text: '', buttons: [{ text: 'Head', picture: '', kind: 'header' }, { text: 'One', picture: '' }, { text: 'Two', picture: '' }] } : s))); ws.select([]) })
  await expect.poll(seen).toContain('Head')
  const [x, y] = await at('Head'), [, below] = await at('Two')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 30, { steps: 4 })
  await page.mouse.move(x, below + 40, { steps: 6 })
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.ws.currentScene.buttons.map((b: Any) => b.text).join())).toBe('One,Two,Head')
})

test('menus are connected on a table, and the code follows the arrows', async ({ page }) => {
  await page.goto('/app/')
  await page.locator('.kits').getByText('Lists', { exact: true }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.getByRole('button', { name: 'Flow', exact: true }).click()
  const card = (name: string) => page.getByRole('article', { name, exact: true }), to = () => page.evaluate(() => window.ws.scenes.map((s: Any) => s.buttons.map((b: Any) => b.to ?? '').join()).join('|'))
  await expect(page.getByRole('article')).toHaveCount(5)
  const port = (await card('List with a text').getByRole('button', { name: 'Duo opens' }).boundingBox())!, target = (await card('Quests').locator('header').boundingBox())!, before = (await card('Profile').boundingBox())!
  await page.mouse.move(port.x + port.width / 2, port.y + port.height / 2)
  await page.mouse.down()
  await page.mouse.move(port.x + 60, port.y + 30, { steps: 4 })
  await page.mouse.move(target.x + 50, target.y + 40, { steps: 6 })
  await page.mouse.up()
  await expect.poll(to).toContain(',Quests,,,<')
  await expect(page.locator('.sheet-of > svg > path')).toHaveCount(1)
  // nothing jumps
  expect((await card('Profile').boundingBox())!.x).toBeCloseTo(before.x, 0)
  // the same from a list, and undone
  await card('Quests').getByRole('button', { name: 'Win 3 matches opens' }).click()
  await page.getByRole('menuitem', { name: 'Profile' }).click()
  await expect(page.locator('.sheet-of > svg > path')).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.locator('.sheet-of > svg > path')).toHaveCount(1)
  // a value, a condition and a list, right at the button
  await card('Quests').getByRole('button', { name: 'Edit Quests' }).click()
  await page.evaluate(() => window.ws.select([window.stage.items.find((i: Any) => i.kind === 'label' && window.stage.boxOf(i.el).text?.includes('Break 10')).el.id]))
  await page.getByLabel('Example: Button', { exact: true }).fill('{done} of 10')
  await page.getByLabel('Example for done').fill('7')
  const seen = () => page.evaluate(() => window.stage.items.filter((i: Any) => i.kind === 'label').map((i: Any) => window.stage.boxOf(i.el).text.replace(/§./g, '')).join('|'))
  await expect.poll(seen).toContain('7 of 10')
  await page.getByLabel('Conditional visibility').check()
  await page.getByLabel('is_member').uncheck()
  await expect.poll(seen).not.toContain('7 of 10')
  // the switch is still there, although the button is not
  await page.getByLabel('is_member').check()
  await expect.poll(seen).toContain('7 of 10')
  await page.getByLabel('is_member').uncheck()
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, 0) })
  await page.locator('.bar').getByRole('button', { name: 'Code for the server' }).click()
  const code = page.getByRole('dialog').locator('pre')
  await expect(code).toContainText('openQuests')
  await expect(code).toContainText('is_member = false')
  await expect(page.getByRole('dialog')).toContainText('lead to 1 more')
})

test('in a free menu buttons are drawn, copied and deleted, and keep their words', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.getByRole('button', { name: 'Menu or form…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Free menu/ }).click()
  const names = () => page.evaluate(() => window.ws.currentScene.buttons.map((b: Any) => b.text.replace(/§./g, '').split('\n')[0]).join())
  const at = (word: string) => page.evaluate((w) => { const s = window.stage, b = s.items.find((i: Any) => i.kind === 'label' && s.boxOf(i.el).text?.includes(w)).box, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + b.w / 2) * s.zoom, r.y + s.pan.y + (b.y + b.h / 2) * s.zoom] as [number, number] }, word)
  await expect.poll(names).toBe('Play,Shop,Friends,Rewards,Settings')
  // one click takes the whole button
  await page.mouse.click(...(await at('Shop')))
  await expect.poll(() => page.evaluate(() => window.ws.selected[0].split('/').pop())).toBe('shop')
  await key(page, 'Control+d')
  await expect.poll(names).toBe('Play,Shop,Friends,Rewards,Settings,Shop')
  await key(page, 'Delete')
  await expect.poll(names).toBe('Play,Shop,Friends,Rewards,Settings')
  await page.mouse.click(...(await at('Shop')))
  await key(page, 'Delete')
  await expect.poll(names).toBe('Play,Friends,Rewards,Settings')
  await key(page, 'Control+z')
  await expect.poll(names).toBe('Play,Shop,Friends,Rewards,Settings')
  // drawn right across the window, it still belongs to the menu
  await page.evaluate(() => window.ws.select([]))
  await key(page, 'b')
  const [x, y] = await at('Play')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 120, y + 60, { steps: 5 })
  await page.mouse.up()
  await expect.poll(names).toBe('Play,Shop,Friends,Rewards,Settings,Button 6')
  await page.getByLabel('Button layout').selectOption('Text only')
  await expect.poll(() => page.evaluate(() => window.ws.pack.text('ui/menus.json').includes('menus.plain_face'))).toBe(true)
  await page.locator('.bar').getByRole('button', { name: 'Code for the server' }).click()
  await expect(page.getByRole('dialog').locator('pre')).toContainText('Button 6')
})

test('a blank pack has nothing in it, and its menus begin empty, one page after the other', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'This pack is empty' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => window.ws.pack.paths())).toEqual(['manifest.json', 'pack_icon.png'])
  await page.getByRole('button', { name: 'Blank menu' }).click()
  const scenes = () => page.evaluate(() => window.ws.scenes.map((s: Any) => [s.name, s.title, s.buttons.map((b: Any) => b.text).join()]))
  // only what was made, none of the examples that show what a server can send, and no pictures nobody asked for
  await expect.poll(scenes).toEqual([['Menu', 'ui:free:My menu', '']])
  expect(await page.evaluate(() => window.ws.pack.paths().filter((p: string) => p.includes('/icons/')))).toEqual([])
  // a button is drawn into the empty window
  await expect(page.getByText('Press Add for a button, a text or a picture.')).toBeVisible()
  await page.waitForFunction(() => window.stage?.screen?.root)
  await key(page, 'b')
  const [x, y] = await page.evaluate(() => { const s = window.stage, b = s.boxOf(s.screen.all.find((e: Any) => e.chain.some((p: Any) => p.body.$free === 'ui:free:'))), r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + 20) * s.zoom, r.y + s.pan.y + (b.y + 20) * s.zoom] as [number, number] })
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 120, y + 60, { steps: 5 })
  await page.mouse.up()
  await expect.poll(scenes).toEqual([['Menu', 'ui:free:My menu', 'Button 1']])
  // the next page, and the way to it
  await page.evaluate(() => window.ws.select([]))
  await page.getByRole('button', { name: 'Open Flow' }).click()
  await page.getByRole('button', { name: 'Add menu' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Blank menu/ }).click()
  await expect.poll(scenes).toEqual([['Menu', 'ui:free:My menu', 'Button 1'], ['Menu 2', 'ui:free2:My menu', '']])
  await expect(page.getByRole('region', { name: 'Flow' }).locator('canvas')).toHaveCount(2)
  await page.getByRole('button', { name: 'Button 1 opens' }).click()
  await page.getByRole('menuitem', { name: 'Menu 2' }).click()
  expect(await page.evaluate(() => window.ws.scenes[0].buttons[0].to)).toBe('Menu 2')
  // every step goes back, the example together with its menu, until the pack is empty again
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  await undo.click()
  await undo.click()
  expect(await scenes()).toEqual([['Menu', 'ui:free:My menu', 'Button 1']])
  await undo.click()
  await undo.click()
  await expect(page.getByRole('heading', { name: 'This pack is empty' })).toBeVisible()
  expect(await page.evaluate(() => window.ws.pack.paths().filter((p: string) => p.startsWith('ui/')))).toEqual([])
})

test('a copy of a free menu is a menu of its own, and one step back takes it away', async ({ page }) => {
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, ws.scenes.findIndex((s: Any) => s.name === 'Free menu')) })
  const all = () => page.evaluate(() => window.ws.scenes.map((s: Any) => [s.name, s.title.split(':')[1], s.buttons.length]).filter((s: Any) => s[0].startsWith('Free menu'))), was = await all(), before = await text(page)
  await page.locator('.example').click()
  await page.getByRole('button', { name: 'Copy this example' }).click()
  const mark = (await all())[1]![1]
  expect(await all()).toEqual([...was, ['Free menu copy', mark, 5]])
  expect(mark).not.toBe('free')
  await page.keyboard.press('Escape')
  // what is drawn into the copy is not in the first one
  await page.waitForFunction((m) => window.stage?.screen?.all.some((e: Any) => e.visible && e.chain.some((p: Any) => p.body.$free === `ui:${m}:`)), mark)
  await page.evaluate(() => window.ws.select([]))
  await key(page, 'b')
  const r = (await page.locator('.stage').boundingBox())!
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2)
  await expect.poll(all).toEqual([...was, ['Free menu copy', mark, 6]])
  await key(page, 'Control+z')
  await key(page, 'Control+z')
  await expect.poll(all).toEqual(was)
  expect(await text(page)).toBe(before)
})

test('pages are renamed, copied and deleted in the flow, and a button can make the next one', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.getByRole('button', { name: 'Menu or form…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Free menu/ }).click()
  const pages = () => page.evaluate(() => window.ws.scenes.map((s: Any) => `${s.name}|${s.title}|${s.buttons.filter((b: Any) => b.to).map((b: Any) => b.to)}`)), bodies = () => page.evaluate(() => Object.keys(window.ws.pack.json('ui/menus.json')).filter((k) => /free\d*_body$/.test(k)))
  await expect.poll(pages).toEqual(['Free menu|ui:free:My menu|'])
  // the title is what players read. The mark in front of it is the design, and cannot be deleted by mistake
  await page.locator('.example').click()
  const title = page.getByLabel('Title', { exact: true })
  await expect(title).toHaveValue('My menu')
  await title.fill('Lobby')
  await title.press('Enter')
  await expect.poll(pages).toEqual(['Free menu|ui:free:Lobby|'])
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.stage?.items.some((i: Any) => window.stage.boxOf(i.el).text === 'Shop'))
  await page.evaluate(() => { const s = window.stage; let e = s.items.find((i: Any) => s.boxOf(i.el).text === 'Shop').el; while (e.name !== 'shop') e = e.parent; window.ws.select([e.id]) })
  await page.getByLabel(/^On press/).selectOption({ label: 'New blank menu' })
  // the new page is open, and the button of the first one leads to it
  await expect.poll(pages).toEqual(['Free menu|ui:free:Lobby|Menu', 'Menu|ui:free2:My menu|'])
  expect(await page.evaluate(() => window.ws.currentScene.name)).toBe('Menu')
  await page.locator('[data-tour=flow]').click()
  const more = async (name: string, what: string) => { await page.getByRole('button', { name: `More for ${name}`, exact: true }).click(); await page.getByRole('menuitem', { name: what, exact: true }).click() }
  await more('Menu', 'Rename')
  await page.getByRole('dialog').getByLabel('Name').fill('Shop')
  await page.getByRole('dialog').getByRole('button', { name: 'Rename' }).click()
  await expect.poll(pages).toEqual(['Free menu|ui:free:Lobby|Shop', 'Shop|ui:free2:My menu|'])
  await more('Shop', 'Duplicate')
  await expect.poll(pages).toEqual(['Free menu|ui:free:Lobby|Shop', 'Shop|ui:free2:My menu|', 'Shop copy|ui:free3:My menu|'])
  expect(await bodies()).toHaveLength(3)
  // a page takes its design along, and no button leads to it any more
  await more('Shop', 'Delete')
  await expect.poll(pages).toEqual(['Free menu|ui:free:Lobby|', 'Shop copy|ui:free3:My menu|'])
  expect((await bodies()).sort()).toEqual(['free3_body', 'free_body'])
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect.poll(pages).toEqual(['Free menu|ui:free:Lobby|Shop', 'Shop|ui:free2:My menu|', 'Shop copy|ui:free3:My menu|'])
  expect(await bodies()).toHaveLength(3)
})

test('the preview shows the file that is opened, and comes back to the example from before', async ({ page }) => {
  const seen = () => page.evaluate(() => [window.ws.active, window.ws.currentScene.name, window.ws.currentScene.kind]), open = (path: string) => page.evaluate((p) => { const t = performance.now(); window.ws.open(p); return performance.now() - t }, path)
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, ws.scenes.findIndex((s: Any) => s.name === 'Shop')) })
  // a file that no example shows is there by itself, and the examples are not touched
  const count = await page.evaluate(() => window.ws.scenes.length)
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'JSON UI file' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await expect.poll(seen).toEqual(['ui/my_ui.json', 'One element', 'element'])
  expect(await page.evaluate(() => window.ws.scenes.length)).toBe(count + 1)
  await expect.poll(() => page.evaluate(() => window.stage.screen?.root?.chain.at(-1).file)).toBe('ui/my_ui.json')
  await expect(page.locator('.right')).toContainText('For a menu that your server opens, begin with a blank menu.')
  await open('ui/menus.json')
  expect(await seen()).toEqual(['ui/menus.json', 'Shop', 'form'])
  // the files that bring it into the game's own screen belong to it
  await open('ui/server_form.json')
  expect(await seen()).toEqual(['ui/server_form.json', 'Shop', 'form'])
  const slow = await open('ui/my_ui.json')
  expect(await seen()).toEqual(['ui/my_ui.json', 'One element', 'element'])
  // without looking through all of the examples
  expect(slow).toBeLessThan(400)
  await page.evaluate(() => window.ws.close())
  // in an empty pack nothing else is there
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'This pack is empty' })).toBeVisible()
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'JSON UI file' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click()
  await expect.poll(seen).toEqual(['ui/my_ui.json', 'One element', 'element'])
  expect(await page.evaluate(() => window.ws.scenes.length)).toBe(1)
  // a screen of the game brings its example along
  await page.evaluate(() => window.ws.pack.editText('ui/popup_dialog.json', 'x', '{ "namespace": "popup_dialog", "modal_dialog_popup": { "alpha": 1 } }'))
  await open('ui/popup_dialog.json')
  expect(await seen()).toEqual(['ui/popup_dialog.json', 'Two buttons', 'confirm'])
})

test('the window of a menu is one thing: it is clicked, moved and resized as a whole', async ({ page }) => {
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, ws.scenes.findIndex((s: Any) => s.name === 'Free menu')) })
  await page.waitForFunction(() => window.stage?.items.some((i: Any) => window.stage.boxOf(i.el).text === 'Shop'))
  const at = (name: string, x: number, y: number) => page.evaluate(([n, x, y]) => { const s = window.stage, b = s.boxOf(s.screen.all.find((e: Any) => e.name === n && s.reallyShown(e))), r = s.host.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + b.w * (x as number)) * s.zoom, r.y + s.pan.y + (b.y + b.h * (y as number)) * s.zoom] as [number, number] }, [name, x, y] as const)
  const box = (name: string) => page.evaluate((n) => { const s = window.stage, b = s.boxOf(s.screen.all.find((e: Any) => e.name === n && s.reallyShown(e))); return [b.x, b.y, b.w, b.h].map(Math.round) }, name), chosen = () => page.evaluate(() => window.ws.selected.map((s: string) => s.split('/').pop()))
  const drag = async ([x, y]: [number, number], dx: number, dy: number) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 6 }); await page.mouse.up() }
  // without a click before, a drag in its empty part draws a box around the buttons, and moves nothing
  const back = await box('back'), other = await page.evaluate((f) => JSON.stringify(window.ws.pack.json(f).window), FILE), [x0, y0] = await at('back', 0.01, 0.99), [x1, y1] = await at('settings', 1, 0)
  await drag([x0, y0], x1 + 6 - x0, y1 - 6 - y0)
  expect((await chosen()).sort()).toEqual(['rewards', 'settings'])
  expect(await box('back')).toEqual(back)
  // a button first, then the bar: still the whole window
  await page.mouse.click(...(await at('shop', 0.5, 0.5)))
  expect(await chosen()).toEqual(['shop'])
  await page.mouse.click(...(await at('bar', 0.6, 0.5)))
  expect(await chosen()).toEqual(['free'])
  const bar = await box('bar'), shop = await box('shop')
  await drag(await at('bar', 0.6, 0.5), 60, 40)
  const moved = await box('back'), by = [moved[0]! - back[0]!, moved[1]! - back[1]!]
  expect(by[0]).toBeGreaterThan(5)
  expect([await box('bar'), await box('shop')]).toEqual([[bar[0]! + by[0]!, bar[1]! + by[1]!, bar[2], bar[3]], [shop[0]! + by[0]!, shop[1]! + by[1]!, shop[2], shop[3]]])
  await drag(await at('back', 1, 1), 40, 30)
  expect((await box('bar'))[2]).toBeGreaterThan(bar[2]!)
  // the other menus have the same window, and nothing of it has changed
  expect(await page.evaluate((f) => JSON.stringify(window.ws.pack.json(f).window), FILE)).toBe(other)
  expect(await page.evaluate((f) => { const w = Object.values(window.ws.pack.json(f).menus_root.controls.find((c: Any) => Object.keys(c)[0]!.startsWith('free@')))[0] as Any; return [w.size, Array.isArray(w.$size)] }, FILE)).toEqual([undefined, true])
  await page.mouse.dblclick(...(await at('title', 0.5, 0.5)))
  await expect(page.getByLabel('Example: Title', { exact: true })).toBeFocused()
  // the window is the menu, so copying and deleting it means the page
  const pages = () => page.evaluate(() => window.ws.scenes.length), count = await pages(), bodies = () => page.evaluate((f) => Object.keys(window.ws.pack.json(f)).filter((k) => /^free.*_body$/.test(k)), FILE), had = await bodies(), press = async (k: string) => { await page.evaluate(() => { const s = window.stage; window.ws.select([s.screen.all.find((e: Any) => s.reallyShown(e) && e.chain.some((c: Any) => typeof c.body.$mark === 'string' && typeof c.body.$body === 'string')).id]) }); await key(page, k) }
  await press('Control+d')
  await expect.poll(pages).toBe(count + 1)
  expect(await bodies()).toHaveLength(had.length + 1)
  await page.waitForTimeout(300)
  await press('Delete')
  await expect.poll(pages).toBe(count)
  expect(await bodies()).toEqual(had)
})

test('a pack on the start page is renamed, copied and deleted, and a closed menu is found again', async ({ page }) => {
  // what is not saved yet goes along
  await page.evaluate(() => { const { ws } = window; ws.pack.editText('texts/en_US.lang', 'x', 'a=One\n'); ws.closeTab('ui/menus.json') })
  await page.getByRole('button', { name: 'Open your menus' }).click()
  expect(await page.evaluate(() => window.ws.active)).toBe('ui/menus.json')
  await page.keyboard.press('Control+k')
  await page.getByPlaceholder('Find anything').fill('Map vote')
  await page.getByRole('option', { name: /Map vote/ }).first().click()
  expect(await page.evaluate(() => window.ws.currentScene.name)).toBe('Map vote')
  const id = await page.evaluate(() => window.ws.pack.json('manifest.json').header.uuid), scenes = await page.evaluate(() => window.ws.scenes.length)
  await page.waitForTimeout(400)
  await page.evaluate(() => window.ws.close())
  const more = async (name: string, what: string) => { await page.getByRole('button', { name: `More for ${name}`, exact: true }).click(); await page.getByRole('menuitem', { name: what, exact: true }).click() }, names = () => page.locator('.recent strong').allTextContents()
  await more('My pack', 'Rename')
  await page.getByRole('dialog').getByLabel('Name').fill('Lobby')
  await page.getByRole('dialog').getByRole('button', { name: 'Rename' }).click()
  await expect.poll(names).toEqual(['Lobby'])
  await more('Lobby', 'Duplicate')
  await expect.poll(async () => (await names()).sort()).toEqual(['Lobby', 'Lobby copy'])
  await page.getByRole('button', { name: /^Lobby copy/ }).click()
  await expect.poll(() => page.evaluate(() => window.ws.pack?.json('manifest.json').header.name)).toBe('Lobby copy')
  expect(await page.evaluate(() => [window.ws.pack.text('texts/en_US.lang'), window.ws.scenes.length, window.ws.pack.unsaved.size])).toEqual(['a=One\n', scenes, 0])
  expect(await page.evaluate(() => window.ws.pack.json('manifest.json').header.uuid)).not.toBe(id)
  await page.evaluate(() => window.ws.close())
  // a right click does the same
  await page.locator('.recent > div').filter({ hasText: 'Lobby copy' }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete pack' }).click()
  await expect.poll(names).toEqual(['Lobby'])
  await page.getByRole('button', { name: /^Lobby/ }).click()
  await expect.poll(() => page.evaluate(() => [window.ws.pack?.json('manifest.json').header.name, window.ws.pack?.json('manifest.json').header.uuid, window.ws.pack?.text('texts/en_US.lang')])).toEqual(['Lobby', id, 'a=One\n'])
})

test('a new button gets a picture, and an empty pack has some to choose from', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await page.waitForFunction(() => window.stage?.screen?.root)
  await key(page, 'b')
  const r = (await page.locator('.stage').boundingBox())!
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2)
  await expect(page.locator('.sent')).toContainText('Picture')
  await page.locator('.sent').getByRole('button', { name: 'Choose picture' }).click()
  // every one that Sponge has can be loaded
  const all = page.getByRole('group', { name: 'Pictures of Sponge' }).locator('img')
  await expect(all).toHaveCount(readdirSync('public/kits', { recursive: true }).filter((f) => String(f).endsWith('.png')).length)
  await expect.poll(() => all.evaluateAll((i) => (i as HTMLImageElement[]).every((x) => x.complete && x.naturalWidth > 0))).toBe(true)
  await page.getByRole('group', { name: 'Pictures of Sponge' }).getByRole('button', { name: 'icons/crown' }).click()
  await expect.poll(() => page.evaluate(() => [window.ws.currentScene.buttons[0].picture, window.ws.pack.has('textures/ui/icons/crown.png')])).toEqual(['textures/ui/icons/crown', true])
  // and one from the computer
  await page.locator('.sent').getByRole('button', { name: 'Choose picture' }).first().click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'From your computer…' }).click()
  await (await chooser).setFiles('public/kits/chest.png')
  await expect.poll(() => page.evaluate(() => window.ws.currentScene.buttons[0].picture)).toBe('textures/ui/chest')
})

test('the file for a test in Minecraft has every menu that a script can open, and nothing else', async ({ page }) => {
  await page.evaluate(() => { const { ws } = window, [a] = ws.scenes; ws.setScenes([...ws.scenes.filter((s: Any) => ['Shop', 'Yes or no', 'Settings'].includes(s.name) || s.kind === 'chest'), { ...a, name: 'Alone', kind: 'element' }, { ...a, name: 'Joining', kind: 'loading' }], 0) })
  const names = await page.evaluate(() => window.ws.scenes.map((s: Any) => s.name)), file = page.waitForEvent('download')
  await page.locator('[data-tour=menu]').click()
  await page.getByRole('menuitem', { name: 'Test in Minecraft' }).click()
  await expect(page.getByRole('dialog')).toContainText('hold the compass and use it')
  await page.getByRole('button', { name: 'Save test file' }).click()
  const got = await file
  expect(got.suggestedFilename()).toBe('My-pack-test.mcaddon')
  const files = unzipSync(new Uint8Array(readFileSync(await got.path()))), main = strFromU8(files['script/scripts/main.js']!)
  for (const n of names) expect(main.includes(JSON.stringify(n)), n).toBe(!['Alone', 'Joining'].includes(n))
  expect(strFromU8(files['resources/ui/menus.json']!)).toBe(await text(page))
  // the pack that is open stays the same
  expect(await page.evaluate(() => window.ws.pack.json('manifest.json').header.name)).toBe('My pack')
})

test('files from the computer are dropped, pasted or imported', async ({ page }) => {
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, ws.scenes.findIndex((s: Any) => s.name === 'Free menu')) })
  await page.waitForFunction(() => window.stage?.items.length)
  /** What the browser does when files are let go over a place. */
  const drop = (where: string, files: [name: string, type: string][], how = 'drop', at = [0.5, 0.5]) => page.evaluate(async ({ where, files, how, at }) => {
    const c = Object.assign(document.createElement('canvas'), { width: 200, height: 50 }), data = new DataTransfer()
    const pen = c.getContext('2d')!
    for (const [name, type] of files) (pen.fillStyle = name === 'my_logo.png' ? 'red' : 'black', pen.fillRect(0, 0, 200, 50)), data.items.add(new File([type.startsWith('image/') ? await new Promise<Blob>((r) => c.toBlob((b) => r(b!), type)) : 'x'], name, { type }))
    const el = document.querySelector(where)!, r = el.getBoundingClientRect(), init = { bubbles: true, cancelable: true, clientX: r.x + r.width * at[0]!, clientY: r.y + r.height * at[1]! }
    const e = how === 'paste' ? new ClipboardEvent('paste', { ...init, clipboardData: data }) : new DragEvent(how, { ...init, dataTransfer: data })
    el.dispatchEvent(e)
    return e.defaultPrevented
  }, { where, files, how, at }), added = () => page.evaluate(() => window.ws.pack.paths().filter((p: string) => /logo|photo|sounds\/|image/.test(p)).sort())
  expect(await drop('.stage', [['My Logo!.png', 'image/png']], 'dragover')).toBe(true)
  await expect(page.getByText('Drop pictures and sounds here')).toBeVisible()
  // over the menu it is in the pack and in the menu, where it was let go
  expect(await drop('.stage', [['My Logo!.png', 'image/png']])).toBe(true)
  await expect(page.getByText('Drop pictures and sounds here')).toHaveCount(0)
  await expect.poll(added).toEqual(['textures/ui/my_logo.png'])
  const placed = () => page.evaluate(() => { const s = window.stage, el = s.find(window.ws.selected[0]), b = el && s.boxOf(el), r = s.host.getBoundingClientRect(); return b && [el.props.texture, Math.round(b.w), Math.round(b.h), Math.abs(s.pan.x + (b.x + b.w / 2) * s.zoom - r.width / 2) < 4] })
  await expect.poll(placed).toEqual(['textures/ui/my_logo', 67, 17, true])
  // another picture with the same name does not replace it, and a photo becomes a PNG
  expect(await drop('footer', [['my_logo.png', 'image/png'], ['Photo.JPG', 'image/jpeg'], ['Ding.ogg', 'audio/ogg']])).toBe(true)
  await expect.poll(added).toEqual(['sounds/sound_definitions.json', 'sounds/ui/ding.ogg', 'textures/ui/my_logo.png', 'textures/ui/my_logo_2.png', 'textures/ui/photo.png'])
  await expect(page.getByText('3 files are in the pack')).toBeVisible()
  expect(await page.evaluate(() => [...window.ws.pack.bytes('textures/ui/photo.png').slice(0, 4)])).toEqual([137, 80, 78, 71])
  // into the folder it is dropped on
  await drop('[data-folder="textures/ui/icons"]', [['photo.png', 'image/png']])
  await expect.poll(added).toContain('textures/ui/icons/photo.png')
  await page.evaluate(() => window.ws.select([]))
  await drop('.stage', [['image.png', 'image/png']], 'paste')
  await expect.poll(placed).toEqual(['textures/ui/image', 67, 17, true])
  await drop('footer', [['notes.docx', 'application/x']])
  await expect(page.getByText('Sponge takes pictures and sounds, such as .png and .ogg')).toBeVisible()
  // from the plus above the files
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'Import files…' }).click()
  await (await chooser).setFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(await page.evaluate(() => [...window.ws.pack.bytes('textures/ui/photo.png')])) })
  // it is there already, so nothing is added
  await expect(page.getByText('textures/ui/photo is in the pack')).toBeVisible()
  expect(await added()).not.toContain('textures/ui/photo_2.png')
})

test('a drawn picture asks at once which one it should be', async ({ page }) => {
  await page.evaluate(() => { const { ws } = window; ws.setScenes(ws.scenes, ws.scenes.findIndex((s: Any) => s.name === 'Free menu')) })
  await key(page, 'i')
  const r = (await page.locator('.stage').boundingBox())!
  await page.mouse.move(r.x + r.width / 2 - 40, r.y + r.height / 2 - 40)
  await page.mouse.down()
  await page.mouse.move(r.x + r.width / 2 + 40, r.y + r.height / 2 + 40, { steps: 4 })
  await page.mouse.up()
  await page.getByPlaceholder('Find picture').fill('crown')
  await page.getByRole('option', { name: /crown/ }).first().click()
  await expect.poll(() => page.evaluate(() => { const s = window.stage; return s.find(window.ws.selected[0])?.props.texture })).toBe('textures/ui/icons/crown')
})

test('a button drawn into a blank menu that looks like Minecraft has that look', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('sponge:general', JSON.stringify({ ...JSON.parse(localStorage.getItem('sponge:general') ?? '{}'), welcome: false, style: 'minecraft' })))
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.getByRole('button', { name: 'Blank menu' }).click()
  await page.waitForFunction(() => window.stage?.screen?.root)
  await key(page, 'b')
  const r = (await page.locator('.stage').boundingBox())!
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2)
  await expect.poll(() => page.evaluate(() => Object.keys(window.ws.pack.json('ui/menus.json').mc_free_body.controls[0] ?? {})[0])).toBe('button@menus.mc_free_button')
})

test('two fingers on a touchpad zoom the preview, whoever tells of them, and nothing else', async ({ page }) => {
  const zoom = () => page.evaluate(() => window.stage.zoom as number), r = (await page.locator('.stage').boundingBox())!, x = Math.round(r.x + r.width / 3), y = Math.round(r.y + r.height / 3)
  // the program for Linux tells it itself, because its web view says nothing
  const program = (by: number, x: number, y: number) => page.evaluate((detail) => void document.dispatchEvent(new CustomEvent('sponge:pinch', { detail })), [by, x, y])
  const point = () => page.evaluate(([x, y]) => { const s = window.stage, r = document.querySelector('.stage')!.getBoundingClientRect(); return [(x! - r.x - s.pan.x) / s.zoom, (y! - r.y - s.pan.y) / s.zoom] }, [x, y]), was = await zoom(), under = await point()
  for (let i = 0; i < 10; i++) await program(1.05, x, y)
  expect(await zoom()).toBeGreaterThan(was * 1.4)
  // what lies between the fingers stays there
  for (const [i, v] of (await point()).entries()) expect(v).toBeCloseTo(under[i]!, 1)
  for (let i = 0; i < 10; i++) await program(1 / 1.05, x, y)
  expect(await zoom()).toBeCloseTo(was, 3)
  // over the panel on the right there is nothing to zoom
  await program(1.5, r.x + r.width + 80, y)
  expect(await zoom()).toBeCloseTo(was, 3)
  // Safari has events of its own. It would make the page bigger too, but not where the preview has taken it
  const safari = (type: string, scale: number, x: number) => page.evaluate(([type, scale, x, y]) => { const e = Object.assign(new Event(type as string, { bubbles: true, cancelable: true }), { scale, clientX: x, clientY: y }); document.dispatchEvent(e); return e.defaultPrevented }, [type, scale, x, y] as const)
  expect([await safari('gesturestart', 1, x), await safari('gesturechange', 1.2, x), await safari('gesturechange', 1.5, x)]).toEqual([true, true, true])
  expect(await zoom()).toBeGreaterThan(was * 1.4)
  expect(await safari('gesturechange', 1.6, r.x + r.width + 80)).toBe(false)
})

test('Ctrl with plus, minus and 0 zooms the preview, a picture and the flow, and not the page', async ({ page }) => {
  const zoom = () => page.evaluate(() => window.stage.zoom as number), taken = (k: string) => page.evaluate((k) => { const e = new KeyboardEvent('keydown', { key: k, ctrlKey: true, bubbles: true, cancelable: true }); document.querySelector('.stage, .flow')!.dispatchEvent(e); return e.defaultPrevented }, k)
  const was = await zoom()
  expect([await taken('='), await taken('+')]).toEqual([true, true])
  expect(await zoom()).toBeCloseTo(was * 1.25 * 1.25, 3)
  expect(await taken('-')).toBe(true)
  expect(await zoom()).toBeCloseTo(was * 1.25, 3)
  // in the flow it is the flow, and the preview below it stays as it is
  await page.locator('[data-tour=flow]').click()
  const board = () => page.locator('.flow canvas').first().boundingBox().then((b) => b!.width), wide = await board(), held = await zoom()
  expect(await page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: '-', ctrlKey: true, bubbles: true, cancelable: true }); document.querySelector('.flow')!.dispatchEvent(e); return e.defaultPrevented })).toBe(true)
  await expect.poll(board).toBeCloseTo(wide * 0.8, 0)
  expect(await zoom()).toBe(held)
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await page.evaluate(() => window.ws.open('textures/ui/icons/crown.png'))
  const shown = () => page.getByTitle('Fit (Ctrl 0)').textContent().then((t) => parseInt(t!))
  await expect.poll(shown).toBeGreaterThan(100)
  const big = await shown()
  await taken('=')
  await expect.poll(shown).toBeGreaterThan(big)
  await taken('0')
  await expect.poll(shown).toBe(big)
})

test('a real chest: click a place, choose the item, see the code', async ({ page }) => {
  await page.goto('/app/')
  await starter(page, 'Shops and chests', 'Chest with real items')
  const seen = () => page.evaluate(() => { const s = window.stage, b = s.screen.builder; return s.items.filter((i: Any) => i.el.props.renderer === 'inventory_item_renderer').map((i: Any) => b.value(i.el, '#item_renderer_data')).filter(Boolean).join() })
  await expect.poll(seen).toBe('stone_sword,bread,iron_pickaxe,ender_pearl,arrow')
  const at = await page.evaluate(() => { const s = window.stage, b = s.items.find((i: Any) => i.el.props.renderer === 'inventory_item_renderer' && s.screen.builder.indexOf(i.el, 'container_items') === 11).box, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + 8) * s.zoom, r.y + s.pan.y + (b.y + 8) * s.zoom] as [number, number] })
  await page.mouse.click(...at)
  await expect(page.getByLabel('Item in place 11')).toHaveValue('bread')
  await page.getByLabel('Item in place 11').fill('apple')
  await page.getByLabel('How many').fill('5')
  await expect.poll(seen).toContain('stone_sword,apple')
  // an empty place, from the small picture of the chest
  await page.getByRole('button', { name: 'Place 0, empty' }).click()
  await page.getByLabel('Item in place 0').fill('diamond')
  await expect.poll(seen).toContain('diamond,stone_sword')
  // the window for phones is there, too
  await page.locator('.bar').getByRole('button', { name: 'View', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Screen size', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Phone, 2400 x 1080' }).click()
  await expect.poll(() => page.evaluate(() => window.stage.screen.all.some((e: Any) => e.id.includes('pocket') || e.id.includes('small_chest_panel/sponge/gate/window')))).toBe(true)
  await page.locator('.bar').getByRole('button', { name: 'Code for the server' }).click()
  await page.getByRole('dialog').getByLabel('Server software').selectOption('PowerNukkitX')
  await expect(page.getByRole('dialog').locator('pre')).toContainText('chest.setItem(11, Item.get("minecraft:apple", 0, 5))')
})

test('a pack is opened at its menus, and one without any at its first picture', async ({ page }) => {
  const opened = (files: string[]) => page.evaluate(async (names) => {
    const { ws } = window, bytes = new TextEncoder(), png = ws.pack.bytes('pack_icon.png')
    await ws.import('x', new Map([['manifest.json', ws.pack.bytes('manifest.json')], ...names.map((n: string): [string, Uint8Array] => [n, n.endsWith('.png') ? png : bytes.encode('{"namespace": "x"}')])]))
    return ws.active as string
  }, files)
  expect(await opened(['ui/chest_screen.json', 'ui/menus.json', 'ui/server_form.json'])).toBe('ui/menus.json')
  expect(await opened(['ui/chest_screen.json', 'ui/other.json'])).toBe('ui/other.json')
  expect(await opened(['ui/chest_screen.json'])).toBe('ui/chest_screen.json')
  expect(await opened(['textures/items/apple.png'])).toBe('textures/items/apple.png')
})

test('auto layout keeps elements apart, and dragging changes their order', async ({ page }) => {
  await page.evaluate((id) => {
    const { ws } = window, box = (x: number, y: number) => ({ type: 'image', texture: 'textures/ui/menus/bar', size: [40, 20], anchor_from: 'top_left', anchor_to: 'top_left', offset: [x, y], layer: 30 })
    const el = window.stage.find(id), part = el.chain.at(-1), json = ws.pack.json(part.file), body = part.path.reduce((v: Any, k: string | number) => v[k], json)
    body.controls = [...(body.controls ?? []), { one: box(10, 10) }, { two: box(10, 40) }, { three: box(10, 66) }]
    ws.apply('Test', new Map([[part.file, JSON.stringify(json, null, 2)]]))
  }, GRID)
  const find = (name: string) => page.evaluate((n) => { const { stage } = window, e = stage.screen.all.find((x: Any) => x.name === n), b = e && stage.boxOf(e); return b && [b.x, b.y, b.w, b.h] }, name)
  await expect.poll(() => find('three')).toBeTruthy()
  const [x, y] = await find('one')
  await page.evaluate(() => window.ws.select(['one', 'two', 'three'].map((n) => window.stage.screen.all.find((e: Any) => e.name === n).id)))
  await page.locator('.bar').getByRole('button', { name: 'Arrange', exact: true }).click()
  await page.getByRole('menuitem', { name: /^Auto layout/ }).click()
  await expect.poll(() => find('stack')).toEqual([x, y, 40, 72])
  for (const [name, value] of [['Gap', '4'], ['Padding', '5']] as const) { await page.getByLabel(name, { exact: true }).fill(value); await page.getByLabel(name, { exact: true }).press('Enter') }
  await expect.poll(() => find('stack')).toEqual([x, y, 50, 78])
  expect(await find('two')).toEqual([x + 5, y + 29, 40, 20])
  const spot = (at: number[]) => page.evaluate(([a, b]) => { const { stage } = window, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + stage.pan.x + a! * stage.zoom, r.y + stage.pan.y + b! * stage.zoom] as [number, number] }, at)
  const drag = async (from: number[], ...to: number[][]) => {
    await page.mouse.move(...(await spot(from)))
    await page.mouse.down()
    for (const t of to) await page.mouse.move(...(await spot(t)), { steps: 4 })
    await page.mouse.up()
  }
  // it is one thing: dragging moves all of it
  await page.evaluate(() => window.ws.select([]))
  await drag([x + 25, y + 15], [x + 55, y + 35])
  await expect.poll(() => find('stack')).toEqual([x + 30, y + 20, 50, 78])
  await key(page, 'Control+z')
  await expect.poll(() => find('stack')).toEqual([x, y, 50, 78])
  // a double click goes into it, and then the first one goes below the others
  await page.mouse.dblclick(...(await spot([x + 25, y + 15])))
  await expect.poll(() => page.evaluate(() => window.ws.selected[0].split('/').pop())).toBe('one')
  await drag([x + 25, y + 15], [x + 25, y + 40], [x + 25, y + 76])
  await expect.poll(async () => [await find('two'), await find('one')]).toEqual([[x + 5, y + 5, 40, 20], [x + 5, y + 53, 40, 20]])
  // out of it, to any place, and back in
  await drag([x + 25, y + 63], [x + 100, y + 80])
  await expect.poll(async () => [await find('one'), (await find('stack'))[3]]).toEqual([[x + 80, y + 70, 40, 20], 54])
  await drag([x + 100, y + 80], [x + 25, y + 6])
  await expect.poll(async () => [await find('one'), (await find('stack'))[3]]).toEqual([[x + 5, y + 5, 40, 20], 78])
  await key(page, 'Control+z')
  await key(page, 'Control+z')
  // one step back
  await key(page, 'Control+z')
  await expect.poll(() => find('one')).toEqual([x + 5, y + 5, 40, 20])
})

test('a group moves as one, opens with a double click, and can be taken apart', async ({ page }) => {
  await page.evaluate((id) => {
    const { ws } = window, box = (x: number, y: number) => ({ type: 'image', texture: 'textures/ui/menus/bar', size: [40, 20], anchor_from: 'top_left', anchor_to: 'top_left', offset: [x, y], layer: 30 })
    const el = window.stage.find(id), part = el.chain.at(-1), json = ws.pack.json(part.file), body = part.path.reduce((v: Any, k: string | number) => v[k], json)
    body.controls = [...(body.controls ?? []), { one: box(10, 10) }, { two: box(60, 40) }]
    ws.apply('Test', new Map([[part.file, JSON.stringify(json, null, 2)]]))
  }, GRID)
  const find = (name: string) => page.evaluate((n) => { const { stage } = window, e = stage.screen.all.find((x: Any) => x.name === n), b = e && stage.boxOf(e); return b && [b.x, b.y, b.w, b.h] }, name), chosen = () => page.evaluate(() => (window.ws.selected as string[]).map((s) => s.split('/').pop()))
  const spot = (at: number[]) => page.evaluate(([a, b]) => { const { stage } = window, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + stage.pan.x + a! * stage.zoom, r.y + stage.pan.y + b! * stage.zoom] as [number, number] }, at)
  await expect.poll(() => find('two')).toBeTruthy()
  const [x, y] = await find('one')
  await page.evaluate(() => window.ws.select(['one', 'two'].map((n) => window.stage.screen.all.find((e: Any) => e.name === n).id)))
  await key(page, 'Control+g')
  await expect.poll(() => find('group')).toEqual([x, y, 90, 50])
  await page.evaluate(() => window.ws.select([]))
  // pressing one of them takes both along
  await page.mouse.move(...(await spot([x + 20, y + 10])))
  await page.mouse.down()
  await page.mouse.move(...(await spot([x + 40, y + 25])), { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => [await find('one'), await find('two')]).toEqual([[x + 20, y + 15, 40, 20], [x + 70, y + 45, 40, 20]])
  expect(await chosen()).toEqual(['group'])
  await page.mouse.dblclick(...(await spot([x + 40, y + 25])))
  await expect.poll(chosen).toEqual(['one'])
  // in the group, what stands beside is picked at once, and Escape leads out again
  await page.mouse.click(...(await spot([x + 90, y + 55])))
  await expect.poll(chosen).toEqual(['two'])
  await key(page, 'Escape')
  await expect.poll(chosen).toEqual(['group'])
  await key(page, 'Control+Shift+g')
  await expect.poll(() => find('group')).toBeFalsy()
  expect((await chosen()).sort()).toEqual(['one', 'two'])
  expect(await find('two')).toEqual([x + 70, y + 45, 40, 20])
})

test('safe areas show what the game keeps for itself, and what lies under its buttons', async ({ page }) => {
  const view = async (...names: string[]) => {
    await page.locator('.bar').getByRole('button', { name: 'View', exact: true }).click()
    for (const name of names) await page.getByRole('menuitem', { name, exact: true }).click()
  }
  const at = (name: string) => page.evaluate((n) => { const { stage } = window, b = stage.boxOf(stage.screen.all.find((e: Any) => e.name === n)); return [Math.round(b.x), Math.round(b.y)] }, name)
  await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
  await page.locator('.library').getByRole('button', { name: 'Screens of the game' }).click()
  await page.locator('.library').getByRole('button', { name: 'Add quest tracker', exact: true }).last().click()
  await view('Screen size', 'Tablet, 2360 x 1640')
  // the game moves everything in on such a device, so it stands there with and without the drawing over it
  await expect.poll(() => at('quest1')).toEqual([21, 165])
  await view('Safe areas')
  await expect.poll(() => at('quest1')).toEqual([21, 165])
  await view('Screen size', 'All screen sizes')
  await expect(page.locator('.device').getByText('Something lies under')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.evaluate(() => { const { ws } = window; ws.pack.editText('ui/pieces.json', 'Typing', ws.pack.text('ui/pieces.json').replace(/-20\s*\]/, '60]')) })
  await expect.poll(() => at('quest1')).toEqual([21, 245])
  await view('Screen size', 'All screen sizes')
  await expect(page.getByRole('button', { name: /^Tablet/ })).toContainText('Something lies under the game’s buttons')
  await expect(page.getByRole('button', { name: /^Computer/ })).not.toContainText('Something lies under')
  await page.keyboard.press('Escape')
  await view()
  await expect(page.getByRole('menuitem', { name: 'Safe areas' })).toHaveAttribute('aria-checked', 'true')
  // kept for the next visit
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sponge:view')!).safe)).toBe(true)
})

test('in Try it, a button can open another menu and lead back', async ({ page }) => {
  await page.evaluate(() => window.ws.setScenes(window.ws.scenes, 0))
  const scene = () => page.evaluate(() => window.ws.currentScene.name as string)
  const press = async (n: number) => {
    const at = await page.evaluate((n) => {
      const { stage } = window, b = stage.screen.all.find((e: Any) => e.type === 'button' && stage.reallyShown(e) && stage.screen.builder.indexOf(e, 'form_buttons') === n), box = stage.boxOf(b), r = document.querySelector('.stage')!.getBoundingClientRect()
      return [r.x + stage.pan.x + (box.x + box.w / 2) * stage.zoom, r.y + stage.pan.y + (box.y + box.h / 2) * stage.zoom] as [number, number]
    }, n)
    await page.mouse.click(...at)
  }
  await page.getByRole('button', { name: 'Try it' }).click()
  await press(0)
  await expect.poll(scene).toBe('List with a text')
  await page.waitForTimeout(200)
  await press(4) // Back
  await expect.poll(scene).toBe('Choose a game')
  await page.waitForTimeout(200)
  await press(3) // leads nowhere, so it only says what the server would hear
  await expect(page.getByText(/button 3/)).toBeVisible()
  await press(5)
  await expect.poll(scene).toBe('Shop')
  // done trying: the menu one was working on is there again
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await expect.poll(scene).toBe('Choose a game')
  // a new name does not cut the way
  await page.evaluate(() => window.ws.setScenes(window.ws.scenes, window.ws.scenes.findIndex((s: Any) => s.name === 'Shop')))
  await page.locator('.bar').getByRole('button', { name: 'Shop' }).click()
  await page.getByLabel('Name of this example').fill('My shop')
  await page.getByLabel('Name of this example').press('Enter')
  expect(await page.evaluate(() => window.ws.scenes[0].buttons[5].to)).toBe('My shop')
})

test('an element can be saved as my own component and put into another pack', async ({ page }) => {
  await menu(page, 'Reuse', 'Save as component…')
  await page.getByLabel('Name', { exact: true }).last().fill('Golden bar')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved in “My components”')).toBeVisible()
  // a new, empty pack
  await page.evaluate(() => window.ws.close())
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.getByRole('heading', { name: 'This pack is empty' })).toBeVisible()
  await page.evaluate(() => {
    const { ws } = window
    ws.pack.editTexts('x', [['ui/own.json', '{\n  "namespace": "own",\n  "root": { "type": "panel", "controls": [] }\n}\n'], ['ui/_ui_defs.json', '{\n  "ui_defs": ["ui/own.json"]\n}\n']])
    ws.open('ui/own.json')
    ws.setScenes([{ ...ws.scenes[0], kind: 'element', element: 'own.root' }], 0)
  })
  await expect.poll(() => page.evaluate(() => window.stage?.screen?.root?.name)).toBe('root')
  await page.evaluate(() => window.ws.select([window.stage.screen.root.id]))
  await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'Add golden bar' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.pack.text('ui/own.json') as string)).toContain('textures/ui/menus/bar')
  expect(await page.evaluate(() => window.ws.pack.has('textures/ui/menus/bar.png'))).toBe(true)
  await page.keyboard.press('Control+z')
  expect(await page.evaluate(() => [window.ws.pack.has('textures/ui/menus/bar.png'), window.ws.pack.text('ui/own.json').includes('bar')])).toEqual([false, false])
})

test('forms are read from the code of a server', async ({ page }) => {
  await page.evaluate(() => window.ws.setScenes(window.ws.scenes, 0))
  const count = await page.evaluate(() => window.ws.scenes.length as number)
  await page.locator('.bar').getByRole('button', { name: /Choose a game/ }).click()
  await page.getByRole('button', { name: 'From server code…' }).click()
  const box = page.getByRole('dialog', { name: 'Examples from server code' })
  await box.getByLabel('Server code').fill('hello')
  await expect(box.getByText(/No form found/)).toBeVisible()
  await box.getByLabel('Server code').fill('new ActionFormData().title("ui:grid:Games").button("§lSky\\nwars", "textures/ui/icons/crown"); new SimpleForm("Bye", "text");')
  await expect(box.getByText('2 forms found: ui:grid:Games (1), Bye (0)')).toBeVisible()
  await box.getByRole('button', { name: 'Add as examples' }).click()
  await expect(box).toHaveCount(0)
  expect(await page.evaluate(() => { const { ws } = window; return [ws.scenes.length, ws.currentScene.name, ws.currentScene.buttons] })).toEqual([count + 2, 'Games', [{ text: '§lSky\nwars', picture: 'textures/ui/icons/crown' }]])
})

test('a sound is added, set on a button and heard in Try it', async ({ page }) => {
  // a short beep as a WAV file
  const n = 800, wav = Buffer.alloc(44 + n)
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40)
  for (let i = 0; i < n; i++) wav[44 + i] = i % 16 < 8 ? 200 : 60
  await page.evaluate(() => {
    const played: string[] = []
    Object.assign(window, { played })
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { played.push(`${this.src.slice(0, 4)} ${this.volume} ${this.playbackRate}`); return Promise.resolve() }
  })
  const played = () => page.evaluate(() => (window as any).played as string[])
  await page.evaluate((id) => window.ws.select([id]), `${GRID}/close`)
  await page.getByRole('button', { name: 'Choose a sound' }).click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Add a sound file…' }).click()])
  await chooser.setFiles({ name: 'My beep.wav', mimeType: 'audio/wav', buffer: wav })
  await expect(page.getByLabel('sound_name', { exact: true })).toHaveValue('ui.my_beep')
  await expect.poll(played).toEqual(['blob 1 1'])
  expect(await text(page)).toContain('"sound_name": "ui.my_beep"')
  // the game's own cannot be heard here, and that is said
  await page.getByLabel('sound_name', { exact: true }).fill('random.click')
  await page.getByLabel('sound_name', { exact: true }).press('Enter')
  await page.getByRole('button', { name: 'Listen' }).click()
  await expect(page.getByText('random.click can only be heard in the game')).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect(page.getByLabel('sound_name', { exact: true })).toHaveValue('ui.my_beep')
  await page.getByRole('button', { name: 'Try it' }).click()
  const at = await page.evaluate((id) => { const { stage } = window, b = stage.boxOf(stage.find(id)), r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + stage.pan.x + (b.x + b.w / 2) * stage.zoom, r.y + stage.pan.y + (b.y + b.h / 2) * stage.zoom] as [number, number] }, `${GRID}/close`)
  await page.mouse.click(...at)
  await expect.poll(async () => (await played()).length).toBe(2)
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.ws.open('sounds/ui/my_beep.wav'))
  await expect(page.getByText('The game knows it as ui.my_beep')).toBeVisible()
})

test('groups in a menu open beside it, by mouse and by keys', async ({ page }) => {
  await page.locator('.bar').getByRole('button', { name: 'More' }).click()
  const group = page.getByRole('menuitem', { name: 'Save as picture' }), inner = page.getByRole('menuitem', { name: 'Menu only' })
  await group.hover()
  await expect(inner).toBeVisible()
  // beside it, not over it
  const [a, b] = [(await group.boundingBox())!, (await inner.boundingBox())!]
  expect(b.x >= a.x + a.width || b.x + b.width <= a.x).toBe(true)
  await page.getByRole('menuitem', { name: 'Copy picture' }).hover()
  await expect(inner).toHaveCount(0)
  await group.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('menuitem', { name: 'Whole screen' })).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(inner).toHaveCount(0)
  await expect(group).toBeFocused()
  // Escape closes one after the other
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Escape')
  await expect(group).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(group).toHaveCount(0)
})

test('pieces are found, clicked or dragged into the menu, and work in Try it', async ({ page }) => {
  const before = await text(page), open = () => page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click(), tile = (name: string) => page.locator('.library').getByRole('button', { name, exact: true })
  const at = (id: string) => page.evaluate((id) => { const { stage } = window, b = stage.boxOf(stage.find(id)), r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + stage.pan.x + (b.x + b.w / 2) * stage.zoom, r.y + stage.pan.y + (b.y + b.h / 2) * stage.zoom] as [number, number] }, id)
  await page.evaluate(() => window.ws.select([]))
  await open()
  await expect(page.locator('.library .shot img')).toHaveCount(37)
  // by a word that is not in its name
  await page.getByPlaceholder('Search components').fill('toggle pages')
  await expect(page.locator('.library .tile')).toHaveCount(1)
  // dropped on a button that nine places share: it goes beside them and not into it, so there is one and not nine
  const from = (await tile('Add tabs').boundingBox())!, middle = await at(`${GRID}/body/content/rows/row1`)
  await page.mouse.move(from.x + 20, from.y + 20)
  await page.mouse.down()
  await page.mouse.move(...middle, { steps: 6 })
  await expect(page.locator('.shot.carried')).toBeVisible()
  await page.mouse.up()
  await expect(page.locator('.shot.carried')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.ws.selected)).toEqual([`${GRID}/body/content/tabs1`])
  expect(await page.evaluate(() => window.stage.screen.all.filter((e: Any) => e.name === 'tabs1').length)).toBe(1)
  // the second page comes with a click, and stays there for editing
  const page1 = () => page.evaluate((g) => window.stage.find(`${g}/body/content/tabs1/pages/page1`).visible as boolean, GRID)
  expect(await page1()).toBe(false)
  await page.getByRole('button', { name: 'Try it' }).click()
  await page.mouse.click(...(await at(`${GRID}/body/content/tabs1/bar/tabs1_1`)))
  await expect.poll(page1).toBe(true)
  await page.keyboard.press('Escape')
  await expect.poll(page1).toBe(true)
  // nothing is wrong with it, and one undo takes everything away again
  await expect(page.locator('footer')).toContainText('No mistakes found')
  await key(page, 'Control+z')
  await expect.poll(() => text(page)).toBe(before)
  expect(await page.evaluate(() => window.ws.pack.has('ui/pieces.json') as boolean)).toBe(false)
  // the last used one comes first
  await open()
  await expect(page.locator('.library section').first()).toContainText('Tabs')
  // Escape while dragging adds nothing
  const again = (await page.locator('.library .tile button').first().boundingBox())!
  await page.mouse.move(again.x + 20, again.y + 20)
  await page.mouse.down()
  await page.mouse.move(...middle, { steps: 4 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await text(page)).toBe(before)
})

test('texts, tabs and the fill of a piece are changed in one place', async ({ page }) => {
  const add = async (name: string) => {
    await page.evaluate((g) => window.ws.select([`${g}/body/content`]), GRID)
    await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
    await page.locator('.library').getByRole('button', { name, exact: true }).last().click()
  }
  const type = async (label: string, value: string) => { await page.getByLabel(label, { exact: true }).fill(value); await page.getByLabel(label, { exact: true }).press('Enter') }
  await add('Add text button')
  // once for the person, three times in the file: normal, under the mouse, pressed
  await type('Text: Button', 'Play now')
  await expect.poll(async () => (await text(page)).match(/Play now/g)?.length).toBe(3)
  await add('Add tabs')
  await type('Text: First', 'Shop')
  await page.getByRole('button', { name: 'Add a tab' }).click()
  await expect(page.getByLabel('Text: Tab 3', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => { const { stage, ws } = window, id = ws.selected[0] as string; return stage.find(`${id}/bar`).children.map((t: Any) => Math.round(stage.boxOf(t).w)) })).toEqual([60, 60, 60])
  await key(page, 'Control+z')
  await expect(page.getByLabel('Text: Tab 3', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Text: Shop', { exact: true })).toBeVisible()
  await add('Add progress bar')
  await page.getByLabel('Fill level').fill('0.25')
  await expect.poll(async () => /"clip_ratio": ([\d.]+)/.exec(await text(page))?.[1]).toBe('0.75')
  await expect(page.locator('footer')).toContainText('No mistakes found')
})

test('menus can look like the game, and a picture of the game becomes my own', async ({ page, context }) => {
  // a picture of ours stands in for the game's, which are not in this project
  const red = await page.evaluate(() => { const c = document.createElement('canvas'); [c.width, c.height] = [4, 4]; const p = c.getContext('2d')!; p.fillStyle = '#f00'; p.fillRect(0, 0, 4, 4); return c.toDataURL().split(',')[1]! })
  await context.route('https://raw.githubusercontent.com/**', (r) => /button_borderless_light\.png$/.test(r.request().url()) ? r.fulfill({ body: Buffer.from(red, 'base64'), headers: { 'access-control-allow-origin': '*' } }) : /button_borderless_light\.json$/.test(r.request().url()) ? r.fulfill({ body: '{ "nineslice_size": 1, "base_size": [4, 4] }', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }))
  await page.evaluate(() => window.ws.close())
  // cards bring frames of their own, so this is a pack without them
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack' }).click()
  await page.getByRole('button', { name: 'Menu or form…' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Like Minecraft', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Item shop/ }).click()
  await expect(page.locator('.tree').nth(1)).toContainText('menus_factory')
  // made of the game's pictures by their name, none is copied
  const before = await text(page), pictures = () => page.evaluate(() => window.ws.pack.paths().filter((p: string) => p.startsWith('textures/ui/') && !/\/(icons|art)\//.test(p)) as string[])
  expect(before).toContain('textures/ui/dialog_background_hollow_3')
  expect(before).not.toContain('textures/ui/menus/')
  expect(await pictures()).toEqual([])
  await expect(page.locator('footer')).toContainText('No mistakes found')
  // the choice is kept for the pieces
  await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.locator('.library').getByRole('button', { name: 'Like Minecraft', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const { ws, stage } = window
    ws.game = { state: 'on', done: 1, all: 1 }
    ws.textures.clear()
    ws.changed()
    ws.select([stage.screen.all.find((e: Any) => e.props.texture === 'textures/ui/button_borderless_light').id])
  })
  await key(page, 'Enter')
  const box = page.getByRole('dialog', { name: 'Draw your own button_borderless_light?' })
  await expect(box.getByRole('button', { name: 'Only in my menus' })).toHaveAttribute('aria-pressed', 'true')
  await expect(box.getByRole('button', { name: 'The game’s picture' })).toHaveAttribute('aria-pressed', 'true')
  await box.getByRole('button', { name: 'Create picture' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.active)).toBe('textures/ui/my/button_borderless_light.png')
  expect(await pictures()).toEqual(['textures/ui/my/button_borderless_light.json', 'textures/ui/my/button_borderless_light.png'])
  expect(await page.evaluate(() => { const b = window.ws.pack.bitmap('textures/ui/my/button_borderless_light.png'); return [b.width, b.px[5].toString(16).replace(/^ff0.0.f.$/, 'red')] })).toEqual([4, 'red']) // Brave changes colors by 1
  // the menus use the copy now, and nothing else of the game is touched
  expect(await text(page)).toBe(before.replaceAll('"textures/ui/button_borderless_light"', '"textures/ui/my/button_borderless_light"'))
  await page.evaluate(() => window.ws.pack.undo())
  expect([await text(page), await pictures()]).toEqual([before, []])
})

test('the hand moves the view and touches nothing', async ({ page }) => {
  const before = await text(page), box = (await page.locator('.stage').boundingBox())!, middle = [box.x + box.width / 2, box.y + box.height / 2] as const
  const state = () => page.evaluate(() => ({ pan: { ...window.stage.pan }, selected: window.ws.selected as string[] }))
  await key(page, 'h')
  const hand = page.getByRole('button', { name: 'Hand tool' })
  await expect(hand).toHaveAttribute('aria-pressed', 'true')
  const start = await state()
  // right on a button of the menu, which would otherwise be selected and dragged
  await page.mouse.move(...middle)
  await expect(page.locator('.stage')).toHaveCSS('cursor', 'grab')
  await page.mouse.down()
  await page.mouse.move(middle[0] + 60, middle[1] + 35, { steps: 5 })
  await page.mouse.up()
  const after = await state()
  expect([after.pan.x - start.pan.x, after.pan.y - start.pan.y]).toEqual([60, 35])
  // no click, double click or right click reaches an element
  await page.mouse.click(...middle)
  await page.mouse.dblclick(...middle)
  await page.mouse.click(...middle, { button: 'right' })
  expect((await state()).selected).toEqual(start.selected)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await text(page)).toBe(before)
  // back with V, or by beginning to try the menu
  await key(page, 'v')
  await expect(hand).toHaveAttribute('aria-pressed', 'false')
  await page.mouse.click(...middle)
  await expect.poll(async () => (await state()).selected).not.toEqual(start.selected)
  await key(page, 'h')
  await page.getByRole('button', { name: 'Try it' }).click()
  await expect(hand).toHaveAttribute('aria-pressed', 'false')
})

test('pieces for the screen keep their value, come with an example and the code that sends it', async ({ page }) => {
  const add = async (name: string) => {
    await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
    await page.locator('.library').getByRole('button', { name: 'Screens of the game' }).click()
    await page.locator('.library').getByRole('button', { name, exact: true }).last().click()
  }
  const seen = (name: string) => page.evaluate((n) => { const { stage } = window, e = stage.screen.all.find((e: Any) => e.name === n), t = e?.children.find((c: Any) => c.type === 'label'); return t && (stage.boxOf(t)?.lines ?? []).map((l: Any) => l.glyphs.map((g: Any) => g.char).join('')).join() }, name)
  await add('Add persistent value')
  await expect(page.getByText('Titles that begin with coins: show it now')).toBeVisible()
  expect(await page.evaluate(() => [window.ws.active, window.ws.currentScene.kind, window.ws.currentScene.title])).toEqual(['ui/hud_screen.json', 'hud', 'coins:§e120 coins'])
  await expect.poll(() => seen('value1')).toBe('120 coins')
  // selected, so that it can be moved at once
  await expect.poll(() => page.evaluate(() => window.ws.selected.at(-1)?.split('/').pop())).toBe('value1')
  // a message comes later, and the coins are still there
  await add('Add top notification')
  await expect.poll(() => page.evaluate(() => window.ws.currentScene.title)).toBe('note:§aQuest done')
  await expect.poll(() => seen('value1')).toBe('120 coins')
  await expect.poll(() => seen('message2')).toBe('Quest done')
  await expect(page.locator('footer')).toContainText('No mistakes found')
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await page.getByLabel('Server software').selectOption('js')
  await expect(page.locator('.log')).toContainText("setTitle('note:§aQuest done'")
})

test('the rows of a form with fields can be changed, and the code follows them', async ({ page }) => {
  await page.goto('/app/')
  await starter(page, 'Questions and fields', 'Form with fields')
  await page.locator('.example').click()
  const rows = () => page.evaluate(() => window.ws.currentScene.inputs.map((r: Any) => [r.kind, r.text, r.value, r.options?.join()].join('|')))
  const drawn = () => page.evaluate(() => window.stage.screen.all.filter((e: Any) => e.type === 'label').flatMap((e: Any) => window.stage.boxOf(e)?.lines?.map((l: Any) => l.glyphs.map((g: Any) => g.char).join('')) ?? []).join('|'))
  await page.getByRole('button', { name: 'Add row' }).click()
  await page.getByRole('menuitem', { name: 'List', exact: true }).click()
  await page.getByLabel('Text of row 6', { exact: true }).fill('Arena')
  await page.getByLabel('Options of row 6, one per line').fill('Desert\nForest\n\nForest')
  await page.getByLabel('Options of row 6, one per line').blur()
  await page.getByLabel('Chosen at the start in row 6').selectOption('Forest')
  expect((await rows()).at(-1)).toBe('dropdown|Arena|Forest|Desert,Forest')
  // the first row goes away, and the new one moves up
  await page.getByRole('button', { name: 'Remove row 0' }).click()
  await page.getByRole('button', { name: 'Move row 5 up' }).click()
  expect((await rows())[4]).toBe('dropdown|Arena|Forest|Desert,Forest')
  // a slider cannot end before it begins
  await page.getByLabel('Row 3 to', { exact: true }).fill('0')
  await page.getByLabel('Row 3 to', { exact: true }).press('Enter')
  expect((await rows())[3]).toBe('slider|Players in a team|4|1,8')
  await page.getByLabel('Kind of row 3').selectOption('step_slider')
  expect((await rows())[3]).toBe('step_slider|Players in a team|A|A,B,C')
  // looking at another kind keeps the rows
  await page.getByLabel('Example type').selectOption('form')
  await page.getByLabel('Example type').selectOption('input')
  expect(await rows()).toHaveLength(6)
  await expect.poll(drawn).toContain('Arena')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await page.getByLabel('Server software').selectOption('php')
  await expect(page.locator('.log')).toContainText('["type" => "dropdown", "text" => "Arena", "options" => ["Desert", "Forest"], "default" => 1]')
})

test('the progress of a quest is set in the example and hidden in its text', async ({ page }) => {
  await page.goto('/app/')
  await starter(page, 'Lists', 'Quests')
  await page.locator('.example').click()
  const first = () => page.evaluate(() => window.ws.currentScene.buttons[0].text as string)
  await expect(page.getByLabel('Text of button 0', { exact: true })).toHaveValue(/^§lWin 3 matches/)
  await page.getByLabel('Progress of button 0').fill('25')
  expect(await first()).toMatch(/^§0§2§5§r§lWin/)
  await expect.poll(() => page.evaluate(() => { const s = window.stage.screen; return s.builder.value(s.all.find((e: Any) => e.name === 'fill'), '#clip_ratio') })).toBeCloseTo(0.75)
  await page.getByLabel('Bar', { exact: true }).first().uncheck()
  expect(await first()).toMatch(/^§lWin/)
  // the pictures of an example come with it, and no others
  expect(await page.evaluate(() => window.ws.pack.paths().filter((p: string) => /ui\/(icons|art)\//.test(p)).sort())).toEqual(expect.arrayContaining(['archer', 'bedwars', 'profile', 'sumo'].map((n) => `textures/ui/icons/${n}.png`)))
})

test('the wiki opens in a window beside the work, moves and closes', async ({ page, context }) => {
  await page.goto('/app/')
  await starter(page, 'Lists', 'Quests')
  await expect(page.locator('.tabs')).toContainText('menus.json')
  await page.getByRole('button', { name: 'Learn', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Server software' }).click()
  await page.getByRole('menuitem', { name: 'What your server can send' }).click()
  const box = page.getByRole('dialog', { name: 'Learn' }), inside = page.frameLocator('.wiki iframe')
  await expect(inside.getByRole('heading', { level: 1, name: 'What your server can send' })).toBeVisible()
  // only the page: the editor around it is there already
  await expect(inside.getByText('Open editor')).toBeHidden()
  // the work goes on: something can be selected and changed while it is open
  await page.evaluate(() => window.ws.select([window.stage.screen.all.find((e: Any) => e.name === 'quests').id]))
  await expect(page.locator('.right')).toContainText('menus.window')
  const from = (await box.boundingBox())!
  await page.mouse.move(from.x + 60, from.y + 14)
  await page.mouse.down()
  await page.mouse.move(from.x - 240, from.y + 74, { steps: 6 })
  await page.mouse.up()
  const to = (await box.boundingBox())!
  expect([Math.round(to.x - from.x), Math.round(to.y - from.y)]).toEqual([-300, 60])
  // another page in the same window, chosen in it
  await inside.getByRole('button', { name: 'Topics' }).click()
  await inside.locator('summary', { hasText: 'JSON UI' }).click()
  await inside.getByRole('link', { name: 'Calculating' }).first().click()
  await expect(inside.getByRole('heading', { level: 1, name: 'Calculating' })).toBeVisible()
  const [tab] = await Promise.all([context.waitForEvent('page'), box.getByRole('button', { name: 'Open in a new tab' }).click()])
  expect(tab.url()).toContain('/wiki/#calculating')
  await tab.close()
  await box.getByRole('button', { name: 'Close Learn' }).click()
  await expect(box).toHaveCount(0)
  expect(await page.evaluate(() => window.ws.active)).toBe('ui/menus.json')
})

test('packs stand in rows of three, and the whole card lights up', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 900 })
  for (let i = 0; i < 4; i++) {
    await page.goto('/app/')
    await page.getByRole('button', { name: 'New pack' }).click()
    await page.getByRole('button', { name: 'Create pack', exact: true }).click()
    await expect(page.locator('.tree').first()).toContainText('manifest.json')
  }
  await page.goto('/app/')
  const cards = page.locator('.recent > div'), at = async (i: number) => (await cards.nth(i).boundingBox())!
  await expect(cards).toHaveCount(5)
  const [a, b, c, d] = [await at(0), await at(1), await at(2), await at(3)]
  expect([b.y - a.y, c.y - a.y, d.x - a.x]).toEqual([0, 0, 0])
  expect(d.y).toBeGreaterThan(a.y + a.height)
  const color = (what: string) => cards.first().locator(what).evaluate((e) => getComputedStyle(e).backgroundColor), whole = () => cards.first().evaluate((e) => getComputedStyle(e).backgroundColor), quiet = await whole()
  await cards.first().locator('.item').hover()
  await expect.poll(whole).not.toBe(quiet)
  expect(await color('.item')).toBe('rgba(0, 0, 0, 0)')
  // the sign for more has its own, and the card stays quiet
  await cards.first().getByRole('button', { name: /^More for/ }).hover()
  await expect.poll(whole).toBe(quiet)
  expect(await color('.tool')).not.toBe('rgba(0, 0, 0, 0)')
})

test('only the right side of the start screen scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 760 })
  await page.goto('/app/')
  await expect(page.locator('.kits .card')).toHaveCount(9)
  const top = (name: string | RegExp) => page.getByText(name).first().boundingBox().then((b) => Math.round(b!.y)), before = [await top('Sponge'), await top('New pack'), await top('qwrtsdev')], card = await top('Shops and chests')
  expect(before[2]).toBeLessThan(760)
  await page.mouse.move(700, 500)
  await page.mouse.wheel(0, 200)
  await expect.poll(() => top('Shops and chests')).toBeLessThan(card - 100)
  expect([await top('Sponge'), await top('New pack'), await top('qwrtsdev')]).toEqual(before)
  expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0)
  // the last card can be reached
  await page.mouse.wheel(0, 9999)
  await expect.poll(async () => (await top('Screen texts')) < 740).toBe(true)
  // on a phone it is one page
  await page.setViewportSize({ width: 390, height: 800 })
  await page.mouse.wheel(0, 500)
  await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(100)
})

test('a question with two buttons has its own window, answers and code', async ({ page }) => {
  await page.goto('/app/')
  await starter(page, 'Questions and fields', 'Yes or no')
  const drawn = () => page.evaluate(() => window.stage.screen.all.filter((e: Any) => e.type === 'label' && window.stage.boxOf(e)).map((e: Any) => window.stage.boxOf(e).text ?? '').join('|'))
  await expect.poll(drawn).toContain('Delete this home?')
  await page.locator('.example').click()
  // two buttons, no more and no less, and no pictures
  await expect(page.getByLabel(/^Text of button/)).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^(Add button|Remove button)/ })).toHaveCount(0)
  await page.getByLabel('Text of button 1', { exact: true }).fill('Not now')
  await page.getByLabel('Text of button 1', { exact: true }).press('Enter')
  await expect.poll(drawn).toContain('Not now')
  // a menu becomes a question and gets the answers it lacks
  await page.evaluate(() => { const { ws } = window; ws.setScenes([...ws.scenes, { ...ws.scenes[0], name: 'Plain', title: 'Menu', buttons: [] }], ws.scenes.length) })
  await page.getByLabel('Example type').selectOption('confirm')
  expect(await page.evaluate(() => window.ws.currentScene.buttons.map((b: Any) => b.text))).toEqual(['Yes', 'No'])
  // without the mark it is the window of the game
  await expect.poll(() => page.evaluate(() => window.stage.screen.all.filter((e: Any) => /^(modal_bg_buttons|confirm)$/.test(e.name)).map((e: Any) => `${e.name} ${e.visible}`))).toEqual(['modal_bg_buttons true', 'confirm false'])
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await page.getByLabel('Server software').selectOption('js')
  await expect(page.locator('.log')).toContainText("form.button1('Yes').button2('No')")
})

test('scoreboard, boss bar, chat and toasts are in the preview and get a design', async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('Screen texts').first().click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.waitForFunction(() => window.stage?.screen)
  const drawn = () => page.evaluate(() => window.stage.screen.all.filter((e: Any) => e.type === 'label' && window.stage.boxOf(e)).map((e: Any) => window.stage.boxOf(e).text ?? '').join('|'))
  await expect.poll(drawn).toContain('Round 2 of 3')
  await page.locator('.example').click()
  await page.getByLabel('Chat', { exact: true }).fill('First\nSecond')
  await page.getByLabel('Chat', { exact: true }).blur()
  await page.getByLabel('How full the boss bar is').fill('25')
  await page.getByLabel('Color of the boss bar').selectOption('Blue')
  await expect.poll(drawn).toContain('First|Second')
  expect(await page.evaluate(() => window.ws.currentScene.boss)).toEqual({ text: 'Round 2 of 3', fill: 25, color: '#00b7ec' })
  // without a text there is no bar, and nothing to set
  await page.getByLabel('Boss bar', { exact: true }).fill('')
  await page.getByLabel('Boss bar', { exact: true }).blur()
  await expect(page.getByLabel('How full the boss bar is')).toHaveCount(0)
  await page.keyboard.press('Escape')
  // another look is one step, and the example that shows it comes up
  const before = await page.evaluate(() => window.ws.pack.history.done), look = async (name: string) => {
    await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
    await page.locator('.library').getByRole('button', { name, exact: true }).click()
  }
  await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
  await page.locator('.library').getByRole('button', { name: 'Like Minecraft', exact: true }).click()
  await page.keyboard.press('Escape')
  await look('Add toast')
  expect(await page.evaluate(() => [window.ws.active, window.ws.currentScene.kind, window.ws.pack.history.done])).toEqual(['ui/toast_screen.json', 'toast', before + 1])
  await expect.poll(drawn).toBe('Quest done|You get 50 coins')
  await look('Add boss bar')
  expect(await page.evaluate(() => [window.ws.active, window.ws.currentScene.kind, window.ws.currentScene.boss.text])).toEqual(['ui/hud_screen.json', 'hud', 'Round 2 of 3'])
  // the code sends all of it
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await page.getByLabel('Server software').selectOption('java')
  for (const part of ['player.sendTitle("§aVICTORY"', 'player.sendActionBar(', 'new Scoreboard("side"', 'BossBarColor.RED']) await expect(page.locator('.log')).toContainText(part)
})

test('headings, texts and lines can stand between the buttons of a list', async ({ page }) => {
  await page.goto('/app/')
  await page.getByText('List with a text').first().click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  await page.locator('.example').click()
  for (const kind of ['Heading', 'Line']) {
    await page.getByRole('button', { name: 'Add button or heading' }).click()
    await page.getByRole('menuitem', { name: kind, exact: true }).click()
  }
  await page.getByLabel('Heading 5', { exact: true }).fill('Your matches')
  await page.getByLabel('Heading 5', { exact: true }).press('Enter')
  for (const at of [5, 4, 3, 2, 1]) await page.getByRole('button', { name: `Move row ${at} up` }).click()
  expect(await page.evaluate(() => window.ws.currentScene.buttons.map((b: Any) => b.kind ?? b.text.split('\n')[0]))).toEqual(['header', 'Solo', 'Duo', 'Team', 'My numbers', 'Back', 'divider'])
  // the first button keeps the number 0, because servers do not count the heading
  await expect(page.getByLabel('Text of button 0', { exact: true })).toHaveValue(/^Solo/)
  await expect.poll(() => page.evaluate(() => window.stage.screen.all.filter((e: Any) => e.type === 'label').flatMap((e: Any) => window.stage.boxOf(e)?.lines?.map((l: Any) => l.glyphs.map((g: Any) => g.char).join('')) ?? []))).toContain('matches')
  // a layout with fixed places has no room for them
  await page.getByLabel('Title', { exact: true }).fill('ui:question:Sure?')
  await page.getByLabel('Title', { exact: true }).press('Enter')
  await expect(page.getByRole('button', { name: 'Add button', exact: true })).toBeVisible()
})

test('pictures and characters of the game can be chosen, and nothing of Mojang loads without a yes', async ({ page }) => {
  const asked: string[] = []
  await page.route('**/raw.githubusercontent.com/**', (r) => (asked.push(r.request().url()), r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } })))
  const icon = page.locator('.right').getByRole('button', { name: 'Choose picture' }).first()
  await icon.click()
  await page.getByRole('button', { name: 'Minecraft', exact: true }).last().click()
  await expect(page.getByText('These files belong to Mojang.', { exact: false })).toBeVisible()
  expect(asked).toEqual([])
  await expect(page.getByRole('button', { name: 'Accept and load' })).toBeVisible()
  // as if all files of the game were there
  await page.evaluate(() => { window.ws.game = { state: 'on', done: 1, all: 1 }; window.ws.changed() })
  await page.getByPlaceholder('Find picture').fill('diamond sword')
  await page.getByRole('button', { name: 'diamond_sword', exact: true }).click()
  await expect.poll(async () => (await bar(page)).texture).toBe('textures/items/diamond_sword')
})

test('everything in a box comes in one after the other, and menus can open at once', async ({ page }) => {
  await page.evaluate((id) => window.ws.select([id]), GRID)
  await page.locator('.right summary', { hasText: 'Animation' }).click()
  await page.getByRole('button', { name: 'Add animation' }).click()
  await page.getByRole('menuitem', { name: /Staggered fade/ }).click()
  await expect.poll(async () => String((await bar(page)).alpha)).toMatch(/^@menus\.bar_/)
  // it stands there while it is edited
  await expect.poll(() => page.evaluate(() => window.ws.findings.filter((f: { level: string }) => f.level === 'error').length)).toBe(0)
  await page.locator('.bar').getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Opening transition' }).click()
  await page.getByRole('menuitem', { name: 'No transition' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.pack.json('ui/server_form.json').third_party_server_screen)).toEqual({ $screen_animations: [], $background_animations: [] })
})

test('the real files of the game are offered once', async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem('sponge:game-files'))
  const begin = async () => { await page.goto('/app/'); await page.getByText('Server menus').click(); await page.getByRole('button', { name: 'Create pack' }).click() }, question = page.getByRole('dialog', { name: 'Preview with the real game files?' })
  await begin()
  await expect(question).toContainText('End User License Agreement')
  await question.getByRole('button', { name: 'Not now' }).click()
  await expect(question).toHaveCount(0)
  await begin()
  await expect(page.locator('.tree').nth(1)).toContainText('menus_factory')
  await expect(question).toHaveCount(0)
})

test('an NPC dialog and a loading screen, with code for the dialog', async ({ page }) => {
  const add = async (name: string) => { await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click(); await page.locator('.library').getByRole('button', { name: 'Screens of the game' }).click(); await page.locator('.library').getByRole('button', { name, exact: true }).click() }
  await add('Add NPC dialog')
  await expect.poll(() => page.evaluate(() => window.ws.currentScene.kind)).toBe('npc')
  await expect.poll(() => page.evaluate(() => window.stage.screen.all.filter((e: Any) => /^answer\d$/.test(e.name) && e.visible).length)).toBe(3)
  await page.getByRole('button', { name: 'Code for the server' }).click()
  await page.getByLabel('Server software').selectOption('java')
  await expect(page.locator('.log')).toContainText('new FormWindowDialog("Mira the smith"')
  await page.keyboard.press('Escape')
  await add('Add loading screen')
  await expect.poll(() => page.evaluate(() => window.ws.currentScene.kind)).toBe('loading')
  await expect(page.locator('footer')).toContainText('No mistakes found')
})

test('an element gets another name, with F2 or a double click on it', async ({ page }) => {
  const name = page.locator('.right').getByLabel('Name', { exact: true })
  await expect(name).toHaveValue('bar')
  await key(page, 'F2')
  const dialog = page.getByRole('dialog', { name: 'Rename' })
  await dialog.getByLabel('Name').fill('header strip')
  await dialog.getByLabel('Name').press('Enter')
  await expect(dialog).toContainText('A name may only have letters, numbers and _')
  await dialog.getByLabel('Name').fill('header_strip')
  await dialog.getByLabel('Name').press('Enter')
  await expect(name).toHaveValue('header_strip')
  await expect.poll(() => page.evaluate(() => window.ws.selected.at(-1))).toMatch(/\/header_strip$/)
  await page.locator('.node[aria-selected=true] [data-name]').dblclick()
  await expect(dialog.getByLabel('Name')).toHaveValue('header_strip')
  await page.keyboard.press('Escape')
  await key(page, 'Control+z')
  await expect(page.locator('.tree').nth(1)).not.toContainText('header_strip')
})

test('a prompt for an AI is copied in English or Thai, and its answer comes back as one step', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const copied = () => page.evaluate(() => navigator.clipboard.readText()), dialog = page.getByRole('dialog'), before = await text(page)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Connect with AI' }).click()
  await expect(dialog.getByRole('heading')).toHaveText('Connect your pack with')
  for (const name of ['ChatGPT', 'Gemini', 'Claude']) await expect(dialog.getByRole('img', { name })).toBeVisible()
  await dialog.getByLabel('Your request').fill('Make the title red')
  await dialog.getByRole('button', { name: 'Copy prompt' }).click()
  const short = await copied()
  for (const part of ['# Structure of the pack', '# Workflow', 'The server always sends 9 buttons.', 'Pressing it opens `List with a text`.', '# Connect it with my server', '# Read more']) expect(short).toContain(part)
  expect(short.trimEnd().endsWith('# My request\nMake the title red')).toBe(true)
  expect(short).not.toContain('# Code of the pack')
  // the whole prompt is there and can be edited, also its request
  const prompt = dialog.getByRole('textbox', { name: 'Prompt' }), request = dialog.getByLabel('Your request')
  await expect(prompt).toHaveValue(short)
  await prompt.fill(short.replace('# Workflow', '# Workflow of my server').replace('Make the title red', 'Make the title blue'))
  await expect(request).toHaveValue('Make the title blue')
  await request.fill('Make it green')
  await expect(prompt).toHaveValue(/# Workflow of my server[^]*# My request\nMake it green\n$/)
  // it is still there after closing
  await dialog.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Connect with AI' }).click()
  await dialog.getByRole('button', { name: 'Copy prompt' }).click()
  await expect.poll(copied).toContain('# Workflow of my server')
  await dialog.getByRole('button', { name: 'Undo edits' }).click()
  await expect(prompt).toHaveValue(short.replace('Make the title red', 'Make it green'))
  await dialog.getByRole('radio', { name: 'TH' }).or(dialog.getByRole('button', { name: 'TH' })).first().click()
  await dialog.getByRole('button', { name: 'Copy prompt' }).click()
  await expect.poll(copied).toContain('# เชื่อมกับเซิร์ฟเวอร์')
  // with the code of this menu, and then on to the answer
  await dialog.getByLabel('What the AI may change').selectOption('one')
  await dialog.getByRole('button', { name: 'Copy prompt' }).click()
  await expect.poll(copied).toContain('"grid_body": {')
  await dialog.getByRole('button', { name: 'Paste answer' }).click()
  const answer = dialog.getByLabel('The whole answer')
  await answer.fill('```json\n// ui/menus.json\n{ "window": { ... } }\n```')
  await expect(dialog.getByRole('alert')).toContainText('something was left out')
  await expect(dialog.getByRole('button', { name: 'Apply anyway' })).toBeDisabled()
  await answer.fill('Done.\n\n```json\n// ui/menus.json\n{\n  "form_text": { "type": "label", "text": "#form_text", "color": [1, 0.3, 0.3], "size": ["100%", "default"], "bindings": [{ "binding_name": "#form_text" }] },\n  "extra": { "type": "text" }\n}\n```')
  await expect(dialog.getByRole('list', { name: 'Changes' })).toContainText('Changed form_text')
  await expect(dialog.getByRole('alert')).toContainText('does not know the type "text"')
  await dialog.getByRole('button', { name: 'Copy mistakes' }).click()
  await expect.poll(copied).toContain('send the changed files again')
  await answer.fill((await answer.inputValue()).replace('"type": "text"', '"type": "panel"'))
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => text(page)).toContain('"extra": { "type": "panel" }')
  await key(page, 'Control+z')
  await expect.poll(() => text(page)).toBe(before)
})

test('a press in Try it counts, also after other buttons were pointed at', async ({ page }) => {
  await page.locator('[data-tour=try]').click()
  const at = (n: number) => page.evaluate((n) => { const s = window.stage, i = s.items.find((i: Any) => { let e = i.el; while (e && e.type !== 'button') e = e.parent; return e && s.screen.builder.indexOf(e, 'form_buttons') === n }), b = i.box, r = document.querySelector('.stage')!.getBoundingClientRect(); return [r.x + s.pan.x + (b.x + b.w / 2) * s.zoom, r.y + s.pan.y + (b.y + b.h / 2) * s.zoom] as [number, number] }, n)
  for (const n of [1, 4, 0]) await page.mouse.move(...(await at(n)), { steps: 5 })
  await page.mouse.down()
  await page.mouse.move(...(await at(0)))
  await page.waitForTimeout(80)
  await page.mouse.up()
  await expect.poll(() => page.evaluate(() => window.ws.currentScene.name)).toBe('List with a text')
})

test('a menu theme colors every menu, and undo takes it back', async ({ page }) => {
  const color = () => page.evaluate(() => { const b = window.ws.pack.bitmap('textures/ui/menus/bar.png'); return (b.px[3 * b.width + 3] >>> 0).toString(16) }), before = await color()
  await page.locator('[data-tour="menu"]').click()
  await page.getByRole('menuitem', { name: 'Menu theme' }).click()
  await page.getByRole('button', { name: 'Red', exact: true }).click()
  await page.getByRole('button', { name: 'Apply' }).click()
  // red comes first, and the other way round in memory
  expect(await color()).toBe('ff2e10c8')
  await key(page, 'Control+z')
  expect(await color()).toBe(before)
})

test('a card has several values, and the server code packs them', async ({ page }) => {
  await page.evaluate(() => window.ws.close?.())
  await page.goto('/app/')
  await starter(page, 'Full screen', 'Store')
  // its panel has a field for each
  await page.locator('[data-tour="example"], [aria-label="Example"]').first().click().catch(() => {})
  await page.evaluate(() => window.ws.changeScene((s: Any) => ({ ...s, buttons: s.buttons.map((b: Any, i: number) => (i === 8 ? { ...b, card: { ...b.card, price: '§e999' } } : b)) })))
  const seen = await page.evaluate(() => { const { screen } = window.stage; return screen.all.map((e: Any) => screen.layout.boxes.get(e)?.text).filter(Boolean).join('|') as string })
  expect(seen).toContain('999')
  await page.getByRole('button', { name: 'Code for the server' }).first().click()
  await expect(page.locator('.cm-content, pre').first()).toContainText('card(')
})

test('the pause menu asks for a Discord, and its button opens a window', async ({ page }) => {
  await page.getByRole('button', { name: 'Add', exact: true }).first().click()
  await page.getByLabel('Search components').fill('pause')
  await page.getByRole('button', { name: 'Add pause menu' }).click()
  await page.getByRole('dialog').getByRole('textbox').fill('discord.gg/sponge')
  await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.ws.currentScene.kind)).toBe('pause')
  const seen = () => page.evaluate(() => window.stage.items.filter((i: Any) => i.kind === 'label').map((i: Any) => window.stage.boxOf(i.el).text).join('|'))
  await expect.poll(seen).toContain('Resume Game')
  expect(await seen()).not.toContain('discord.gg')
})

test('a rank tag becomes one character of the pack', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // it is where the characters are, and not in the menu of the logo
  await page.locator('[data-tour="menu"]').click()
  await expect(page.getByRole('menuitem', { name: 'Unsaved changes' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Rank tag' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  const make = async (name: string, text?: string) => {
    await page.locator('.right').getByRole('button', { name: 'Rank tag' }).click()
    await page.getByRole('dialog').getByRole('button', { name, exact: true }).click()
    if (text) await page.getByRole('dialog').getByRole('textbox', { name: 'Text' }).fill(text)
    await page.getByRole('button', { name: 'Save and copy' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }, copied = () => page.evaluate(() => navigator.clipboard.readText()), shown = page.getByRole('button', { name: /^Character/ })
  // a sheet with small fields: a tag that is too wide goes into one of its own, which opens
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'Glyph sheet' }).click()
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(shown).toHaveText('Character \\uE200')
  await make('LEGEND', 'Demigod')
  await expect(page.getByRole('status')).toContainText('glyph_E3.png')
  await expect.poll(copied).toBe('\ue300')
  await expect(page.locator('.tab[data-on=true]')).toContainText('glyph_E3.png')
  // the next one goes beside it, is selected, and is one step for Undo
  await expect(shown).toHaveText('Character \\uE300')
  await make('VIP')
  await expect(shown).toHaveText('Character \\uE301')
  await expect.poll(copied).toBe('\ue301')
  await expect(page.getByText('2 of 256 used')).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect(page.getByText('1 of 256 used')).toBeVisible()
  // a sheet for tags from the start
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'Glyph sheet' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Rank tags' }).click()
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  // its window opens by itself
  await page.getByRole('dialog', { name: 'Rank tag' }).getByRole('textbox', { name: 'Text' }).fill('MOD')
  await page.getByRole('dialog').getByRole('button', { name: 'Save and copy' }).click()
  await expect.poll(copied).toBe('\ue400')
  await expect(page.locator('.tab[data-on=true]')).toContainText('glyph_E4.png')
})

test('a frame of your own is drawn from settings and stands in the menu at once', async ({ page }) => {
  await page.locator('.bar').getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'Draw a frame' }).click()
  const box = page.getByRole('dialog', { name: 'Draw a frame' })
  await box.getByRole('button', { name: 'Blocks' }).click()
  await box.getByRole('textbox', { name: 'Name' }).fill('buy')
  await box.getByRole('button', { name: 'Add to menu' }).click()
  await expect.poll(() => page.evaluate(() => window.ws.pack.paths().filter((p: string) => p.startsWith('textures/ui/my/') && p.endsWith('.png')).length)).toBe(3)
  await expect.poll(() => page.evaluate(() => window.stage.items.some((i: Any) => i.el.props.texture === 'textures/ui/my/buy'))).toBe(true)
})

test('the library keeps the forms of the game apart from the designs, and a form can get a design', async ({ page }) => {
  const box = page.getByRole('dialog', { name: 'New menu' }), scene = () => page.evaluate(() => { const s = window.ws.currentScene; return [s.kind, s.title, s.buttons.filter((b: Any) => b.text).length] }), paths = () => page.evaluate(() => window.ws.pack.paths() as string[])
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  await page.getByRole('button', { name: 'Create pack', exact: true }).click()
  // every menu has a picture and what the server has to send
  await page.getByRole('button', { name: 'Menu or form…' }).click()
  await expect(box.locator('.card')).toHaveCount(28)
  await expect(box.getByRole('button', { name: /^Map vote/ })).toContainText('Buttons, 4 places')
  await box.getByRole('button', { name: 'Minecraft forms' }).click()
  await expect(box.locator('.card')).toHaveCount(5)
  await box.getByRole('button', { name: /^Buttons/ }).click()
  await expect(box).toHaveCount(0)
  expect(await scene()).toEqual(['form', 'Games', 3])
  expect(await paths()).toEqual(['manifest.json', 'pack_icon.png', 'ui/server_form.json'])
  await expect(page.locator('footer')).toContainText('No mistakes found')
  const ask = page.getByRole('button', { name: 'Not now' })
  if (await ask.isVisible()) await ask.click()
  // nothing to install for it
  await expect(page.locator('.right')).not.toContainText('Export .mcpack')
  await page.getByRole('button', { name: 'Choose a design' }).click()
  const designs = page.getByRole('dialog', { name: 'Choose a design' })
  // only those that are made of the same form
  await expect(designs.getByRole('button', { name: /^Yes or no/ })).toHaveCount(0)
  await designs.getByRole('button', { name: /^Tiles/ }).click()
  await expect.poll(scene).toEqual(['form', 'ui:grid:Games', 3])
  await expect(page.locator('.right')).toContainText('Export .mcpack')
  await expect(page.locator('footer')).toContainText('No mistakes found')
  // and back to none in the settings of the example
  await page.locator('.example').click()
  await page.getByLabel('Design', { exact: true }).selectOption({ label: 'None, Minecraft draws it' })
  expect(await scene()).toEqual(['form', 'Games', 3])
  await page.keyboard.press('Escape')
  // a word finds menus on both sides
  await page.getByRole('button', { name: 'New file' }).click()
  await page.getByRole('menuitem', { name: 'Menu or form…' }).click()
  await page.getByLabel('Find menu').fill('two buttons')
  await expect(box.locator('.card')).toHaveCount(3)
  await expect(box.getByRole('heading', { level: 3 })).toHaveText(['Sponge’s Designs', 'Minecraft forms'])
})

test('a new pack takes its icon and the rest of the manifest, and the settings change them', async ({ page }) => {
  await page.goto('/app/')
  await page.getByRole('button', { name: 'New pack' }).click()
  const box = page.getByRole('dialog')
  await box.getByText('More options').click()
  await box.getByLabel('Authors').fill('Alex, Sam')
  await box.getByLabel('Lowest game version').fill('1.21')
  await box.getByRole('button', { name: 'Create pack' }).click()
  // an incomplete number stays where it is
  await expect(box.getByLabel('Authors')).toBeVisible()
  await box.getByLabel('Lowest game version').fill('1.21.90')
  const icon = await page.evaluate(() => { const c = document.createElement('canvas'); [c.width, c.height] = [8, 8]; return c.toDataURL().split(',')[1]! })
  await box.getByLabel('Choose icon').last().setInputFiles({ name: 'icon.png', mimeType: 'image/png', buffer: Buffer.from(icon, 'base64') })
  await box.getByRole('button', { name: 'Create pack' }).click()
  await expect(page.getByRole('heading', { name: 'This pack is empty' })).toBeVisible()
  const manifest = () => page.evaluate(() => { const m = window.ws.pack.json('manifest.json'); return [m.header.min_engine_version, m.metadata] })
  expect(await manifest()).toEqual([[1, 21, 90], { authors: ['Alex', 'Sam'] }])
  expect(await page.evaluate(() => window.ws.pack.bytes('pack_icon.png').length)).toBe(Buffer.from(icon, 'base64').length)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await page.getByLabel('License', { exact: true }).fill('MIT')
  await page.getByLabel('License', { exact: true }).press('Enter')
  await expect.poll(manifest).toEqual([[1, 21, 90], { authors: ['Alex', 'Sam'], license: 'MIT' }])
})
