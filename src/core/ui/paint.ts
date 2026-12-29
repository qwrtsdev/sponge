import type { Json } from '../json.ts'
import type { Builder, El } from './build.ts'
import { FONT_HEIGHT, FONT_TOP, letter, LETTERS, letterTop, LINES, SMOOTH_SIZE, TEN, tenLetter, type Kind } from './font.ts'
import { kindOfLetters, type Box, type Layout } from './layout.ts'
import { isGlyph, outside, type Glyph } from './text.ts'
import { drawSkin } from './skin.ts'

export type Surface = HTMLCanvasElement | OffscreenCanvas
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface Texture {
  image: Surface
  width: number
  height: number
  /** Borders that keep their size: left, top, right, bottom, in pixels of the picture. */
  slices: readonly [number, number, number, number] | null
  /** The size the borders are measured in; pictures may be drawn with more detail. */
  base: readonly [number, number]
}

export interface Pictures {
  /** Null: there is no such picture. Undefined: it is still loading. */
  texture(path: string): Texture | null | undefined
}

/** One thing to draw, in the order it has to be drawn. */
export interface Item {
  el: El
  box: Box
  kind: 'image' | 'label' | 'custom'
}

/** What is visible, back to front. */
export function drawList(root: El, layout: Layout): Item[] {
  const out: Item[] = []
  const visit = (el: El) => {
    const box = layout.boxes.get(el)
    if (!box || !layout.shown(el)) return
    if (el.type === 'image' || el.type === 'label' || el.type === 'custom') out.push({ el, box, kind: el.type })
    for (const c of el.children) visit(c)
  }
  visit(root)
  // sort keeps the order of equal layers: later in the file is in front
  return out.sort((a, b) => a.box.layer - b.box.layer)
}

/**
 * What is left of a bar. {@link pixels} is the size of the picture if it is only cut between whole ones, {@link borders} those of a
 * picture that loses its middle.
 */
export function left({ x, y, w, h }: Pick<Box, 'x' | 'y' | 'w' | 'h'>, side: string, cut: number, borders: readonly [number, number, number, number] | null, pixels: readonly [number, number] | null): [number, number, number, number] {
  const rest = (axis: 0 | 1): number => 1 - (pixels ? Math.floor(cut * pixels[axis]) / pixels[axis] : cut), [bl, bt, br, bb] = borders ?? [0, 0, 0, 0]
  const kw = borders ? 0 : w * rest(0), kh = borders ? 0 : h * rest(1)
  if (side === 'right') return [x + w - kw - br, y, kw + br, h]
  if (side === 'up') return [x, y, w, kh + bt]
  if (side === 'down') return [x, y + h - kh - bb, w, kh + bb]
  if (side === 'center') return [x + (w - kw) / 2, y + (h - kh) / 2, kw, kh]
  return [x, y, kw + bl, h]
}

export function newSurface(width: number, height: number): Surface {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height)
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}
const penOf = (s: Surface): Pen => s.getContext('2d', { willReadFrequently: false }) as Pen

const FALLBACK = '600 8px "Atkinson Hyperlegible Next Variable", sans-serif', SMOOTH = `400 ${SMOOTH_SIZE}px "Noto Sans", "Atkinson Hyperlegible Next Variable", sans-serif`

type Color = readonly [number, number, number]
const WHITE: Color = [1, 1, 1]

function colorOf(v: Json | undefined): Color {
  if (Array.isArray(v) && v.length >= 3) return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0]
  if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as unknown as Color
  return typeof v === 'string' ? (NAMED[v] ?? WHITE) : WHITE
}
const NAMED: Record<string, Color> = { white: [1, 1, 1], black: [0, 0, 0], red: [1, 0, 0], green: [0, 1, 0], blue: [0, 0, 1], yellow: [1, 1, 0], gray: [0.5, 0.5, 0.5], grey: [0.5, 0.5, 0.5], orange: [1, 0.6, 0.2], cyan: [0, 1, 1], purple: [0.5, 0, 0.5], brown: [0.4, 0.3, 0.2], nil: [1, 1, 1] }
const css = (c: Color): string => `rgb(${c.map((n) => Math.round(Math.max(0, Math.min(1, n)) * 255)).join(' ')})`

