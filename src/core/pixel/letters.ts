import { isThai, thaiLetter } from './thai.ts'
import { letter } from '../ui/font.ts'
import { CODES, layoutText } from '../ui/text.ts'
import { createBitmap, parseHex, type Bitmap } from './image.ts'

export interface Lettering {
  text: string
  color: number
  bold: boolean
  /** A darker copy one pixel down and to the right, as the game draws it. */
  shadow: boolean
  scale: number
}

/**
 * A text in the letters of the game, for drawing it into a picture. "§" codes color it. Letters that the pixel font does not have are
 * left out and named in {@link missing}. Thai marks can stand above a capital, {@link above} says how far.
 */
export function textBitmap({ text, color, bold, shadow, scale }: Lettering): { bitmap: Bitmap | null; missing: string[]; above: number } {
  const lines = layoutText(`${bold ? '§l' : ''}${text}`, Infinity), missing = new Set<string>(), thai = lines.some((l) => l.glyphs.some((g) => isThai(g.char)))
  const edge = shadow ? 1 : 0, high = thai ? 15 : 10, dots: [x: number, y: number, ink: number][] = []
  let wide = 0
  lines.forEach((line, row) => {
    const chars = line.glyphs.map((g) => g.char)
    let x = 0
    for (let n = 0; n < chars.length;) {
      const g = line.glyphs[n]!, ink = g.color ? parseHex(Object.values(CODES).includes(g.color) ? g.color : '#ffffff')! : color, dot = (dx: number, y: number): void => { for (const more of g.bold ? [0, 1] : [0]) dots.push([x + dx + more, row * high + y, ink]) }
      if (isThai(g.char)) {
        const { pieces, width, count } = thaiLetter(chars.slice(n))
        for (const p of pieces) p.rows.forEach((r, y) => [...r].forEach((c, dx) => c === '#' && dot(p.x + dx, p.y + y)))
        x += width + (g.bold ? 2 : 1)
        n += count
        continue
      }
      const l = letter(g.char)
      if (!l) missing.add(g.char)
      l?.rows.forEach((bits, y) => { for (let i = 0; i < l.width; i++) if ((bits >> i) & 1) dot(i, y) })
      x += g.advance
      n++
    }
    wide = Math.max(wide, x - 1)
  })
  const above = Math.max(0, ...dots.map(([, y]) => -y)), w = wide + edge, h = Math.max((lines.length - 1) * high + 8, thai ? Math.max(0, ...dots.map(([, y]) => y + 1)) : 0) + above + edge
  if (wide <= 0 || w * scale > 4096 || h * scale > 4096) return { bitmap: null, missing: [], above: 0 }
  const small = createBitmap(w, h), put = (x: number, y: number, ink: number): void => { if (x < w && y < h) small.px[y * w + x] = ink }
  if (shadow) for (const [x, y, ink] of dots) put(x + 1, y + above + 1, ((ink & 0xff000000) | ((ink >>> 2) & 0x3f3f3f)) >>> 0)
  for (const [x, y, ink] of dots) put(x, y + above, ink)
  if (scale === 1) return { bitmap: small, missing: [...missing], above }
  const bitmap = createBitmap(w * scale, h * scale)
  for (let y = 0, i = 0; y < bitmap.height; y++) for (let x = 0; x < bitmap.width; x++, i++) bitmap.px[i] = small.px[Math.floor(y / scale) * w + Math.floor(x / scale)]!
  return { bitmap, missing: [...missing], above: above * scale }
}
