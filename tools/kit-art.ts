/**
 * Draws the pictures of the example games and maps: small landscapes in pixels, some with an icon in front. Everything in them comes
 * from this file, so they can go into packs of anybody.
 *
 *   node tools/kit-art.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createBitmap, parseHex, type Bitmap } from '../src/core/pixel/image.ts'
import { decodePng, encodePng } from '../src/core/pixel/png.ts'

interface Land {
  /** From top to bottom, in bands as wide as the ones of old games. */
  sky: string[]
  far: string
  /** Top edge, ground, and what lies below it. */
  ground: [string, string, string]
  /** What grows: trunk and leaves, with their shape. */
  plant: [string, string, 'tree' | 'pine' | 'cactus' | 'none']
  sun?: string
  /** Pieces of land that float. */
  islands?: boolean
}
const LANDS: Record<string, Land> = {
  forest: { sky: ['6fa8dc', '86b9e4', 'a3cdee', 'c2e0f5'], far: '6d9b7a', ground: ['6fae3d', '7a5a38', '5d4329'], plant: ['5b3f24', '3f7f33', 'tree'], sun: 'fff3b0' },
  desert: { sky: ['e59a5b', 'efb171', 'f6c98d', 'fbdfae'], far: 'c98f55', ground: ['ead08f', 'd9b56f', 'b98f4e'], plant: ['3d8a45', '3d8a45', 'cactus'], sun: 'fff6d8' },
  snow: { sky: ['7d93b8', '94a9c9', 'adc0d9', 'c9d7e8'], far: '8fa3bd', ground: ['f4f8fb', 'b9c7d4', '8595a6'], plant: ['4b3a2a', '3f6b5c', 'pine'] },
  islands: { sky: ['3f6fb5', '5688c8', '74a3d8', '98bfe6'], far: '7fa8d4', ground: ['6fae3d', '7a5a38', '5d4329'], plant: ['5b3f24', '4f9a3f', 'tree'], islands: true },
  evening: { sky: ['3b2f5e', '6a3f6f', 'a8576a', 'e08a62'], far: '5a3a5a', ground: ['4d6b3a', '4a3a35', '352a29'], plant: ['2f2420', '32512f', 'tree'], sun: 'ffd9a0' },
  night: { sky: ['10142b', '182040', '222e58', '30406f'], far: '1c2748', ground: ['2f5a45', '2c2a3a', '1f1d2b'], plant: ['1f1a1c', '24493a', 'pine'], sun: 'e8ecf7' },
}

/** The same numbers every time, so that the pictures only change when this file does. */
const noise = (x: number, y: number, seed: number): number => {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32
}
const smooth = (x: number, seed: number): number => {
  const i = Math.floor(x), t = x - i, s = t * t * (3 - 2 * t)
  return noise(i, 0, seed) * (1 - s) + noise(i + 1, 0, seed) * s
}

