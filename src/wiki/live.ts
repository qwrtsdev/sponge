import { fillKit, KITS, LAYOUT_NAMES, PLAIN, sceneFor, type PlainId } from '../editor/start/kits.ts'
import { menuPainter, type Drawn } from '../editor/ui/preview.ts'
import { newScene, type Scene } from '../editor/ui/scenes.ts'
import { createPack } from '../core/pack/create.ts'
import type { Pack } from '../core/pack/pack.ts'
import { HUD_PIECES, putHudPiece } from '../core/templates/hud.ts'
import { markOf, PLACES, type LayoutId } from '../core/templates/menus.ts'
import { SKINS } from '../core/templates/skins.ts'
import type { El } from '../core/ui/build.ts'

/** The parts of the wiki that can be played with. They are drawn by the engine of the editor, so they show what the game does. */
const thai = document.documentElement.lang === 'th', say = (en: string, th: string): string => (thai ? th : en)
type Paint = ReturnType<typeof menuPainter>

/** One canvas on which something is drawn in whole pixels. {@link paint} draws in menu pixels. */
class Board {
  readonly canvas = document.createElement('canvas')
  private readonly pen = this.canvas.getContext('2d')!
  private readonly host: HTMLElement
  private readonly w: number
  private readonly h: number
  private readonly paint: (pen: CanvasRenderingContext2D) => Drawn | null
  now: Drawn | null = null
  constructor(host: HTMLElement, w: number, h: number, paint: (pen: CanvasRenderingContext2D) => Drawn | null) {
    this.host = host
    this.w = w
    this.h = h
    this.paint = paint
    this.canvas.className = 'pixels'
    host.append(this.canvas)
    new ResizeObserver(() => this.draw()).observe(host)
  }
  draw(): void {
    const dots = devicePixelRatio || 1, scale = Math.max(1, Math.floor((this.host.clientWidth * dots) / this.w + 0.001))
    if (this.canvas.width !== this.w * scale) { this.canvas.width = this.w * scale; this.canvas.height = this.h * scale; this.canvas.style.width = `${(this.w * scale) / dots}px` }
    this.pen.resetTransform()
    this.pen.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.pen.imageSmoothingEnabled = false
    this.pen.scale(scale, scale)
    this.now = this.paint(this.pen)
  }
  /** The button at the pointer, found as the game does it. */
  buttonAt(e: PointerEvent): El | null {
    const r = this.canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * this.w, y = ((e.clientY - r.top) / r.height) * this.h
    let el: El | null = this.now?.items.findLast(({ box: b }) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h)?.el ?? null
    while (el && el.type !== 'button') el = el.parent
    return el
  }
}
const field = (label: string, input: HTMLElement): HTMLLabelElement => { const l = document.createElement('label'), s = document.createElement('span'); s.textContent = label; l.append(s, input); return l }
const input = (type: string, value: string, more: Record<string, string | boolean> = {}): HTMLInputElement => { const i = document.createElement('input'); if (type !== 'range') i.className = 'field'; i.type = type; Object.assign(i, more); i.value = value; return i }
const box = (host: HTMLElement, name: string): HTMLElement => { const d = document.createElement('div'); d.className = name; host.append(d); return d }

let menus: Promise<{ pack: Pack; paint: Paint }> | null = null
const kit = () => (menus ??= (async () => { const pack = createPack('Menus', '', () => ''); await fillKit(pack, KITS[0]!).catch(() => {}); return { pack, paint: menuPainter(pack) } })())

