import type { Look } from '../workspace.ts'
import { tr } from '../../core/i18n.ts'
import { alpha, bytesOf, createBitmap, cut, inside, intersect, over, toHsv, fromHsv, type Bitmap, type Rect } from '../../core/pixel/image.ts'
import type { PixelDoc } from '../../core/pixel/doc.ts'
import { brush, dithered, ellipse, lasso, line, pixelPerfect, rectangle, similar, type Point } from '../../core/pixel/shapes.ts'
import { usedFields } from '../../core/pixel/glyphs.ts'
import { textBitmap } from '../../core/pixel/letters.ts'
import { faceOf, writeText, type Face } from './faces.ts'
import { FONT_HEIGHT, letterTop } from '../../core/ui/font.ts'
import { onPinch } from '../pinch.ts'

export type ToolName = 'pencil' | 'eraser' | 'fill' | 'line' | 'rect' | 'ellipse' | 'pick' | 'select' | 'lasso' | 'wand' | 'move' | 'shade' | 'text' | 'hand'

/** The first and last column with something in it, because the game leaves the empty ones out. An empty field counts as full. */
export function inkIn(b: Bitmap): { x: number; w: number } {
  let from = b.width, to = -1
  for (let i = 0; i < b.px.length; i++) if (alpha(b.px[i]!)) [from, to] = [Math.min(from, i % b.width), Math.max(to, i % b.width)]
  return to < 0 ? { x: 0, w: b.width } : { x: from, w: to - from + 1 }
}

export interface PixelOptions {
  tool: ToolName
  color: number
  /** For the right mouse button. */
  second: number
  size: number
  round: boolean
  /** Shapes are filled instead of outlined. */
  filled: boolean
  /** Leaves out the corners of lines drawn by hand. */
  perfect: boolean
  mirrorX: boolean
  mirrorY: boolean
  /** Share of the pixels that are drawn, 1 is all. */
  dither: number
  tolerance: number
  /** Fill and wand only take pixels that touch each other. */
  connected: boolean
  grid: boolean
  /** Shows the picture repeated around itself. */
  tiled: boolean
  onion: boolean
  /** Letters beside and in the fields of a glyph sheet, as big as they are in the game. */
  reference: boolean
  /** What the text tool writes. */
  text: string
  bold: boolean
  shadow: boolean
  letters: number
  face?: Face
}

const NAMES: Record<ToolName, string> = { hand: tr('Hand tool'), pencil: tr('Pencil'), eraser: tr('Eraser'), fill: tr('Fill'), line: tr('Line'), rect: tr('Rectangle'), ellipse: tr('Ellipse'), pick: 'Pick', select: tr('Select'), lasso: tr('Select'), wand: tr('Select'), move: tr('Move'), shade: 'Shade', text: tr('Text') }
const MOST_ZOOM = 64

const tiles = new Map<boolean, HTMLCanvasElement>()
/** What stands behind transparent pixels, squares of 8. */
function checkered(pen: CanvasRenderingContext2D, dark: boolean): CanvasPattern {
  let tile = tiles.get(dark)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = tile.height = 16
    const p = tile.getContext('2d')!
    p.fillStyle = dark ? '#3b3a35' : '#dcdbd5'
    p.fillRect(0, 0, 16, 16)
    p.fillStyle = dark ? '#33322d' : '#f3f2ec'
    p.fillRect(0, 0, 8, 8)
    p.fillRect(8, 8, 8, 8)
    tiles.set(dark, tile)
  }
  return pen.createPattern(tile, 'repeat')!
}

/** Room for the letters on each side of a single glyph. */
const BESIDE = 20

const written = new Map<string, OffscreenCanvas>()
/** White letters as a picture. */
export function lettering(text: string): OffscreenCanvas {
  let s = written.get(text)
  if (!s) {
    const { bitmap: b, missing } = textBitmap({ text, color: 0xffffffff, bold: false, shadow: false, scale: 1 })
    s = new OffscreenCanvas(b?.width || 1, b?.height || 1)
    let pen = s.getContext('2d')!
    // letters of other alphabets come from the computer, as in the preview of a menu: the game does not have the ones of the text tool
    if (missing.length || !b || /[\u0e00-\u0e7f]/.test(text)) {
      const font = '600 8px "Form Thai", sans-serif'
      pen.font = font
      s = new OffscreenCanvas(Math.ceil(pen.measureText(text).width) || 1, 12)
      pen = s.getContext('2d')!
      pen.font = font
      pen.fillStyle = '#fff'
      pen.fillText(text, 0, 8)
    } else pen.putImageData(new ImageData(bytesOf(b), b.width, b.height), 0, 0)
    written.set(text, s)
  }
  return s
}

