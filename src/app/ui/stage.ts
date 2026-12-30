import { expand } from '../../core/templates/flow.ts'
import { withoutProgress } from '../../core/templates/menus.ts'
import { answersOf } from './scenes.ts'
import { isObject } from '../../core/ui/library.ts'
import { tr } from '../../core/i18n.ts'
import type { Json } from '../../core/json.ts'
import type { El } from '../../core/ui/build.ts'
import { lengthOf, valueAt } from '../../core/ui/animate.ts'
import { addPixels, listTarget, moveEl, ownValue, placeOfEl, setProps, targetOf } from '../../core/ui/edit.ts'
import { isAuto } from '../../core/ui/auto.ts'
import { freeButton, isFreeBody } from '../../core/ui/free.ts'
import { belongsTo, goesInto, isWhole, isWindow, pickOf, stepInto } from '../../core/ui/group.ts'
import { relocate } from '../../core/ui/wrap.ts'
import { inBox } from '../../core/ui/inbox.ts'
import { Layout, stackAxis, type Box } from '../../core/ui/layout.ts'
import { drawList, newSurface, Painter, type Item, type Surface } from '../../core/ui/paint.ts'
import { covered, drawSafe, type Safe } from '../../core/ui/safe.ts'
import { openScreen, type Screen } from '../../core/ui/screen.ts'
import type { Pack } from '../../core/pack/pack.ts'
import type { Sample } from '../../core/ui/build.ts'
import { onPinch } from '../pinch.ts'
import { rowOf, sortRow } from './sent.ts'
import { ws } from '../workspace.ts'
import { drawWorld } from './background.ts'

export interface View {
  /** Size of the pretended game screen, in its own pixels. */
  width: number
  height: number
  root: string
  sample: Sample
  /** Behaves like in the game instead of editing. */
  play: boolean
  outlines: boolean
  /** How far the game moves everything in from the edges. It does so whether {@link safe} is shown or not. */
  inset: Safe['inset'] | undefined
  /** What the game keeps for itself, if it is to be seen. */
  safe: Safe | null
  backdrop: 'world' | 'dark' | 'light' | 'none'
  state: 'default' | 'hover' | 'pressed'
}

type Handle = readonly [-1 | 0 | 1, -1 | 0 | 1]
/** On the corner, or right outside of something low, where it would cover the words. */
const handleSpot = (hx: number, hy: number, x: number, y: number, w: number, h: number): [number, number] => { const out = h < 30 ? 5 : 0; return [x + ((hx + 1) / 2) * w + hx * out, y + ((hy + 1) / 2) * h + hy * out] }
const HANDLES: Handle[] = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]
interface Drag {
  kind: 'move' | 'size' | 'pan' | 'sort' | 'draw' | 'box'
  x: number
  y: number
  moved: boolean
  handle?: Handle
  els: { el: El; box: Box; offset: Json | undefined; size: Json | undefined }[]
  dx: number
  dy: number
  dw: number
  dh: number
  /** Over a stack: where it would land in it. */
  into?: { parent: El; index: number; line: Box }
  /** Dragged out of a stack: the box that it falls into. */
  out?: El
  /** The press selected something new, so letting go changes nothing. */
  whole?: boolean
  /** Drawing a box with Shift: what is in it so far. */
  found?: El[]
  /** Drawing a box in a window, without Shift: what is meant if nothing is drawn. */
  click?: El
}

/** The picture an element shows, from its property or from the server. Undefined for everything that is no picture. */
export function pictureOf(el: El): string | undefined {
  if (el.type !== 'image') return undefined
  const v = el.bag.get('#texture') ?? el.props.texture
  return typeof v === 'string' && /^[\w./ -]+$/.test(v) ? v : undefined
}

/** Where the pack itself shows something, without what comes from the game. */
export const mine = (pack: Pack, items: readonly Item[]): Box[] => items.filter((i) => { const at = placeOfEl(i.el); return !!at && pack.has(at.file) && targetOf(pack, i.el)?.borrowed === false }).map((i) => i.box)

const SNAP = 5

/**
 * The preview. Draws the screen and reacts to mouse and keys without React, so that dragging runs at the speed of the display. While
 * something is dragged only its numbers change and the layout runs again; the file is written once, at the end.
 */
/** What something that is added asks of its place. */
export interface Need {
  w: number
  h: number
  press: boolean
}
/** Whether something can be seen at a place. What a list cuts off is not there. */
const isOn = (p: { x: number; y: number }, b: Box | undefined): boolean => !!b && [b, b.clip ?? b].every((r) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h)
const NOTHING: Need = { w: 0, h: 0, press: false }

export class Stage {
  screen: Screen | null = null
  zoom = 2
  view: View
  /** Drawing a new element with the mouse instead of selecting. */
  drawing: ((box: { x: number; y: number; w: number; h: number }, parent: El) => void) | null = null
  onChange: () => void = () => {}
  onMenu: (el: El, x: number, y: number) => void = () => {}
  onPlay: (text: string) => void = () => {}
  onSound: (name: string, volume: number, pitch: number) => void = () => {}
  /** A button was pressed in "Try it". Tells whether that led somewhere; otherwise its name is shown. */
  onPress: (button: number) => boolean = () => false
  /** A picture was double clicked, by its path without the ending. */
  onPicture: (name: string) => void = () => {}
  /** A text was clicked twice, to write something else. */
  onText: (el: El) => void = () => {}
  /** Milliseconds of the last full rebuild, for the status line. */
  took = 0

  private readonly content: HTMLCanvasElement
  private readonly over: HTMLCanvasElement
  private readonly painter = new Painter(ws.pictures)
  private pan = { x: 0, y: 0 }
  private size = { w: 0, h: 0 }
  private fitted = false
  /** Zoomed or moved by hand. Until then the view fits itself again whenever the room changes. */
  private touched = false
  private hover: El | null = null
  /** What was pressed in "Try it". It stays, so that the second tab can be edited too. */
  private toggles = new Map<string, number>()
  private pressed: El | null = null
  /** When the last two presses were. The first one of a double click may have been on what lay above. */
  private presses: [number, number] = [-9999, -9999]
  private drag: Drag | null = null
  private scroll = new Map<string, number>()
  /** A list that is being pulled in "Try it": how far it was scrolled, and by how much it moves for a pixel of the pointer. */
  private slide: { list: string; y: number; from: number; per: number; moved: boolean } | null = null
  /** The selection that was last brought into view. */
  private uncovered: string | undefined
  private items: Item[] = []
  private dirty = { build: true, layout: true, items: true, paint: true, over: true }
  private frame = 0
  private guides: { x?: number; y?: number }[] = []
  private world: Surface | null = null
  private readonly stops: (() => void)[] = []
  readonly host: HTMLElement