const KINDS: Record<string, (host: HTMLElement) => void | Promise<void>> = {
  /** Change the title as a server would, and see which menu comes. */
  async menu(host) {
    const { paint } = await kit(), plain = menuPainter(createPack('Plain', '', () => ''))
    const on = input('checkbox', '', { checked: true, className: 'check' }), title = input('text', `${markOf('grid')}Games`, { spellcheck: false }), marks = document.createElement('select'), heard = document.createElement('p')
    const looks: LayoutId[] = ['grid', 'games', 'shop', 'list', 'rewards', 'quests', 'chest', 'profile', 'question']
    marks.className = 'field'
    marks.append(...looks.map((l) => new Option(markOf(l), l)))
    heard.className = 'heard'
    heard.role = 'status'
    let hover: string | null = null, pressed: string | null = null
    const board = new Board(box(host, 'board'), 304, 216, (pen) => {
      const id = looks.find((l) => title.value.startsWith(markOf(l))) ?? (marks.value as LayoutId), s = sceneFor(id), marked = title.value.startsWith(markOf(id))
      const shown: Scene = { ...s, title: title.value, ...(marked && on.checked ? {} : { buttons: s.buttons.filter((b) => b.text).map((b) => ({ ...b, picture: '' })) }) }
      return (on.checked ? paint : plain)(pen, shown, 304, 216, { hover, pressed })
    })
    const idle = (): void => { heard.textContent = title.value.startsWith('ui:') ? (on.checked ? say('The pack knows this mark and draws its menu. Press a button.', 'แพ็กรู้จักเครื่องหมายนี้จึงวาดเมนูของมัน ลองกดปุ่ม') : say('Without the pack the same form is gray. It still works.', 'ถ้าไม่มีแพ็ก ฟอร์มเดียวกันเป็นสีเทา แต่ยังใช้ได้')) : say('No mark: the game draws its own form.', 'ไม่มีเครื่องหมาย: เกมวาดฟอร์มของตัวเอง') }
    const again = (): void => { hover = pressed = null; idle(); board.draw() }
    marks.onchange = () => { title.value = sceneFor(marks.value as LayoutId).title; again() }
    title.oninput = again
    on.onchange = again
    const look = (h: string | null, p: string | null): void => { if (h !== hover || p !== pressed) { hover = h; pressed = p; board.canvas.style.cursor = h ? 'pointer' : ''; board.draw() } }
    board.canvas.onpointermove = (e) => look(board.buttonAt(e)?.id ?? null, pressed)
    board.canvas.onpointerleave = () => look(null, null)
    board.canvas.onpointerdown = (e) => look(hover, board.buttonAt(e)?.id ?? null)
    board.canvas.onpointerup = (e) => {
      const el = board.buttonAt(e)
      if (el && el.id === pressed) { const i = board.now!.screen.builder.indexOf(el, 'form_buttons'); heard.textContent = i === undefined ? say('The server hears: closed', 'เซิร์ฟเวอร์ได้รับ: ปิด') : say(`The server hears: button ${i}`, `เซิร์ฟเวอร์ได้รับ: ปุ่ม ${i}`) }
      look(hover, null)
    }
    const row = box(host, 'controls')
    row.append(field(say('Title that the server sends', 'ชื่อที่เซิร์ฟเวอร์ส่ง'), title), field(say('Mark', 'เครื่องหมาย'), marks), field(say('With your pack', 'มีแพ็กของคุณ'), on))
    host.append(heard)
    again()
  },
  /** The words come from the server, the look from the pack. */
  async values(host) {
    const { paint } = await kit(), name = input('text', 'Alex', { spellcheck: false, maxLength: '20' as never }), coins = input('range', '340', { min: '0', max: '2000', step: '10' } as never), friends = input('range', '3', { min: '0', max: '5' } as never), look = document.createElement('select'), sent = document.createElement('p'), online = ['Sam', 'Robin', 'Kim', 'Mika', 'Noa']
    look.className = 'field'
    look.append(...(['list', 'profile', 'wide'] as const).map((l) => new Option(markOf(l), l)))
    sent.className = 'heard'
    sent.role = 'status'
    const board = new Board(box(host, 'board'), 304, 216, (pen) => {
      const id = look.value as LayoutId, buttons = online.slice(0, Number(friends.value)).map((text) => ({ text, picture: '' })), title = `${markOf(id)}Hello ${name.value}`, text = `Coins: §e${coins.value}`
      sent.textContent = say(`The server sends: ${title} / ${text} / ${buttons.length} buttons`, `เซิร์ฟเวอร์ส่ง: ${title} / ${text} / ${buttons.length} ปุ่ม`)
      while (buttons.length < PLACES[id]) buttons.push({ text: '', picture: '' })
      return paint(pen, { ...sceneFor(id), title, text, buttons }, 304, 216, {})
    })
    for (const i of [name, coins, friends, look]) i.oninput = () => board.draw()
    box(host, 'controls').append(field(say('Player', 'ผู้เล่น'), name), field(say('Coins', 'เหรียญ'), coins), field(say('Friends online', 'เพื่อนที่ออนไลน์'), friends), field(say('Design', 'ดีไซน์'), look))
    host.append(sent)
    board.draw()
  },
  /** The three forms of the game, each beside a design of the same form. */
  async kinds(host) {
    const { paint } = await kit(), plain = menuPainter(createPack('Plain', '', () => ''))
    const rows: [PlainId, LayoutId, string][] = [['form', 'grid', say('Buttons', 'ปุ่ม')], ['input', 'input', say('Fields', 'ช่องกรอก')], ['confirm', 'confirm', say('Two buttons', 'สองปุ่ม')]]
    for (const [id, design, name] of rows) for (const own of [false, true]) {
      const f = document.createElement('figure'), c = document.createElement('figcaption'), s = own ? sceneFor(design) : { ...PLAIN[id], ...(id === 'form' ? { title: 'Games', buttons: sceneFor('grid').buttons.filter((b) => b.text).slice(0, 5).map((b) => ({ text: b.text.replace(/§./g, ''), picture: '' })) } : {}) }
      f.className = 'menu'
      c.append(own ? say(`${name}, with a design`, `${name} แบบมีดีไซน์`) : say(`${name}, drawn by Minecraft`, `${name} ที่ Minecraft วาด`), document.createElement('br'), Object.assign(document.createElement('code'), { textContent: s.title }))
      host.append(f)
      new Board(box(f, 'board'), 304, 216, (pen) => (own ? paint : plain)(pen, s, 304, 216, {})).draw()
      f.append(c)
    }
  },
  /** All menus as they look. */
  async gallery(host) {
    const { paint } = await kit()
    for (const id of Object.keys(PLACES) as LayoutId[]) {
      const f = document.createElement('figure'), c = document.createElement('figcaption'), s = sceneFor(id), code = document.createElement('code')
      f.className = 'menu'
      code.textContent = markOf(id)
      c.append(LAYOUT_NAMES[id], document.createElement('br'), code)
      host.append(f)
      new Board(box(f, 'board'), 304, 216, (pen) => paint(pen, s, 304, 216, {})).draw()
      f.append(c)
    }
  },
  /** Where an element stands: a corner, and a distance from it. */
  anchor(host) {
    const pack = createPack('Demo', '', () => ''), at = { anchor: 'center', w: 90, h: 40, x: 0, y: 0, full: false }, out = document.createElement('pre'), code = document.createElement('code')
    const write = (): string => JSON.stringify({ type: 'image', texture: 'textures/ui/White', color: [0.95, 0.8, 0.3], size: [at.full ? '100% - 20px' : at.w, at.h], anchor_from: at.anchor, anchor_to: at.anchor, offset: [at.x, at.y] })
    const board = new Board(box(host, 'board stagey'), 240, 140, (pen) => {
      pack.editText('ui/demo.json', 'x', `{"namespace":"demo","root":{"type":"panel","size":["100%","100%"],"controls":[{"box":${write()}}]}}`)
      return menuPainter(pack)(pen, newScene({ kind: 'element', element: 'demo.root', title: '' }), 240, 140)
    })
    const draw = (): void => { board.draw(); code.textContent = `"box": {\n  "type": "image",\n  "size": [${at.full ? '"100% - 20px"' : at.w}, ${at.h}],\n  "anchor_from": "${at.anchor}",\n  "anchor_to": "${at.anchor}",\n  "offset": [${at.x}, ${at.y}]\n}` }
    const row = box(host, 'controls'), nine = document.createElement('div')
    nine.className = 'nine'
    nine.role = 'group'
    nine.ariaLabel = 'anchor'
    for (const a of ['top_left', 'top_middle', 'top_right', 'left_middle', 'center', 'right_middle', 'bottom_left', 'bottom_middle', 'bottom_right']) {
      const b = Object.assign(document.createElement('button'), { type: 'button', title: a, ariaLabel: a, ariaPressed: String(a === at.anchor) })
      b.onclick = () => { at.anchor = a; for (const o of nine.children) o.ariaPressed = String(o === b); draw() }
      nine.append(b)
    }
    const slide = (label: string, key: 'w' | 'h' | 'x' | 'y', min: number, max: number): HTMLLabelElement => { const r = input('range', String(at[key]), { min: String(min), max: String(max) }); r.oninput = () => { at[key] = Number(r.value); draw() }; return field(label, r) }
    const full = input('checkbox', '', { className: 'check' })
    full.onchange = () => { at.full = full.checked; draw() }
    row.append(nine, slide(say('Width', 'กว้าง'), 'w', 10, 240), slide(say('Height', 'สูง'), 'h', 10, 140), slide(say('Offset to the right', 'เลื่อนไปทางขวา'), 'x', -80, 80), slide(say('Offset down', 'เลื่อนลง'), 'y', -50, 50), field('100% - 20px', full))
    out.append(code)
    host.append(out)
    draw()
  },
  /** Write with color codes. */
  colors(host) {
    const pack = createPack('Demo', '', () => ''), text = input('text', '§eGold §land bold§r, §bdiamond §oand slanted', { spellcheck: false })
    pack.editText('ui/demo.json', 'x', '{"namespace":"demo","root":{"type":"panel","size":["100%","100%"],"controls":[{"text":{"type":"label","text":"#title_text","bindings":[{"binding_name":"#title_text"}]}}]}}')
    const paint = menuPainter(pack), board = new Board(box(host, 'board stagey'), 260, 34, (pen) => paint(pen, newScene({ kind: 'element', element: 'demo.root', title: text.value }), 260, 34))
    const row = box(host, 'controls'), codes = document.createElement('div')
    codes.className = 'codebar'
    for (const c of '0123456789abcdeflor') { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: `§${c}` }); b.onclick = () => { const i = text.selectionStart ?? text.value.length; text.setRangeText(`§${c}`, i, text.selectionEnd ?? i, 'end'); text.focus(); board.draw() }; codes.append(b) }
    text.oninput = () => board.draw()
    row.append(field(say('Text', 'ข้อความ'), text), codes)
    board.draw()
  },
  /** The same picture stretched, and with borders that keep their size. */
  async slice(host) {
    const { pack } = await kit(), size = { w: 120, h: 60 }
    const demo = createPack('Demo', '', () => ''), from = pack.paths().filter((p) => /^textures\/ui\/menus\/(window|button)\./.test(p))
    demo.editTexts('x', from.filter((p) => p.endsWith('.png') || p.endsWith('.json')).map((p) => [p, pack.bytes(p)!] as const))
    const png = from.find((p) => /window\.png$/.test(p))!, name = png.replace(/\.png$/, '')
    demo.editTexts('x', [['textures/ui/plain.png', pack.bytes(png)!]])
    const board = new Board(box(host, 'board stagey'), 320, 120, (pen) => {
      demo.editText('ui/demo.json', 'x', JSON.stringify({ namespace: 'demo', root: { type: 'panel', size: ['100%', '100%'], controls: [{ a: { type: 'image', texture: 'textures/ui/plain', keep_ratio: false, size: [size.w, size.h], anchor_from: 'left_middle', anchor_to: 'center', offset: [80, 0] } }, { b: { type: 'image', texture: name, size: [size.w, size.h], anchor_from: 'right_middle', anchor_to: 'center', offset: [-80, 0] } }] } }))
      return menuPainter(demo)(pen, newScene({ kind: 'element', element: 'demo.root', title: '' }), 320, 120)
    })
    const row = box(host, 'controls'), slide = (label: string, key: 'w' | 'h', max: number): HTMLLabelElement => { const r = input('range', String(size[key]), { min: '12', max: String(max) }); r.oninput = () => { size[key] = Number(r.value); board.draw() }; return field(label, r) }
    row.append(slide(say('Width', 'กว้าง'), 'w', 150), slide(say('Height', 'สูง'), 'h', 112))
    const p = document.createElement('p')
    p.className = 'heard'
    p.textContent = say('Left: the picture is only stretched. Right: with nine-slice borders.', 'ซ้าย: รูปถูกยืดเฉย ๆ ขวา: ใช้ขอบแบบ nine-slice')
    host.append(p)
    board.draw()
  },
  /** Titles that fill a piece on the screen. */
  piece(host) {
    const pack = createPack('Demo', '', () => ''), title = input('text', 'coins:§e120 coins', { spellcheck: false })
    for (const id of ['coins', 'value', 'bar']) { const p = HUD_PIECES.find((x) => x.id === id); if (p) putHudPiece(pack, p, SKINS.sponge) }
    const paint = menuPainter(pack), board = new Board(box(host, 'board'), 320, 180, (pen) => { pen.fillStyle = '#6ba0d6'; pen.fillRect(0, 0, 320, 180); return paint(pen, newScene({ kind: 'hud', title: title.value, subtitle: '' }), 320, 180) })
    title.oninput = () => board.draw()
    const tries = document.createElement('div')
    tries.className = 'codebar'
    for (const t of ['coins:§e120 coins', 'gold:340', 'bar:65', '§aVICTORY']) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t }); b.onclick = () => { title.value = t; board.draw() }; tries.append(b) }
    box(host, 'controls').append(field(say('Title that the server sends', 'ชื่อที่เซิร์ฟเวอร์ส่ง'), title), tries)
    board.draw()
  },
}
export const play = (host: HTMLElement): void => void Promise.resolve(KINDS[host.dataset.live!]!(host)).then(() => host.classList.add('ready'))
