import type { Json } from '../json.ts'
import { asValue, gridSize, type Builder, type El, type Sample } from './build.ts'
import { str } from './expr.ts'
import { parseLength, usesChildren, type Length } from './size.ts'
import { layoutText, LINE_HEIGHT, textSize, type Line } from './text.ts'

export interface Box {
  x: number
  y: number
  w: number
  h: number
  /** Added up from all elements above; higher is in front. */
  layer: number
  /** What is outside of this is cut off, or null. */
  clip: { x: number; y: number; w: number; h: number } | null
  /** Only for labels. */
  lines?: Line[]
  /** The text of a label with all values put in. */
  text?: string
  /** Size of one font pixel. */
  fontScale?: number
}

export interface LayoutOptions {
  width: number
  height: number
  /** How far the game moves everything in, from the sides and from top and bottom. */
  inset?: readonly [number, number]
  sample: Sample
  /** How far each scroll view is scrolled, by element id, in pixels. */
  scroll?: ReadonlyMap<string, number>
  /** Texts for keys such as "gui.done". */
  translate?: (key: string) => string | undefined
}

const X = 0, Y = 1
type Axis = 0 | 1
type Pair = readonly [number | null, number | null]

const ANCHOR: Record<string, readonly [number, number]> = {
  top_left: [0, 0], top_middle: [0.5, 0], top_right: [1, 0],
  left_middle: [0, 0.5], center: [0.5, 0.5], right_middle: [1, 0.5],
  bottom_left: [0, 1], bottom_middle: [0.5, 1], bottom_right: [1, 1],
}
const FONT_SCALE: Record<string, number> = { small: 0.5, normal: 1, large: 2, extra_large: 4 }

/** Its own number. The game ignores anything but a whole one. */
export const layerOf = (el: El): number => { const v = asValue(el.props.layer); return Number.isInteger(v) ? Number(v) : 0 }
export const isTen = (el: El): boolean => /^minecraftten/i.test(String(el.props.font_type ?? ''))

/** Works out where every element of a built screen is. One instance per run, because sizes are remembered. */
export class Layout {
  readonly boxes = new Map<El, Box>()
  /** Height of the content of each scroll view and of its window. */
  readonly scrolls = new Map<El, { content: number; view: number }>()
  private readonly sizes = new Map<El, Map<string, number>>()
  private readonly busy = new Set<string>()
  private readonly texts = new Map<El, string>()
  private readonly builder: Builder
  private readonly o: LayoutOptions

  constructor(builder: Builder, o: LayoutOptions) {
    this.builder = builder
    this.o = o
  }

  run(root: El): Map<El, Box> {
    const [x, y] = this.o.inset ?? [0, 0], screen: Pair = [this.o.width - 2 * x, this.o.height - 2 * y]
    this.place(root, x, y, screen, screen, 0, null, null)
    // a scroll bar that is not needed disappears, and the window next to it grows
    if (this.gone.size) {
      this.sizes.clear()
      this.boxes.clear()
      this.settled = true
      this.place(root, x, y, screen, screen, 0, null, null)
    }
    return this.boxes
  }

  private readonly gone = new Set<El>()
  private settled = false

  shown = (el: El): boolean => el.visible && !el.offState && !this.gone.has(el)

  // ---- sizes ----

  private length(el: El, name: string, axis: Axis): Length | null {
    const v = el.props[name], one = Array.isArray(v) ? v[axis] : v
    const bound = name === 'size' ? this.builder.value(el, axis === X ? '#size_binding_x' : '#size_binding_y') : undefined
    if (typeof bound === 'number') return { ...DEFAULT, special: null, parent: bound }
    return one === undefined || one === null || typeof one === 'object' || (typeof v === 'string' && v.startsWith('@')) ? null : parseLength(one as Json)
  }

  /** Size on one axis. {@link parent} holds null where the parent waits for its children. */
  measure(el: El, axis: Axis, parent: Pair, stack: { axis: Axis; rest: number } | null = null): number {
    const key = `${axis}|${parent[0]}|${parent[1]}|${stack ? stack.rest : ''}`
    let mine = this.sizes.get(el)
    if (!mine) this.sizes.set(el, (mine = new Map()))
    const known = mine.get(key)
    if (known !== undefined) return known
    const guard = el.id + key
    if (this.busy.has(guard)) return 0 // sizes that need each other
    this.busy.add(guard)
    let v = this.wanted(el, axis, parent, this.length(el, 'size', axis) ?? { ...DEFAULT }, stack)
    const least = this.length(el, 'min_size', axis), most = this.length(el, 'max_size', axis)
    const top = most && !most.special ? this.wanted(el, axis, parent, most, stack) : Infinity
    // when the two contradict each other, the biggest allowed size wins
    if (v > top) v = top
    else if (least && !least.special) v = Math.max(v, this.wanted(el, axis, parent, least, stack))
    v = Math.max(0, v)
    if (el.props[axis === X ? 'inherit_max_sibling_width' : 'inherit_max_sibling_height'] === true) v = Math.max(v, this.biggestSibling(el, axis, parent, () => true))
    this.busy.delete(guard)
    mine.set(key, v)
    return v
  }