  constructor(host: HTMLElement, view: View) {
    this.host = host
    this.view = view
    this.content = host.appendChild(document.createElement('canvas'))
    this.over = host.appendChild(document.createElement('canvas'))
    const watch = new ResizeObserver(() => this.resize())
    watch.observe(host)
    const picture = () => this.redraw()
    ws.onPicture.add(picture)
    // letters that come a moment later than the menu
    document.fonts.addEventListener('loadingdone', picture)
    this.stops.push(() => document.fonts.removeEventListener('loadingdone', picture))
    const on = <K extends keyof HTMLElementEventMap>(name: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      host.addEventListener(name, f, o)
      this.stops.push(() => host.removeEventListener(name, f, o))
    }
    this.stops.push(onPinch(host, () => this.cancel(), (factor, at, dx, dy) => {
      this.pan = { x: this.pan.x + dx, y: this.pan.y + dy }
      this.setZoom(this.zoom * factor, at)
    }))
    on('pointerdown', (e) => this.down(e))
    on('pointermove', (e) => this.move(e))
    on('pointerup', (e) => this.up(e))
    on('pointercancel', () => this.cancel())
    on('pointerleave', () => !this.drag && this.setHover(null))
    on('wheel', (e) => this.wheel(e), { passive: false })
    on('dblclick', (e) => {
      if (e.timeStamp - this.presses[0] > 1_000 || this.view.play || this.drawing || this.holds || e.shiftKey) return
      const chosen = this.chosen.at(-1), deep = this.hit(e)
      // into a group first. Text and pictures of a button are opened at once, because that is what people want of a button
      if (chosen && deep && deep !== chosen && goesInto(chosen) && belongsTo(deep, chosen) && !(isWindow(chosen) && deep.type === 'label')) return ws.select([stepInto(deep, chosen).id])
      const p = this.point(e), on = (b: Box) => isOn(p, b)
      // a text, but only where its letters are: beside them is the picture it stands on
      const words = this.items.findLast(({ el, box }) => el.type === 'label' && on(box) && this.reallyShown(el) && this.free(el) && !!box.text?.trim())
      if (words) return this.onText(words.el)
      const under = this.items.findLast(({ el, box }) => on(box) && this.reallyShown(el) && this.free(el) && pictureOf(el))
      if (under) return this.onPicture(pictureOf(under.el)!)
      if (chosen && deep && deep !== chosen && belongsTo(deep, chosen)) ws.select([stepInto(deep, chosen).id])
    })
    on('contextmenu', (e) => {
      e.preventDefault()
      // a finger that stays has its own way
      if ((e as PointerEvent).pointerType === 'touch') return
      const el = this.picked(e)
      if (!el || this.view.play || this.holds) return
      if (!ws.selected.includes(el.id)) ws.select([el.id])
      this.onMenu(el, e.clientX, e.clientY)
    })
    this.stops.push(() => watch.disconnect(), () => ws.onPicture.delete(picture), () => cancelAnimationFrame(this.frame))
    this.resize()
  }

  destroy(): void {
    for (const s of this.stops) s()
    this.content.remove()
    this.over.remove()
  }

  // ---- when to draw ----

  set(view: View): void {
    const old = this.view
    this.view = view
    if (old.width !== view.width || old.height !== view.height) this.fit()
    if (old.play !== view.play) {
      this.scroll.clear()
      this.pressed = this.hover = null
      this.clock = view.play ? performance.now() : null
      this.rebuild()
    } else this.refresh()
  }
  /** What the screen was built from. */
  private basis: unknown[] = []
  private basisNow(): unknown[] {
    const { root, sample, width, height, inset, play, state } = this.view
    return [ws.library, ws.pack?.text('texts/en_US.lang'), ws.gameWords, root, sample, width, height, inset?.[0], inset?.[1], play, state, state === 'default' ? '' : ws.selected.at(-1)]
  }
  /** Something in the workspace has changed. A click changes nothing that the screen is built from, and building is most of the work. */
  refresh(): void {
    if (this.drag?.moved && this.drag.kind !== 'pan') return
    if (!this.screen || this.dirty.build || this.basisNow().some((b, i) => b !== this.basis[i])) return this.rebuild()
    this.dirty.items = true
    this.ask()
  }
  rebuild(): void {
    if (this.drag?.moved && this.drag.kind !== 'pan') return
    this.dirty.build = true
    this.ask()
  }
  redraw(): void {
    this.dirty.paint = true
    this.ask()
  }
  overlay(): void {
    this.dirty.over = true
    this.ask()
  }
  private ask(): void {
    if (!this.frame) this.frame = requestAnimationFrame(() => this.run())
  }

  private run(): void {
    this.frame = 0
    this.animate()
    const d = this.dirty
    this.dirty = { build: false, layout: false, items: false, paint: false, over: false }
    if (d.build) this.build()
    else if (d.layout && this.screen?.root) {
      const layout = new Layout(this.screen.builder, this.options())
      layout.run(this.screen.root)
      this.screen = { ...this.screen, layout }
    }
    if ((d.build || d.layout || d.items) && this.screen?.root) this.items = drawList(this.screen.root, this.screen.layout).filter((i) => !this.away(i.el))
    if (!this.view.play && this.uncover()) return this.ask()
    if (d.build || d.layout || d.items || d.paint) this.paint()
    this.paintOver()
    if (d.build) this.onChange()
    if (this.clock !== null || this.dirty.build) this.ask()
  }

  private options() {
    const pack = ws.pack!, lang = pack.text('texts/en_US.lang')
    return { width: this.view.width, height: this.view.height, inset: this.view.inset, sample: this.view.sample, scroll: this.scroll, chosen: this.toggles, translate: (key: string) => (lang && key ? langLine(lang, key) : undefined) ?? ws.gameWords.get(key) }
  }

  /** The screen as it will be after a change, before it is drawn. */
  next = (): Screen => openScreen(ws.library, this.view.root, this.options())

  private build(): void {
    if (!ws.pack) return
    this.painter.measure()
    this.basis = this.basisNow()
    const start = performance.now(), main = this.view.play ? null : ws.selected.at(-1), state = this.view.state
    // the state of the selected button can be looked at while editing
    const button = this.view.play ? this.buttonOf(this.hover) : state !== 'default' && main ? this.buttonOf(this.find(main)) : null
    const id = button?.id ?? null
    this.screen = openScreen(ws.library, this.view.root, { ...this.options(), hover: this.view.play || state === 'hover' ? id : null, pressed: this.view.play ? (this.pressed?.id ?? null) : state === 'pressed' ? id : null })
    this.took = performance.now() - start
    if (!this.screen.root) this.items = []
    // a press selects, which builds the screen anew under what is held already
    for (const g of this.drag?.els ?? []) g.el = this.find(g.el.id) ?? g.el
    if (this.hover) this.hover = this.find(this.hover.id)
  }

  /** The closest list around an element that has more in it than it shows. */
  private listAt(el: El | null): El | null {
    for (let at = el; at; at = at.parent) {
      const s = this.screen!.layout.scrolls.get(at)
      if (s && s.content > s.view) return at
    }
    return null
  }
  /** The list under the pointer, also where it is over a gap between two lines. */
  private listUnder(e: MouseEvent): El | null {
    const p = this.point(e)
    let found: El | null = null
    for (const [el, s] of this.screen?.layout.scrolls ?? []) {
      const b = this.boxOf(el)
      if (b && s.content > s.view && p.x >= b.x && p.y >= b.y && p.x < b.x + b.w && p.y < b.y + b.h && this.reallyShown(el) && (!found || el.depth > found.depth)) found = el
    }
    return found
  }
  private scrollTo(list: El, to: number): void {
    const s = this.screen!.layout.scrolls.get(list)!
    this.scroll.set(list.id, Math.max(0, Math.min(s.content - s.view, to)))
    this.dirty.layout = true
    this.ask()
  }
  /** Scrolls to a newly selected element that is hidden further up or down in a list. Not while something is dragged. */
  private uncover(): boolean {
    const id = ws.selected.at(-1), el = id === this.uncovered || !id ? null : this.find(id), b = el && this.boxOf(el)
    this.uncovered = id
    const list = b && !this.drag ? this.listAt(el!.parent) : null
    if (!list || !b?.clip) return false
    const above = b.y - b.clip.y, below = b.y + b.h - (b.clip.y + b.clip.h), by = above < 0 ? above : below > 0 ? Math.min(below, above) : 0
    if (by) this.scrollTo(list, (this.scroll.get(list.id) ?? 0) + by)
    return !!by
  }

