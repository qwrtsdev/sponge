/** Draws the block textures of the landing page: node tools/landing-art.ts */
import { writeFileSync } from 'node:fs'
import { createBitmap } from '../src/core/pixel/image.ts'
import { encodePng } from '../src/core/pixel/png.ts'

const random = (x: number, y: number): number => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43_758.5453
  return n - Math.floor(n)
}
/** Black or white with some strength, in the order our bitmaps use. */
const ink = (white: boolean, strength: number): number => ((Math.round(strength * 255) << 24) | (white ? 0xffffff : 0)) >>> 0
const draw = (name: string, w: number, h: number, at: (x: number, y: number) => number): void => {
  const b = createBitmap(w, h)
  for (let i = 0; i < w * h; i++) b.px[i] = at(i % w, Math.floor(i / w))
  writeFileSync(`public/landing/${name}.png`, encodePng(b))
}
const texel = 4, size = 256

// fine grain for sky, grass, dirt and stone, a coarse one for bedrock
draw('grain', size, size, (x, y) => {
  const v = random(Math.floor(x / texel), Math.floor(y / texel)) - 0.5
  return ink(v > 0, Math.abs(v) * 0.11)
})
draw('bedrock', size, size, (x, y) => {
  const tx = Math.floor(x / texel), ty = Math.floor(y / texel), v = random(tx >> 1, ty >> 1) * 0.6 + random(tx + 90, ty) * 0.4 - 0.5
  return ink(v > 0, Math.abs(v) * 0.19)
})

// where one layer begins: columns of blocks, one or two higher than others. Only the shape counts, the page colors it
const block = 32, columns = 40, steps = (i: number, seed: number) => Math.floor(random(i % columns, seed) * 2.4)
for (const [name, seed] of [['edge-1', 3], ['edge-2', 11], ['edge-3', 24]] as const) draw(name, columns * block, 64, (x, y) => (y >= 64 - steps(Math.floor(x / block), seed) * block ? ink(false, 1) : 0))
// grass: uneven at the top, hanging down over the dirt in small steps
draw('grass', columns * block, 128, (x, y) => (y >= 64 - steps(Math.floor(x / block), 3) * block && y < 92 + Math.floor(random(Math.floor(x / 8), 5) * 4) * 8 ? ink(false, 1) : 0))
draw('clouds', 1280, 128, (x, y) => ([[40, 48, 9], [120, 24, 5], [560, 80, 7], [900, 24, 11], [1000, 0, 5]] as const).some(([cx, cy, n]) => x >= cx && x < cx + n * 24 && y >= cy && y < cy + 24) ? ink(true, 1) : 0)