function draw(land: Land, w: number, h: number, seed: number, icon?: Bitmap): Bitmap {
  const out = createBitmap(w, h), set = (x: number, y: number, c: string) => { if (x >= 0 && y >= 0 && x < w && y < h) out.px[y * w + x] = parseHex(c)! }
  const shade = (c: string, by: number): string => [0, 2, 4].map((i) => Math.max(0, Math.min(255, parseInt(c.slice(i, i + 2), 16) + by)).toString(16).padStart(2, '0')).join('')
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // the bands of the sky end in steps
    const band = Math.min(land.sky.length - 1, Math.floor(((y + (noise(x >> 2, 0, seed + 9) > 0.5 ? 1 : 0)) / (h * 0.75)) * land.sky.length))
    set(x, y, land.sky[band]!)
  }
  if (land.sun) for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (!((x === 0 || x === 6) && (y === 0 || y === 6))) set(w - 16 + x, 5 + y, land.sun)
  for (let x = 0; x < w; x++) for (let y = Math.round(h * 0.42 + smooth(x / 13, seed + 1) * h * 0.22); y < h; y++) set(x, y, land.far)
  const top = Array.from({ length: w }, (_, x) => Math.round(h * 0.6 + smooth(x / 9, seed) * h * 0.2)), depth = (x: number): number => (land.islands ? Math.round(3 + 9 * Math.max(0, 1 - Math.abs(((x + 8) % 30) - 15) / 13)) : h)
  for (let x = 0; x < w; x++) {
    if (land.islands && Math.abs(((x + 8) % 30) - 15) > 12) continue
    for (let d = 0; d < depth(x) && top[x]! + d < h; d++) set(x, top[x]! + d, d < 2 ? shade(land.ground[0], noise(x, d, seed) > 0.7 ? -14 : 0) : shade(land.ground[d < 6 ? 1 : 2], noise(x >> 1, (top[x]! + d) >> 1, seed) > 0.75 ? 12 : 0))
  }
  const [trunk, leaves, shape] = land.plant
  for (let x = 6; x < w - 5; x += 9 + Math.floor(noise(x, 3, seed) * 7)) {
    // nothing grows behind the icon or beside an island
    if ((icon && Math.abs(x - w / 2) < 18) || (land.islands && Math.abs(((x + 8) % 30) - 15) > 9)) continue
    const y = top[x]!, tall = 5 + Math.floor(noise(x, 5, seed) * 4)
    if (shape === 'cactus') { for (let d = 1; d <= tall; d++) set(x, y - d, leaves), set(x + 1, y - d, shade(leaves, -25)); for (const [sx, sy] of [[-2, 3], [-1, 3], [-2, 4], [2, 4], [3, 4], [3, 5]] as const) set(x + sx, y - sy, leaves); continue }
    for (let d = 1; d <= tall; d++) set(x, y - d, trunk)
    if (shape === 'pine') for (let d = 0; d < tall + 3; d++) for (let s = -Math.ceil(d / 2.2); s <= Math.ceil(d / 2.2); s++) set(x + s, y - tall - 4 + d, shade(leaves, s > 0 ? -16 : d % 3 === 0 ? 18 : 0))
    if (shape === 'tree') for (let dy = -3; dy <= 1; dy++) for (let s = -3; s <= 3; s++) if (Math.abs(s) + Math.abs(dy + 1) < 5) set(x + s, y - tall + dy, shade(leaves, noise(x + s, dy + 9, seed) > 0.6 ? 16 : s > 1 ? -16 : 0))
  }
  if (icon) for (let y = 0; y < icon.height; y++) for (let x = 0; x < icon.width; x++) {
    const c = icon.px[y * icon.width + x]!, at = [(w - icon.width) / 2 + x, h * 0.42 - icon.height / 2 + y].map(Math.round) as [number, number]
    // a hard shadow, as below the letters of the game
    if (c >>> 24 && at[0] + 2 < w && at[1] + 2 < h) { const i = (at[1] + 2) * w + at[0] + 2; if (!(icon.px[(y + 2) * icon.width + x + 2] ?? 0) || x + 2 >= icon.width) out.px[i] = parseHex('1b1b22')! }
  }
  if (icon) for (let y = 0; y < icon.height; y++) for (let x = 0; x < icon.width; x++) {
    const c = icon.px[y * icon.width + x]!
    if (c >>> 24) out.px[Math.round(h * 0.42 - icon.height / 2 + y) * w + Math.round((w - icon.width) / 2 + x)] = c
  }
  return out
}

mkdirSync('public/kits/art', { recursive: true })
const icon = (name: string): Bitmap => decodePng(readFileSync(`public/kits/${name}.png`)), save = (name: string, b: Bitmap): void => writeFileSync(`public/kits/art/${name}.png`, encodePng(b))
for (const [name, land, seed] of [['bedwars', 'islands', 4], ['duels', 'evening', 2], ['archer', 'forest', 7], ['sumo', 'snow', 3], ['chest', 'desert', 5], ['lobby', 'night', 6]] as const) save(name, draw(LANDS[land]!, 64, 64, seed, icon(name)))
for (const [name, seed] of [['forest', 11], ['desert', 12], ['snow', 14], ['islands', 15]] as const) save(name, draw(LANDS[name]!, 96, 54, seed))

/** A map seen from above: land and water by height, with the kinds of land where the points of the example stand. */
function chart(w: number, h: number): Bitmap {
  const out = createBitmap(w, h), field = (x: number, y: number, seed: number): number => { const i = Math.floor(x), j = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), n = (p: number, q: number) => noise(p, q, seed); return (n(i, j) * (1 - a) + n(i + 1, j) * a) * (1 - b) + (n(i, j + 1) * (1 - a) + n(i + 1, j + 1) * a) * b }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = Math.min(x, y, w - 1 - x, h - 1 - y) / 26, high = field(x / 19, y / 19, 21) * 0.65 + field(x / 7, y / 7, 22) * 0.35 + Math.min(0, edge - 0.55) * 0.5
    const cold = y / h + field(x / 23, y / 23, 23) * 0.35, color = high < 0.3 ? '23446e' : high < 0.4 ? '2f5d8f' : high < 0.44 ? 'd9c48a' : high > 0.72 ? '8f9499' : cold < 0.42 && x > w * 0.45 ? 'e6eef4' : cold > 0.78 && x > w * 0.5 ? 'dfc07a' : (x + y) % 2 && noise(x, y, 24) > 0.72 ? '4c7f36' : '5d9643'
    out.px[y * w + x] = parseHex(color)!
  }
  return out
}
save('map', chart(148, 88))