  private buttonOf(el: El | null): El | null {
    for (let at = el; at; at = at.parent) if (at.type === 'button' || at.type === 'toggle' || at.type === 'dropdown') return at
    return null
  }

  find = (id: string): El | null => this.screen?.all.find((e) => e.id === id) ?? null
  get chosen(): El[] {
    return ws.selected.map(this.find).filter((e): e is El => !!e)
  }
  boxOf = (el: El): Box | undefined => this.screen?.layout.boxes.get(el)

  // ---- drawing ----

  private resize(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight, dpr = devicePixelRatio || 1
    if (!w || !h) return
    this.size = { w, h }
    for (const c of [this.content, this.over]) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const look = this.fitted ? undefined : ws.looks.get('')
    if (look) {
      this.fitted = this.touched = true
      this.zoom = look.zoom
      this.pan = { x: w / 2 - look.x * look.zoom, y: h / 2 - look.y * look.zoom }
    } else if (!this.fitted || !this.touched) this.fit()
    this.redraw()
    // a new size empties the canvas. Waiting for the next frame would show it empty, which blinks
    if (this.screen) {
      cancelAnimationFrame(this.frame)
      this.run()
    }
  }

  /** Remembers what is in the middle, for the next time this pack is opened. */
  private keepLook(): void {
    ws.setLook('', this.touched ? { zoom: this.zoom, x: (this.size.w / 2 - this.pan.x) / this.zoom, y: (this.size.h / 2 - this.pan.y) / this.zoom } : null)
  }

  fit(): void {
    this.touched = false
    this.keepLook()
    const { w, h } = this.size, room = 28
    this.zoom = Math.max(0.25, Math.min(8, Math.min((w - room) / this.view.width, (h - room) / this.view.height)))
    if (this.zoom > 1) this.zoom = Math.floor(this.zoom * 4) / 4
    this.pan = { x: (w - this.view.width * this.zoom) / 2, y: (h - this.view.height * this.zoom) / 2 }
    this.fitted = w > 0
    this.redraw()
    this.onChange()
  }

  setZoom(z: number, at = { x: this.size.w / 2, y: this.size.h / 2 }): void {
    this.touched = true
    const next = Math.max(0.25, Math.min(16, z)), k = next / this.zoom
    this.pan = { x: at.x - (at.x - this.pan.x) * k, y: at.y - (at.y - this.pan.y) * k }
    this.zoom = next
    this.keepLook()
    this.redraw()
    this.onChange()
  }

  private pen(c: HTMLCanvasElement): CanvasRenderingContext2D {
    const pen = c.getContext('2d')!, dpr = devicePixelRatio || 1
    pen.setTransform(1, 0, 0, 1, 0, 0)
    pen.clearRect(0, 0, c.width, c.height)
    pen.setTransform(dpr, 0, 0, dpr, 0, 0)
    return pen
  }

  private paint(): void {
    const pen = this.pen(this.content), dpr = devicePixelRatio || 1, { width, height } = this.view, z = this.zoom * dpr
    pen.setTransform(z, 0, 0, z, Math.round(this.pan.x * dpr), Math.round(this.pan.y * dpr))
    this.backdrop(pen)
    if (!this.screen?.root) return
    pen.save()
    pen.beginPath()
    pen.rect(0, 0, width, height)
    if (this.view.root !== '' && !this.drag) pen.clip()
    this.painter.paint(pen, this.items, this.screen.builder)
    const ref = this.view.play ? null : ws.reference
    if (ref?.shown) {
      // as big as it fits, in the middle
      const { image, opacity, compare } = ref, k = Math.min(width / image.width, height / image.height), w = image.width * k, h = image.height * k
      pen.globalAlpha = compare ? 1 : opacity
      pen.globalCompositeOperation = compare ? 'difference' : 'source-over'
      pen.imageSmoothingEnabled = z * k < 1
      pen.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
    }
    pen.restore()
  }

  /** Something to look at behind menus that are half transparent. Drawn here, so no picture of the game is needed. */
  private backdrop(pen: CanvasRenderingContext2D): void {
    const { width: w, height: h, backdrop } = this.view
    if (backdrop === 'none') {
      pen.fillStyle = pen.createPattern(checker(), 'repeat')!
      pen.fillRect(0, 0, w, h)
      return
    }
    if (backdrop !== 'world') {
      pen.fillStyle = backdrop === 'dark' ? '#17181c' : '#e9e7e0'
      pen.fillRect(0, 0, w, h)
      return
    }
    if (!this.world || this.world.width !== w || this.world.height !== h) this.world = drawWorld(w, h)
    pen.imageSmoothingEnabled = false
    pen.drawImage(this.world, 0, 0)
  }

  private onScreen(b: { x: number; y: number; w: number; h: number }): [number, number, number, number] {
    return [Math.round(b.x * this.zoom + this.pan.x) + 0.5, Math.round(b.y * this.zoom + this.pan.y) + 0.5, Math.round(b.w * this.zoom), Math.round(b.h * this.zoom)]
  }

