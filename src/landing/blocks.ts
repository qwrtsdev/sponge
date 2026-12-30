/** The block textures of the landing page, 16 by 16 pixels each, made from numbers. Nothing here comes from the game's files. */
export const SIDE = 16
type Rgb = readonly [number, number, number]

/** Always the same number between 0 and 1 for the same place. */
export const random = (x: number, y: number, seed = 0): number => {
  let n = Math.imul(x | 0, 374_761_393) ^ Math.imul(y | 0, 668_265_263) ^ Math.imul(seed + 1, 1_274_126_177)
  n = Math.imul(n ^ (n >>> 13), 1_103_515_245)
  return ((n ^ (n >>> 16)) >>> 0) / 4_294_967_296
}
const hex = (s: string): Rgb => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as unknown as Rgb
const tones = (s: string): Rgb[] => s.split(' ').map(hex)
/** One of the tones by chance. `wide` and `high` make the flecks bigger. */
const flecks = (colors: Rgb[], seed: number, wide = 1, high = 1) => (x: number, y: number): Rgb => {
  const big = random(Math.floor((x + random(0, y, seed) * wide) / wide) % Math.ceil(SIDE / wide), Math.floor(y / high), seed), fine = random(x, y, seed + 50)
  return colors[Math.min(colors.length - 1, Math.floor((big * 0.65 + fine * 0.35) * colors.length))]!
}

const GRASS = tones('4f8a35 5a9a3c 63a644 6db24b 78bd54'), DIRT = tones('5f4330 6d4d37 7a573e 866146 936c50'), STONE = tones('6a6a68 747472 7e7e7b 868683')
const DEEP = tones('38383f 414149 4a4a52 53535c'), BED = tones('1f1f20 3a3a3b 555556 777778 9a9a9a'), BARK = tones('4a3521 5a4129 684c30 755738'), PLANK = tones('a07f4c ab8954 b6945d'), LEAF = tones('2c5a24 37702c 438335 4f953f')
const dirt = flecks(DIRT, 1, 2), stone = flecks(STONE, 2, 4), deep = flecks(DEEP, 3, 5), grass = flecks(GRASS, 4)

/** Four or five small lumps in a rock. */
const ore = (rock: (x: number, y: number) => Rgb, colors: string, seed: number) => {
  const [dark, mid, light] = tones(colors) as [Rgb, Rgb, Rgb], lumps = [[3, 3], [10, 2], [6, 8], [12, 9], [3, 12]].map(([x, y], i) => [x! + Math.floor(random(i, 1, seed) * 2), y! + Math.floor(random(i, 2, seed) * 2)] as const)
  return (x: number, y: number): Rgb => {
    for (const [lx, ly] of lumps) {
      const dx = x - lx, dy = y - ly
      if (dx >= 0 && dx < 3 && dy >= 0 && dy < 2) return dx + dy === 0 ? light : dx === 2 && dy === 1 ? dark : mid
      if (dy === 2 && dx === 1) return dark
    }
    return rock(x, y)
  }
}
const planks = (x: number, y: number): Rgb => (y % 4 === 3 || x === (y >> 2) % 2 * 8 + 3 ? hex('83663a') : flecks(PLANK, 8, 5)(x, y))
const TEXTURES = {
  grass,
  side: (x: number, y: number): Rgb => (y < 3 + Math.floor(random(x, 0, 6) * 3) ? grass(x, y) : dirt(x, y)),
  dirt, stone, deep,
  bedrock: flecks(BED, 5, 3, 2),
  sand: flecks(tones('d3c48f dccd9b e2d5a6'), 7),
  snow: flecks(tones('e4edf0 eef4f6 f8fbfc'), 9, 3),
  bark: (x: number, y: number): Rgb => flecks(BARK, 10, 1, 5)(x, y),
  rings: (x: number, y: number): Rgb => { const r = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return r > 7 ? BARK[1]! : hex(Math.floor(r) % 3 === 0 ? '8f6d3e' : 'b08c55') },
  leaves: flecks(LEAF, 11),
  planks,
  roof: (x: number, y: number): Rgb => { const [r, g, b] = planks(x, y); return [r * 0.72, g * 0.42, b * 0.42] },
  window: (x: number, y: number): Rgb => (x % 8 === 0 || y % 8 === 0 || x === 15 || y === 15 ? hex('5a4129') : hex((x + y) % 7 === 0 ? 'fff3c4' : 'f7d77c')),
  lava: flecks(tones('b23a0c c4460d d2560f de6a14 ee8f28'), 13, 7, 2),
  coal: ore(stone, '232323 303030 454545', 1), iron: ore(stone, 'a07a5e d0a585 ecd0ba', 2), gold: ore(stone, 'c08d1e f0c53a fff0a0', 3),
  diamond: ore(deep, '2aa5a0 55dcd3 c9fffa', 4), ruby: ore(deep, '8a1010 d92222 ff8a80', 5), emerald: ore(deep, '0f8a3c 2fd16a b0ffc8', 6),
} satisfies Record<string, (x: number, y: number) => Rgb>
export type Block = keyof typeof TEXTURES
export const BLOCKS = Object.keys(TEXTURES) as Block[]

/** All textures one after another as RGBA, in the order of BLOCKS. */
export function pixels(): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(BLOCKS.length * SIDE * SIDE * 4)
  let i = 0
  for (const b of BLOCKS) for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    out.set(TEXTURES[b](x, y), i)
    out[i + 3] = 255
    i += 4
  }
  return out
}
