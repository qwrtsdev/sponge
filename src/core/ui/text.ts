import { FONT_HEIGHT, letter, LINE_HEIGHT } from './font.ts'

/** Colors of the "§" codes in Bedrock. */
export const CODES: Record<string, string> = {
  0: '#000000', 1: '#0000aa', 2: '#00aa00', 3: '#00aaaa', 4: '#aa0000', 5: '#aa00aa', 6: '#ffaa00', 7: '#c6c6c6', 8: '#555555', 9: '#5555ff', a: '#55ff55', b: '#55ffff', c: '#ff5555', d: '#ff55ff', e: '#ffff55', f: '#ffffff',
  g: '#ddd605', h: '#e3d4d1', i: '#cecaca', j: '#443a3b', m: '#971607', n: '#b4684d', p: '#deb12d', q: '#47a036', s: '#2cbaa8', t: '#21497b', u: '#9a5cc6', v: '#eb7114',
}

export interface Glyph {
  char: string
  /** Null: the color of the label. */
  color: string | null
  bold: boolean
  italic: boolean
  /** Distance to the next letter, in font pixels. */
  advance: number
}

export interface Line {
  glyphs: Glyph[]
  /** In font pixels, without the gap behind the last letter. */
  width: number
}

export interface TextStyle {
  /** "MinecraftTen" is wide, bold and only has capitals. */
  ten: boolean
}

/** How wide letters are that our font does not have. Set by the drawing side, which can ask the browser. */
export const outside = { width: (_: string): number => 6 }

export const isGlyph = (c: string): boolean => c >= '\ue000' && c <= '\uf8ff'
/** Pictures in the private range fill a square cell. */
const GLYPH_SIZE = 8

function advanceOf(char: string, bold: boolean, style: TextStyle): number {
  if (isGlyph(char)) return GLYPH_SIZE + 1
  const l = letter(style.ten ? char.toUpperCase() : char)
  return (l ? l.width : outside.width(char)) + 1 + (bold ? 1 : 0) + (style.ten && char !== ' ' ? 1 : 0)
}

/** Breaks text into lines that fit into {@link most} font pixels. Codes such as "§a" color the letters and take no room. */
export function layoutText(text: string, most: number, style: TextStyle): Line[] {
  const lines: Line[] = []
  let color: string | null = null, bold = false, italic = false
  let word: Glyph[] = [], line: Glyph[] = []
  const widthOf = (g: Glyph[]) => g.reduce((n, x) => n + x.advance, 0)
  let lineWidth = 0, wordWidth = 0
  const endLine = () => {
    while (line.at(-1)?.char === ' ') line.pop()
    lines.push({ glyphs: line, width: Math.max(0, widthOf(line) - 1) })
    line = []
    lineWidth = 0
  }
  const endWord = () => {
    if (line.length && lineWidth + wordWidth - 1 > most) endLine()
    for (const g of word) {
      if (line.length && lineWidth + g.advance - 1 > most) endLine() // a word longer than a line
      line.push(g)
      lineWidth += g.advance
    }
    word = []
    wordWidth = 0
  }
  const chars = [...text]
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]!
    if (c === '§' && i + 1 < chars.length) {
      const code = chars[++i]!.toLowerCase()
      if (code === 'r') {
        color = null
        bold = italic = false
      } else if (code === 'l') bold = true
      else if (code === 'o') italic = true
      else if (CODES[code]) color = CODES[code]!
      continue
    }
    if (c === '\n') {
      endWord()
      endLine()
      continue
    }
    const g: Glyph = { char: c, color, bold, italic, advance: advanceOf(c, bold, style) }
    if (c === ' ') {
      endWord()
      if (lineWidth || !lines.length) {
        line.push(g)
        lineWidth += g.advance
      }
    } else {
      word.push(g)
      wordWidth += g.advance
    }
  }
  endWord()
  if (line.length || !lines.length || text.endsWith('\n')) endLine()
  return lines
}

export const textSize = (lines: Line[], linePadding = 0): { w: number; h: number } => ({
  w: lines.reduce((n, l) => Math.max(n, l.width), 0),
  h: lines.length * LINE_HEIGHT + (lines.length - 1) * linePadding,
})

export { FONT_HEIGHT, LINE_HEIGHT }
