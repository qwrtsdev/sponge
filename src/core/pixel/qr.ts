/**
 * A QR code for an address, as rows of dots. Only what is needed here: letters as bytes, up to 106 of them, with correction level M
 * (15 percent of the code may be covered). Follows ISO/IEC 18004.
 */
const SIZES = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]] as const

// numbers in GF(256) with x^8 + x^4 + x^3 + x^2 + 1
const EXP = new Uint8Array(512), LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x
  LOG[x] = i
  x = (x << 1) ^ (x & 128 ? 0x11d : 0)
}
const times = (a: number, b: number): number => (a && b ? EXP[LOG[a]! + LOG[b]!]! : 0)

/** The check bytes of Reed and Solomon for a block. */
function checks(data: number[], count: number): number[] {
  let factors = [1]
  for (let i = 0; i < count; i++) factors = [...factors, 0].map((f, n) => f ^ (n ? times(factors[n - 1]!, EXP[i]!) : 0))
  const rest = [...data, ...Array<number>(count).fill(0)]
  for (let i = 0; i < data.length; i++) { const f = rest[i]!; if (f) factors.forEach((g, n) => { rest[i + n]! ^= times(g, f) }) }
  return rest.slice(data.length)
}

const MASKS: ((x: number, y: number) => boolean)[] = [(x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0]

/** Null: the text is too long. One of eight patterns makes it easy to read; {@link pattern} asks for a certain one. */
export function qrCode(text: string, pattern?: number): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)], at = SIZES.findIndex(([room]) => bytes.length <= room - 2)
  if (at < 0) return null
  const [room, ec, blocks] = SIZES[at]!, size = 21 + at * 4
  // 0100 for bytes, how many, the bytes, and filling
  const bits = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0], data = Array.from({ length: Math.ceil(bits.length / 2) }, (_, i) => (bits[i * 2]! << 4) | (bits[i * 2 + 1] ?? 0))
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236)
  const each = room / blocks, parts = Array.from({ length: blocks }, (_, i) => data.slice(i * each, (i + 1) * each)), extra = parts.map((p) => checks(p, ec))
  const stream = [...Array.from({ length: each }, (_, i) => parts.map((p) => p[i]!)).flat(), ...Array.from({ length: ec }, (_, i) => extra.map((p) => p[i]!)).flat()]

  const dots: (boolean | null)[][] = Array.from({ length: size }, () => Array<boolean | null>(size).fill(null)), set = (x: number, y: number, on: boolean): void => { if (x >= 0 && y >= 0 && x < size && y < size) dots[y]![x] = on }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const far = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, far !== 2 && far !== 4) }
  if (at) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(size - 7 + x, size - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1)
  for (let i = 8; i < size - 8; i++) set(i, 6, i % 2 === 0), set(6, i, i % 2 === 0)
  /** The places for level and mask, 15 bits twice. */
  const format = (to: (boolean | null)[][], mask: number): void => {
    let rest = mask << 10
    for (let i = 4; i >= 0; i--) if (rest & (1 << (i + 10))) rest ^= 0x537 << i
    const code = ((mask << 10) | rest) ^ 0x5412
    for (let i = 0; i < 15; i++) {
      const on = Boolean((code >> i) & 1)
      to[i < 6 ? i : i < 8 ? i + 1 : size - 15 + i]![8] = on
      to[8]![i < 8 ? size - 1 - i : i === 8 ? 7 : 14 - i] = on
    }
    to[size - 8]![8] = true
  }
  format(dots, 0)
  const free: [number, number][] = []
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--
    for (let i = 0; i < size; i++) for (const x of [right, right - 1]) { const y = up ? size - 1 - i : i; if (dots[y]![x] === null) free.push([x, y]) }
  }
  const tries = MASKS.map((mask, n) => {
    const to = dots.map((r) => [...r])
    free.forEach(([x, y], i) => { to[y]![x] = Boolean(((stream[i >> 3] ?? 0) >> (7 - (i & 7))) & 1) !== mask(x, y) })
    format(to, n)
    const all = to as boolean[][]
    let bad = 0
    // long rows of one color and big blocks are hard to read
    for (let a = 0; a < size; a++) for (const get of [(b: number) => all[a]![b]!, (b: number) => all[b]![a]!]) for (let b = 1, run = 1; b <= size; b++) { if (b < size && get(b) === get(b - 1)) run++; else { if (run >= 5) bad += run - 2; run = 1 } }
    for (let y = 1; y < size; y++) for (let x = 1; x < size; x++) if (all[y]![x] === all[y - 1]![x] && all[y]![x] === all[y]![x - 1] && all[y]![x] === all[y - 1]![x - 1]) bad += 3
    return { all, bad }
  })
  return (tries[pattern ?? -1] ?? tries.reduce((a, b) => (b.bad < a.bad ? b : a))).all
}
