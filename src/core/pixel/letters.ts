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
 * left out and named in {@link missing}.
 */
export function textBitmap({ text, color, bold, shadow, scale }: Lettering): { bitmap: Bitmap | null; missing: string[] } {
  const lines = layoutText(`${bold ? '§l' : ''}${text}`, Infinity, { ten: false }), missing = new Set<string>()
  const edge = shadow ? 1 : 0, w = Math.max(0, ...lines.map((l) => l.width - 1)) + edge, h = (lines.length - 1) * 10 + 8 + edge
  if (w <= edge || w * scale > 4096 || h * scale > 4096) return { bitmap: null, missing: [] }
  const small = createBitmap(w, h)
  const put = (dx: number, dy: number, dark: boolean): void => lines.forEach((line, row) => {
    let x = 0
    for (const g of line.glyphs) {
      const l = letter(g.char), own = g.color ? parseHex(Object.values(CODES).includes(g.color) ? g.color : '#ffffff')! : color
      const ink = dark ? ((own & 0xff000000) | ((own >>> 2) & 0x3f3f3f)) >>> 0 : own
      if (!l) missing.add(g.char)
      l?.rows.forEach((bits, y) => {
        for (let i = 0; i < l.width; i++) if ((bits >> i) & 1) for (const more of g.bold ? [0, 1] : [0]) {
          const px = x + i + more + dx, py = row * 10 + y + dy
          if (px < w && py < h) small.px[py * w + px] = ink
        }
      })
      x += g.advance
    }
  })
  if (shadow) put(1, 1, true)
  put(0, 0, false)
  if (scale === 1) return { bitmap: small, missing: [...missing] }
  const bitmap = createBitmap(w * scale, h * scale)
  for (let y = 0, i = 0; y < bitmap.height; y++) for (let x = 0; x < bitmap.width; x++, i++) bitmap.px[i] = small.px[Math.floor(y / scale) * w + Math.floor(x / scale)]!
  return { bitmap, missing: [...missing] }
}