/** The drawing area. Works directly on the document and only repaints what a stroke has touched. */
export class PixelStage {
  zoom = 16
  cell = 0
  /** Glyph sheets and animations can show one cell alone. */
  alone = false
  options: PixelOptions
  /** Lines of a stretchable picture: left, top, right, bottom. Null: it has none. */
  slices: [number, number, number, number] | null = null
  at: Point | null = null
  onColor: (c: number, second: boolean) => void = () => {}
  onChange: () => void = () => {}
  onSlices: (s: [number, number, number, number], done: boolean) => void = () => {}
  onText: (t: string) => void = () => {}
  /** Something was drawn in this color. */
  onUse: (color: number) => void = () => {}
  /** The view was zoomed or moved by hand, or fits itself again (null). */
  onLook: (look: Look | null) => void = () => {}

  private readonly doc: PixelDoc
  private readonly host: HTMLElement
  private readonly view: HTMLCanvasElement
  private image: OffscreenCanvas
  private pan = { x: 0, y: 0 }
  private size = { w: 0, h: 0 }
  private frame = 0
  private fitted = false
  /** Zoomed or moved by hand. Until then the view fits itself again whenever the room changes. */
  private touched = false
  /** Steps in the history when the button went down. */
  private before = Infinity
  private stroke: { button: number; path: Point[]; started: boolean; pan?: { x: number; y: number }; slice?: number; lift?: { bitmap: Bitmap; x: number; y: number; mask: Uint8Array | null; copy: boolean }; touched?: Set<number>; from: Point; keep?: Uint8Array | null } | null = null
  private readonly stops: (() => void)[] = []
  private space = false
  private pencil = false
  /** How it was shown the last time. */
  private first: Look | undefined
  private playing: { fps: number; since: number; back: number } | null = null