  private paintOver(): void {
    const pen = this.pen(this.over), s = this.screen
    if (!s?.root) return
    const { safe, width, height } = this.view
    if (safe) {
      pen.save()
      pen.translate(Math.round(this.pan.x), Math.round(this.pan.y))
      pen.scale(this.zoom, this.zoom)
      drawSafe(pen, safe, width, height, covered(safe, mine(ws.pack!, this.items)), 1 / this.zoom)
      pen.restore()
    }
    if (this.view.play) return
    const accent = getComputedStyle(this.host).color
    pen.lineWidth = 1
    if (this.view.outlines) {
      pen.strokeStyle = 'rgb(120 190 255 / 0.4)'
      for (const el of s.all) {
        const b = this.boxOf(el)
        if (b && this.reallyShown(el) && b.w > 0 && b.h > 0) pen.strokeRect(...this.onScreen(b))
      }
    }
    if (this.hover && !this.drag) {
      const b = this.boxOf(this.hover)
      if (b) {
        pen.strokeStyle = accent
        pen.setLineDash([4, 3])
        pen.strokeRect(...this.onScreen(b))
        pen.setLineDash([])
      }
    }
    const chosen = this.chosen
    chosen.forEach((el, i) => {
      const b = this.boxOf(el)
      if (!b) return
      const [x, y, w, h] = this.onScreen(b)
      pen.strokeStyle = '#000a'
      pen.lineWidth = 3
      pen.strokeRect(x, y, w, h)
      pen.strokeStyle = accent
      pen.lineWidth = 1.5
      pen.strokeRect(x, y, w, h)
      if (i < chosen.length - 1 || chosen.length > 1 || this.drag?.kind === 'move') return
      if (!this.canSize(el)) return
      for (const [hx, hy] of HANDLES) {
        if ((!hx && w < 30) || (!hy && h < 30)) continue
        const [cx, cy] = handleSpot(hx, hy, x, y, w, h)
        pen.fillStyle = '#1b1a16'
        pen.fillRect(cx - 5, cy - 5, 10, 10)
        pen.fillStyle = accent
        pen.fillRect(cx - 3.5, cy - 3.5, 7, 7)
      }
    })
    pen.strokeStyle = '#ff5b8a'
    pen.lineWidth = 1
    for (const g of this.guides) {
      pen.beginPath()
      if (g.x !== undefined) {
        const x = Math.round(g.x * this.zoom + this.pan.x) + 0.5
        pen.moveTo(x, 0)
        pen.lineTo(x, this.size.h)
      }
      if (g.y !== undefined) {
        const y = Math.round(g.y * this.zoom + this.pan.y) + 0.5
        pen.moveTo(0, y)
        pen.lineTo(this.size.w, y)
      }
      pen.stroke()
    }
    const d = this.drag
    if (d?.kind === 'sort' && d.moved) {
      // what is taken out follows the pointer
      const taken = this.items.filter(({ el }) => d.els.some((g) => g.el === el || isAbove(g.el, el))).map((i) => ({ ...i, box: { ...i.box, clip: null } }))
      pen.save()
      pen.globalAlpha = 0.75
      pen.translate(this.pan.x + d.dx * this.zoom, this.pan.y + d.dy * this.zoom)
      pen.scale(this.zoom, this.zoom)
      this.painter.paint(pen, taken, s.builder)
      pen.restore()
      if (d.out) {
        pen.setLineDash([4, 3])
        pen.strokeStyle = accent
        pen.strokeRect(...this.onScreen(this.boxOf(d.out)!))
        pen.setLineDash([])
      }
    }
    if (d?.into) {
      const [x, y, w, h] = this.onScreen(d.into.line)
      pen.fillStyle = accent
      pen.fillRect(x - 1.5, y - 1.5, Math.max(3, w), Math.max(3, h))
    }
    if ((d?.kind === 'draw' || d?.kind === 'box') && d.moved) {
      const r = this.onScreen(this.drawn(d))
      pen.strokeStyle = accent
      if (d.kind === 'box') {
        pen.globalAlpha = 0.14
        pen.fillStyle = accent
        pen.fillRect(...r)
        pen.globalAlpha = 1
        pen.lineWidth = 1.5
        for (const el of d.found ?? []) pen.strokeRect(...this.onScreen(this.boxOf(el)!))
        pen.lineWidth = 1
        pen.setLineDash([4, 3])
      }
      pen.strokeRect(...r)
      pen.setLineDash([])
    }
    const main = d?.moved && d.els[0] ? this.boxOf(d.els[0].el) : null
    if (main && (d!.kind === 'size' || d!.kind === 'move')) {
      const n = (v: number) => String(Math.round(v * 10) / 10), text = d!.kind === 'size' ? `${n(main.w)} x ${n(main.h)}` : `${d!.dx > 0 ? '+' : ''}${n(d!.dx)}, ${d!.dy > 0 ? '+' : ''}${n(d!.dy)}`
      const [x, y, w, h] = this.onScreen(main)
      pen.font = '600 12px "Atkinson Hyperlegible Next Variable", sans-serif'
      const tw = pen.measureText(text).width + 12
      pen.fillStyle = accent
      pen.fillRect(x + w / 2 - tw / 2, y + h + 8, tw, 20)
      pen.fillStyle = '#3a2f10'
      pen.fillText(text, x + w / 2 - tw / 2 + 6, y + h + 22)
    }
  }

  // ---- finding things ----

  private point(e: MouseEvent): { x: number; y: number } {
    const r = this.host.getBoundingClientRect()
    return { x: (e.clientX - r.left - this.pan.x) / this.zoom, y: (e.clientY - r.top - this.pan.y) / this.zoom }
  }

  /** Hidden while editing, by the person. In "Try it" everything is there. */
  private away = (el: El): boolean => !this.view.play && ws.isMarked('hidden', el)
  private free = (el: El): boolean => this.view.play || !ws.isMarked('locked', el)

  reallyShown(el: El): boolean {
    if (this.away(el)) return false
    for (let at: El | null = el; at; at = at.parent) if (!at.visible || at.offState) return false
    return true
  }

  /** What is drawn on top at this place. Boxes without a picture only count if nothing else is there. */
  private hit(e: MouseEvent): El | null {
    const p = this.point(e), on = (b: Box | undefined) => isOn(p, b)
    for (let i = this.items.length - 1; i >= 0; i--) if (on(this.items[i]!.box) && this.free(this.items[i]!.el)) return this.items[i]!.el
    let best: El | null = null
    for (const el of this.screen?.all ?? []) if (el.parent && on(this.boxOf(el)) && this.reallyShown(el) && this.free(el) && (!best || el.depth >= best.depth)) best = el
    return best
  }

  /** The picture of an element, or the one in front inside of a button or group. */
  pictureIn(el: El): string | undefined {
    const inner = this.items.findLast((i) => i.el.id.startsWith(`${el.id}/`) && pictureOf(i.el))?.el
    return pictureOf(el) ?? (inner && pictureOf(inner))
  }

  /** The texts and pictures that are seen in an element, the uppermost first. */
  partsIn(el: El): El[] {
    return [...new Set(this.items.filter((i) => i.el.id.startsWith(`${el.id}/`) && this.reallyShown(i.el) && (i.el.type === 'label' ? i.box.text?.trim() : pictureOf(i.el))).map((i) => i.el))].reverse()
  }

  /** What a click here would select. */
  private picked(e: MouseEvent): El | null {
    const el = this.hit(e)
    return el && (e.ctrlKey || e.metaKey ? el : pickOf(el, this.chosen.at(-1)))
  }

  private handleAt(e: MouseEvent): Handle | null {
    const el = this.chosen.length === 1 ? this.chosen[0]! : null, b = el && this.boxOf(el)
    if (!b || !this.canSize(el!)) return null
    const r = this.host.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, [x, y, w, h] = this.onScreen(b), reach = (e as PointerEvent).pointerType === 'touch' ? 20 : 8
    return HANDLES.find(([hx, hy]) => { const [cx, cy] = handleSpot(hx, hy, x, y, w, h); return !((!hx && w < 30) || (!hy && h < 30)) && Math.abs(mx - cx) <= reach && Math.abs(my - cy) <= reach }) ?? null
  }

  private canSize = (el: El): boolean => !!ws.pack && this.free(el) && !!targetOf(ws.pack, el) && !(typeof el.props.size === 'string' && el.props.size.startsWith('@'))

  private setHover(el: El | null): void {
    if (this.hover === el) return
    const before = this.buttonOf(this.hover)
    this.hover = el
    if (this.view.play && before !== this.buttonOf(el)) this.rebuild()
    this.overlay()
  }

  // ---- mouse ----

  // ---- animations ----

  /** When they began to play, or null. In "Try it" they always run, otherwise once on request. */
  private clock: number | null = null
  playAnimations(): void {
    this.clock = performance.now()
    this.ask()
  }

  /** Puts every animated element where it is at this moment. */
  private animate(): void {
    if (this.clock === null || !this.screen) return
    const t = (performance.now() - this.clock) / 1000
    let goesOn = false
    for (const el of this.screen.all) for (const m of el.motions) {
      const v = valueAt(m, t)
      if (v !== undefined) el.props[m.prop] = v
      if (m.prop === 'size' || m.prop === 'offset') this.dirty.layout = true
      const endless = m.loop >= 0 || m.steps.at(-1)!.type.endsWith('flip_book')
      if (t < lengthOf(m) || (endless && this.view.play)) goesOn = true
    }
    this.dirty.paint = true
    if (goesOn) return
    this.clock = null
    if (!this.view.play) this.dirty.build = true // back to how it looks at rest
  }

