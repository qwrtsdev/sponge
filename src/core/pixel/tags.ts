import type { Pack } from '../pack/pack.ts'
import { alpha, createBitmap, cut, fromHsv, over, paste, parseHex, toHsv, type Bitmap } from './image.ts'
import { letterTop } from '../ui/font.ts'
import { PAGES, sheetPath, usedFields } from './glyphs.ts'
import { textBitmap } from './letters.ts'
import { encodePng } from './png.ts'

/**
 * A rank as one character: a word on a colored plate, in a field of a glyph sheet. It can go into every text that a server sends, so
 * into the chat, names above heads and the scoreboard.
 */
export interface Tag {
  text: string
  /** The plate runs from this color to {@link end}. */
  fill: string
  end: string | null
  ink: string
  /** Capitals fit best, because letters such as g reach below the line. */
  capitals: boolean
}
/** As wide as a field can be. */
export const WIDEST = 64
const LOW = 9

/** A tag, and how many of its rows are only there for the marks of Thai. */
export interface Plate extends Bitmap { above: number }

/** Null: nothing to write, or wider than a field. */
export function tagBitmap({ text, fill, end, ink, capitals }: Tag, write = textBitmap): Plate | null {
  const { bitmap: word, above } = write({ text: (capitals ? text.toUpperCase() : text).trim(), color: parseHex(ink)!, bold: false, shadow: false, scale: 1 })
  if (!word || word.width + 4 > WIDEST) return null
  // letters with a tail lose their last row, but Thai has vowels there
  const HEIGHT = word.height > 8 ? word.height + 2 : LOW
  const w = word.width + 4, out = createBitmap(w, HEIGHT), a = parseHex(fill)!, b = parseHex(end ?? fill)!, tone = (c: number, by: number): number => { const [h, s, v] = toHsv(c); return fromHsv(h, s, Math.max(0, Math.min(1, v + by))) }
  for (let x = 0; x < w; x++) {
    const t = x / (w - 1), c = [0, 8, 16].reduce((n, at) => (n | (Math.round(((a >>> at) & 255) * (1 - t) + ((b >>> at) & 255) * t) << at)) >>> 0, 0xff000000)
    // lighter above and darker below, like a block
    for (let y = 0; y < HEIGHT; y++) out.px[y * w + x] = y === 0 ? tone(c, 0.14) : y === HEIGHT - 1 ? tone(c, -0.22) : c
  }
  for (let y = 0; y < Math.min(word.height, HEIGHT - 1); y++) for (let x = 0; x < word.width; x++) { const c = word.px[y * word.width + x]!, at = (y + 1) * w + x + 2; if (alpha(c)) out.px[at] = over(out.px[at]!, c) }
  for (const at of [0, w - 1, (HEIGHT - 1) * w, HEIGHT * w - 1]) out.px[at] = 0
  return { ...out, above }
}

/** Where a tag begins in fields of this size, or null if it does not fit into one. */
export function tagTop(tag: Plate, field: number): number | null {
  // the plate begins one row above its letters, so these stand on the line of the text beside them
  const top = letterTop(field) - 1 - tag.above
  return tag.width <= field && top >= 0 && top + tag.height <= field ? top : null
}

/** Puts it into the first free field that is wide enough, or into a new sheet. Returns its character, or null if there is no sheet left. */
export function addTag(pack: Pack, tag: Plate): string | null {
  for (const page of PAGES.filter((p) => p >= 0xe2)) {
    const path = sheetPath(page), there = pack.has(path) ? pack.bitmap(path) : null
    if (pack.has(path) && (!there || there.width !== WIDEST * 16 || there.height !== WIDEST * 16)) continue
    const at = there ? usedFields(there).indexOf(false) : 0
    if (at < 0) continue
    const sheet = there ? cut(there, { x: 0, y: 0, w: there.width, h: there.height }) : createBitmap(WIDEST * 16, WIDEST * 16)
    paste(sheet, tag, (at % 16) * WIDEST, Math.floor(at / 16) * WIDEST + tagTop(tag, WIDEST)!)
    pack.editTexts('Add tag', [[path, encodePng(sheet)]])
    return String.fromCharCode((page << 8) | at)
  }
  return null
}