  constructor(host: HTMLElement, doc: PixelDoc, options: PixelOptions, look?: Look) {
    this.first = look
    this.host = host
    this.doc = doc
    this.options = options
    this.view = host.appendChild(document.createElement('canvas'))
    this.image = new OffscreenCanvas(doc.width, doc.height)
    this.upload(null)
    const watch = new ResizeObserver(() => this.resize())
    watch.observe(host)
    const on = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      host.addEventListener(n, f, o)
      this.stops.push(() => host.removeEventListener(n, f, o))
    }
    this.stops.push(onPinch(host, () => this.cancel(), (factor, at, dx, dy) => {
      this.pan = { x: this.pan.x + dx, y: this.pan.y + dy }
      this.setZoom(this.zoom * factor, at)
    }))
    on('pointerdown', (e) => this.down(e))
    on('pointermove', (e) => this.move(e))
    on('pointerup', (e) => this.up(e))
    on('pointercancel', () => this.cancel())
    on('pointerleave', () => ((this.at = null), this.ask(), this.onChange()))
    on('contextmenu', (e) => e.preventDefault())
    on('wheel', (e) => this.wheel(e), { passive: false })
    this.stops.push(doc.subscribe((r) => {
      this.upload(r)
      this.ask()
    }), () => watch.disconnect(), () => cancelAnimationFrame(this.frame))
    this.resize()
  }

  destroy(): void {
    for (const s of this.stops) s()
    this.view.remove()
  }

  /** Which fields of a glyph sheet are empty. Looked at again after each change. */
  private blank: boolean[] | null = null

  private upload(r: Rect | null): void {
    const flat = this.doc.flatten()
    this.blank = null
    if (this.image.width !== flat.width || this.image.height !== flat.height) {
      this.image = new OffscreenCanvas(flat.width, flat.height)
      this.fitted = false
      r = null
      if (this.cell >= this.doc.cellCount) this.cell = Math.max(0, this.doc.cellCount - 1)
      queueMicrotask(() => this.fitted || this.fit())
    }
    const part = r ? intersect(r, this.doc.bounds) : this.doc.bounds
    if (!part.w || !part.h) return
    const b = r ? cut(flat, part) : flat
    this.image.getContext('2d')!.putImageData(new ImageData(bytesOf(b), b.width, b.height), part.x, part.y)
  }

  /** The part of the picture that is shown and drawn on. */
  get area(): Rect {
    return this.doc.cells && (this.alone || this.doc.cells.kind === 'frames') ? this.doc.cellRect(this.shownCell) : this.doc.bounds
  }
  private get shownCell(): number {
    const p = this.playing
    return p ? Math.floor(((performance.now() - p.since) / 1000) * p.fps) % this.doc.cellCount : Math.min(this.cell, this.doc.cellCount - 1)
  }

  play(fps: number | null): void {
    this.playing = fps ? { fps, since: performance.now(), back: this.cell } : null
    this.ask()
  }

  // ---- drawing ----

  ask(): void {
    if (!this.frame) this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.paint()
      if (this.playing) this.ask()
    })
  }

  private resize(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight, dpr = devicePixelRatio || 1
    if (!w || !h) return
    this.size = { w, h }
    this.view.width = Math.round(w * dpr)
    this.view.height = Math.round(h * dpr)
    if (this.first) {
      const { zoom, x, y } = this.first
      this.first = undefined
      this.fitted = this.touched = true
      this.zoom = zoom
      this.pan = { x: Math.round(w / 2 - x * zoom), y: Math.round(h / 2 - y * zoom) }
    } else if (!this.fitted || !this.touched) this.fit()
    // a new size empties the canvas. Waiting for the next frame would show it empty, which blinks
    this.paint()
  }

  private keepLook(): void {
    this.onLook(this.touched ? { zoom: this.zoom, x: (this.size.w / 2 - this.pan.x) / this.zoom, y: (this.size.h / 2 - this.pan.y) / this.zoom } : null)
  }

  fit(): void {
    this.touched = false
    this.keepLook()
    const a = this.area, beside = this.letters && this.alone ? BESIDE * 2 : 0, k = Math.min((this.size.w - 48) / (a.w + beside), (this.size.h - 48) / a.h) / (this.options.tiled ? 3 : 1)
    this.zoom = Math.max(0.5, Math.min(MOST_ZOOM, k >= 1 ? Math.floor(k) : k))
    this.pan = { x: Math.round((this.size.w - a.w * this.zoom) / 2), y: Math.round((this.size.h - a.h * this.zoom) / 2) }
    this.fitted = this.size.w > 0
    this.ask()
    this.onChange()
  }

  /** A noticeable step: big pixels stay whole ones on the screen. */
  step(z: number, at?: { x: number; y: number }): void {
    this.setZoom(z > 4 ? (z > this.zoom ? Math.ceil(z) : Math.floor(z)) : z, at)
  }

  setZoom(z: number, at = { x: this.size.w / 2, y: this.size.h / 2 }): void {
    this.touched = true
    const next = Math.max(0.5, Math.min(MOST_ZOOM, z)), k = next / this.zoom
    this.pan = { x: at.x - (at.x - this.pan.x) * k, y: at.y - (at.y - this.pan.y) * k }
    this.zoom = next
    this.keepLook()
    this.ask()
    this.onChange()
  }

  private paint(): void {
    const pen = this.view.getContext('2d')!, dpr = devicePixelRatio || 1, z = this.zoom, a = this.area, o = this.options, { x: px, y: py } = this.pan, w = a.w * z, h = a.h * z
    pen.setTransform(dpr, 0, 0, dpr, 0, 0)
    pen.clearRect(0, 0, this.size.w, this.size.h)
    pen.save()
    pen.beginPath()
    if (o.tiled) pen.rect(px - w, py - h, w * 3, h * 3)
    else pen.rect(px, py, w, h)
    pen.clip()
    const dark = matchMedia('(prefers-color-scheme: dark)').matches !== (document.documentElement.dataset.theme === 'light') && document.documentElement.dataset.theme !== 'light'
    pen.fillStyle = checkered(pen, dark)
    pen.fillRect(0, 0, this.size.w, this.size.h)
    pen.imageSmoothingEnabled = z < 1
    const frames = this.doc.cells?.kind === 'frames'
    if (frames && o.onion && !this.playing && this.cell > 0) {
      const b = this.doc.cellRect(this.cell - 1)
      pen.globalAlpha = 0.28
      pen.drawImage(this.image, b.x, b.y, b.w, b.h, px, py, w, h)
      pen.globalAlpha = 1
    }
    for (const [tx, ty] of o.tiled ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 0]] : [[0, 0]]) pen.drawImage(this.image, a.x, a.y, a.w, a.h, px + tx! * w, py + ty! * h, w, h)
    pen.restore()
    if (this.playing) return

    const lineAt = (x0: number, y0: number, x1: number, y1: number) => {
      pen.moveTo(x0, y0)
      pen.lineTo(x1, y1)
    }
    if (o.grid && z >= 7) {
      pen.beginPath()
      for (let x = 0; x <= a.w; x++) lineAt(Math.round(px + x * z) + 0.5, py, Math.round(px + x * z) + 0.5, py + h)
      for (let y = 0; y <= a.h; y++) lineAt(px, Math.round(py + y * z) + 0.5, px + w, Math.round(py + y * z) + 0.5)
      pen.strokeStyle = 'rgb(128 128 120 / 0.28)'
      pen.stroke()
    }
    const cells = this.doc.cells
    if (cells?.kind === 'glyphs' && !this.alone && cells.w * z >= 6) {
      pen.beginPath()
      for (let x = 0; x <= a.w; x += cells.w) lineAt(Math.round(px + x * z) + 0.5, py, Math.round(px + x * z) + 0.5, py + h)
      for (let y = 0; y <= a.h; y += cells.h) lineAt(px, Math.round(py + y * z) + 0.5, px + w, Math.round(py + y * z) + 0.5)
      pen.strokeStyle = 'rgb(120 170 220 / 0.6)'
      pen.stroke()
      const c = this.doc.cellRect(this.cell)
      pen.strokeStyle = getComputedStyle(this.host).color
      pen.lineWidth = 2
      pen.strokeRect(px + c.x * z, py + c.y * z, c.w * z, c.h * z)
      pen.lineWidth = 1
    }
    pen.strokeStyle = 'rgb(128 128 120 / 0.7)'
    pen.strokeRect(Math.round(px) - 0.5, Math.round(py) - 0.5, Math.round(w) + 1, Math.round(h) + 1)
    if (o.mirrorX || o.mirrorY) {
      pen.beginPath()
      if (o.mirrorX) lineAt(px + w / 2, py - 10, px + w / 2, py + h + 10)
      if (o.mirrorY) lineAt(px - 10, py + h / 2, px + w + 10, py + h / 2)
      pen.strokeStyle = '#ff5b8a'
      pen.stroke()
    }
    if (this.slices) {
      const [l, t, r, b] = this.slices
      pen.beginPath()
      for (const x of [l, a.w - r]) lineAt(px + x * z, py - 14, px + x * z, py + h + 14)
      for (const y of [t, a.h - b]) lineAt(px - 14, py + y * z, px + w + 14, py + y * z)
      pen.strokeStyle = '#2bb7ff'
      pen.lineWidth = 1.5
      pen.stroke()
      pen.lineWidth = 1
    }
    if (this.letters) this.paintLetters(pen, a)
    this.paintSelection(pen, a)
    this.paintBrush(pen, a)
  }

  private get letters(): boolean {
    return this.options.reference && this.doc.cells?.kind === 'glyphs'
  }

  /**
   * Letters as the game would write them: on both sides of a single glyph, or faintly in every empty field of the sheet. Two lines
   * show how high they are and where they stand.
   */
  private paintLetters(pen: CanvasRenderingContext2D, a: Rect): void {
    const c = this.doc.cells!, z = this.zoom, { x: px, y: py } = this.pan, top = letterTop(c.h), ink = getComputedStyle(this.host).color
    const write = (text: string, x: number, y: number, right = false): void => {
      const s = lettering(text)
      pen.drawImage(s, px + (right ? x - s.width : x) * z, py + (y + top) * z, s.width * z, s.height * z)
    }
    const lines = (x0: number, x1: number, y: number): void => {
      pen.beginPath()
      for (const h of [top, top + FONT_HEIGHT - 1]) {
        pen.moveTo(px + x0 * z, Math.round(py + (y + h) * z) + 0.5)
        pen.lineTo(px + x1 * z, Math.round(py + (y + h) * z) + 0.5)
      }
      pen.setLineDash([4, 4])
      pen.strokeStyle = ink
      pen.stroke()
      pen.setLineDash([])
    }
    pen.save()
    pen.imageSmoothingEnabled = false
    if (this.alone) {
      // the empty columns of the glyph are not there in the game, so the letters begin where the drawing does
      const { x, w } = inkIn(cut(this.doc.flatten(), a))
      pen.globalAlpha = 0.55
      write('Bag', x - 1, 0, true)
      write('Hy1', x + w + 1, 0)
      lines(x - BESIDE, x + w + BESIDE, 0)
    } else if (c.h * z >= 24) {
      this.blank ??= usedFields(this.doc.flatten()).map((u) => !u)
      pen.globalAlpha = 0.2
      this.blank.forEach((free, i) => {
        if (!free) return
        const r = this.doc.cellRect(i), letter = lettering('A')
        write('A', r.x + Math.floor((c.w - letter.width) / 2), r.y)
      })
      const r = this.doc.cellRect(this.cell)
      pen.globalAlpha = 0.5
      lines(r.x, r.x + r.w, r.y)
    }
    pen.restore()
  }

  private paintSelection(pen: CanvasRenderingContext2D, a: Rect): void {
    const s = this.doc.selection, z = this.zoom, W = this.doc.width
    if (!s) return
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < this.doc.height && s[y * W + x] === 1
    pen.beginPath()
    for (let y = a.y; y < a.y + a.h; y++) {
      for (let x = a.x; x < a.x + a.w; x++) {
        if (!on(x, y)) continue
        const sx = this.pan.x + (x - a.x) * z, sy = this.pan.y + (y - a.y) * z
        if (!on(x, y - 1)) pen.moveTo(sx, sy), pen.lineTo(sx + z, sy)
        if (!on(x, y + 1)) pen.moveTo(sx, sy + z), pen.lineTo(sx + z, sy + z)
        if (!on(x - 1, y)) pen.moveTo(sx, sy), pen.lineTo(sx, sy + z)
        if (!on(x + 1, y)) pen.moveTo(sx + z, sy), pen.lineTo(sx + z, sy + z)
      }
    }
    pen.strokeStyle = '#000'
    pen.lineWidth = 1.5
    pen.stroke()
    pen.setLineDash([4, 4])
    pen.strokeStyle = '#fff'
    pen.stroke()
    pen.setLineDash([])
    pen.lineWidth = 1
  }

  private paintBrush(pen: CanvasRenderingContext2D, a: Rect): void {
    const p = this.at, o = this.options, z = this.zoom
    if (p && o.tool === 'text') {
      // the text as it would land
      const { bitmap: b } = this.lettering(0)
      if (!b) return
      const image = new OffscreenCanvas(b.width, b.height), at = this.textAt(p, b)
      image.getContext('2d')!.putImageData(new ImageData(bytesOf(b), b.width, b.height), 0, 0)
      pen.imageSmoothingEnabled = false
      pen.globalAlpha = 0.75
      pen.drawImage(image, this.pan.x + (at.x - a.x) * z, this.pan.y + (at.y - a.y) * z, b.width * z, b.height * z)
      pen.globalAlpha = 1
      return
    }
    if (!p || !['pencil', 'eraser', 'shade', 'line'].includes(o.tool) || z < 3) return
    const dots = brush(o.size, o.round), has = new Set(dots.map((d) => `${d.x},${d.y}`))
    pen.beginPath()
    for (const d of dots) {
      const sx = this.pan.x + (p.x + d.x - a.x) * z, sy = this.pan.y + (p.y + d.y - a.y) * z
      if (!has.has(`${d.x},${d.y - 1}`)) pen.moveTo(sx, sy), pen.lineTo(sx + z, sy)
      if (!has.has(`${d.x},${d.y + 1}`)) pen.moveTo(sx, sy + z), pen.lineTo(sx + z, sy + z)
      if (!has.has(`${d.x - 1},${d.y}`)) pen.moveTo(sx, sy), pen.lineTo(sx, sy + z)
      if (!has.has(`${d.x + 1},${d.y}`)) pen.moveTo(sx + z, sy), pen.lineTo(sx + z, sy + z)
    }
    pen.strokeStyle = '#000b'
    pen.lineWidth = 3
    pen.stroke()
    pen.strokeStyle = '#fff'
    pen.lineWidth = 1
    pen.stroke()
  }

  // ---- mouse ----

  /** The view is moved, and nothing is drawn or selected. */
  private get holds(): boolean {
    return this.space || this.options.tool === 'hand'
  }
  key(e: KeyboardEvent, down: boolean): void {
    if (e.key !== ' ') return
    this.space = down
    this.host.style.cursor = this.holds ? 'grab' : ''
  }

  private point(e: MouseEvent): Point {
    const r = this.host.getBoundingClientRect(), a = this.area
    return { x: Math.floor((e.clientX - r.left - this.pan.x) / this.zoom) + a.x, y: Math.floor((e.clientY - r.top - this.pan.y) / this.zoom) + a.y }
  }

  private sliceAt(e: MouseEvent): number {
    if (!this.slices) return -1
    const r = this.host.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, a = this.area, z = this.zoom, [l, t, ri, b] = this.slices
    const xs = [[this.pan.x + l * z, 0], [this.pan.x + (a.w - ri) * z, 2]] as const, ys = [[this.pan.y + t * z, 1], [this.pan.y + (a.h - b) * z, 3]] as const
    // only the ends that stick out can be grabbed, so that drawing on the picture is not disturbed
    if (my < this.pan.y || my > this.pan.y + a.h * z) for (const [x, i] of xs) if (Math.abs(mx - x) < 7) return i
    if (mx < this.pan.x || mx > this.pan.x + a.w * z) for (const [y, i] of ys) if (Math.abs(my - y) < 7) return i
    return -1
  }

  /** Takes back what the finger or button that is down has drawn so far. */
  private cancel(): void {
    this.stroke = null
    while (this.doc.history.done > this.before) this.doc.undo()
    this.ask()
  }

  private down(e: PointerEvent): void {
    this.host.focus({ preventScroll: true })
    this.before = this.doc.history.done
    this.host.setPointerCapture(e.pointerId)
    const p = this.point(e), base = { button: e.button, path: [p], started: false, from: p }
    // whoever draws with a pencil rests the hand on the screen and moves the view with a finger
    if (e.pointerType === 'pen') this.pencil = true
    if (e.button === 1 || this.holds || (this.pencil && e.pointerType === 'touch')) {
      this.host.style.cursor = 'grabbing'
      this.stroke = { ...base, pan: { x: e.clientX - this.pan.x, y: e.clientY - this.pan.y } }
      return
    }
    const slice = this.sliceAt(e)
    if (slice >= 0) {
      this.stroke = { ...base, slice }
      return
    }
    if (this.doc.cells?.kind === 'glyphs' && !this.alone && inside(this.doc.bounds, p.x, p.y)) {
      this.cell = Math.floor(p.y / this.doc.cells.h) * Math.floor(this.doc.width / this.doc.cells.w) + Math.floor(p.x / this.doc.cells.w)
      this.onChange()
    }
    const { tool } = this.options
    if (tool === 'pick' || e.altKey) {
      this.pick(p, e.button === 2)
      this.stroke = { ...base, button: e.button + 10 }
      return
    }
    if (this.doc.layer.locked && !['select', 'lasso', 'wand'].includes(tool)) return this.onText(tr('This layer is locked'))
    if (!this.doc.layer.visible && !['select', 'lasso', 'wand'].includes(tool)) return this.onText(tr('This layer is hidden'))
    if (tool === 'fill') {
      const mask = similar(this.sampleFrom(), p.x, p.y, this.area, this.options.tolerance, this.options.connected), c = this.ink(e.button)
      this.doc.edit('Fill', this.area, (b) => mask.forEach((on, i) => on && (!patterned(this.options) || dithered(i % b.width, Math.floor(i / b.width), this.options.dither)) && (b.px[i] = c)))
      this.onUse(c)
      return
    }
    if (tool === 'text') {
      const { bitmap, missing } = this.lettering(e.button)
      if (!bitmap) return this.onText(tr('Write the text above first'))
      // half a word is worse than none
      if (missing.length) return this.onText(tr('The pixel font has no {0}', missing.join(' ')))
      const at = this.textAt(p, bitmap)
      this.doc.edit(tr('Text'), this.area, (b) => stamp(b, bitmap, at.x, at.y, this.area))
      this.onUse(this.ink(e.button))
      return
    }
    if (tool === 'wand') {
      const mask = similar(this.doc.flatten(), p.x, p.y, this.area, this.options.tolerance, this.options.connected)
      this.doc.setSelection(this.combine(mask, e))
      return
    }
    this.stroke = { ...base, ...(tool === 'shade' ? { touched: new Set<number>() } : {}), keep: e.shiftKey ? this.doc.selection : null }
    if (tool === 'move') this.stroke.lift = { ...this.doc.copySelection(), mask: this.doc.selection, copy: e.ctrlKey || e.metaKey }
    this.apply()
  }

  /** Filling looks at the layer itself. */
  private sampleFrom = (): Bitmap => this.doc.layer.bitmap
  private ink = (button: number): number => (button === 2 ? this.options.second : this.options.color)

  private lettering = (button: number) => writeText(faceOf(this.options.face), { text: this.options.text.replaceAll('\\n', '\n'), color: this.ink(button), bold: this.options.bold, shadow: this.options.shadow, scale: this.options.letters })
  /** The pointer is at the middle of the left edge, so that the text does not hide behind it. */
  private textAt = (p: Point, b: Bitmap): Point => ({ x: p.x, y: p.y - Math.floor(b.height / 2) })

  private combine(mask: Uint8Array, e: MouseEvent): Uint8Array {
    const old = this.doc.selection
    if (!old || !(e.shiftKey || e.ctrlKey)) return mask
    return mask.map((v, i) => (e.shiftKey ? (v || old[i]! ? 1 : 0) : old[i]! && !v ? 1 : 0))
  }

  private pick(p: Point, second: boolean): void {
    if (!inside(this.doc.bounds, p.x, p.y)) return
    const c = this.doc.flatten().px[p.y * this.doc.width + p.x]!
    this.onColor(alpha(c) ? c : 0, second)
  }

  private move(e: PointerEvent): void {
    const p = this.point(e), s = this.stroke
    if (!s) {
      const slice = this.sliceAt(e)
      this.host.style.cursor = this.holds ? 'grab' : slice < 0 ? '' : slice % 2 ? 'ns-resize' : 'ew-resize'
    }
    if (this.at?.x !== p.x || this.at.y !== p.y) {
      this.at = p
      this.ask()
      this.onChange()
    } else if (s && !s.pan) return
    if (!s) return
    if (s.pan) {
      this.touched = true
      this.pan = { x: e.clientX - s.pan.x, y: e.clientY - s.pan.y }
      this.keepLook()
      return this.ask()
    }
    if (s.slice !== undefined) {
      const a = this.area, v = s.slice % 2 ? p.y - a.y : p.x - a.x, full = s.slice % 2 ? a.h : a.w, next = [...this.slices!] as [number, number, number, number], opposite = next[(s.slice + 2) % 4]!
      next[s.slice] = Math.max(0, Math.min(full - opposite - 1, s.slice < 2 ? v : full - v))
      this.slices = next
      this.onSlices(next, false)
      return this.ask()
    }
    if (s.button >= 10) return this.pick(p, s.button === 12)
    const last = s.path.at(-1)!
    if (['line', 'rect', 'ellipse', 'select', 'move'].includes(this.options.tool)) s.path = [s.from, p]
    else line(last.x, last.y, p.x, p.y, (x, y) => (x !== last.x || y !== last.y) && s.path.push({ x, y }))
    this.apply(e.shiftKey)
  }

  private up(e: PointerEvent): void {
    const s = this.stroke
    this.stroke = null
    if (!s) return
    if (s.slice !== undefined) return this.onSlices(this.slices!, true)
    if (s.lift?.mask && s.path.length > 1) {
      const dx = s.path[1]!.x - s.from.x, dy = s.path[1]!.y - s.from.y, W = this.doc.width, moved = new Uint8Array(s.lift.mask.length)
      s.lift.mask.forEach((v, i) => {
        const x = (i % W) + dx, y = Math.floor(i / W) + dy
        if (v && inside(this.doc.bounds, x, y)) moved[y * W + x] = 1
      })
      s.started ? this.doc.moveSelection(moved) : this.doc.setSelection(moved)
    }
    if (['pencil', 'line', 'rect', 'ellipse'].includes(this.options.tool) && s.started) this.onUse(this.ink(s.button))
    if ((this.options.tool === 'select' || this.options.tool === 'lasso') && s.path.length < 2 && !e.shiftKey) this.doc.setSelection(null)
    this.onChange()
  }

  /** Draws the current stroke. Shapes are taken back and drawn again while the mouse moves. */
  private apply(even = false): void {
    const s = this.stroke!, o = this.options, { tool } = o, name = NAMES[tool], a = this.area, doc = this.doc, W = doc.width
    if (tool === 'select' || tool === 'lasso') {
      if (s.path.length < 2) return
      const [p, q] = [s.from, this.at ?? s.path.at(-1)!]
      let mask: Uint8Array
      if (tool === 'select') {
        mask = new Uint8Array(W * doc.height)
        rectangle(p.x, p.y, q.x, q.y, true, (x, y) => inside(a, x, y) && (mask[y * W + x] = 1))
      } else mask = lasso(s.path, W, doc.height)
      if (s.keep) mask = mask.map((v, i) => v || s.keep![i]!)
      doc.setSelection(mask)
      return
    }
    if (tool === 'move') {
      const lift = s.lift!, dx = (s.path[1] ?? s.from).x - s.from.x, dy = (s.path[1] ?? s.from).y - s.from.y
      if (s.started) doc.replaceLast(name)
      s.started = false
      if (!dx && !dy) return
      // the selection must not hold the pixels back that leave it
      doc.selection = null
      s.started = doc.edit(name, a, (b) => {
        if (!lift.copy) for (let y = 0, i = 0; y < lift.bitmap.height; y++) for (let x = 0; x < lift.bitmap.width; x++, i++) if (!lift.mask || lift.mask[(lift.y + y) * W + lift.x + x]) b.px[(lift.y + y) * W + lift.x + x] = 0
        stamp(b, lift.bitmap, lift.x + dx, lift.y + dy, a)
      })
      doc.selection = lift.mask
      return
    }
    const dots = brush(o.size, o.round), color = tool === 'eraser' ? 0 : this.ink(s.button)
    const area = { x: Infinity, y: Infinity, X: -Infinity, Y: -Infinity }, points: Point[] = []
    const put = (x: number, y: number) => {
      for (const [mx, my] of [[x, y], ...(o.mirrorX ? [[2 * a.x + a.w - 1 - x, y]] : []), ...(o.mirrorY ? [[x, 2 * a.y + a.h - 1 - y]] : []), ...(o.mirrorX && o.mirrorY ? [[2 * a.x + a.w - 1 - x, 2 * a.y + a.h - 1 - y]] : [])] as [number, number][]) {
        for (const d of dots) {
          let px = mx + d.x, py = my + d.y
          if (o.tiled) {
            px = a.x + ((((px - a.x) % a.w) + a.w) % a.w)
            py = a.y + ((((py - a.y) % a.h) + a.h) % a.h)
          }
          if (!inside(a, px, py) || (patterned(o) && !dithered(px, py, o.dither))) continue
          points.push({ x: px, y: py })
          area.x = Math.min(area.x, px)
          area.y = Math.min(area.y, py)
          area.X = Math.max(area.X, px)
          area.Y = Math.max(area.Y, py)
        }
      }
    }
    const shape = ['line', 'rect', 'ellipse'].includes(tool), again = shape || (o.perfect && o.size === 1 && tool !== 'shade')
    if (shape) {
      const p = s.from
      let q = s.path.at(-1)!
      if (even) {
        const dx = q.x - p.x, dy = q.y - p.y, n = Math.max(Math.abs(dx), Math.abs(dy))
        // straight and diagonal lines, squares and circles
        if (tool === 'line' && Math.min(Math.abs(dx), Math.abs(dy)) * 2.4 < n) q = Math.abs(dx) > Math.abs(dy) ? { x: q.x, y: p.y } : { x: p.x, y: q.y }
        else q = { x: p.x + Math.sign(dx || 1) * n, y: p.y + Math.sign(dy || 1) * n }
      }
      if (tool === 'line') line(p.x, p.y, q.x, q.y, put)
      else (tool === 'rect' ? rectangle : ellipse)(p.x, p.y, q.x, q.y, o.filled, put)
    } else {
      const path = again ? pixelPerfect(s.path) : s.path
      for (const p of path) put(p.x, p.y)
      if (!again) s.path = [s.path.at(-1)!]
    }
    if (again && s.started) {
      doc.replaceLast(name)
      s.started = false
    }
    if (!points.length) return
    const r = { x: area.x, y: area.y, w: area.X - area.x + 1, h: area.Y - area.y + 1 }
    const done = doc.edit(name, r, (b) => {
      for (const p of points) {
        const i = p.y * W + p.x
        if (tool === 'shade') {
          if (s.touched!.has(i) || !alpha(b.px[i]!)) continue
          s.touched!.add(i)
          const [h, sat, v] = toHsv(b.px[i]!), by = s.button === 2 ? -1 : 1
          // light turns a little to yellow and dark to blue, which looks livelier than only changing the brightness
          const to = by > 0 ? 60 : 250, turn = (((to - h + 540) % 360) - 180) * 0.06
          b.px[i] = fromHsv(h + turn, Math.max(0, Math.min(1, sat - by * 0.05)), Math.max(0, Math.min(1, v + by * 0.09)), alpha(b.px[i]!))
        } else b.px[i] = color
      }
    }, s.started)
    s.started ||= done
  }

  private wheel(e: WheelEvent): void {
    e.preventDefault()
    const r = this.host.getBoundingClientRect(), at = { x: e.clientX - r.left, y: e.clientY - r.top }
    if (e.shiftKey || (Math.abs(e.deltaX) > 0 && !e.ctrlKey)) {
      this.touched = true
      this.pan = { x: this.pan.x - (e.deltaX || e.deltaY), y: this.pan.y - (e.shiftKey ? 0 : e.deltaY) }
      this.keepLook()
      return this.ask()
    }
    const f = Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 20 ? 0.012 : 0.0018)), z = this.zoom * f
    Math.abs(e.deltaY) >= 20 ? this.step(z, at) : this.setZoom(z, at)
  }
}

