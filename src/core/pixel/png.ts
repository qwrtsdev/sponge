import { tr } from '../../i18n/tr.ts'
import { unzlibSync, zlibSync } from 'fflate'
import { bytesOf, createBitmap, type Bitmap } from './image.ts'

/**
 * Reads and writes PNG ourselves instead of through a canvas. A canvas multiplies colors with their transparency and back, which
 * changes half-transparent pixels a little every time a file is saved.
 */
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }
/** Bigger pictures are most likely broken files, and would freeze the page. */
const MOST_PIXELS = 8192 * 8192

export function isPng(file: Uint8Array): boolean {
  return SIGNATURE.every((b, i) => file[i] === b)
}

/** Width and height without decoding, or null. */
export function pngSize(file: Uint8Array): { width: number; height: number } | null {
  if (!isPng(file) || file.length < 24) return null
  const v = new DataView(file.buffer, file.byteOffset)
  return { width: v.getUint32(16), height: v.getUint32(20) }
}

export function decodePng(file: Uint8Array): Bitmap {
  if (!isPng(file)) throw new Error(tr('This is not a PNG file'))
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength)
  let width = 0, height = 0, depth = 8, type = 6, interlaced = false
  let palette: Uint8Array | null = null, transparency: Uint8Array | null = null
  const data: Uint8Array[] = []
  for (let at = 8; at + 8 <= file.length; ) {
    const length = view.getUint32(at)
    const name = String.fromCharCode(file[at + 4]!, file[at + 5]!, file[at + 6]!, file[at + 7]!)
    const body = file.subarray(at + 8, at + 8 + length)
    if (body.length < length) throw new Error(tr('The PNG file is cut off'))
    if (name === 'IHDR') {
      width = view.getUint32(at + 8)
      height = view.getUint32(at + 12)
      depth = body[8]!
      type = body[9]!
      interlaced = body[12] === 1
    } else if (name === 'PLTE') palette = body
    else if (name === 'tRNS') transparency = body
    else if (name === 'IDAT') data.push(body)
    else if (name === 'IEND') break
    at += 12 + length
  }
  const channels = CHANNELS[type]
  if (!width || !height || !channels || ![1, 2, 4, 8, 16].includes(depth)) throw new Error(tr('This kind of PNG is unknown'))
  if (width * height > MOST_PIXELS) throw new Error(tr('{0} x {1} pixels are too many', width, height))

  const packed = new Uint8Array(data.reduce((n, d) => n + d.length, 0))
  let n = 0
  for (const d of data) {
    packed.set(d, n)
    n += d.length
  }
  const raw = unzlibSync(packed)
  const out = createBitmap(width, height)
  const bytes = bytesOf(out)
  const bits = channels * depth
  const step = Math.max(1, bits >> 3)

  let from = 0
  const pass = (x0: number, y0: number, dx: number, dy: number) => {
    const w = Math.ceil((width - x0) / dx), h = Math.ceil((height - y0) / dy)
    if (w <= 0 || h <= 0) return
    const stride = Math.ceil((w * bits) / 8)
    let above = new Uint8Array(stride)
    for (let y = 0; y < h; y++) {
      const filter = raw[from++]
      const row = raw.subarray(from, from + stride)
      if (row.length < stride) throw new Error(tr('The PNG file is cut off'))
      from += stride
      unfilter(filter ?? 0, row, above, step)
      above = row
      for (let x = 0; x < w; x++) {
        const o = ((y0 + y * dy) * width + x0 + x * dx) * 4
        const sample = (c: number): number => {
          const i = x * channels + c
          if (depth === 8) return row[i]!
          if (depth === 16) return row[i * 2]! // the lower half is lost, as in the game
          return (row[(i * depth) >> 3]! >> (8 - depth - ((i * depth) & 7))) & ((1 << depth) - 1)
        }
        const gray = depth < 8 ? 255 / ((1 << depth) - 1) : 1
        if (type === 3) {
          const i = sample(0)
          bytes[o] = palette?.[i * 3] ?? 0
          bytes[o + 1] = palette?.[i * 3 + 1] ?? 0
          bytes[o + 2] = palette?.[i * 3 + 2] ?? 0
          bytes[o + 3] = transparency?.[i] ?? 255
        } else if (type === 0 || type === 4) {
          bytes[o] = bytes[o + 1] = bytes[o + 2] = sample(0) * gray
          bytes[o + 3] = type === 4 ? sample(1) : transparency && sample(0) === key(transparency, 0, depth) ? 0 : 255
        } else {
          for (let c = 0; c < 3; c++) bytes[o + c] = sample(c)
          const clear = transparency && [0, 1, 2].every((c) => sample(c) === key(transparency!, c, depth))
          bytes[o + 3] = type === 6 ? sample(3) : clear ? 0 : 255
        }
      }
    }
  }
  if (interlaced) for (const [x, y, dx, dy] of [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] as const) pass(x, y, dx, dy)
  else pass(0, 0, 1, 1)
  return out
}

