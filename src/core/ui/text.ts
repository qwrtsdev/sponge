import { FONT_HEIGHT, letter, LINE_HEIGHT } from './font.ts'

/** Colors of the "§" codes in Bedrock. */
export const CODES: Record<string, string> = {
  0: '#000000', 1: '#0000aa', 2: '#00aa00', 3: '#00aaaa', 4: '#aa0000', 5: '#aa00aa', 6: '#ffaa00', 7: '#aaaaaa', 8: '#555555', 9: '#447fff', a: '#55ff55', b: '#55ffff', c: '#ff5555', d: '#ff55ff', e: '#ffff55', f: '#ffffff',
  g: '#f0cf17', h: '#d9ccb8', i: '#a9b4b7', j: '#8f727d', m: '#ee222c', n: '#c87363', p: '#ffbf1e', q: '#13a045', s: '#5fecff', t: '#577bff', u: '#b66cdd', v: '#ff6a00', w: '#8cb3ff',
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

/** What only the drawing side can know: widths of letters our font does not have, and pictures from glyph sheets. */
export const outside = {
  width: (_: string): number => 5,
  /** Where the visible part of a character of the pack's own sheets begins, and its size. Null: there is no such sheet. */
  glyph: (_: string): { x: number; w: number; h: number } | null => null,
}

/** Steps of the game's font where they are not 6. Shapes may differ from ours, line breaks must not. */
const STEPS: Record<string, number> = {}
for (const [n, all] of [[2, "!',.:;i|"], [3, '`l'], [4, ' "()*I[]t{}'], [5, '<>fk'], [7, '@~']] as const) for (const c of all) STEPS[c] = n

export const isGlyph = (c: string): boolean => c >= '\ue000' && c <= '\uf8ff'
function advanceOf(char: string, bold: boolean, style: TextStyle): number {
  if (isGlyph(char)) return (outside.glyph(char)?.w ?? 8) + 1
  if (style.ten) char = char.toUpperCase()
  const step = STEPS[char] ?? (letter(char) ? 6 : outside.width(char) + 1)
  return step + (bold ? 1 : 0) + (style.ten && char !== ' ' ? 1 : 0)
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
