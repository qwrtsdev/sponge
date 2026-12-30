import { CODES } from './text.ts'

/** How one letter looks. The game writes this as "§" and a letter in front of it. */
export interface Look {
  /** A key of CODES, or null for the color of the element. */
  color: string | null
  bold: boolean
  italic: boolean
  /** Letters that change all the time. */
  magic: boolean
}
export interface Styled {
  text: string
  /** One look for every character of {@link text}, counted as JavaScript does. */
  looks: Look[]
}
export const PLAIN: Look = { color: null, bold: false, italic: false, magic: false }
const FORMATS = { l: 'bold', o: 'italic', k: 'magic' } as const

export function readCodes(raw: string, now = PLAIN): Styled {
  const looks: Look[] = []
  let text = ''
  for (let i = 0; i < raw.length; i++) {
    const code = raw[i] === '§' ? raw[i + 1]?.toLowerCase() : undefined
    if (code === undefined) {
      text += raw[i]
      looks.push(now)
      continue
    }
    i++
    if (code === 'r') now = PLAIN
    else if (code in FORMATS) now = { ...now, [FORMATS[code as keyof typeof FORMATS]]: true }
    else if (code in CODES) now = { ...now, color: code }
  }
  return { text, looks }
}

const same = (a: Look, b: Look): boolean => a.color === b.color && a.bold === b.bold && a.italic === b.italic && a.magic === b.magic

/** Writes as few codes as possible. A format only ends with "§r", which also ends the color, so the color is written again behind it. */
export function writeCodes({ text, looks }: Styled): string {
  let out = '', now = PLAIN
  for (let i = 0; i < text.length; i++) {
    const to = looks[i] ?? PLAIN
    // nobody sees how a space or a new line looks, so they do not need codes of their own
    if (!same(now, to) && text[i] !== ' ' && text[i] !== '\n') {
      if ((now.bold && !to.bold) || (now.italic && !to.italic) || (now.magic && !to.magic) || (now.color !== null && to.color === null)) {
        out += '§r'
        now = PLAIN
      }
      if (to.color !== now.color) out += `§${to.color}`
      for (const [code, name] of Object.entries(FORMATS)) if (to[name] && !now[name]) out += `§${code}`
      now = to
    }
    out += text[i]
  }
  return out
}

/** The same looks for a text that was changed at one place, by typing, pasting or deleting. New letters look like {@link as}. */
export function retype(old: Styled, text: string, as: Look): Styled {
  let a = 0, b = 0
  while (a < Math.min(old.text.length, text.length) && old.text[a] === text[a]) a++
  while (b < Math.min(old.text.length, text.length) - a && old.text[old.text.length - 1 - b] === text[text.length - 1 - b]) b++
  return { text, looks: [...old.looks.slice(0, a), ...Array<Look>(text.length - a - b).fill(as), ...old.looks.slice(old.looks.length - b)] }
}

/**
 * What a field has in it after something was typed, pasted or deleted in front of {@link caret}. Codes in the new part count, and only
 * there: a "§" waits for the letter that is typed next, and does not take the one that stands behind it. {@link next} is how the next
 * letter looks, when a code was typed for it.
 */
export function typeInto(old: Styled, text: string, caret: number, next: Look | null = null): Styled & { caret: number; next: Look | null } {
  const tail = text.slice(caret), end = old.text.length - tail.length
  let a = 0
  while (a < Math.min(caret, end) && old.text[a] === text[a]) a++
  if (a > 0 && a < caret && text[a - 1] === '§') a--
  const as = next ?? old.looks[a - 1] ?? old.looks[0] ?? PLAIN
  if (end < 0 || !old.text.endsWith(tail)) return { ...retype(old, text, as), caret, next: null }
  const typed = text.slice(a, caret), put = readCodes(typed, as)
  return {
    text: old.text.slice(0, a) + put.text + tail, looks: [...old.looks.slice(0, a), ...put.looks, ...old.looks.slice(end)], caret: a + put.text.length,
    // emptied: what comes next looks like what was there
    next: !text ? old.looks[0] ?? null : typed.endsWith('§') ? as : /§[0-9a-z]$/i.test(typed) ? readCodes(`${typed}x`, as).looks.at(-1)! : null,
  }
}

export const restyle = (s: Styled, from: number, to: number, change: Partial<Look>): Styled => ({ text: s.text, looks: s.looks.map((l, i) => (i >= from && i < to ? { ...l, ...change } : l)) })