/** Draws a screen into any canvas. Keeps colored copies of pictures and letters, so drawing again is cheap. */
export class Painter {
  private readonly tinted = new WeakMap<Surface, Map<string, Surface>>()
  private readonly sheets = new Map<string, Surface>()
  private readonly missing: Surface
  private readonly pictures: Pictures

  constructor(pictures: Pictures) {
    this.pictures = pictures
    this.missing = newSurface(2, 2)
    const pen = penOf(this.missing)
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, 2, 2)
    pen.fillStyle = '#f0f'
    pen.fillRect(0, 0, 1, 1)
    pen.fillRect(1, 1, 1, 1)
    const ruler = penOf(newSurface(1, 1))
    ruler.font = FALLBACK
    const widths = new Map<string, number>()
    const width = (c: string): number => {
      let w = widths.get(c)
      if (w === undefined) widths.set(c, (w = Math.ceil(ruler.measureText(c).width)))
      return w
    }
    // where the visible part of each cell begins and how wide it is, once per sheet
    const cells = new WeakMap<Texture, { x: number; w: number }[]>()
    const glyph = (char: string): { x: number; w: number; h: number } | null => {
      const t = this.pictures.texture(sheetOf(char))
      if (!t) return null
      let all = cells.get(t)
      if (!all) cells.set(t, (all = inkOf(t)))
      return { ...all[char.charCodeAt(0) & 255]!, h: t.width / 16 }
    }
    this.measure = () => void Object.assign(outside, { width, glyph })
    this.measure()
  }
  /** Texts are measured with the pictures of whoever draws them. There are several at a time, each with its own pack, so everyone says so before. */
  readonly measure: () => void

  /** {@link pen} must be set up so that one unit is one pixel of the game's screen. */
  paint(pen: Pen, items: Item[], builder: Builder): void {
    this.measure()
    pen.imageSmoothingEnabled = false
    let clip: Box['clip'] = null
    pen.save()
    for (const { el, box, kind } of items) {
      if ((box.w <= 0 && el.props.renderer !== 'hotbar_slots_renderer') || box.h <= 0) continue
      if (box.clip !== clip) {
        pen.restore()
        pen.save()
        clip = box.clip
        if (clip) {
          pen.beginPath()
          pen.rect(clip.x, clip.y, clip.w, clip.h)
          pen.clip()
        }
      }
      const alpha = this.alpha(el, builder)
      if (alpha <= 0) continue
      pen.globalAlpha = alpha
      if (kind === 'image') this.image(pen, el, box, builder)
      else if (kind === 'label') this.label(pen, el, box, builder)
      else this.custom(pen, el, box, builder)
    }
    pen.restore()
    pen.globalAlpha = 1
  }

  private alpha(el: El, builder: Builder): number {
    const one = (e: El): number => {
      const bound = builder.value(e, '#alpha'), v = typeof bound === 'number' ? bound : e.props.alpha
      return (typeof v === 'number' ? v : 1) * (Array.isArray(e.props.color) && typeof e.props.color[3] === 'number' ? e.props.color[3] : 1)
    }
    let a = one(el)
    for (let p = el.parent; p; p = p.parent) if (p.props.propagate_alpha === true) a *= one(p)
    return Math.min(1, a)
  }

  // ---- pictures ----

  private tint(image: Surface, color: Color, gray: boolean): Surface {
    if (color[0] >= 1 && color[1] >= 1 && color[2] >= 1 && !gray) return image
    let all = this.tinted.get(image)
    if (!all) this.tinted.set(image, (all = new Map()))
    const key = css(color) + (gray ? 'g' : '')
    let out = all.get(key)
    if (!out) {
      if (all.size > 64) all.clear()
      out = newSurface(image.width, image.height)
      const pen = penOf(out)
      pen.drawImage(image, 0, 0)
      pen.globalCompositeOperation = 'multiply'
      pen.fillStyle = css(color)
      pen.fillRect(0, 0, out.width, out.height)
      pen.globalCompositeOperation = 'destination-in'
      pen.drawImage(image, 0, 0)
      if (gray) {
        // the game takes the colors out after coloring, so a gray picture stays gray
        const colored = out
        out = newSurface(image.width, image.height)
        const plain = penOf(out)
        plain.filter = 'grayscale(1)'
        plain.drawImage(colored, 0, 0)
      }
      all.set(key, out)
    }
    return out
  }

  private image(pen: Pen, el: El, box: Box, builder: Builder): void {
    const p = el.props, bound = builder.value(el, '#texture')
    const path = String(typeof bound === 'string' && bound ? bound : (p.texture ?? ''))
    if (!path || path.startsWith('#')) return
    const t = this.pictures.texture(path)
    if (t === undefined) return
    if (!t) {
      pen.drawImage(this.missing, box.x, box.y, box.w, box.h)
      return
    }
    const boundColor = builder.value(el, '#color')
    const image = this.tint(t.image, colorOf(typeof boundColor === 'string' ? boundColor : p.color), p.grayscale === true)
    // the part of the picture that is shown, in its own pixels
    const kx = t.width / t.base[0], ky = t.height / t.base[1]
    let sx = 0, sy = 0, sw = t.width, sh = t.height
    if (Array.isArray(p.uv)) [sx, sy] = [Number(p.uv[0]) * kx || 0, Number(p.uv[1]) * ky || 0]
    if (Array.isArray(p.uv_size)) [sw, sh] = [Number(p.uv_size[0]) * kx || sw, Number(p.uv_size[1]) * ky || sh]
    let { x, y, w, h } = box

    const ratio = builder.value(el, '#clip_ratio') ?? p.clip_ratio, from = typeof ratio === 'number' && typeof p.clip_direction === 'string' ? p.clip_direction : '', cut = from ? Math.max(0, Math.min(1, ratio as number)) : 0
    if (cut === 1) return
    const slices = sliceOf(p.nineslice_size) ?? (p.uv_size ? null : t.slices), whole = p.clip_pixelperfect !== false
    // The game cuts between whole pixels of the picture. One of nothing but borders, such as "White", loses its middle that way
    const hollow = from !== '' && whole && slices !== null && slices[0] + slices[2] >= t.base[0]
    pen.save()
    if (cut) {
      pen.beginPath()
      pen.rect(...left(box, from, cut, hollow ? slices : null, whole && !slices ? [sw, sh] : null))
      pen.clip()
    }
    pen.imageSmoothingEnabled = p.bilinear === true
    if (slices) this.nineslice(pen, image, [sx, sy, sw, sh], box, slices, kx, ky, hollow)
    // a picture that is cut fills its box, whatever else is said
    else if (cut) put(pen, image, sx, sy, sw, sh, x, y, w, h)
    else if (p.tiled === true || p.tiled === 'x' || p.tiled === 'y') {
      const scale = Array.isArray(p.tiled_scale) ? p.tiled_scale.map(Number) : [1, 1]
      const tw = p.tiled === 'y' ? w : (sw / kx) * (scale[0] || 1), th = p.tiled === 'x' ? h : (sh / ky) * (scale[1] || 1)
      pen.beginPath()
      pen.rect(x, y, w, h)
      pen.clip()
      if (tw > 0.5 && th > 0.5) for (let ty = y; ty < y + h; ty += th) for (let tx = x; tx < x + w; tx += tw) put(pen, image, sx, sy, sw, sh, tx, ty, tw, th)
    } else {
      if (p.fill === true) {
        const k = Math.max(w / sw, h / sh), cw = w / k, ch = h / k
        ;[sx, sy, sw, sh] = [sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch]
      } else if (p.keep_ratio !== false) {
        // the game keeps the shape of a picture inside the box
        const k = Math.min(w / sw, h / sh)
        if (Math.abs(w / sw - h / sh) > 1e-3 && !p.uv_size) [x, y, w, h] = [x + (w - sw * k) / 2, y + (h - sh * k) / 2, sw * k, sh * k]
      }
      put(pen, image, sx, sy, sw, sh, x, y, w, h)
    }
    pen.restore()
  }

  private nineslice(pen: Pen, image: Surface, [sx, sy, sw, sh]: readonly number[], b: Box, [l, t, r, bottom]: readonly [number, number, number, number], kx: number, ky: number, hollow: boolean): void {
    const xs = [0, l * kx, sw! - r * kx, sw!], ys = [0, t * ky, sh! - bottom * ky, sh!]
    // a box smaller than its borders squeezes them
    const fx = Math.min(1, b.w / Math.max(1e-3, l + r)), fy = Math.min(1, b.h / Math.max(1e-3, t + bottom))
    const dx = [0, l * fx, b.w - r * fx, b.w], dy = [0, t * fy, b.h - bottom * fy, b.h]
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const [px, pw] = stretch(xs[col]!, xs[col + 1]!, sw!), [py, ph] = stretch(ys[row]!, ys[row + 1]!, sh!), w = dx[col + 1]! - dx[col]!, h = dy[row + 1]! - dy[row]!
        if (w > 0 && h > 0 && !(hollow && row === 1 && col === 1)) put(pen, image, sx! + px, sy! + py, pw, ph, b.x + dx[col]!, b.y + dy[row]!, w, h)
      }
    }
  }

  // ---- text ----

  /** All letters of our font side by side, in one color. */
  private sheet(color: string): Surface {
    let s = this.sheets.get(color)
    if (!s) {
      if (this.sheets.size > 200) this.sheets.clear()
      s = newSurface(LETTERS.length * CELL, FONT_TOP + FONT_HEIGHT)
      const pen = penOf(s)
      pen.fillStyle = color
      LETTERS.forEach((c, i) => { const l = letter(c)!; [...l.top, ...l.rows].forEach((row, y) => {
        for (let x = 0; x < CELL; x++) if ((row >> x) & 1) pen.fillRect(i * CELL + x, y, 1, 1)
      }) })
      this.sheets.set(color, s)
    }
    return s
  }

  private label(pen: Pen, el: El, box: Box, builder: Builder): void {
    const p = el.props, scale = box.fontScale ?? 1, kind = kindOfLetters(el), { height, top } = LINES[kind], bound = builder.value(el, '#color')
    const base = colorOf(typeof bound === 'string' ? bound : el.enabled ? p.color : (p.locked_color ?? p.color)), step = (height + (Number(p.line_padding) || 0)) * scale
    const align = String(p.text_alignment ?? 'left')
    const lines = box.lines ?? []
    lines.forEach((line, i) => {
      // the first row of pixels stays empty, also above big letters. Measured in the game
      const y = box.y + i * step + 1 + top * scale
      let x = box.x + (align === 'left' ? 0 : align === 'right' ? box.w - line.width * scale : (box.w - line.width * scale) / 2)
      for (const g of line.glyphs) {
        const color = g.color ?? css(base)
        // under headings it always lies one and a half pixels off, measured in both sizes
        const off = kind === 'ten' ? 1.5 : scale
        if (p.shadow === true) this.letter(pen, g.char, x + off, y + off, scale, shade(color), g, kind)
        this.letter(pen, g.char, x, y, scale, color, g, kind)
        x += g.advance * scale
      }
    })
  }

  private readonly headings = new Map<string, Path2D>()
  private letter(pen: Pen, char: string, x: number, y: number, scale: number, color: string, { bold, italic, advance }: Glyph, kind: Kind): void {
    if (char === ' ') return
    if (isGlyph(char)) {
      const code = char.charCodeAt(0), t = this.pictures.texture(sheetOf(char)), g = outside.glyph(char)
      if (!t || !g) return
      const cell = t.width / 16
      // the free pixel beside it is on its left, other than with letters. Measured in photos of the game
      pen.drawImage(t.image, (code & 15) * cell + g.x, ((code >> 4) & 15) * cell, g.w, cell, x + scale, (kind === 'smooth' ? y - FONT_HEIGHT * scale + scale : y) - letterTop(cell) * scale, g.w * scale, cell * scale)
      return
    }
    const heading = kind === 'ten' ? tenLetter(char) : null, l = kind === 'smooth' || heading ? null : letter(char)
    pen.save()
    if (italic) pen.transform(1, 0, -0.2, 1, 0.2 * (y + 7 * scale), 0)
    if (l) {
      const at = (PLACE.get(char) ?? 0) * CELL, s = this.sheet(color), tall = FONT_TOP + FONT_HEIGHT
      pen.imageSmoothingEnabled = false
      for (const more of bold ? [0, scale] : [0]) pen.drawImage(s, at, 0, l.width, tall, x + more, y - FONT_TOP * scale, l.width * scale, tall * scale)
    } else if (heading) {
      // a letter does not begin right at the edge of its place
      pen.translate(x + 0.4 * TEN * scale, y)
      pen.scale(TEN * scale, TEN * scale)
      pen.fillStyle = color
      let path = this.headings.get(heading.path)
      if (!path) this.headings.set(heading.path, (path = new Path2D(heading.path)))
      pen.fill(path)
    } else {
      pen.translate(x, kind === 'smooth' ? y : y + 7 * scale)
      pen.scale(scale, scale)
      pen.font = kind === 'smooth' ? SMOOTH : FALLBACK
      pen.fillStyle = color
      // as wide as in the game, also where that font is not installed
      pen.fillText(char, 0, 0, kind === 'smooth' ? advance : undefined)
    }
    pen.restore()
  }

  /** A simple drawing of ours for what only the game can show: colored boxes, as big as they fit. */
  private figure(pen: Pen, box: Box, { w, h, parts }: Figure): void {
    const k = Math.min(box.w / w, box.h / h), x = box.x + (box.w - w * k) / 2, y = box.y + (box.h - h * k) / 2
    for (const [color, px, py, pw, ph] of parts) {
      pen.fillStyle = color
      pen.fillRect(x + px * k, y + py * k, pw * k, ph * k)
    }
  }

  private shaded = new WeakMap<Surface, readonly [Surface, Surface]>()
  /** A skin, and the same one darker for the side that is turned away from the light. */
  private shades(image: Surface, w: number, h: number): readonly [Surface, Surface] {
    let both = this.shaded.get(image)
    if (!both) {
      const side = newSurface(w, h), pen = penOf(side)
      pen.drawImage(image, 0, 0)
      pen.globalCompositeOperation = 'source-atop'
      pen.fillStyle = 'rgba(0, 0, 0, 0.28)'
      pen.fillRect(0, 0, w, h)
      this.shaded.set(image, (both = [image, side]))
    }
    return both
  }

  /** Things the game draws with its own code, such as the player or an item: a hatched box with the name. */
  private custom(pen: Pen, el: El, box: Box, builder: Builder): void {
    const renderer = String(el.props.renderer ?? '')
    const row = ROWS[renderer]
    if (row) {
      // ten small pictures in a row, as for a player with full health
      const t = this.pictures.texture(row.picture)
      if (t) for (let i = 0; i < 10; i++) pen.drawImage(t.image, 0, 0, t.width, t.height, box.x + (row.left ? -i * 8 - 9 + box.w : i * 8), box.y, 9, 9)
      return
    }
    if (renderer === 'hotbar_slots_renderer') {
      // has no width of its own and paints its nine slots to the right
      for (let i = 0; i < 9; i++) { const t = this.pictures.texture(`textures/ui/hotbar_${i}`); if (t) pen.drawImage(t.image, 0, 0, t.width, t.height, box.x + i * 20, box.y, 20, 22) }
      return
    }
    if (renderer === 'gradient_renderer') {
      const flat = el.props.gradient_direction === 'horizontal', g = pen.createLinearGradient(box.x, box.y, flat ? box.x + box.w : box.x, flat ? box.y : box.y + box.h)
      for (const [at, c] of [[0, el.props.color1], [1, el.props.color2]] as const) {
        const [r = 1, gr = 1, b = 1, a = 1] = Array.isArray(c) ? c.map(Number) : []
        g.addColorStop(at, `rgb(${Math.round(r * 255)} ${Math.round(gr * 255)} ${Math.round(b * 255)} / ${a})`)
      }
      pen.fillStyle = g
      return pen.fillRect(box.x, box.y, box.w, box.h)
    }
    // such a bar is only there with a value, for example on a used tool
    if (renderer === 'progress_bar_renderer' && !(isTrue(el.props.property_bag, '#progress_bar_visible') || builder.value(el, '#progress_bar_visible') === true)) return
    if (renderer === 'inventory_item_renderer') {
      const bag = el.props.property_bag, lies = builder.value(el, '#item_renderer_data'), own = typeof bag === 'object' && bag && !Array.isArray(bag) ? bag['#item_name'] : undefined, name = String(own ?? lies ?? '').replace(/^minecraft:/, '')
      // an empty place, or the item that somebody carries at the moment
      if (!name && (lies === '' || (Array.isArray(el.props.bindings) && el.props.bindings.length > 0))) return
      const t = name && [`textures/items/${name}`, `textures/blocks/${name}`].map((n) => this.pictures.texture(n)).find(Boolean)
      if (t) return pen.drawImage(t.image, 0, 0, t.width, Math.min(t.width, t.height), box.x, box.y, box.w, box.h)
      return this.figure(pen, box, GEM)
    }
    if (/player_renderer$|^paper_doll_renderer$/.test(renderer)) {
      const t = this.pictures.texture(STEVE)
      if (t) drawSkin(pen, this.shades(t.image, t.width, t.height), t.width, box)
      return
    }
    // effects over the whole screen, such as the dark edges, would only be in the way. Others are only there while riding, diving or pointing at something
    if (WHOLE_SCREEN.has(renderer) || AT_TIMES.has(renderer)) return
    pen.save()
    pen.globalAlpha *= 0.35
    pen.fillStyle = '#8a93a6'
    pen.fillRect(box.x, box.y, box.w, box.h)
    pen.globalAlpha = 1
    if (box.w > 40 && box.h > 10) {
      pen.fillStyle = '#fff'
      pen.font = FALLBACK
      pen.textAlign = 'center'
      pen.fillText((renderer || 'custom').replace(/_renderer$/, '').replaceAll('_', ' '), box.x + box.w / 2, box.y + box.h / 2 + 3, box.w - 4)
    }
    pen.restore()
  }
}

