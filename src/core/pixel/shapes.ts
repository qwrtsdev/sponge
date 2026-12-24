import { alpha, colorDistance, inside, type Bitmap, type Rect } from './image.ts'

export type Plot = (x: number, y: number) => void
export interface Point {
  x: number
  y: number
}

/** Bresenham's line, both ends included. */
export function line(x0: number, y0: number, x1: number, y1: number, plot: Plot): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
  let error = dx + dy
  for (;;) {
    plot(x0, y0)
    if (x0 === x1 && y0 === y1) return
    const e = 2 * error
    if (e >= dy) {
      error += dy
      x0 += sx
    }
    if (e <= dx) {
      error += dx
      y0 += sy
    }
  }
}

export function rectangle(x0: number, y0: number, x1: number, y1: number, filled: boolean, plot: Plot): void {
  const [l, r] = x0 < x1 ? [x0, x1] : [x1, x0], [t, b] = y0 < y1 ? [y0, y1] : [y1, y0]
  for (let y = t; y <= b; y++) {
    if (filled || y === t || y === b) for (let x = l; x <= r; x++) plot(x, y)
    else {
      plot(l, y)
      if (r !== l) plot(r, y)
    }
  }
}

/** An ellipse that touches all four sides of the box, also when a side is an even number of pixels. */
export function ellipse(x0: number, y0: number, x1: number, y1: number, filled: boolean, plot: Plot): void {
  const l = Math.min(x0, x1), t = Math.min(y0, y1), w = Math.abs(x1 - x0) + 1, h = Math.abs(y1 - y0) + 1
  const span = (row: number): number => {
    // half of the width at the middle of this row
    const d = (row + 0.5 - h / 2) / (h / 2)
    return Math.sqrt(Math.max(0, 1 - d * d)) * (w / 2)
  }
  const left = (row: number) => (row < 0 || row >= h ? w : Math.min(Math.floor((w - 1) / 2), Math.max(0, Math.round(w / 2 - span(row)))))
  for (let row = 0; row < h; row++) {
    const a = left(row)
    if (filled || row === 0 || row === h - 1) {
      for (let x = a; x < w - a; x++) plot(l + x, t + row)
      continue
    }
    // the outline also covers the step to the neighboring row that is farther out, so that there are no gaps
    const next = Math.max(left(row - 1), left(row + 1)), to = Math.max(a, Math.min(next, w) - 1)
    for (let x = a; x <= Math.min(to, w - 1 - a); x++) {
      plot(l + x, t + row)
      if (w - 1 - x !== x) plot(l + w - 1 - x, t + row)
    }
  }
}

/** The pixels of a brush around (0, 0). */
export function brush(size: number, round: boolean): Point[] {
  const out: Point[] = [], from = -Math.floor((size - 1) / 2), r = size / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (round && size > 2 && (x + 0.5 - r) ** 2 + (y + 0.5 - r) ** 2 > r * r + 0.25) continue
      out.push({ x: x + from, y: y + from })
    }
  }
  return out
}

/** Leaves out the corner of every little "L", so that a line drawn by hand is one pixel wide everywhere. */
export function pixelPerfect(path: Point[]): Point[] {
  const out: Point[] = []
  for (let i = 0; i < path.length; i++) {
    const p = path[i]!, before = out[out.length - 1], after = path[i + 1]
    if (before && after && (p.x === before.x || p.y === before.y) && (p.x === after.x || p.y === after.y) && before.x !== after.x && before.y !== after.y) continue
    out.push(p)
  }
  return out
}

/** Which pixels belong together: 1 in the result. {@link connected} false takes the same color everywhere. */
export function similar(b: Bitmap, x: number, y: number, area: Rect, tolerance: number, connected: boolean): Uint8Array {
  const mask = new Uint8Array(b.width * b.height)
  if (!inside(area, x, y)) return mask
  const target = b.px[y * b.width + x]!
  const fits = (i: number) => (tolerance ? colorDistance(b.px[i]!, target) <= tolerance : b.px[i] === target || (alpha(target) === 0 && b.px[i]! >>> 24 === 0))
  if (!connected) {
    for (let yy = area.y; yy < area.y + area.h; yy++) for (let i = yy * b.width + area.x, end = i + area.w; i < end; i++) if (fits(i)) mask[i] = 1
    return mask
  }
  // fills whole rows at once and only remembers where the rows above and below begin
  const todo = [x, y]
  while (todo.length) {
    const cy = todo.pop()!, cx = todo.pop()!, row = cy * b.width
    if (mask[row + cx] || !fits(row + cx)) continue
    let l = cx, r = cx
    while (l > area.x && !mask[row + l - 1] && fits(row + l - 1)) l--
    while (r < area.x + area.w - 1 && !mask[row + r + 1] && fits(row + r + 1)) r++
    mask.fill(1, row + l, row + r + 1)
    for (const ny of [cy - 1, cy + 1]) {
      if (ny < area.y || ny >= area.y + area.h) continue
      for (let nx = l, open = false; nx <= r; nx++) {
        const i = ny * b.width + nx, free = !mask[i] && fits(i)
        if (free && !open) todo.push(nx, ny)
        open = free
      }
    }
  }
  return mask
}

/** Marks everything inside a line drawn by hand, the line itself included. */
export function lasso(path: Point[], width: number, height: number): Uint8Array {
  const mask = new Uint8Array(width * height)
  const plot: Plot = (x, y) => {
    if (x >= 0 && y >= 0 && x < width && y < height) mask[y * width + x] = 1
  }
  path.forEach((p, i) => {
    const q = path[(i + 1) % path.length]!
    line(p.x, p.y, q.x, q.y, plot)
  })
  for (let y = 0; y < height; y++) {
    const cuts: number[] = []
    path.forEach((p, i) => {
      const q = path[(i + 1) % path.length]!
      if (p.y <= y === q.y <= y) return
      cuts.push(p.x + ((y - p.y) / (q.y - p.y)) * (q.x - p.x))
    })
    cuts.sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.ceil(cuts[i]!); x <= cuts[i + 1]!; x++) plot(x, y)
  }
  return mask
}

/** 4 x 4 Bayer matrix, 0–15. A pixel is on if its number is below the wanted share of 16. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const dithered = (x: number, y: number, share: number): boolean => BAYER[(y & 3) * 4 + (x & 3)]! < share * 16
