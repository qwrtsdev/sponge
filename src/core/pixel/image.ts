/** Pictures as plain memory: RGBA, 8 bits each, never premultiplied, so colors under transparent pixels survive. */
import { tr } from '../i18n.ts'
export interface Bitmap {
  readonly width: number
  readonly height: number
  /** One number per pixel, 0xAABBGGRR. The order is the one of canvas ImageData on every common processor. */
  readonly px: Uint32Array
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export function createBitmap(width: number, height: number, px?: Uint32Array): Bitmap {
  if (px && px.length !== width * height) throw new Error(tr('{0} pixels do not fit into {1} x {2}', px.length, width, height))
  return { width, height, px: px ?? new Uint32Array(width * height) }
}

export const cloneBitmap = (b: Bitmap): Bitmap => createBitmap(b.width, b.height, b.px.slice())

/** The same memory seen as single bytes: r, g, b, a, r, g, b, a … */
export const bytesOf = (b: Bitmap): Uint8ClampedArray<ArrayBuffer> => new Uint8ClampedArray(b.px.buffer as ArrayBuffer, b.px.byteOffset, b.px.byteLength)

// ---- colors ----

export const rgba = (r: number, g: number, b: number, a = 255): number => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0
export const red = (c: number): number => c & 255
export const green = (c: number): number => (c >>> 8) & 255
export const blue = (c: number): number => (c >>> 16) & 255
export const alpha = (c: number): number => c >>> 24

/** "#rgb", "#rrggbb" or "#rrggbbaa", with or without "#". Null if it is none of them. */
export function parseHex(text: string): number | null {
  let t = text.trim().replace(/^#/, '')
  if (/^[0-9a-f]{3,4}$/i.test(t)) t = [...t].map((c) => c + c).join('')
  if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(t)) return null
  const n = (i: number) => parseInt(t.slice(i, i + 2), 16)
  return rgba(n(0), n(2), n(4), t.length === 8 ? n(6) : 255)
}

export function toHex(c: number): string {
  const h = (n: number) => n.toString(16).padStart(2, '0')
  return '#' + h(red(c)) + h(green(c)) + h(blue(c)) + (alpha(c) === 255 ? '' : h(alpha(c)))
}

/** Hue 0–360, saturation and value 0–1. */
export function toHsv(c: number): [number, number, number] {
  const r = red(c) / 255, g = green(c) / 255, b = blue(c) / 255
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
  let h = 0
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, max ? d / max : 0, max]
}

export function fromHsv(h: number, s: number, v: number, a = 255): number {
  const f = (n: number) => {
    const k = (n + (((h % 360) + 360) % 360) / 60) % 6
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return rgba(f(5), f(3), f(1), a)
}

/** Puts {@link top} over {@link under}. {@link opacity} 0–1 belongs to the layer. */
export function over(under: number, top: number, opacity = 1): number {
  const ta = (alpha(top) / 255) * opacity
  if (ta <= 0) return under
  if (ta >= 1) return top
  const ua = alpha(under) / 255
  const a = ta + ua * (1 - ta)
  const mix = (t: number, u: number) => Math.round((t * ta + u * ua * (1 - ta)) / a)
  return rgba(mix(red(top), red(under)), mix(green(top), green(under)), mix(blue(top), blue(under)), Math.round(a * 255))
}

/** Distance between two colors for "tolerance", 0–255. Two fully transparent pixels are always equal. */
export function colorDistance(a: number, b: number): number {
  if (a === b || (alpha(a) === 0 && alpha(b) === 0)) return 0
  return Math.max(Math.abs(red(a) - red(b)), Math.abs(green(a) - green(b)), Math.abs(blue(a) - blue(b)), Math.abs(alpha(a) - alpha(b)))
}

// ---- rectangles ----

export function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y)
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) }
}

export function union(a: Rect | null, b: Rect): Rect {
  if (!a || !a.w || !a.h) return b
  if (!b.w || !b.h) return a
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}

export const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h

/** Copies a part out. What lies outside the picture is transparent. */
export function cut(b: Bitmap, r: Rect): Bitmap {
  const out = createBitmap(r.w, r.h)
  const c = intersect(r, { x: 0, y: 0, w: b.width, h: b.height })
  for (let y = c.y; y < c.y + c.h; y++) out.px.set(b.px.subarray(y * b.width + c.x, y * b.width + c.x + c.w), (y - r.y) * r.w + c.x - r.x)
  return out
}

/** Replaces the pixels at (x, y), transparent ones included. */
export function paste(into: Bitmap, from: Bitmap, x: number, y: number): void {
  const c = intersect({ x, y, w: from.width, h: from.height }, { x: 0, y: 0, w: into.width, h: into.height })
  for (let row = c.y; row < c.y + c.h; row++) {
    const s = (row - y) * from.width + c.x - x
    into.px.set(from.px.subarray(s, s + c.w), row * into.width + c.x)
  }
}

/** The smallest rectangle with everything that is not transparent, or null. */
export function contentRect(b: Bitmap): Rect | null {
  let x0 = b.width, y0 = b.height, x1 = -1, y1 = -1
  for (let y = 0, i = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++, i++) {
      if (b.px[i]! >>> 24 === 0) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}
