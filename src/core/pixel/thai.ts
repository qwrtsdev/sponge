import { THAI } from '../ui/data/thaiLetters.ts'

/** A part of a letter: its rows, and where they begin. {@link y} counts from the top of a capital beside it, so it can be negative. */
export interface Piece { rows: string[]; x: number; y: number }

const UPPER = 'ัิีึื็ํ', TONES = '่้๊๋์', LOWER = 'ฺุู', TALL = 'ปฝฟฬ'
/** The last row of a letter is the last row of a capital. */
const DOWN = 5
export const isThai = (c: string): boolean => c in THAI
const isMark = (c: string): boolean => (UPPER + TONES + LOWER + '๎').includes(c)

function piece(name: string, right: number | null, x: number, y = 0): Piece {
  const [top, all] = THAI[name]!.split(' '), rows = all!.split('/')
  // a mark ends where the letter below it ends
  return { rows, x: right === null ? x : right - rows[0]!.length + x, y: Number(top) - DOWN + y }
}

/**
 * The letter at the beginning of {@link chars} with all that stands above and below it, and how many characters that is. Two marks never
 * lie on each other: a tone goes down when there is no vowel above, and marks go aside for the letters that reach up there.
 */
export function thaiLetter(chars: readonly string[]): { pieces: Piece[]; width: number; count: number } {
  const base = chars[0]!, marks: string[] = []
  let count = 1
  while (count < chars.length && isMark(chars[count]!)) marks.push(chars[count++]!)
  const am = chars[count] === 'ำ' && !isMark(base) && base !== 'ำ', lower = marks.filter((m) => LOWER.includes(m)), upper = marks.filter((m) => UPPER.includes(m))
  if (am) upper.push('ํ'), count++
  const own = lower.length && `${base}-` in THAI ? `${base}-` : base, first = piece(own, null, 0), width = Math.max(...first.rows.map((r) => r.length)), aside = TALL.includes(base) ? -2 : 0
  const pieces = [first, ...lower.map((m) => piece(m, width, 0)), ...upper.map((m) => piece(m, width, aside)), ...marks.filter((m) => !LOWER.includes(m) && !UPPER.includes(m)).map((m) => piece(m, width, aside, upper.length ? 0 : 3))]
  if (!am) return { pieces, width, count }
  const end = piece('า', null, width + 1)
  return { pieces: [...pieces, end], width: width + 1 + end.rows[0]!.length, count }
}
