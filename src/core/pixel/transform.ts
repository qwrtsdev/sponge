import { alpha, blue, createBitmap, fromHsv, green, over, red, rgba, toHsv, type Bitmap } from './image.ts'

/** Builds a new picture by asking for every pixel where it comes from. Null is transparent. */
function build(width: number, height: number, from: (x: number, y: number) => number): Bitmap {
  const out = createBitmap(width, height)
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) out.px[i] = from(x, y)
  return out
}

export const flipX = (b: Bitmap): Bitmap => build(b.width, b.height, (x, y) => b.px[y * b.width + b.width - 1 - x]!)
export const flipY = (b: Bitmap): Bitmap => build(b.width, b.height, (x, y) => b.px[(b.height - 1 - y) * b.width + x]!)
/** A quarter turn clockwise. */
export const rotate90 = (b: Bitmap): Bitmap => build(b.height, b.width, (x, y) => b.px[(b.height - 1 - x) * b.width + y]!)

/** Nearest neighbor: no new colors appear. */
export const scaleTo = (b: Bitmap, w: number, h: number): Bitmap =>
  build(w, h, (x, y) => b.px[Math.floor(((y + 0.5) * b.height) / h) * b.width + Math.floor(((x + 0.5) * b.width) / w)]!)

/** Moves everything; what leaves on one side comes back on the other. For checking the seams of a repeating texture. */
export const wrap = (b: Bitmap, dx: number, dy: number): Bitmap => {
  const m = (n: number, size: number) => ((n % size) + size) % size
  return build(b.width, b.height, (x, y) => b.px[m(y - dy, b.height) * b.width + m(x - dx, b.width)]!)
}

/** Doubles the size and smooths stairs without new colors (Scale2x). */
export function scale2x(b: Bitmap): Bitmap {
  const at = (x: number, y: number) => b.px[Math.max(0, Math.min(b.height - 1, y)) * b.width + Math.max(0, Math.min(b.width - 1, x))]!
  return build(b.width * 2, b.height * 2, (X, Y) => {
    const x = X >> 1, y = Y >> 1, p = at(x, y)
    const up = at(x, y - 1), left = at(x - 1, y), right = at(x + 1, y), down = at(x, y + 1)
    if (up === down || left === right) return p
    const vertical = Y & 1 ? down : up, horizontal = X & 1 ? right : left
    return vertical === horizontal ? vertical : p
  })
}

/** Any angle, in degrees clockwise. Scales up smoothly first, so that lines stay clean (the idea of RotSprite). */
export function rotate(b: Bitmap, degrees: number): Bitmap {
  const quarter = ((degrees % 360) + 360) % 360
  if (quarter % 90 === 0) {
    let out = b
    for (let i = 0; i < quarter / 90; i++) out = rotate90(out)
    return out
  }
  const big = b.width * b.height <= 128 * 128 ? scale2x(scale2x(scale2x(b))) : scale2x(b)
  const k = big.width / b.width, a = (quarter * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a)
  const w = Math.ceil(Math.abs(b.width * cos) + Math.abs(b.height * sin) - 1e-6), h = Math.ceil(Math.abs(b.width * sin) + Math.abs(b.height * cos) - 1e-6)
  return build(w, h, (x, y) => {
    const dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2
    const sx = Math.floor((dx * cos + dy * sin + b.width / 2) * k), sy = Math.floor((-dx * sin + dy * cos + b.height / 2) * k)
    return sx >= 0 && sy >= 0 && sx < big.width && sy < big.height ? big.px[sy * big.width + sx]! : 0
  })
}

const map = (b: Bitmap, change: (c: number) => number): Bitmap => createBitmap(b.width, b.height, b.px.map((c) => (alpha(c) ? change(c) : c)))
const clamp = (n: number) => Math.max(0, Math.min(1, n))

/** Hue in degrees, saturation and brightness from -1 to 1. */
export const adjust = (b: Bitmap, hue: number, saturation: number, value: number): Bitmap =>
  map(b, (c) => {
    const [h, s, v] = toHsv(c)
    return fromHsv(h + hue, clamp(saturation > 0 ? s + (s ? (1 - s) * saturation : 0) : s * (1 + saturation)), clamp(value > 0 ? v + (1 - v) * value : v * (1 + value)), alpha(c))
  })

export const invert = (b: Bitmap): Bitmap => map(b, (c) => rgba(255 - red(c), 255 - green(c), 255 - blue(c), alpha(c)))

/** Gray, for pictures the game colors itself with "color". */
export const grayscale = (b: Bitmap): Bitmap =>
  map(b, (c) => {
    const l = Math.round(0.299 * red(c) + 0.587 * green(c) + 0.114 * blue(c))
    return rgba(l, l, l, alpha(c))
  })

export const replaceColor = (b: Bitmap, from: number, to: number): Bitmap => createBitmap(b.width, b.height, b.px.map((c) => (c === from ? to : c)))

/** Paints around everything that is not transparent. {@link corners} also fills the diagonal neighbors. */
export function outline(b: Bitmap, color: number, corners: boolean): Bitmap {
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < b.width && y < b.height && b.px[y * b.width + x]! >>> 24 > 0
  return build(b.width, b.height, (x, y) => {
    if (solid(x, y)) return b.px[y * b.width + x]!
    const near = solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)
    const diagonal = corners && (solid(x - 1, y - 1) || solid(x + 1, y - 1) || solid(x - 1, y + 1) || solid(x + 1, y + 1))
    return near || diagonal ? color : 0
  })
}

/** A soft shape behind the picture, one step down and to the right, as Minecraft does for text. */
export function dropShadow(b: Bitmap, color: number, dx = 1, dy = 1): Bitmap {
  return build(b.width, b.height, (x, y) => {
    const sx = x - dx, sy = y - dy
    const behind = sx >= 0 && sy >= 0 && sx < b.width && sy < b.height && b.px[sy * b.width + sx]! >>> 24 > 0 ? color : 0
    return over(behind, b.px[y * b.width + x]!)
  })
}

/** Gives every pixel the closest color of the palette. Transparency stays. */
export function toPalette(b: Bitmap, palette: readonly number[]): Bitmap {
  if (!palette.length) return b
  const known = new Map<number, number>()
  return map(b, (c) => {
    const plain = c | 0xff000000
    let best = known.get(plain)
    if (best === undefined) {
      let least = Infinity
      best = palette[0]!
      for (const p of palette) {
        // weighted for the eye: green counts most
        const d = 2 * (red(p) - red(c)) ** 2 + 4 * (green(p) - green(c)) ** 2 + 3 * (blue(p) - blue(c)) ** 2
        if (d < least) {
          least = d
          best = p
        }
      }
      known.set(plain, best)
    }
    return ((best & 0xffffff) | (c & 0xff000000)) >>> 0
  })
}
