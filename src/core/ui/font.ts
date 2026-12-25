import { GAME_LETTERS } from './data/gameLetters.ts'

/** A few signs that the letters of the game lack, drawn for this editor: eight rows, a digit in base 32 each, the leftmost pixel counts 16. */
const SIGNS: Record<string, string> = {
  '’': 'GG000000', '‘': 'GG000000', '“': 'KK000000', '”': 'KK000000', '–': '000V0000', '—': '000V0000', '•': '00EEE000', '✔': '0112AK80', '✘': '0HA4AH00', '→': '042V2400', '←': '048V8400',
}

export interface Letter {
  width: number
  /** Eight rows, bit 0 is the leftmost pixel. */
  rows: number[]
  /** Three rows above them, for accents. */
  top: number[]
}

export const FONT_HEIGHT = 8
/** Room above a capital for its accent. */
export const FONT_TOP = 3
export const LINE_HEIGHT = 10

const hex = (s: string): number[] => (s.match(/../g) ?? []).map((d) => parseInt(d, 16)), NONE = [0, 0, 0]
const turned = (d: string): number => { const n = Number.parseInt(d, 32); return ((n >> 4) & 1) | ((n >> 2) & 2) | (n & 4) | ((n << 2) & 8) | ((n << 4) & 16) }
const ready = new Map<string, Letter | null>([[' ', { width: 3, rows: Array(8).fill(0), top: NONE }]])

/** Null: this letter is not in the font, the browser has to draw it. */
export function letter(c: string): Letter | null {
  let l = ready.get(c)
  if (l !== undefined) return l
  const [text, above] = GAME_LETTERS[c]?.split('.') ?? [], sign = SIGNS[c], rows = text ? hex(text) : sign ? [...sign].map(turned) : null, top = above ? hex(above) : NONE
  l = rows && { rows, top, width: 32 - Math.clz32([...rows, ...top].reduce((a, b) => a | b, 0)) }
  ready.set(c, l)
  return l
}
/** Everything it has. */
export const LETTERS: readonly string[] = [...Object.keys(GAME_LETTERS), ...Object.keys(SIGNS)]
