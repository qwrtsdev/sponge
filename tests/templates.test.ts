import { describe, expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import { addHud, addMenu, markOf, PLACES, type LayoutId } from '../src/core/templates/menus.ts'
import { serverCode } from '../src/core/templates/servers.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, findEl, openScreen, packSources } from '../src/core/ui/screen.ts'

const ALL: LayoutId[] = ['grid', 'list', 'shop', 'question']
const show = (pack: ReturnType<typeof createPack>, title: string, count: number, w = 480, h = 270) =>
  openScreen(new Library(packSources(pack), builtinLibrary()), 'server_form.main_screen_content', { width: w, height: h, sample: { values: { '#title_text': title, '#form_text': 'Text' }, collections: { form_buttons: Array.from({ length: count }, (_, i) => ({ '#form_button_text': `Button\n${i}`, '#form_button_texture': 'textures/a' })) }, factories: { server_form_factory: [{ control: 'long_form' }] } } })

describe('templates', () => {
  it('work alone and all together, without mistakes', () => {
    for (const some of [...ALL.map((a) => [a]), ALL]) {
      const pack = createPack('T', '')
      for (const id of some) addMenu(pack, id)
      addHud(pack)
      expect(checkPack(pack, new Library(packSources(pack), builtinLibrary()), isVanillaFile, false).filter((f) => f.level !== 'info')).toEqual([])
      for (const id of some) {
        const s = show(pack, `${markOf(id)}Hello`, PLACES[id] || 12)
        expect(s.notes).toEqual([])
        expect(some.filter((o) => findEl(s.root, o)!.visible)).toEqual([id])
        expect(findEl(s.root, 'long_form')!.visible).toBe(false)
        const window = s.layout.boxes.get(findEl(s.root, id)!)!, title = findEl(s.root, id, 'title')!
        expect(s.layout.boxes.get(title)!.text).toBe('Hello')
        // every button is there and stays inside the window
        const buttons = s.all.filter((e) => e.name === 'press' && s.layout.boxes.has(e) && findEl(e.parent, 'press') === e && s.builder.value(e, '#visible') !== false).map((e) => s.layout.boxes.get(e)!)
        expect(s.all.filter((e) => e.name === 'press' && findEl(e.parent, 'press') === e).map((e) => s.builder.indexOf(e, 'form_buttons'))).toContain(1)
        for (const b of id === 'list' ? [] : buttons) expect([b.w > 20, b.x >= window.x, b.x + b.w <= window.x + window.w, b.y >= window.y, b.y + b.h <= window.y + window.h]).toEqual([true, true, true, true, true])
        // two lines of text do not cover the picture
        for (const e of s.all.filter((e) => e.name === 'icon' && s.layout.boxes.has(e))) {
          const i = s.layout.boxes.get(e)!, t = e.parent!.children.find((c) => c.name === 'text')!, b = s.layout.boxes.get(t)!
          if (b.x < i.x + i.w) expect(b.y + b.h - 20).toBeGreaterThanOrEqual(i.y + i.h)
        }
        // fits on the smallest phone
        expect(window.w <= 320 && window.h <= 215).toBe(true)
      }
      expect(findEl(show(pack, 'Plain', 2).root, 'long_form')!.visible).toBe(true)
    }
  })
  it('do not change anything when added twice', () => {
    const pack = createPack('T', '')
    addMenu(pack, 'grid')
    const before = pack.paths().map((p) => pack.text(p))
    addMenu(pack, 'grid')
    expect(pack.paths().map((p) => pack.text(p))).toEqual(before)
  })
  it('write code for the server', () => {
    const f = { title: 'ui:grid:Play "now"', text: "It's\nready", buttons: [{ text: 'A', picture: 'textures/items/apple' }, { text: '', picture: '' }, { text: 'C', picture: '' }, { text: '', picture: '' }] }
    const java = serverCode(f, 'java'), js = serverCode(f, 'js')
    expect(java).toContain('new SimpleForm("ui:grid:Play \\"now\\"", "It\'s\\nready")')
    expect(java).toContain('for (int i = 3; i < 9; i++)')
    // pictures share their folder, and buttons without one need no helper for it
    expect(java).toContain('picture("apple"), p -> chosen(p, 0)')
    expect(java).toContain('"textures/items/" + name')
    expect(serverCode({ ...f, buttons: [{ text: 'A', picture: 'textures/a/b' }, { text: 'B', picture: 'textures/ab/c' }] }, 'java')).toContain('"textures/" + name')
    expect(serverCode({ ...f, buttons: [{ text: 'A', picture: '' }] }, 'java')).not.toContain('ButtonImage')
    expect(js).toContain(".body('It\\'s\\nready')")
    expect(js.match(/form\.button/g)).toHaveLength(4)
    expect(() => new Function(js.replace(/^import.*$/m, '').replace('export ', ''))).not.toThrow()
  })
})