/** Whether pixels are left out for a pattern. A line or an outline would only get holes. */
export const patterned = (o: Pick<PixelOptions, 'tool' | 'filled' | 'dither'>): boolean => o.dither < 1 && hasPattern(o)
export const hasPattern = (o: Pick<PixelOptions, 'tool' | 'filled'>): boolean => o.tool !== 'line' && (o.filled || (o.tool !== 'rect' && o.tool !== 'ellipse'))

/** Puts a picture over another one, transparent pixels let the old ones through. */
export function stamp(into: Bitmap, from: Bitmap, x: number, y: number, limit: Rect): void {
  for (let yy = 0, i = 0; yy < from.height; yy++) {
    for (let xx = 0; xx < from.width; xx++, i++) {
      const c = from.px[i]!
      if (alpha(c) && inside(limit, x + xx, y + yy)) {
        const at = (y + yy) * into.width + x + xx
        into.px[at] = over(into.px[at]!, c)
      }
    }
  }
}

/** Reads any picture the browser knows. PNG goes through our own reader, which keeps every value. */
export async function readPicture(file: Blob, decode: (b: Uint8Array) => Bitmap): Promise<Bitmap> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes[0] === 137 && bytes[1] === 80) return decode(bytes)
  const image = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(image.width, image.height), pen = c.getContext('2d')!
  pen.drawImage(image, 0, 0)
  const data = pen.getImageData(0, 0, image.width, image.height).data
  return createBitmap(image.width, image.height, new Uint32Array(data.buffer.slice(0) as ArrayBuffer))
}
