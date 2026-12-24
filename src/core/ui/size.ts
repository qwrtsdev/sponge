import type { Json } from '../json.ts'

/**
 * One side of a "size" or "offset", taken apart: "100% - 4px" is 1 x parent minus 4. The letters are the game's units.
 */
export interface Length {
  px: number
  /** Share of the parent. */
  parent: number
  /** Share of all children together ("%c"), of the biggest child ("%cm"), and of the biggest sibling ("%sm"). */
  children: number
  biggestChild: number
  sibling: number
  /** Share of the own width or height. */
  width: number
  height: number
  /** A number without a unit in a text. The game drops it. */
  loose: boolean
  /** "default": as big as the content. "fill": what the siblings in a stack leave over. */
  special: 'default' | 'fill' | null
}

const none = (): Length => ({ px: 0, parent: 0, children: 0, biggestChild: 0, sibling: 0, width: 0, height: 0, special: null, loose: false })
const UNITS = { '%': 'parent', '%c': 'children', '%cm': 'biggestChild', '%sm': 'sibling', '%x': 'width', '%y': 'height', px: 'px', '': 'px' } as const
const known = new Map<string, Length | null>()

/** Null: this cannot be read. */
export function parseLength(v: Json | undefined): Length | null {
  if (typeof v === 'number') return { ...none(), px: v }
  if (typeof v !== 'string') return null
  let out = known.get(v)
  if (out === undefined) {
    out = read(v.trim())
    if (known.size > 5_000) known.clear()
    known.set(v, out)
  }
  return out
}

function read(text: string): Length | null {
  if (text === 'default' || text === 'fill') return { ...none(), special: text }
  const out = none(), part = /\s*([+-]?)\s*(\d+(?:\.\d+)?|\.\d+)\s*(%cm|%c|%sm|%x|%y|%|px)?/yi
  for (let at = 0; at < text.length; at = part.lastIndex) {
    part.lastIndex = at
    const m = part.exec(text)
    if (!m || (at > 0 && !m[1])) return null
    const n = Number(m[2]) * (m[1] === '-' ? -1 : 1), unit = (m[3] ?? '').toLowerCase() as keyof typeof UNITS
    if (!unit) out.loose = true
    else if (unit === '%cm' || unit === '%sm') out[UNITS[unit]] = n === 0 ? 0 : 1 // the number does not matter
    else out[UNITS[unit]] += unit.startsWith('%') ? n / 100 : n
  }
  return text ? out : null
}

export const usesChildren = (l: Length): boolean => l.children !== 0 || l.biggestChild !== 0