  private space = false
  /** The hand: every press moves the view, and nothing is selected, moved or pressed. */
  private hand = false
  setHand(on: boolean): void {
    this.hand = on
    this.setHover(null)
    this.host.style.cursor = on ? 'grab' : ''
  }
  private get holds(): boolean {
    return this.space || this.hand
  }
  key(e: KeyboardEvent, down: boolean): void {
    if (e.key === ' ') {
      this.space = down
      this.host.style.cursor = this.holds ? 'grab' : ''
    }
  }

  /** A finger that stays opens the menu of the element. Safari does not tell about it by itself. */
  private held = 0
  private waitForMenu(e: PointerEvent): void {
    clearTimeout(this.held)
    if (e.pointerType === 'mouse' || this.view.play || this.drawing || this.holds) return
    const el = this.picked(e), stop = (m?: PointerEvent): void => {
      if (m?.type === 'pointermove' && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 8) return
      clearTimeout(this.held)
      for (const n of ['pointermove', 'pointerup', 'pointercancel', 'pointerdown'] as const) removeEventListener(n, stop, true)
    }
    if (!el) return
    this.held = window.setTimeout(() => {
      stop()
      this.cancel()
      if (!ws.selected.includes(el.id)) ws.select([el.id])
      this.onMenu(el, e.clientX, e.clientY)
    }, 500)
    // at once, or a quick tap on a slow phone is over before anybody listens. This press itself is past the window already
    for (const n of ['pointermove', 'pointerup', 'pointercancel', 'pointerdown'] as const) addEventListener(n, stop, true)
  }

  private down(e: PointerEvent): void {
    this.host.focus({ preventScroll: true })
    this.presses = [this.presses[1], e.timeStamp]
    if (e.button === 2) return
    this.host.setPointerCapture(e.pointerId)
    this.waitForMenu(e)
    const start = { x: e.clientX, y: e.clientY, moved: false, els: [], dx: 0, dy: 0, dw: 0, dh: 0 }
    if (e.button === 1 || this.holds) {
      this.host.style.cursor = 'grabbing'
      this.drag = { ...start, kind: 'pan' }
      return
    }
    if (this.view.play) {
      const el = this.hit(e), list = this.listUnder(e)
      // the bar is narrow, so a little beside it counts too. A press above or below its handle jumps there
      const bar = list && this.screen!.all.find((x) => x.name === String(list.props.scrollbar_box) && isAbove(list, x)), box = bar && this.boxOf(bar), p = this.point(e), handle = !!box && Math.abs(p.x - box.x - box.w / 2) < 7
      if (list && (handle || e.pointerType === 'touch')) {
        const s = this.screen!.layout.scrolls.get(list)!
        if (handle && (p.y < box.y || p.y > box.y + box.h)) this.scrollTo(list, (this.scroll.get(list.id) ?? 0) + ((p.y - box.y - box.h / 2) * s.content) / s.view)
        this.slide = { list: list.id, y: e.clientY, from: this.scroll.get(list.id) ?? 0, per: (handle ? s.content / s.view : -1) / this.zoom, moved: false }
      }
      this.pressed = handle ? null : this.buttonOf(el)
      if (this.pressed) this.rebuild()
      return
    }
    if (this.drawing) {
      this.drag = { ...start, kind: 'draw' }
      return
    }
    const handle = this.handleAt(e)
    if (handle) {
      this.drag = { ...start, kind: 'size', handle, els: this.grab(this.chosen) }
      return
    }
    if (e.shiftKey) {
      this.drag = { ...start, kind: 'box' }
      return
    }
    const el = this.hit(e)
    if (!el) {
      ws.select([])
      this.drag = { ...start, kind: 'pan' }
      return
    }
    // a press inside the selection keeps it, so that a group can be dragged by everything in it. With Ctrl the one under the pointer is meant
    const exact = e.ctrlKey || e.metaKey, within = !exact && this.chosen.some((c) => belongsTo(el, c))
    const meant = exact ? el : pickOf(el, this.chosen.at(-1))
    // the empty part of a window: a click takes the window, but dragging chooses what lies in the box. A finger moves the view
    if (!within && isWindow(meant)) {
      this.drag = { ...start, kind: e.pointerType === 'touch' ? 'pan' : 'box', click: meant }
      return
    }
    if (!within) ws.select([meant.id])
    const main = this.chosen.at(-1)
    if (!main) return
    const row = this.rowOf(main)
    this.drag = { ...start, kind: row || this.inStack(main) ? 'sort' : 'move', els: this.grab(row ? [row] : this.chosen), whole: !within }
  }

  /** Rows that the server sends are sorted in the example, because the pack has only one for all of them. */
  private sortTo(el: El, parent: El, index: number): void {
    const at = (e: El) => rowOf(this.screen!.builder, e, ws.currentScene), row = at(el), next = parent.children[index], last = parent.children.at(-1)
    const to = next ? at(next)?.index : last && at(last)
    if (!row || el.parent !== parent || to === undefined || to === null) return ws.apply('Sort', moveEl(ws.pack!, el, parent, index))
    ws.changeScene((s) => sortRow(s, row, typeof to === 'number' ? to : to.index + 1))
  }

  /** The row of the example around something that the game made. It has no place of its own, so the whole row is dragged. */
  private rowOf(el: El): El | null {
    if (!targetOf(ws.pack!, el)?.borrowed) return null
    for (let at: El | null = el; at; at = at.parent) if (this.inStack(at) && rowOf(this.screen!.builder, at, ws.currentScene)) return at
    return null
  }

  /** What the server sends for an element: a whole button that the game repeats, or the row of a form that something is in. */
  sentRow(el: El): ReturnType<typeof rowOf> {
    for (let at: El | null = el; at; at = at.parent) {
      const row = rowOf(this.screen!.builder, at, ws.currentScene)
      if (row) return row.list === 'inputs' || (!at.where && (at === el || el.type === 'button')) ? row : null
    }
    return null
  }

  inStack = (el: El): boolean => el.parent?.type === 'stack_panel' && (el.parent.props.use_child_anchors !== true || isAuto(el.parent))

  private grab(els: El[]): Drag['els'] {
    return els.filter((el) => this.boxOf(el) && this.free(el) && targetOf(ws.pack!, el)).map((el) => ({ el, box: { ...this.boxOf(el)! }, offset: ownValue(ws.pack!, el, 'offset') ?? el.props.offset, size: ownValue(ws.pack!, el, 'size') ?? el.props.size }))
  }