  private wanted(el: El, axis: Axis, parent: Pair, l: Length, stack: { axis: Axis; rest: number } | null): number {
    const room = parent[axis] ?? 0
    if (l.special === 'fill') return stack?.axis === axis ? stack.rest : 0
    if (l.special === 'default') return this.natural(el, axis, parent)
    let v = l.px + l.parent * room
    if (usesChildren(l)) {
      const sizes = this.childSizes(el, axis, parent)
      v += l.children * sizes.reduce((a, b) => a + b, 0) + l.biggestChild * Math.max(0, ...sizes)
    }
    if (l.sibling) v += this.biggestSibling(el, axis, parent, (c) => !this.length(c, 'size', axis)?.sibling)
    if (l.width && axis === Y) v += l.width * this.measure(el, X, parent)
    if (l.height && axis === X) v += l.height * this.measure(el, Y, parent)
    if (l.width && axis === X) v += l.width * room
    if (l.height && axis === Y) v += l.height * room
    return v
  }

  private biggestSibling(el: El, axis: Axis, parent: Pair, counts: (c: El) => boolean): number {
    let most = 0
    for (const c of el.parent?.children ?? []) if (c !== el && this.shown(c) && counts(c)) most = Math.max(most, this.measure(c, axis, parent))
    return most
  }

  private childSizes(el: El, axis: Axis, parent: Pair): number[] {
    const other: Axis = axis === X ? Y : X
    const otherLength = this.length(el, 'size', other)
    const across = otherLength && usesChildren(otherLength) ? null : this.measure(el, other, parent)
    const inner: Pair = axis === X ? [null, across] : [across, null]
    if (el.type === 'grid') return [this.gridNatural(el, axis, parent)]
    return el.children.filter((c) => this.shown(c)).map((c) => this.measure(c, axis, inner))
  }

  /** What "default" means depends on the type. */
  private natural(el: El, axis: Axis, parent: Pair): number {
    const room = parent[axis] ?? 0
    if (el.type === 'label') {
      const width = axis === X ? room || Infinity : this.length(el, 'size', X)?.special === 'default' || !this.length(el, 'size', X) ? (parent[X] ?? 0) || Infinity : this.measure(el, X, parent)
      const scale = this.fontScale(el), size = textSize(this.lines(el, width / scale), Number(el.props.line_padding) || 0)
      return (axis === X ? size.w : size.h) * scale
    }
    if (el.type === 'stack_panel' && axis === stackAxis(el)) return this.childSizes(el, axis, parent).reduce((a, b) => a + b, 0)
    if (el.type === 'grid') return this.gridNatural(el, axis, parent)
    return room
  }

  private gridNatural(el: El, axis: Axis, parent: Pair): number {
    const [columns, rows] = this.dimensions(el, parent), first = el.children.find((c) => this.shown(c))
    if (!first) return 0
    const cell = this.measure(first, axis, [parent[X], parent[Y]])
    return cell * (axis === X ? columns : rows)
  }

  private dimensions(el: El, parent: Pair): [number, number] {
    let [columns, rows] = gridSize(el, this.o.sample)
    const count = el.children.length, first = el.children[0]
    if (el.props.grid_rescaling_type === 'horizontal' && first) {
      const cell = this.measure(first, X, parent), l = this.length(el, 'size', X)
      const room = l && l.special !== 'default' && !usesChildren(l) ? this.wanted(el, X, parent, l, null) : (parent[X] ?? 0)
      columns = Math.max(1, Math.floor((room + 0.01) / Math.max(1, cell)))
    }
    if (!columns) columns = Math.max(1, count)
    if (!rows) rows = Math.ceil(count / columns)
    return [columns, rows]
  }

  // ---- text ----

  fontScale(el: El): number {
    const named = FONT_SCALE[String(el.props.font_size ?? 'normal')] ?? 1
    return named * (Number(el.props.font_scale_factor ?? 1) || 1)
  }

