import type { El } from '../src/core/ui/build.ts'
import { describe, expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import { addMenu, markOf, PLACES, progressOf, withoutProgress, withProgress, type LayoutId } from '../src/core/templates/menus.ts'
import { cardText } from '../src/core/templates/cards.ts'
import { addHud } from '../src/core/templates/parts.ts'
import { askCode, ENGINES, formCode, serverCode, type Input } from '../src/core/templates/servers.ts'
import { newScene, sampleOf, titleMarks } from '../src/editor/ui/scenes.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, findEl, guiSize, openScreen, packSources } from '../src/core/ui/screen.ts'

/** All free ones have the same mark, so only one of them is "free". */
const nameOf = (id: LayoutId): string => markOf(id).slice(3, -1)
const CARDS: LayoutId[] = ['lobby', 'store', 'pass', 'featured', 'news', 'stats', 'reward', 'sections', 'map'], FULL: LayoutId[] = ['lobby', 'store', 'pass', 'reward']
const ALL = (Object.keys(PLACES) as LayoutId[]).filter((id) => id !== 'input')
const show = (pack: ReturnType<typeof createPack>, title: string, count: number, w = 480, h = 270) =>
  openScreen(new Library(packSources(pack), builtinLibrary()), 'server_form.main_screen_content', { width: w, height: h, sample: { values: { '#title_text': title, '#form_text': 'Text' }, collections: { form_buttons: Array.from({ length: count }, (_, i) => ({ '#form_button_text': `Button\n${i}`, '#form_button_texture': 'textures/a' })) }, factories: { server_form_factory: [{ control: 'long_form' }] } } })

describe('templates', () => {
  it('work alone and all together, without mistakes', () => {
    for (const some of [...ALL.map((a) => [a]), ALL.filter((id) => nameOf(id) === id)]) {
      const pack = createPack('T', '')
      for (const id of some) addMenu(pack, id)
      addHud(pack)
      expect(checkPack(pack, new Library(packSources(pack), builtinLibrary()), isVanillaFile, false).filter((f) => f.level !== 'info')).toEqual([])
      for (const id of some.filter((o) => o !== 'confirm' && o !== 'real_chest')) {
        const s = show(pack, `${markOf(id)}Hello`, PLACES[id] || 12)
        expect(s.notes).toEqual([])
        expect(some.filter((o) => findEl(s.root, nameOf(o))?.visible)).toEqual([id])
        expect(findEl(s.root, 'long_form')!.visible).toBe(false)
        const window = s.layout.boxes.get(findEl(s.root, nameOf(id))!)!, title = findEl(s.root, nameOf(id), 'title')!
        expect(s.layout.boxes.get(title)!.text).toBe('Hello')
        // every button is there and stays inside the window
        const buttons = s.all.filter((e) => e.name === 'press' && s.layout.boxes.has(e) && findEl(e.parent, 'press') === e && s.builder.value(e, '#visible') !== false).map((e) => s.layout.boxes.get(e)!)
        expect(s.all.filter((e) => e.name === 'press' && findEl(e.parent, 'press') === e).map((e) => s.builder.indexOf(e, 'form_buttons'))).toContain(1)
        for (const b of ['list', 'wide', 'quests', 'profile', 'games', 'store', 'featured'].includes(id) ? [] : buttons) expect([b.w > 20, b.x >= window.x, b.x + b.w <= window.x + window.w, b.y >= window.y, b.y + b.h <= window.y + window.h]).toEqual([true, true, true, true, true])
        // two lines of text do not cover the picture
        for (const e of s.all.filter((e) => e.name === 'icon' && s.layout.boxes.has(e))) {
          const i = s.layout.boxes.get(e)!, t = e.parent!.children.find((c) => c.name === 'text'), b = t && s.layout.boxes.get(t)!
          // one in a frame of its own has no text beside it
          if (b && b.x < i.x + i.w) expect(b.y + b.h - 20).toBeGreaterThanOrEqual(i.y + i.h)
        }
        // fits on the smallest phone
        expect(FULL.includes(id) ? [window.w, window.h] : [window.w <= 320 && window.h <= 210]).toEqual(FULL.includes(id) ? [480, 270] : [true])
      }
      expect(findEl(show(pack, 'Plain', 2).root, 'long_form')!.visible).toBe(true)
    }
  }, 40_000)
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
  // the output was compiled against the real libraries of every server: .session is not in git, so this keeps what matters
  it('write code for a form with fields, for every server', () => {
    const rows: Input[] = [{ kind: 'header', text: 'Head' }, { kind: 'label', text: "It's\n$x" }, { kind: 'divider', text: '' }, { kind: 'input', text: '§lNick', value: 'A "name"' }, { kind: 'toggle', text: 'Sound', value: 'true' }, { kind: 'slider', text: 'Size', value: '99', options: ['1', '8'] }, { kind: 'step_slider', text: 'Level', value: 'High', options: ['Low', 'High'] }, { kind: 'dropdown', text: 'Map', value: 'gone', options: ['One', 'Two'] }]
    const all = Object.fromEntries(ENGINES.map(([e]) => [e, formCode('ui:input:Set', rows, e)]))
    for (const [e, code] of Object.entries(all)) {
      expect(code, e).toContain('ui:input:Set')
      expect(code, e).not.toContain('undefined')
      // a value outside of the slider is moved to its end
      expect(code, e).toMatch(/1, 8, (1, 8|\{ defaultValue: 8 \})\)|"max" => 8, "step" => 1, "default" => 8/)
      // every answer is read once, under its name without color codes
      for (const name of ['Nick', 'Sound', 'Size', 'Level', 'Map']) expect(code.match(new RegExp(`['"]${name}:`, 'g')), `${e} ${name}`).toHaveLength(1)
      expect(code, e).not.toMatch(/['"]Head:/)
    }
    // these count every row, the others only rows with an answer
    expect(all['java']).toContain('getInputResponse(3)')
    expect(all['nukkit']).toContain('getToggleResponse(4)')
    expect(all['js']).toContain("'Nick: ' + answers[0]")
    // a wrong answer of a changed game must not stop the server
    expect(all['php']).toContain('if(count($answers) !== 5) throw new FormValidationException')
    expect(all['php']).toContain('\\$x')
    expect(all['java']).toContain('1024 characters')
    expect(formCode('t', rows.slice(0, 3), 'java')).not.toContain('1024')
    for (const e of ['js', 'lse'] as const) expect(() => new Function(all[e]!.replace(/^import.*$/m, '').replace('export ', ''))).not.toThrow()
  })
  // every menu, in both looks, on every screen, also with texts that are far too long
  it.each((['sponge', 'minecraft'] as const).flatMap((style) => (Object.keys(PLACES) as LayoutId[]).filter((id) => id !== 'real_chest').map((id) => [id, style] as const)))('nothing is cut off or covered: %s as %s', (id, style) => {
    const pack = createPack('T', '')
    addMenu(pack, id, style)
    const library = new Library(packSources(pack), builtinLibrary()), bad: string[] = []
    for (const long of [false, true]) for (const [width, height, desktop] of [[1920, 1080, true], [1366, 768, true], [800, 600, true], [2400, 1080, false], [2048, 1536, false], [320, 210, false]] as const) {
      const g = guiSize(width, height, desktop), words = 'A long text that says a lot. '.repeat(20), plain = long ? 'Capture the flag deluxe\n1,204 playing now' : 'Bed Wars\n24 playing', [name = '', second = ''] = plain.split('\n'), text = CARDS.includes(id) ? cardText(name, long ? { second, price: '1,000,000', count: id === 'pass' ? '100' : '12 / 16', tag: id === 'pass' ? '' : 'New!', rarity: 4, state: 'locked', note: words } : { second, price: '400' }) : plain
      const row = { '#form_button_text': id === 'question' || id === 'shop' ? (long ? text : 'Stay') : text, '#form_button_texture': 'textures/a', '#control': 'button' }
      const values = { '#title_text': markOf(id) + (long ? words : 'Games'), '#form_text': long ? words : 'Some text', '#form_button_length': 20, '#form_button_contents': 20, '#submit_text': 'Send', '#custom_form_length': 5 }
      const asked = sampleOf(newScene({ kind: 'confirm', title: values['#title_text'], text: values['#form_text'], buttons: [row, row].map((r) => ({ text: r['#form_button_text'], picture: '' })) }), {})
      const s = id === 'confirm' ? openScreen(library, asked.root, { width: g.w, height: g.h, sample: asked.sample }) : openScreen(library, 'server_form.main_screen_content', { width: g.w, height: g.h, sample: { values, collections: { form_buttons: Array.from({ length: PLACES[id] || 8 }, () => row), custom_form: ['label', 'toggle', 'slider', 'dropdown', 'input'].map((k) => ({ '#control': k, '#custom_text': text, '#custom_slider_text': text, '#dropdown_option_text': 'A', '#custom_placeholder_text': 'B' })) }, factories: { server_form_factory: [{ control: id === 'input' ? 'custom_form' : 'long_form' }] } } }), box = (e: El) => s.layout.boxes.get(e)
      const window = s.all.find((e) => e.name === nameOf(id) && box(e))!, w = box(window)!, where = `${long ? 'long ' : ''}${g.w}x${g.h}`
      if (w.x < 0 || w.y < 0 || w.x + w.w > g.w || w.y + w.h > g.h) bad.push(`${where}: window ${w.w}x${w.h}`)
      for (const e of s.all) {
        const b = box(e)
        let button: El | null = e, seen = true
        for (let a: El | null = e; a; a = a.parent) if (!a.visible || a.offState) seen = false
        if (e.type !== 'label' || !b || !seen || b.clip) continue
        while (button && button.type !== 'button') button = button.parent
        const o = button ? box(button)! : w, h = Math.max(b.h, (b.lines?.length ?? 1) * 10), icon = button && s.all.find((x) => x.name === 'icon' && x.parent === e.parent), i = icon && box(icon)
        if (b.x < o.x - 0.5 || b.x + b.w > o.x + o.w + 0.5 || b.y < o.y - 0.5 || b.y + h > o.y + o.h + 0.5) bad.push(`${where}: ${e.name} ${b.w}x${h} in ${o.w}x${o.h}`)
        if (i && i.x + i.w > b.x + 0.5 && i.x < b.x + b.w - 0.5 && i.y + i.h > b.y + 0.5) bad.push(`${where}: text on the icon`)
      }
    }
    expect([...new Set(bad)]).toEqual([])
  })

  it('hide the progress of a quest in color codes, and draw it as a bar', () => {
    expect([withProgress('Win', 65), withProgress('§0§6§5§rWin', 100), withProgress('Win', 7.4), withProgress('x', -3)]).toEqual(['§0§6§5§rWin', '§1§0§0§rWin', '§0§0§7§rWin', '§0§0§0§rx'])
    expect([progressOf('§0§6§5§rWin'), progressOf('§1§0§0§r'), progressOf('Win'), progressOf('§0Black')]).toEqual([65, 100, undefined, undefined])
    expect([withoutProgress('§0§6§5§r§lWin'), withoutProgress('§lWin')]).toEqual(['§lWin', '§lWin'])
    const pack = createPack('T', ''), texts = [withProgress('Half', 50), withProgress('Done', 100), withProgress('None', 0), 'Without a bar', '§aGreen'], { sample, root } = sampleOf(newScene({ title: 'ui:quests:Q', buttons: texts.map((text) => ({ text, picture: '' })) }), {})
    addMenu(pack, 'quests')
    const s = openScreen(new Library(packSources(pack), builtinLibrary()), root, { width: 480, height: 270, sample }), bars = s.all.filter((e) => e.name === 'bar' && e.parent?.name === 'face' && !e.parent.parent?.offState)
    expect(bars.map((e) => (e.visible ? s.builder.value(findEl(e, 'fill')!, '#clip_ratio') : null))).toEqual([0.5, 0, 1, null, null])
    for (const [e] of ENGINES) expect(serverCode({ title: 'ui:quests:Q', text: '', buttons: [{ text: texts[0]!, picture: '' }] }, e), e).toMatch(/^(<\?php\n)?(\/\/|#) .*\n(\/\/|#) "§0§5§0§r" in front of a text is its bar: 50 percent/)
  })
  it('a chest shows counts and a note, and its empty places cannot be pressed', () => {
    for (const [id, count] of [['chest', 27], ['large_chest', 54]] as const) {
      const pack = createPack('T', '')
      addMenu(pack, id)
      const { sample, root } = sampleOf(newScene({ title: `ui:${id}:C`, buttons: Array.from({ length: count }, (_, i) => ({ text: i === 4 ? withProgress('Wool', 64) : i === 10 ? 'Bow' : '', picture: i === 4 || i === 10 ? 'textures/a' : '' })) }), {}), library = new Library(packSources(pack), builtinLibrary())
      const open = (hover?: string) => openScreen(library, root, { width: 320, height: 210, sample, ...(hover ? { hover } : {}) }), s = open(), presses = s.all.filter((e) => e.name === 'press')
      expect(s.notes).toEqual([])
      expect(presses).toHaveLength(count)
      expect(presses.map((e, i) => (e.visible ? i : -1)).filter((i) => i >= 0)).toEqual([4, 10])
      expect(presses.filter((e) => e.visible).map((e) => s.builder.indexOf(e, 'form_buttons'))).toEqual([4, 10])
      const label = (e: El) => findEl(e, 'default', 'count')!
      expect([s.builder.value(label(presses[4]!), '#count'), label(presses[4]!).visible, label(presses[10]!).visible]).toEqual(['§r64', true, false])
      const over = open(presses[4]!.id), note = findEl(over.all.find((e) => e.id === presses[4]!.id)!, 'hover', 'note')!
      expect([over.builder.value(note, '#hover_text'), note.parent!.offState]).toEqual(['§0§6§4§rWool', false])
      expect(serverCode({ title: `ui:${id}:C`, text: '', buttons: [{ text: withProgress('Wool', 64), picture: '' }] }, 'js')).toContain('"§0§6§4§r" in front of a text is how many there are: 64.')
    }
  })
  it('rows of games are only there when they are filled', () => {
    const pack = createPack('T', '')
    addMenu(pack, 'games')
    const rows = (count: number) => { const { sample, root } = sampleOf(newScene({ title: 'ui:games:G', buttons: Array.from({ length: 12 }, (_, i) => ({ text: i < count ? `Game ${i}` : '', picture: 'textures/a' })) }), {}), s = openScreen(new Library(packSources(pack), builtinLibrary()), root, { width: 480, height: 270, sample }); return ['row0', 'row1', 'row2'].map((n) => findEl(s.root, n)!.visible) }
    expect([rows(3), rows(5), rows(12)]).toEqual([[true, false, false], [true, true, false], [true, true, true]])
  })
  it('ask with two buttons in the window of the game, and leave its own questions alone', () => {
    for (const style of ['sponge', 'minecraft'] as const) {
      const pack = createPack('T', '')
      addMenu(pack, 'confirm', style)
      addMenu(pack, 'grid', style)
      addMenu(pack, 'confirm', style)
      const popup = pack.json('ui/popup_dialog.json') as Record<string, any>, library = new Library(packSources(pack), builtinLibrary())
      expect(popup['modal_dialog_popup/modal_input'].modifications).toHaveLength(1)
      expect(popup['modal_dialog_popup/modal_input/modal_bg_buttons'].bindings).toHaveLength(1)
      expect((pack.json('ui/menus.json') as Record<string, any>)['confirm_root'].controls).toHaveLength(1)
      expect(titleMarks(pack)).toContain('ui:confirm:')
      const look = (title: string) => {
        const { sample, root } = sampleOf(newScene({ kind: 'confirm', title, text: 'Body', buttons: [{ text: 'Head', picture: '', kind: 'header' }, { text: 'Go', picture: '' }, { text: 'Stay', picture: '' }] }), {}), s = openScreen(library, root, { width: 480, height: 270, sample })
        const seen = s.all.filter((e) => { for (let a: El | null = e; a; a = a.parent) if (!a.visible || a.offState) return false; return e.type === 'label' })
        expect(s.notes).toEqual([])
        return seen.map((e) => [s.layout.boxes.get(e)?.text, e.id.includes('confirm')])
      }
      expect(look('ui:confirm:Sure?')).toEqual([['Sure?', true], ['Body', true], ['Go', true], ['Stay', true]])
      expect(look('Delete world?')).toEqual([['Delete world?', false], ['Body', false], ['Go', false], ['Stay', false]])
    }
  })
  it('write code for a question, for every server', () => {
    for (const [e] of ENGINES) {
      const code = askCode('ui:confirm:"Sure"', "It's\n$x", ['§cYes', 'No'], e)
      for (const part of ['ui:confirm:', '§cYes', 'No', 'It']) expect(code, e).toContain(part)
      expect(code, e).not.toContain('undefined')
      if (e === 'js' || e === 'lse') expect(() => new Function(code.replace(/^import.*$/m, '').replace('export ', ''))).not.toThrow()
    }
  })

  // the same parts as in the test pack that was tried in the game
  it('a form with fields has a place of its own, next to the menus with buttons', () => {
    for (const order of [['input', 'grid'], ['grid', 'input'], ['input']] as LayoutId[][]) {
      const pack = createPack('T', '')
      for (const id of [...order, 'input' as const]) addMenu(pack, id)
      const form = pack.json('ui/server_form.json') as Record<string, any>, menus = pack.json('ui/menus.json') as Record<string, any>
      expect(form['main_screen_content'].modifications).toHaveLength(1)
      expect(form['main_screen_content'].modifications[0].value[0].menus_factory.factory).toEqual({ name: 'server_form_factory', control_ids: { long_form: '@menus.menus_root', custom_form: '@menus.input_root' } })
      expect(form['custom_form'].modifications).toHaveLength(1)
      expect(menus['input_root'].controls[0].menus_root.controls).toHaveLength(1)
      expect(menus['menus_root'].controls).toHaveLength(order.length - 1)
      expect(pack.has('textures/ui/menus/switch_on.png')).toBe(true)
      expect(pack.json('ui/_ui_defs.json')).toEqual({ ui_defs: ['ui/menus.json'] })
    }
  })
})

it('a plain form of the game shows two lines on a button, and not three', () => {
  const lines = (text: string): number => { const { sample, root } = sampleOf(newScene({ title: 'Plain', buttons: [{ text, picture: '' }] }), {}), s = openScreen(builtinLibrary(), root, { width: 480, height: 270, sample }); return s.all.filter((e) => e.type === 'label' && s.layout.shown(e) && s.layout.boxes.get(e)?.text?.startsWith('One')).map((e) => s.layout.boxes.get(e)!.lines!.length)[0]! }
  expect([lines('One'), lines('One\nTwo'), lines('One\nTwo\nThree')]).toEqual([1, 2, 2])
})