  private move(e: PointerEvent): void {
    const d = this.drag, pull = this.slide, list = pull && this.find(pull.list)
    if (pull && list) {
      const by = e.clientY - pull.y
      if (!pull.moved && Math.abs(by) < 5) return
      if (!pull.moved && this.pressed) {
        // it was not meant as a press
        this.pressed = null
        this.rebuild()
      }
      pull.moved = true
      return this.scrollTo(list, pull.from + by * pull.per)
    }
    if (!d) {
      const handle = this.view.play || this.drawing || this.holds ? null : this.handleAt(e)
      this.host.style.cursor = this.holds ? 'grab' : this.drawing ? 'crosshair' : handle ? cursorOf(handle) : ''
      this.setHover(handle || this.holds ? null : this.view.play ? this.hit(e) : this.picked(e))
      return
    }
    const mx = e.clientX - d.x, my = e.clientY - d.y
    if (!d.moved && Math.hypot(mx, my) < 4) return
    d.moved = true
    if (d.kind === 'pan') {
      this.touched = true
      this.pan = { x: this.pan.x + mx, y: this.pan.y + my }
      d.x = e.clientX
      d.y = e.clientY
      this.keepLook()
      this.redraw()
      return
    }
    d.dx = mx / this.zoom
    d.dy = my / this.zoom
    if (d.kind === 'draw') return this.overlay()
    if (d.kind === 'box') {
      d.found = this.screen?.root ? inBox(this.screen.root, this.screen.layout.boxes, this.drawn(d), (el) => ws.hidden.has(el.id) || ws.locked.has(el.id)) : []
      d.found = [...new Set(d.found.map((el) => pickOf(el, undefined)))].filter((el) => el.id !== d.click?.id)
      return this.overlay()
    }
    if (d.kind === 'sort') return this.sort(d, e)
    const free = e.altKey
    if (!free) {
      d.dx = Math.round(d.dx)
      d.dy = Math.round(d.dy)
    }
    this.guides = []
    if (d.kind === 'move') {
      if (e.shiftKey) Math.abs(d.dx) > Math.abs(d.dy) ? (d.dy = 0) : (d.dx = 0)
      const stack = this.stackAt(e, d)
      delete d.into
      if (stack && stack !== d.els[0]?.el.parent) {
        this.sort(d, e)
        d.dx = Math.round(mx / this.zoom)
        d.dy = Math.round(my / this.zoom)
      } else if (!free) this.snap(d, null)
      for (const g of d.els) g.el.props.offset = [addPixels(at(g.offset, 0), d.dx), addPixels(at(g.offset, 1), d.dy)]
    } else this.sizing(d, e, free)
    this.dirty.layout = true
    this.ask()
  }

  private sizing(d: Drag, e: PointerEvent, free: boolean): void {
    const g = d.els[0]
    if (!g) return
    const [hx, hy] = d.handle!
    if (!free) this.snap(d, d.handle!)
    let dw = Math.max(-g.box.w, hx * d.dx), dh = Math.max(-g.box.h, hy * d.dy)
    if (e.shiftKey && hx && hy && g.box.h) {
      // keeps the shape
      const k = Math.max((g.box.w + dw) / g.box.w, (g.box.h + dh) / g.box.h)
      dw = Math.round(g.box.w * k - g.box.w)
      dh = Math.round(g.box.h * k - g.box.h)
    }
    d.dw = dw
    d.dh = dh
    g.el.props.size = [hx ? addPixels(at(g.size, 0) ?? 'default', dw, g.box.w) : (at(g.size, 0) ?? 'default'), hy ? addPixels(at(g.size, 1) ?? 'default', dh, g.box.h) : (at(g.size, 1) ?? 'default')]
    if (this.inStack(g.el)) return
    // the opposite side stays where it is, whatever the anchors are
    const to = anchorOf(g.el.props.anchor_to)
    const [ox, oy] = [hx ? to[0] * dw - (hx < 0 ? dw : 0) : 0, hy ? to[1] * dh - (hy < 0 ? dh : 0) : 0]
    if (ox || oy || ownValue(ws.pack!, g.el, 'offset') !== undefined) g.el.props.offset = [addPixels(at(g.offset, 0), ox), addPixels(at(g.offset, 1), oy)]
  }

  /** Edges and middles of the parent and of the elements beside it attract. */
  private snap(d: Drag, handle: Handle | null): void {
    const main = d.els.at(-1)
    if (!main?.el.parent) return
    const near = SNAP / this.zoom, others = [main.el.parent, ...main.el.parent.children.filter((c) => !d.els.some((g) => g.el === c) && this.reallyShown(c))]
    for (const axis of ['x', 'y'] as const) {
      const side = axis === 'x' ? 'w' : 'h', delta = axis === 'x' ? 'dx' : 'dy', h = handle?.[axis === 'x' ? 0 : 1]
      if (handle && !h) continue
      const lines = others.flatMap((o) => {
        const b = this.boxOf(o)
        return b && b[side] > 0 ? [b[axis], b[axis] + b[side] / 2, b[axis] + b[side]] : []
      })
      const mine = handle ? [h! < 0 ? main.box[axis] : main.box[axis] + main.box[side]] : [main.box[axis], main.box[axis] + main.box[side] / 2, main.box[axis] + main.box[side]]
      let best = near, by: number | null = null, line = 0
      for (const m of mine) for (const l of lines) {
        const off = l - (m + d[delta])
        if (Math.abs(off) < best) {
          best = Math.abs(off)
          by = off
          line = l
        }
      }
      if (by === null) continue
      d[delta] = Math.round((d[delta] + by) * 2) / 2 // half pixels at most, so that files keep readable numbers
      this.guides.push({ [axis]: line })
    }
  }

  /** Whether all that is dragged is written in the pack, so that it can go into another box. */
  private loose = (d: Drag): boolean => d.els.length > 0 && d.els.every(({ el }) => { const t = targetOf(ws.pack!, el); return !!t && !t.borrowed && !this.rowOf(el) && t.path.length > 2 })

  /** The stack under the pointer that takes what is dragged: the one it comes from, or any auto layout. */
  private stackAt(e: PointerEvent, d: Drag): El | null {
    const p = this.point(e), from = d.els[0]?.el.parent, can = this.loose(d)
    let best: El | null = null
    for (const s of this.screen!.all) {
      if (s.type !== 'stack_panel' || (s !== from && !(can && isAuto(s) && !targetOf(ws.pack!, s)?.borrowed)) || !this.reallyShown(s) || d.els.some(({ el }) => el === s || isAbove(el, s))) continue
      const b = this.boxOf(s), near = s === from ? 12 : 2
      if (b && p.x >= b.x - near && p.y >= b.y - near && p.x < b.x + b.w + near && p.y < b.y + b.h + near && (!best || s.depth > best.depth)) best = s
    }
    return best
  }

  private sort(d: Drag, e: PointerEvent): void {
    const el = d.els[0]?.el, from = el?.parent, parent = el && this.stackAt(e, d)
    delete d.into
    delete d.out
    if (parent) {
      const p = this.point(e), axis = stackAxis(parent), list = parent.children.filter((c) => this.reallyShown(c)), pb = this.boxOf(parent)!
      let index = list.length
      for (let i = 0; i < list.length; i++) {
        const b = this.boxOf(list[i]!)!
        if (axis === 0 ? p.x < b.x + b.w / 2 : p.y < b.y + b.h / 2) {
          index = i
          break
        }
      }
      const next = list[index], b = next ? this.boxOf(next)! : null, last = list.at(-1) ? this.boxOf(list.at(-1)!)! : pb
      const line = axis === 0 ? { ...pb, x: b ? b.x : last.x + last.w, w: 0 } : { ...pb, y: b ? b.y : last.y + last.h, h: 0 }
      d.into = { parent, index: next ? parent.children.indexOf(next) : parent.children.length, line }
    } else if (from && this.loose(d)) {
      // out of the stack, into the box around it
      for (let at = from.parent; at && !d.out; at = at.parent) if (at.type !== 'stack_panel' && CONTAINERS.has(at.type) && at.type !== 'image' && listTarget(ws.pack!, at)?.borrowed === false) d.out = at
    } else if (from) {
      // rows of the server stay in their list, wherever the pointer is
      const p = this.point(e), pb = this.boxOf(from)!, inside = new PointerEvent('pointermove', { clientX: e.clientX + (Math.max(pb.x, Math.min(pb.x + pb.w - 1, p.x)) - p.x) * this.zoom, clientY: e.clientY + (Math.max(pb.y, Math.min(pb.y + pb.h - 1, p.y)) - p.y) * this.zoom })
      if (this.stackAt(inside, d)) return this.sort(d, inside)
    }
    this.overlay()
  }

