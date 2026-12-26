import { createBitmap, fromHsv, parseHex, toHsv, type Bitmap } from '../pixel/image.ts'

/**
 * A player as the game shows one in a menu: six boxes with a skin around them, turned a little and seen from slightly above. A skin is
 * a picture of 64 x 64, laid out as in the game. {@link plainSkin} is our own one, for as long as Steve is not loaded from Mojang.
 */
interface Part { at: [x: number, y: number, z: number]; size: [w: number, h: number, d: number]; uv: [number, number]; over: [number, number] }
/** From the feet up, and from the left of the picture to the right. {@link Part.over} is the second layer, such as a hat. */
const PARTS: Part[] = [
  { at: [-8, 12, -2], size: [4, 12, 4], uv: [40, 16], over: [40, 32] },
  { at: [-4, 0, -2], size: [4, 12, 4], uv: [0, 16], over: [0, 32] },
  { at: [0, 0, -2], size: [4, 12, 4], uv: [16, 48], over: [0, 48] },
  { at: [-4, 12, -2], size: [8, 12, 4], uv: [16, 16], over: [16, 32] },
  { at: [4, 12, -2], size: [4, 12, 4], uv: [32, 48], over: [48, 48] },
  { at: [-4, 24, -4], size: [8, 8, 8], uv: [0, 0], over: [32, 0] },
]
const TURN = 0.42, TILT = 0.16, SIN = Math.sin(TURN), COS = Math.cos(TURN), UP = Math.sin(TILT), FLAT = Math.cos(TILT)
const place = (x: number, y: number, z: number): [number, number] => [x * COS - z * SIN, -y * FLAT + (z * COS + x * SIN) * UP]
/** What the turned figure needs, in pixels of the skin. */
export const FIGURE = { left: -9.2, top: -34, width: 19.4, height: 36.2 }

type Pen = Pick<CanvasRenderingContext2D, 'save' | 'restore' | 'transform' | 'translate' | 'scale' | 'drawImage' | 'imageSmoothingEnabled'>
/** {@link shades} are the skin itself, and darker for the side. */
export function drawSkin(pen: Pen, shades: readonly [front: CanvasImageSource, side: CanvasImageSource], width: number, box: { x: number; y: number; w: number; h: number }): void {
  const k = Math.min(box.w / FIGURE.width, box.h / FIGURE.height), px = width / 64
  pen.save()
  pen.imageSmoothingEnabled = false
  pen.translate(box.x + (box.w - FIGURE.width * k) / 2 - FIGURE.left * k, box.y + (box.h - FIGURE.height * k) / 2 - FIGURE.top * k)
  pen.scale(k, k)
  /** One side of a box: a part of the skin between three corners. */
  const face = (image: CanvasImageSource, u: number, v: number, w: number, h: number, a: [number, number], b: [number, number], c: [number, number]): void => {
    pen.save()
    pen.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (c[0] - a[0]) / h, (c[1] - a[1]) / h, a[0], a[1])
    // a little larger, or the background shines through between two sides
    pen.drawImage(image, u * px, v * px, w * px, h * px, 0, 0, w + 0.04, h + 0.04)
    pen.restore()
  }
  for (const { at: [x, y, z], size: [w, h, d], uv, over } of PARTS) for (const [[u, v], more] of [[uv, 0], [over, 0.4]] as const) {
    const l = x - more, r = x + w + more, low = y - more, high = y + h + more, back = z - more, front = z + d + more
    face(shades[0], u + d, v, w, d, place(l, high, back), place(r, high, back), place(l, high, front))
    face(shades[1], u + d + w, v + d, d, h, place(r, high, front), place(r, high, back), place(r, low, front))
    face(shades[0], u + d, v + d, w, h, place(l, high, front), place(r, high, front), place(l, low, front))
  }
  pen.restore()
}

/** Drawn here, so it may go wherever the editor goes: brown hair, a green pullover and blue trousers. */
export function plainSkin(): Bitmap {
  const b = createBitmap(64, 64), noise = (x: number, y: number): number => { const h = Math.imul(x * 374761393 + y * 668265263, 1274126177); return (((h ^ (h >>> 15)) >>> 0) % 5) / 5 - 0.4 }
  const fill = (x: number, y: number, w: number, h: number, color: string, rough = 0.06): void => {
    const [hue, s, v] = toHsv(parseHex(color)!)
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) b.px[j * 64 + i] = fromHsv(hue, s, Math.max(0, Math.min(1, v + noise(i, j) * rough)))
  }
  const SKIN = '#c99872', HAIR = '#4a3121', SHIRT = '#4f8f5a', PANTS = '#454f86', SHOES = '#5a5a60'
  /** All four sides of a box, from one row to another. */
  const around = (u: number, v: number, w: number, d: number, from: number, to: number, color: string): void => fill(u, v + d + from, 2 * (w + d), to - from, color)
  // the head: hair on top and at the back, and a face
  fill(8, 0, 8, 8, HAIR), fill(16, 0, 8, 8, SKIN), around(0, 0, 8, 8, 0, 8, SKIN), around(0, 0, 8, 8, 0, 2, HAIR), fill(24, 8, 8, 7, HAIR), fill(0, 10, 3, 3, HAIR), fill(21, 10, 3, 3, HAIR)
  fill(8, 10, 1, 1, HAIR), fill(15, 10, 1, 1, HAIR)
  for (const [x, white, eye] of [[9, 9, 10], [13, 14, 13]] as const) fill(x, 12, 2, 1, '#ffffff', 0), fill(white, 12, 1, 1, '#ffffff', 0), fill(eye, 12, 1, 1, '#3d6db5', 0)
  fill(11, 13, 2, 1, '#a87650', 0), fill(10, 14, 4, 1, '#8a5a40', 0)
  // the body with a collar and a belt
  fill(20, 16, 8, 4, SHIRT), around(16, 16, 8, 4, 0, 12, SHIRT), fill(23, 20, 2, 2, SKIN), around(16, 16, 8, 4, 11, 12, '#3a2c20')
  for (const [u, v] of [[40, 16], [32, 48]] as const) fill(u + 4, v, 4, 4, SHIRT), around(u, v, 4, 4, 0, 5, SHIRT), around(u, v, 4, 4, 5, 12, SKIN)
  for (const [u, v] of [[0, 16], [16, 48]] as const) fill(u + 4, v, 4, 4, PANTS), around(u, v, 4, 4, 0, 10, PANTS), around(u, v, 4, 4, 10, 12, SHOES)
  return b
}
