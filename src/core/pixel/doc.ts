import { tr } from '../../i18n/tr.ts'
import { cloneBitmap, createBitmap, cut, intersect, over, paste, type Bitmap, type Rect } from './image.ts'

export interface Layer {
  readonly id: number
  name: string
  visible: boolean
  locked: boolean
  /** 0–1 */
  opacity: number
  bitmap: Bitmap
}

/** Cells of the same size inside the picture: frames of an animation (one column) or characters of a glyph sheet (16 x 16). */
export interface Cells {
  kind: 'frames' | 'glyphs'
  w: number
  h: number
  /** Frames in a second. */
  fps?: number
}

/** One undo step. Holds only the changed rectangle of a layer, or a full copy when the structure changed. */
type Step =
  /** {@link moved}: the selection before and after, if it went along. */
  | { kind: 'pixels'; label: string; layer: number; rect: Rect; before: Bitmap; after: Bitmap; moved?: { before: Uint8Array; after: Uint8Array } }
  | { kind: 'structure'; label: string; before: Snapshot; after: Snapshot }

interface Snapshot {
  width: number
  height: number
  layers: Layer[]
  active: number
  cells: Cells | null
}

const MOST_BYTES = 256 * 1024 * 1024

/**
 * A picture being drawn. Knows layers, cells, selection and undo, but nothing about the screen. Everything that changes pixels goes
 * through {@link edit} or {@link restructure}, so nothing can be forgotten by undo.
 */
export class PixelDoc {
  width: number
  height: number
  layers: Layer[]
  active: number
  cells: Cells | null = null
  /** 1 = selected, one byte per pixel. Null: nothing is selected, so everything may be changed. */
  selection: Uint8Array | null = null
  /** Goes up with every change, for the screen and for "not saved yet". */
  version = 0
  private nextId = 1
  private steps: Step[] = []
  private done = 0
  private listeners = new Set<(rect: Rect | null) => void>()
  private flat: Bitmap | null = null

  constructor(picture: Bitmap) {
    this.width = picture.width
    this.height = picture.height
    const layer = this.newLayer(tr('Layer {0}', 1), picture)
    this.layers = [layer]
    this.active = layer.id
  }

  get layer(): Layer {
    return this.layers.find((l) => l.id === this.active) ?? this.layers[0]!
  }

  get bounds(): Rect {
    return { x: 0, y: 0, w: this.width, h: this.height }
  }