const key = (t: Uint8Array, c: number, depth: number): number => (depth === 16 ? t[c * 2]! : t[c * 2 + 1]!)

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

function unfilter(filter: number, row: Uint8Array, above: Uint8Array, step: number): void {
  if (filter === 0) return
  for (let i = 0; i < row.length; i++) {
    const a = i >= step ? row[i - step]! : 0, b = above[i]!, c = i >= step ? above[i - step]! : 0
    row[i] = row[i]! + (filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : paeth(a, b, c))
  }
}

export function encodePng(b: Bitmap): Uint8Array<ArrayBuffer> {
  const stride = b.width * 4
  const bytes = bytesOf(b)
  const raw = new Uint8Array((stride + 1) * b.height)
  const line = new Uint8Array(stride)
  const best = new Uint8Array(stride)
  for (let y = 0; y < b.height; y++) {
    const at = y * stride
    let least = Infinity, chosen = 0
    for (const filter of [0, 1, 2, 4]) {
      let sum = 0
      for (let i = 0; i < stride; i++) {
        const left = i >= 4 ? bytes[at + i - 4]! : 0, up = y ? bytes[at + i - stride]! : 0, corner = y && i >= 4 ? bytes[at + i - stride - 4]! : 0
        const v = (bytes[at + i]! - (filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? up : paeth(left, up, corner))) & 255
        line[i] = v
        sum += v < 128 ? v : 256 - v
      }
      if (sum >= least) continue
      least = sum
      chosen = filter
      best.set(line)
    }
    raw[y * (stride + 1)] = chosen
    raw.set(best, y * (stride + 1) + 1)
  }
  const header = new Uint8Array(13)
  const v = new DataView(header.buffer)
  v.setUint32(0, b.width)
  v.setUint32(4, b.height)
  header.set([8, 6, 0, 0, 0], 8)
  const parts = [new Uint8Array(SIGNATURE), chunk('IHDR', header), chunk('IDAT', zlibSync(raw, { level: 9 })), chunk('IEND', new Uint8Array())]
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})

export function crc32(b: Uint8Array): number {
  let crc = 0xffffffff
  for (const x of b) crc = CRC[(crc ^ x) & 255]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(name: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + body.length)
  const v = new DataView(out.buffer)
  v.setUint32(0, body.length)
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i)
  out.set(body, 8)
  v.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)))
  return out
}

/** Like most of Mojang's own: 32 bits for a pixel, not packed, the lowest line first. */
export function encodeTga(b: Bitmap): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(18 + b.width * b.height * 4), bytes = bytesOf(b)
  out.set([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, b.width & 255, b.width >> 8, b.height & 255, b.height >> 8, 32, 8])
  for (let y = 0, at = 18; y < b.height; y++) for (let x = 0; x < b.width; x++, at += 4) {
    const from = ((b.height - 1 - y) * b.width + x) * 4
    out[at] = bytes[from + 2]!
    out[at + 1] = bytes[from + 1]!
    out[at + 2] = bytes[from]!
    out[at + 3] = bytes[from + 3]!
  }
  return out
}
/** A picture as a file, in the format that its name promises. */
export const encodePicture = (path: string, b: Bitmap): Uint8Array<ArrayBuffer> => (/\.tga$/i.test(path) ? encodeTga(b) : encodePng(b))

/** The other picture format the game reads: TGA, true color or gray, plain or run-length packed. */
export function decodeTga(file: Uint8Array): Bitmap {
  const type = file[2]!, width = file[12]! | (file[13]! << 8), height = file[14]! | (file[15]! << 8), bits = file[16]!, topDown = (file[17]! & 32) !== 0
  if (![2, 3, 10, 11].includes(type) || ![8, 24, 32].includes(bits) || !width || !height) throw new Error(tr('This kind of TGA is unknown'))
  const out = createBitmap(width, height)
  const bytes = bytesOf(out)
  const size = bits >> 3
  let at = 18 + file[0]!
  let i = 0
  const put = (from: number) => {
    const y = Math.floor(i / width), o = ((topDown ? y : height - 1 - y) * width + (i % width)) * 4
    if (from + size > file.length) throw new Error(tr('The TGA file is cut off'))
    bytes[o] = size === 1 ? file[from]! : file[from + 2]!
    bytes[o + 1] = size === 1 ? file[from]! : file[from + 1]!
    bytes[o + 2] = file[from]!
    bytes[o + 3] = size === 4 ? file[from + 3]! : 255
    i++
  }
  const total = width * height
  while (i < total) {
    if (type < 9) {
      put(at)
      at += size
      continue
    }
    const head = file[at++] ?? 0
    for (let n = (head & 127) + 1; n > 0 && i < total; n--) {
      put(at)
      if (head < 128) at += size
    }
    if (head >= 128) at += size
  }
  return out
}