/** A part of a picture along one side. One without any size, such as the middle of a 2 x 2 picture with borders of 1, takes the pixel beside it, as in the game. */
export const stretch = (from: number, to: number, size: number): [at: number, size: number] => (to > from ? [from, to - from] : [Math.max(0, Math.min(size, Math.ceil(from)) - 1), Math.min(1, size)])

/**
 * Moves the edges of a box onto whole pixels of the screen. At most zoom levels they lie between two pixels, and with a graphics card
 * the background shines through as a thin line wherever two parts of a picture meet.
 */
export function onPixels(m: { a: number; d: number; e: number; f: number }, x: number, y: number, w: number, h: number): [number, number, number, number] {
  const left = Math.round(x * m.a + m.e), top = Math.round(y * m.d + m.f)
  const right = Math.max(left + 1, Math.round((x + w) * m.a + m.e)), bottom = Math.max(top + 1, Math.round((y + h) * m.d + m.f))
  return [(left - m.e) / m.a, (top - m.f) / m.d, (right - left) / m.a, (bottom - top) / m.d]
}
const put = (pen: Pen, image: Surface, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void => pen.drawImage(image, sx, sy, sw, sh, ...onPixels(pen.getTransform(), x, y, w, h))

interface Figure {
  w: number
  h: number
  parts: [color: string, x: number, y: number, w: number, h: number][]
}
const GEM: Figure = { w: 16, h: 16, parts: [['#17150f', 4, 2, 8, 12], ['#17150f', 2, 4, 12, 8], ['#e0c04c', 5, 3, 6, 10], ['#e0c04c', 3, 5, 10, 6], ['#f5e39a', 5, 4, 3, 3], ['#8a7226', 8, 9, 3, 3]] }

/** Whoever looks at the menu. Until Mojang's files are loaded it is a skin of our own, see skin.ts. */
export const STEVE = 'textures/entity/steve'
const ROWS: Record<string, { picture: string; left?: boolean }> = { heart_renderer: { picture: 'textures/ui/heart' }, hunger_renderer: { picture: 'textures/ui/hunger_full', left: true }, armor_renderer: { picture: 'textures/ui/armor_full' } }
const isTrue = (bag: Json | undefined, key: string): boolean => typeof bag === 'object' && bag !== null && !Array.isArray(bag) && bag[key] === true
const WHOLE_SCREEN = new Set(['flying_item_renderer', 'vignette_renderer', 'progress_indicator_renderer', 'cursor_renderer', 'camera_renderer', 'debug_screen_renderer', 'debug_overlay_renderer', 'splash_text_renderer', 'panorama_renderer', 'dirtscreen_renderer', 'mob_effects_renderer'])
const AT_TIMES = new Set(['bubbles_renderer', 'horse_heart_renderer', 'horse_jump_renderer', 'dash_renderer', 'locator_bar', 'hotbar_cooldown_renderer', 'hover_text_renderer', 'bundle_tooltip_renderer', 'trial_time_renderer'])

/** Where each letter stands in {@link Painter.sheet}, and how wide its place is. */
const PLACE = new Map(LETTERS.map((c, i) => [c, i])), CELL = 8

/** The game leaves out empty columns on both sides of a character. A pixel that is hardly visible counts. */
function inkOf(t: Texture): { x: number; w: number }[] {
  const size = t.width / 16, px = penOf(t.image).getImageData(0, 0, t.width, t.height).data
  return Array.from({ length: 256 }, (_, i) => {
    let from = size, to = -1
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (px[(((i >> 4) * size + y) * t.width + (i & 15) * size + x) * 4 + 3]) {
      from = Math.min(from, x)
      to = Math.max(to, x)
    }
    return { x: to < 0 ? 0 : from, w: to < 0 ? 0 : to - from + 1 }
  })
}

/** Characters of the private range come from the pack's own sheets, 16 x 16 per file. */
export const sheetOf = (char: string): string => `font/glyph_${(char.charCodeAt(0) >> 8).toString(16).toUpperCase()}`

/** The game draws the shadow of text in a quarter of its brightness. */
const shades = new Map<string, string>()
function shade(color: string): string {
  let s = shades.get(color)
  if (!s) {
    const n = color.startsWith('#') ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) : (color.match(/\d+/g) ?? []).map(Number)
    shades.set(color, (s = `rgb(${n.map((v) => Math.floor(v / 4)).join(' ')})`))
  }
  return s
}

/** "nineslice_size": 5, [5, 3] or [left, top, right, bottom]. */
export function sliceOf(v: Json | undefined): readonly [number, number, number, number] | null {
  if (typeof v === 'number') return v > 0 ? [v, v, v, v] : null
  if (!Array.isArray(v)) return null
  const n = v.map(Number)
  if (n.length === 4) return n as unknown as [number, number, number, number]
  return n.length === 2 ? [n[0]!, n[1]!, n[0]!, n[1]!] : null
}