  /** {@link rect} is what must be drawn again; null is everything, structure included. */
  subscribe(listener: (rect: Rect | null) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private changed(rect: Rect | null): void {
    this.version++
    if (rect && this.flat) this.compose(this.flat, rect)
    else this.flat = null
    for (const l of this.listeners) l(rect)
  }

  private newLayer(name: string, bitmap: Bitmap): Layer {
    return { id: this.nextId++, name, visible: true, locked: false, opacity: 1, bitmap }
  }

  /** Puts back layers and cells that were kept from an earlier visit. Not an undo step. */
  restore(layers: Omit<Layer, 'id'>[] | null, cells: Cells | null): void {
    this.cells = cells
    if (layers?.length) {
      this.layers = layers.map((l) => ({ ...l, id: this.nextId++ }))
      this.active = this.layers.at(-1)!.id
      this.flat = null
    }
  }

  // ---- looking ----

  /** All visible layers as one picture. Kept up to date with every change, so asking often costs nothing. Do not change it. */
  flatten(): Bitmap {
    if (!this.flat) {
      this.flat = createBitmap(this.width, this.height)
      this.compose(this.flat, this.bounds)
    }
    return this.flat
  }

  private compose(out: Bitmap, rect: Rect): void {
    const r = intersect(rect, this.bounds)
    for (let y = r.y; y < r.y + r.h; y++) out.px.fill(0, y * this.width + r.x, y * this.width + r.x + r.w)
    for (const l of this.layers) {
      if (!l.visible || l.opacity <= 0) continue
      const px = l.bitmap.px
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let i = y * this.width + r.x, end = i + r.w; i < end; i++) {
          const top = px[i]!
          if (top >>> 24 === 0) continue
          const under = out.px[i]!
          out.px[i] = l.opacity === 1 && (under === 0 || top >>> 24 === 255) ? top : over(under, top, l.opacity)
        }
      }
    }
  }

  get cellCount(): number {
    return this.cells ? Math.floor(this.width / this.cells.w) * Math.floor(this.height / this.cells.h) : 1
  }

  cellRect(index: number): Rect {
    if (!this.cells) return this.bounds
    const columns = Math.max(1, Math.floor(this.width / this.cells.w))
    return { x: (index % columns) * this.cells.w, y: Math.floor(index / columns) * this.cells.h, w: this.cells.w, h: this.cells.h }
  }

  // ---- changing pixels ----

  /**
   * Changes the active layer inside {@link rect}. {@link draw} gets the layer's own memory. Pixels outside the selection are put back
   * afterwards, so no tool has to care about it.
   */
  edit(label: string, rect: Rect, draw: (b: Bitmap) => void, join = false): boolean {
    const layer = this.layer, r = intersect(rect, this.bounds)
    if (layer.locked || !r.w || !r.h) return false
    const before = cut(layer.bitmap, r)
    draw(layer.bitmap)
    if (this.selection) {
      for (let y = 0, i = 0; y < r.h; y++) {
        for (let x = 0; x < r.w; x++, i++) {
          const at = (r.y + y) * this.width + r.x + x
          if (!this.selection[at]) layer.bitmap.px[at] = before.px[i]!
        }
      }
    }
    const after = cut(layer.bitmap, r)
    if (before.px.every((c, i) => c === after.px[i])) return false
    const last = this.steps[this.done - 1]
    if (join && last?.kind === 'pixels' && last.layer === layer.id && last.label === label) this.joinInto(last, r, before)
    else this.remember({ kind: 'pixels', label, layer: layer.id, rect: r, before, after })
    this.changed(r)
    return true
  }

  /** One stroke arrives in many pieces but is one step. The older "before" wins where both know a pixel. */
  private joinInto(step: Extract<Step, { kind: 'pixels' }>, r: Rect, before: Bitmap): void {
    const x = Math.min(step.rect.x, r.x), y = Math.min(step.rect.y, r.y)
    const all = { x, y, w: Math.max(step.rect.x + step.rect.w, r.x + r.w) - x, h: Math.max(step.rect.y + step.rect.h, r.y + r.h) - y }
    const bitmap = this.layers.find((l) => l.id === step.layer)!.bitmap
    const old = cut(bitmap, all)
    paste(old, before, r.x - x, r.y - y)
    paste(old, step.before, step.rect.x - x, step.rect.y - y)
    step.rect = all
    step.before = old
    step.after = cut(bitmap, all)
    this.steps.length = this.done
  }

  /** Puts a stroke back to how it was before, without a trace. For tools that show a preview while the mouse is held. */
  replaceLast(label: string): void {
    const last = this.steps[this.done - 1]
    if (last?.kind !== 'pixels' || last.label !== label) return
    this.undo()
    this.steps.length = this.done
  }

  // ---- changing the structure ----

  private snapshot(): Snapshot {
    return { width: this.width, height: this.height, active: this.active, cells: this.cells && { ...this.cells }, layers: this.layers.map((l) => ({ ...l })) }
  }

  /** Anything that adds, removes, sorts or resizes. {@link change} must replace bitmaps, not draw into them. */
  restructure(label: string, change: () => void): void {
    const before = this.snapshot()
    change()
    if (before.width !== this.width || before.height !== this.height) this.selection = null
    this.remember({ kind: 'structure', label, before, after: this.snapshot() })
    this.changed(null)
  }

  private goTo(s: Snapshot): void {
    if (s.width !== this.width || s.height !== this.height) this.selection = null
    this.width = s.width
    this.height = s.height
    this.active = s.active
    this.cells = s.cells && { ...s.cells }
    this.layers = s.layers.map((l) => ({ ...l }))
  }

  private everyBitmap(change: (b: Bitmap) => Bitmap): void {
    for (const l of this.layers) l.bitmap = change(l.bitmap)
    this.width = this.layers[0]!.bitmap.width
    this.height = this.layers[0]!.bitmap.height
  }

  /** Applies the same change to every layer, such as a quarter turn. */
  transformAll(label: string, change: (b: Bitmap) => Bitmap): void {
    this.restructure(label, () => this.everyBitmap(change))
  }

  /** Makes the picture bigger or smaller. The old content lands at (x, y). */
  resizeCanvas(w: number, h: number, x = 0, y = 0): void {
    this.transformAll('Canvas size', (b) => {
      const out = createBitmap(w, h)
      paste(out, b, x, y)
      return out
    })
  }

  addLayer(name = tr('Layer {0}', this.nextId), bitmap = createBitmap(this.width, this.height)): Layer {
    const layer = this.newLayer(name, bitmap)
    this.restructure('Add layer', () => {
      this.layers.splice(this.layers.findIndex((l) => l.id === this.active) + 1, 0, layer)
      this.active = layer.id
    })
    return layer
  }

  duplicateLayer(): void {
    this.addLayer(`${this.layer.name} copy`, cloneBitmap(this.layer.bitmap))
  }

  removeLayer(id: number): void {
    if (this.layers.length < 2) return
    this.restructure('Delete layer', () => {
      const i = this.layers.findIndex((l) => l.id === id)
      this.layers.splice(i, 1)
      if (this.active === id) this.active = this.layers[Math.max(0, i - 1)]!.id
    })
  }

  moveLayer(id: number, to: number): void {
    const from = this.layers.findIndex((l) => l.id === id)
    if (from < 0 || from === to) return
    this.restructure('Move layer', () => this.layers.splice(to, 0, ...this.layers.splice(from, 1)))
  }

  /** Joins a layer with the one below it. */
  mergeDown(id: number): void {
    const i = this.layers.findIndex((l) => l.id === id)
    if (i < 1) return
    this.restructure('Merge layers', () => {
      const top = this.layers[i]!, under = this.layers[i - 1]!
      const px = under.bitmap.px.map((c, n) => {
        const base = under.opacity === 1 ? c : over(0, c, under.opacity)
        return top.visible ? over(base, top.bitmap.px[n]!, top.opacity) : base
      })
      this.layers.splice(i - 1, 2, { ...under, opacity: 1, bitmap: createBitmap(this.width, this.height, px) })
      this.active = under.id
    })
  }

  /** Name, opacity, visible, locked. */
  setLayer(id: number, change: Partial<Pick<Layer, 'name' | 'visible' | 'locked' | 'opacity'>>): void {
    this.restructure('Layer settings', () => Object.assign(this.layers.find((l) => l.id === id)!, change))
  }

  select(id: number): void {
    this.active = id
    for (const l of this.listeners) l(null)
  }

  /** How fast the frames follow each other. Kept with the layers, and no step to undo. */
  setSpeed(fps: number): void {
    if (!this.cells) return
    this.cells = { ...this.cells, fps }
    this.changed({ x: 0, y: 0, w: 0, h: 0 })
  }

  setCells(cells: Cells | null): void {
    this.restructure(cells ? 'Set cells' : 'Remove cells', () => (this.cells = cells))
  }

  // ---- frames: cells below each other, as the game wants them for flipbooks ----

  /** Adds an empty frame, or a copy, after {@link index}. */
  addFrame(index: number, copy: boolean): void {
    this.rebuildFrames(copy ? tr('Copy frame') : 'Add frame', (order) => order.splice(index + 1, 0, copy ? index : -1))
  }

  removeFrame(index: number): void {
    if (this.cellCount > 1) this.rebuildFrames(tr('Delete frame'), (order) => order.splice(index, 1))
  }

  moveFrame(from: number, to: number): void {
    if (from !== to) this.rebuildFrames('Move frame', (order) => order.splice(to, 0, ...order.splice(from, 1)))
  }

  private rebuildFrames(label: string, change: (order: number[]) => void): void {
    const cells = this.cells
    if (cells?.kind !== 'frames') return
    const order = Array.from({ length: this.cellCount }, (_, i) => i)
    change(order)
    this.transformAll(label, (b) => {
      const out = createBitmap(this.width, cells.h * order.length)
      order.forEach((from, to) => {
        if (from >= 0) paste(out, cut(b, { x: 0, y: from * cells.h, w: b.width, h: cells.h }), 0, to * cells.h)
      })
      return out
    })
  }

  // ---- selection ----

  setSelection(mask: Uint8Array | null): void {
    this.selection = mask?.some((v) => v) ? mask : null
    for (const l of this.listeners) l({ x: 0, y: 0, w: 0, h: 0 })
  }

  /** The selection has gone with its pixels, which was the last step. */
  moveSelection(mask: Uint8Array): void {
    const step = this.steps[this.done - 1]
    if (step?.kind === 'pixels' && this.selection) step.moved = { before: this.selection, after: mask }
    this.setSelection(mask)
  }

  /** The smallest rectangle around the selection, or null. */
  selectionRect(): Rect | null {
    if (!this.selection) return null
    let x0 = this.width, y0 = this.height, x1 = -1, y1 = -1
    this.selection.forEach((on, i) => {
      if (!on) return
      const x = i % this.width, y = Math.floor(i / this.width)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    })
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
  }

  /** The selected part of the active layer; pixels in the rectangle that are not selected are transparent. */
  copySelection(): { bitmap: Bitmap; x: number; y: number } {
    const r = this.selectionRect() ?? this.bounds, bitmap = cut(this.layer.bitmap, r)
    if (this.selection) for (let i = 0; i < bitmap.px.length; i++) if (!this.selection[(r.y + Math.floor(i / r.w)) * this.width + r.x + (i % r.w)]) bitmap.px[i] = 0
    return { bitmap, x: r.x, y: r.y }
  }

  // ---- undo ----

  private remember(step: Step): void {
    this.steps.length = this.done
    this.steps.push(step)
    this.done++
    let bytes = 0
    for (let i = this.steps.length - 1; i >= 0; i--) {
      bytes += sizeOf(this.steps[i]!)
      if (bytes <= MOST_BYTES || i === this.steps.length - 1) continue
      this.steps.splice(0, i + 1)
      this.done = this.steps.length
      return
    }
  }

  get canUndo(): boolean {
    return this.done > 0
  }

  get canRedo(): boolean {
    return this.done < this.steps.length
  }

  get history(): { steps: { label: string }[]; done: number } {
    return { steps: this.steps.map((s) => ({ label: s.label })), done: this.done }
  }

  /** Goes back or forward until this many steps count. */
  stepTo(count: number): void {
    while (this.done > count && this.canUndo) this.undo()
    while (this.done < count && this.canRedo) this.redo()
  }

  undo(): void {
    const step = this.steps[this.done - 1]
    if (!step) return
    this.done--
    this.apply(step, 'before')
  }

  redo(): void {
    const step = this.steps[this.done]
    if (!step) return
    this.done++
    this.apply(step, 'after')
  }

  private apply(step: Step, side: 'before' | 'after'): void {
    if (step.kind === 'structure') {
      this.goTo(step[side])
      this.changed(null)
      return
    }
    paste(this.layers.find((l) => l.id === step.layer)!.bitmap, step[side], step.rect.x, step.rect.y)
    if (step.moved) this.selection = step.moved[side]
    this.changed(step.rect)
  }
}

function sizeOf(step: Step): number {
  if (step.kind === 'pixels') return step.before.px.byteLength * 2
  // layers that did not change share their memory with other steps, so this counts too much rather than too little
  return [step.before, step.after].reduce((n, s) => n + s.layers.reduce((m, l) => m + l.bitmap.px.byteLength, 0), 0)
}