  private drawn(d: Drag): { x: number; y: number; w: number; h: number } {
    const r = this.host.getBoundingClientRect(), x = (d.x - r.left - this.pan.x) / this.zoom, y = (d.y - r.top - this.pan.y) / this.zoom
    return { x: Math.round(Math.min(x, x + d.dx)), y: Math.round(Math.min(y, y + d.dy)), w: Math.round(Math.abs(d.dx)), h: Math.round(Math.abs(d.dy)) }
  }

  private up(e: PointerEvent): void {
    const d = this.drag
    this.drag = null
    this.guides = []
    if (this.view.play) {
      const b = this.pressed
      this.pressed = this.slide = null
      if (b) {
        // the press has drawn the menu anew, so its element is another one by now, with the same id
        const now = this.buttonOf(this.hit(e))
        if (now && b.id === now.id) this.report(now)
        this.rebuild()
      } else if (ws.currentScene.kind === 'input') {
        // only the game can take an answer
        const el = this.hit(e), row = el && this.sentRow(el), { kind, options = [] } = (row && ws.currentScene.inputs?.[row.index]) || {}
        if (kind === 'input') this.onPlay(tr('Players type here'))
        else if (kind === 'dropdown') this.onPlay(tr('Players choose here: {0}', options.join(', ')))
        else if (kind === 'slider' || kind === 'step_slider') this.onPlay(tr('Players drag this'))
      }
      return
    }
    if (!d) return
    try {
      if (d.kind === 'draw') {
        const draw = this.drawing!, box = d.moved ? this.drawn(d) : { ...this.drawn(d), w: 0, h: 0 }
        this.drawing = null
        const parent = this.containerAt(e)
        if (parent) draw(box, parent)
      } else if (d.kind === 'box' && d.moved) ws.select([...new Set([...(d.click ? [] : ws.selected), ...(d.found ?? []).map((x) => x.id)])])
      else if (!d.moved && d.click && !e.shiftKey) ws.select([d.click.id])
      else if (!d.moved && e.shiftKey) {
        // adds one element or takes it away, also when the click lands on a handle
        const el = this.picked(e)
        if (el) ws.select(ws.selected.includes(el.id) ? ws.selected.filter((i) => i !== el.id) : [...ws.selected, el.id])
      } else if (d.moved && d.into && d.els[0]!.el.parent === d.into.parent) this.sortTo(d.els[0]!.el, d.into.parent, d.into.index)
      else if (d.moved && (d.into || d.out)) {
        // the boxes from before the drag, because a free element has moved with the pointer
        const boxes = new Map(d.els.map((g) => [g.el, g.box])), r = relocate(ws.pack!, d.els.map((g) => g.el), d.into?.parent ?? d.out!, (el) => boxes.get(el) ?? this.boxOf(el), d.into ? { index: d.into.index } : { dx: Math.round(d.dx), dy: Math.round(d.dy) })
        ws.apply(tr('Move'), r.edits)
        ws.select(r.ids)
      }
      else if (d.moved && (d.kind === 'move' || d.kind === 'size')) {
        const edits = new Map<string, string>()
        for (const g of d.els) setProps(ws.pack!, ws.library, g.el, d.kind === 'move' ? { offset: g.el.props.offset! } : { [isWindow(g.el) && ownValue(ws.pack!, g.el, 'size') === undefined ? '$size' : 'size']: g.el.props.size!, ...(changed(g.el.props.offset, g.offset) ? { offset: g.el.props.offset! } : {}) }, edits)
        ws.apply(d.kind === 'move' ? tr('Move') : 'Resize', edits)
      } else if (!d.moved && !d.whole && d.kind !== 'pan' && !e.shiftKey) {
        // one of several, or something in a selected box. A group stays selected, only a double click goes into it
        const el = this.hit(e), only = this.chosen.length === 1 ? this.chosen[0]! : undefined
        if (el && !(only && isWhole(only) && belongsTo(el, only))) ws.select([pickOf(el, only).id])
      }
    } catch (error) {
      this.onPlay(error instanceof Error ? error.message : String(error))
    }
    // dragging has moved the elements themselves, a click has not
    d.moved && d.kind !== 'pan' ? this.rebuild() : this.refresh()
    this.onChange()
  }

  cancel(): void {
    this.drag = this.slide = null
    this.drawing = null
    this.guides = []
    this.rebuild()
    this.onChange()
  }