  text(el: El): string {
    const known = this.texts.get(el)
    if (known !== undefined) return known
    const raw = String(el.props.text ?? '')
    let text = raw
    if (raw.startsWith('#')) text = str(this.valueAbove(el, raw))
    else if (raw.startsWith('(') && /[#']/.test(raw)) text = str(this.builder.value(el, raw) ?? raw)
    text = (el.props.localize === false ? undefined : this.o.translate?.(text)) ?? text
    this.texts.set(el, text)
    return text
  }

  /** A label may show a value that only an element above it is bound to. */
  private valueAbove(el: El, name: string): ReturnType<Builder['value']> {
    for (let at: El | null = el; at; at = at.parent) {
      const v = this.builder.value(at, name)
      if (v !== undefined) return v
    }
    return this.o.sample.values[name]
  }

  lines(el: El, most: number): Line[] {
    return layoutText(this.text(el), most, { ten: isTen(el) })
  }

  // ---- places ----

  private place(el: El, px: number, py: number, parent: Pair, sizes: Pair, layer: number, clip: Box['clip'], stack: { axis: Axis; rest: number; at: number } | null): void {
    if (el.props.allow_clipping === false) clip = null // stands out of what cuts everything else off
    let w = this.measure(el, X, sizes, stack), h = this.measure(el, Y, sizes, stack)
    const from = ANCHOR[String(el.props.anchor_from ?? 'center')] ?? ANCHOR.center!, to = ANCHOR[String(el.props.anchor_to ?? 'center')] ?? ANCHOR.center!
    const own = [w, h], pos = [px, py]
    for (const axis of [X, Y] as const) {
      const room = parent[axis] ?? 0
      if (stack?.axis === axis) pos[axis]! += stack.at
      // across a stack, children stand at its left or top
      else if (!stack || el.parent?.props.use_child_anchors === true) pos[axis]! += from[axis] * room - to[axis] * own[axis]!
      if (!stack || el.parent?.props.use_child_anchors === true) pos[axis]! += this.offset(el, axis, parent, own)
    }
    const slide = this.slides(el)
    if (slide?.box) pos[slide.axis] = (slide.axis ? py : px) + slide.part * (parent[slide.axis] ?? 0) - own[slide.axis]! / 2
    else if (slide) {
      pos[slide.axis] = slide.axis ? py : px
      if (slide.axis) h = (parent[Y] ?? 0) * slide.part
      else w = (parent[X] ?? 0) * slide.part
    }
    const [x, y] = pos as [number, number]
    const box: Box = { x, y, w, h, layer: layer + layerOf(el), clip }
    if (el.type === 'label') {
      box.fontScale = this.fontScale(el)
      box.text = this.text(el)
      box.lines = this.lines(el, (w + 0.01) / box.fontScale)
      const room = Math.max(1, Math.floor((h / box.fontScale + 0.01) / LINE_HEIGHT))
      if (h > 0 && box.lines.length > room) box.lines = shorten(box.lines.slice(0, room))
    }
    this.boxes.set(el, box)
    if (!this.shown(el)) return
    const inner = el.props.clips_children === true ? cutOff(clip, box) : clip
    this.placeChildren(el, box, inner)
  }

  /** The knob of a slider stands with its middle at the value, and the filled part ends there. The game does both by itself. */
  private slides(el: El): { box: boolean; part: number; axis: Axis } | null {
    let slider = el.parent
    if (el.type !== 'slider_box') while (slider && slider.type !== 'slider') slider = slider.parent
    if (slider?.type !== 'slider' || (el.type !== 'slider_box' && el.name !== slider.props.progress_control && el.name !== slider.props.progress_hover_control)) return null
    const v = Number(this.builder.value(slider, '#slider_value'))
    return Number.isFinite(v) ? { box: el.type === 'slider_box', part: Math.max(0, Math.min(1, v)), axis: slider.props.slider_direction === 'vertical' ? Y : X } : null
  }

  private offset(el: El, axis: Axis, parent: Pair, own: number[]): number {
    const bound = this.builder.value(el, axis === X ? '#anchored_offset_value_x' : '#anchored_offset_value_y')
    if (typeof bound === 'number' && el.props.use_anchored_offset === true) {
      const from = (ANCHOR[String(el.props.anchor_from)] ?? ANCHOR.center!)[axis]
      return bound * (parent[axis] ?? 0) * (from === 1 ? -1 : 1) // inward from the edge
    }
    const l = this.length(el, 'offset', axis)
    if (!l) return 0
    return l.px + l.parent * (parent[axis] ?? 0) + l.width * own[X]! + l.height * own[Y]!
  }

  private placeChildren(el: El, box: Box, clip: Box['clip']): void {
    const size: Pair = [box.w, box.h]
    if (el.type === 'stack_panel') {
      const axis = stackAxis(el), all = el.children.filter((c) => this.shown(c))
      const fills = all.filter((c) => this.length(c, 'size', axis)?.special === 'fill')
      const used = all.reduce((n, c) => n + (fills.includes(c) ? 0 : this.measure(c, axis, size)), 0)
      const rest = Math.max(0, (axis === X ? box.w : box.h) - used) / Math.max(1, fills.length)
      let at = 0
      for (const c of el.children) {
        const stack = { axis, rest, at }
        this.place(c, box.x, box.y, size, size, box.layer, clip, stack)
        if (this.shown(c)) at += this.measure(c, axis, size, stack)
      }
      return
    }
    if (el.type === 'grid') {
      const [columns, rows] = this.dimensions(el, size), cell: Pair = [box.w / columns, box.h / Math.max(1, rows)]
      el.children.forEach((c, i) => {
        const p = Array.isArray(c.props.grid_position) ? c.props.grid_position.map(Number) : [i % columns, Math.floor(i / columns)]
        this.place(c, box.x + (p[0] ?? 0) * cell[X]!, box.y + (p[1] ?? 0) * cell[Y]!, cell, cell, box.layer, clip, null)
      })
      return
    }
    if (el.type === 'scroll_view') this.scrollView(el, box, clip)
    else for (const c of el.children) this.place(c, box.x, box.y, size, size, box.layer, clip, null)
  }

  /** The window cuts off the content, and the content moves. The handle's height shows how much of it can be seen. */
  private scrollView(el: El, box: Box, clip: Box['clip']): void {
    const size: Pair = [box.w, box.h]
    for (const c of el.children) this.place(c, box.x, box.y, size, size, box.layer, clip, null)
    const view = below(el, String(el.props.scroll_view_port ?? '')), content = below(el, String(el.props.scroll_content ?? ''))
    const v = view && this.boxes.get(view), c = content && this.boxes.get(content)
    if (!v || !c) return
    const most = Math.max(0, c.h - v.h), at = Math.min(most, Math.max(0, this.o.scroll?.get(el.id) ?? 0))
    this.scrolls.set(el, { content: c.h, view: v.h })
    // the content moves, its window does not. What elements in it cut off is found again from where they are now
    const inside = new Map<El, Box['clip']>(), window = cutOff(v.clip, v)
    for (const d of family(content!)) {
      const b = this.boxes.get(d), clip = d === content ? window : (inside.get(d.parent!) ?? window)
      if (b) {
        b.y -= at
        b.clip = clip
      }
      inside.set(d, b && d.props.clips_children === true ? cutOff(clip, b) : clip)
    }
    const handle = below(el, String(el.props.scrollbar_box ?? '')), track = handle?.parent && this.boxes.get(handle.parent), hb = handle && this.boxes.get(handle)
    if (!most && el.props.scrollbar_always_visible !== true) {
      const bar = below(el, String(el.props.scroll_box_and_track_panel ?? ''))
      if (bar && !this.settled) this.gone.add(bar)
      return
    }
    if (!handle || !track || !hb) return
    const share = c.h > 0 ? Math.min(1, Math.max(0.1, v.h / c.h)) : 1, before = { ...hb }
    hb.h = track.h * share
    hb.y = track.y + (most ? (at / most) * (track.h - hb.h) : 0)
    for (const d of family(handle)) {
      const b = this.boxes.get(d)
      if (!b || d === handle) continue
      b.y = hb.y + (b.y - before.y) * (before.h ? hb.h / before.h : 1)
      b.h = before.h ? b.h * (hb.h / before.h) : b.h
    }
  }
}

/** Text that is too long for its box ends in three dots. */
function shorten(lines: Line[]): Line[] {
  const last = lines[lines.length - 1]!, glyphs = last.glyphs.slice(0, -1), like = glyphs.at(-1) ?? last.glyphs[0]
  if (!like) return lines
  for (let i = 0; i < 3; i++) glyphs.push({ ...like, char: '.', advance: 2 })
  return [...lines.slice(0, -1), { glyphs, width: glyphs.reduce((n, g) => n + g.advance, 0) - 1 }]
}

const DEFAULT: Length = { px: 0, parent: 0, children: 0, biggestChild: 0, sibling: 0, width: 0, height: 0, special: 'default', loose: false }

export const stackAxis = (el: El): Axis => (el.props.orientation === 'horizontal' ? X : Y)

function cutOff(a: Box['clip'], b: { x: number; y: number; w: number; h: number }): Box['clip'] {
  if (!a) return { x: b.x, y: b.y, w: b.w, h: b.h }
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y)
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) }
}

export function* family(el: El): Generator<El> {
  yield el
  for (const c of el.children) yield* family(c)
}

function below(el: El, name: string): El | null {
  if (name) for (const d of family(el)) if (d !== el && d.name === name && d.visible) return d
  return null
}
