import { letter } from '../ui/font.ts'
import { alpha, createBitmap, type Bitmap } from './image.ts'

/**
 * Glyph sheets: font/glyph_E2.png holds the characters U+E200 to U+E2FF in 16 rows of 16 fields. A bigger sheet makes bigger
 * characters in the game, not finer ones.
 */
export const FIELDS = [8, 16, 32, 64] as const
/** The game has its own icons in the first two, for example the buttons of controllers. The others are free. */
export const PAGES = [...Array.from({ length: 0xf8 - 0xe2 + 1 }, (_, i) => 0xe2 + i), 0xe0, 0xe1]
export const sheetPath = (page: number): string => `font/glyph_${page.toString(16).toUpperCase()}.png`
export const pageOf = (path: string): number => parseInt(/glyph_([0-9a-f]{2})/i.exec(path)?.[1] ?? 'E1', 16)

/** A new sheet, empty or with the letters, numbers and signs of a keyboard at the places they have in ASCII. */
export function newSheet(field: number, letters: boolean): Bitmap {
  const b = createBitmap(field * 16, field * 16), k = field / 8
  if (letters) for (let code = 0x21; code < 0x7f; code++) {
    const l = letter(String.fromCharCode(code))
    l?.rows.forEach((row, y) => {
      for (let x = 0; x < l.width; x++) if ((row >> x) & 1) for (let i = 0; i < k * k; i++) b.px[((code >> 4) * field + y * k + Math.floor(i / k)) * b.width + (code & 15) * field + x * k + (i % k)] = 0xffffffff
    })
  }
  return b
}

/** Which fields have something in them. */
export function usedFields(b: Bitmap): boolean[] {
  const size = b.width / 16, out = Array.from({ length: 256 }, () => false)
  for (let i = 0; i < b.px.length; i++) if (alpha(b.px[i]!)) out[Math.floor(Math.floor(i / b.width) / size) * 16 + Math.floor((i % b.width) / size)] = true
  return out
}

/** Whether a sheet has letters where ASCII has them, so that texts can be written with it. */
export const isAlphabet = (used: boolean[]): boolean => [...'AEZaez'].filter((c) => used[c.charCodeAt(0)]).length >= 3

/** A text in the letters of a sheet. What the sheet does not have stays as it is. */
export const inSheet = (text: string, page: number, used: boolean[]): string => [...text].map((c) => (c > ' ' && c < '\x7f' && used[c.charCodeAt(0)] ? String.fromCharCode((page << 8) | c.charCodeAt(0)) : c)).join('')