  /** Where something that is dropped here would go: the element, the place in it, and whether it can lie anywhere in it. */
  spotAt(e: MouseEvent, need = NOTHING): { into: El; x: number; y: number; box: Box; free: boolean } | null {
    const r = this.host.getBoundingClientRect(), p = this.point(e)
    if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) return null
    const into = this.inFree(this.fitting(this.hit(e) ?? this.screen?.root ?? null, need)), box = into && this.boxOf(into)
    return into && box ? { into, x: Math.round(p.x), y: Math.round(p.y), box, free: !['stack_panel', 'grid'].includes(into.type) } : null
  }
  /** Shows where something would go that is dragged over the preview. */
  aim(e: MouseEvent | null, need = NOTHING): boolean {
    const spot = e && this.spotAt(e, need)
    this.hover = spot?.into ?? null
    this.redraw()
    return !!spot
  }
  middle(need = NOTHING): El | null {
    const r = this.host.getBoundingClientRect()
    return this.inFree(this.fitting(this.hit(new MouseEvent('click', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })) ?? this.screen?.root ?? null, need))
  }
  /** In how many places of the screen a change of this element's content shows, because they share one definition. */
  copies(el: El): number {
    const key = (e: El) => { const t = listTarget(ws.pack!, e); return t && t.file + t.path.join('/') }, own = key(el)
    return this.screen!.all.filter((e) => e.name === el.name && key(e) === own).length
  }

  /**
   * The closest element around this one that has room for it, best one that is not shared with other places. A thing to press never
   * goes into a button. Without any room: the biggest one. Simple things go exactly where they are dropped.
   */
  private fitting(from: El | null, need: Need): El | null {
    let biggest: El | null = null, most = -1, shared: El | null = null
    for (let el = from; el; el = el.parent) {
      if (!CONTAINERS.has(el.type) || el.type === 'image' || !listTarget(ws.pack!, el) || (need.press && this.buttonOf(el))) continue
      const b = this.boxOf(el)
      if (!b) continue
      const room = [b.w, b.h]
      // what is in a stack already takes its part
      if (el.type === 'stack_panel') for (const c of el.children) room[stackAxis(el)]! -= this.boxOf(c)?.[stackAxis(el) ? 'h' : 'w'] ?? 0
      if (room[0]! >= need.w && room[1]! >= need.h) {
        if ((!need.w && !need.press) || this.copies(el) < 2) return el
        shared ??= el
      }
      if (b.w * b.h > most) [biggest, most] = [el, b.w * b.h]
    }
    return shared ?? biggest
  }

  /** The innermost box at this place that children can be put into. */
  private containerAt(e: MouseEvent): El | null {
    let el = this.hit(e) ?? this.screen?.root ?? null
    // a picture can hold children too, but what is drawn onto a background belongs to the panel around it
    while (el && (!CONTAINERS.has(el.type) || el.type === 'image' || !listTarget(ws.pack!, el))) el = el.parent
    return this.inFree(el)
  }

  /** In a free menu everything new belongs beside its buttons: not into one of them, and not behind the menu. */
  inFree(el: El | null): El | null {
    const body = this.screen?.all.find((e) => isFreeBody(e) && this.reallyShown(e))
    return !body || !el || (el !== body && isAbove(body, el) && !freeButton(el)) ? el : body
  }

  private switchOver(b: El): void {
    const { builder } = this.screen!, { group, index } = builder.toggleOf(b)
    if (group !== null) this.toggles.set(group, index)
    else this.toggles.set(b.id, builder.value(b, '#toggle_state') ? 0 : 1)
    // a choice closes the list it was made in
    if (b.type !== 'dropdown') for (let at = b.parent; at; at = at.parent) if (isObject(at.props.property_bag) && at.props.property_bag['#is_dropdown'] === true) for (const e of this.screen!.all) if (e.type === 'dropdown') this.toggles.set(e.id, 0)
  }

  private report(b: El): void {
    const maps = Array.isArray(b.props.button_mappings) ? b.props.button_mappings : [], action = maps.map((m) => (m as { to_button_id?: string }).to_button_id).find((t) => t)
    const answer = ['popup_dialog.left_button', 'popup_dialog.rightcancel_button'].indexOf(action ?? ''), i = answer >= 0 ? answer : (this.screen!.builder.indexOf(b, 'form_buttons') ?? this.screen!.builder.indexOf(b))
    if (typeof b.props.sound_name === 'string') this.onSound(b.props.sound_name, Number(b.props.sound_volume ?? 1), Number(b.props.sound_pitch ?? 1))
    if (b.type !== 'button') return this.switchOver(b)
    if (i !== undefined && this.onPress(i)) return
    if (i === undefined && /close|exit|cancel/.test(`${b.name} ${action ?? ''}`)) return this.onPlay(tr('Players close the menu with this'))
    if (i === undefined) return this.onPlay(tr('Pressed "{0}": {1}', b.name, action ?? tr('does nothing')))
    const words = withoutProgress(answer >= 0 ? answersOf(ws.currentScene)[answer]! : (expand(ws.currentScene)[i]?.button.text ?? '')).replace(/§./g, '').split('\n')[0]
    this.onPlay(words ? tr('The server hears “{0}”, button {1}', words, i) : tr('The server hears button {0}', i))
  }

  private wheel(e: WheelEvent): void {
    e.preventDefault()
    const r = this.host.getBoundingClientRect(), at = { x: e.clientX - r.left, y: e.clientY - r.top }
    if (!e.ctrlKey && !e.metaKey) {
      const list = this.view.play || e.altKey ? this.listUnder(e) : null
      if (list) return this.scrollTo(list, (this.scroll.get(list.id) ?? 0) + e.deltaY / 4)
      if (e.shiftKey || Math.abs(e.deltaX) > 0) {
        this.touched = true
        this.pan = { x: this.pan.x - (e.deltaX || e.deltaY), y: this.pan.y - (e.shiftKey ? 0 : e.deltaY) }
        this.keepLook()
        return this.redraw()
      }
    }
    this.setZoom(this.zoom * Math.exp(-e.deltaY * (e.ctrlKey && Math.abs(e.deltaY) < 20 ? 0.012 : 0.0016)), at)
  }

  /** Moves the selection by whole pixels, for the arrow keys. */
  nudge(dx: number, dy: number): void {
    const edits = new Map<string, string>(), els = this.chosen.filter(this.free)
    if (els.length === 1 && (this.rowOf(els[0]!) || this.inStack(els[0]!))) {
      const el = this.rowOf(els[0]!) ?? els[0]!, parent = el.parent!, i = parent.children.indexOf(el), by = stackAxis(parent) === 0 ? dx : dy, to = by < 0 ? i - 1 : i + 2
      if (by && to >= 0 && to <= parent.children.length) this.sortTo(el, parent, to)
      return
    }
    for (const el of els) {
      const o = ownValue(ws.pack!, el, 'offset') ?? el.props.offset
      setProps(ws.pack!, ws.library, el, { offset: [addPixels(at(o, 0), dx), addPixels(at(o, 1), dy)] }, edits)
    }
    ws.apply(tr('Move with the arrow keys'), edits, true)
  }

  /**
   * A picture for showing it to others, also with what is hidden while editing. With {@link only} it is cut to the menu, without anything
   * behind it.
   */
  async picture(scale: number, only: boolean): Promise<Blob> {
    const { screen, view } = this, items = screen?.root ? drawList(screen.root, screen.layout) : [], seen = items.map((i) => i.box).filter((b) => b.w > 0 && b.h > 0)
    const x = Math.max(0, Math.floor(Math.min(...seen.map((b) => b.x)))), y = Math.max(0, Math.floor(Math.min(...seen.map((b) => b.y))))
    const part = only && seen.length ? { x, y, w: Math.min(view.width, Math.ceil(Math.max(...seen.map((b) => b.x + b.w)))) - x, h: Math.min(view.height, Math.ceil(Math.max(...seen.map((b) => b.y + b.h)))) - y } : { x: 0, y: 0, w: view.width, h: view.height }
    const s = newSurface(part.w * scale, part.h * scale), pen = s.getContext('2d') as OffscreenCanvasRenderingContext2D
    pen.setTransform(scale, 0, 0, scale, -part.x * scale, -part.y * scale)
    if (!only && view.backdrop !== 'none') this.backdrop(pen as unknown as CanvasRenderingContext2D)
    if (screen) this.painter.paint(pen, items, screen.builder)
    return s instanceof OffscreenCanvas ? s.convertToBlob({ type: 'image/png' }) : new Promise((done) => s.toBlob((b) => done(b!)))
  }
}

export const CONTAINERS = new Set(['panel', 'stack_panel', 'image', 'button', 'input_panel', 'collection_panel', 'grid', 'screen', 'toggle', 'custom'])
const at = (v: Json | undefined, i: number): Json | undefined => (Array.isArray(v) ? v[i] : undefined)
const changed = (a: Json | undefined, b: Json | undefined): boolean => JSON.stringify(a) !== JSON.stringify(b)
const isAbove = (a: El, el: El): boolean => {
  for (let p = el.parent; p; p = p.parent) if (p === a) return true
  return false
}
const cursorOf = ([x, y]: Handle): string => (x && y ? (x === y ? 'nwse-resize' : 'nesw-resize') : x ? 'ew-resize' : 'ns-resize')
function anchorOf(v: Json | undefined): [number, number] {
  const s = String(v ?? 'center')
  return [s.includes('left') ? 0 : s.includes('right') ? 1 : 0.5, s.includes('top') ? 0 : s.includes('bottom') ? 1 : 0.5]
}

let known: { text: string; lines: Map<string, string> } | null = null
function langLine(text: string, key: string): string | undefined {
  if (known?.text !== text) known = { text, lines: new Map(text.split(/\r?\n/).filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/\t+##.*$/, '')])) }
  return known.lines.get(key)
}

let checks: Surface | null = null
function checker(): Surface {
  if (!checks) {
    checks = newSurface(8, 8)
    const p = checks.getContext('2d') as OffscreenCanvasRenderingContext2D
    p.fillStyle = '#777'
    p.fillRect(0, 0, 8, 8)
    p.fillStyle = '#888'
    p.fillRect(0, 0, 4, 4)
    p.fillRect(4, 4, 4, 4)
  }
  return checks
}
