import { tr } from '../i18n/tr.ts'
import type { Pack } from './pack/pack.ts'
import { kindOf } from './pack/pack.ts'

export interface SearchOptions {
  /** Capital and small letters count. */
  exact: boolean
  /** Not a part of a longer word. */
  word: boolean
  /** The text is a regular expression. */
  pattern: boolean
}
export interface Hit {
  /** Where it begins and ends in the text of the file. */
  from: number
  to: number
  line: number
  /** The text around it, and where the hit is in that. */
  around: string
  at: number
}

/** Throws with a readable reason if the pattern is wrong. */
export function searcher(text: string, o: SearchOptions): RegExp {
  let source = o.pattern ? text : text.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')
  if (o.word) source = `(?<![\\w$#])(?:${source})(?![\\w])`
  try {
    return new RegExp(source, `gm${o.exact ? '' : 'i'}u`)
  } catch (e) {
    throw new Error(tr('This pattern does not work: {0}', String((e as Error).message).replace(/^Invalid regular expression: /, '')))
  }
}

export const isSearchable = (path: string): boolean => !['texture', 'glyphs', 'sound', 'other'].includes(kindOf(path))

export function hitsIn(text: string, find: RegExp, most = 1_000): Hit[] {
  const out: Hit[] = []
  let line = 1, seen = 0
  for (const m of text.matchAll(find)) {
    if (!m[0]) continue // an empty hit, such as of "x*"
    for (let i = text.indexOf('\n', seen); i >= 0 && i < m.index; i = text.indexOf('\n', i + 1)) line++, (seen = i + 1)
    const start = text.lastIndexOf('\n', m.index - 1) + 1, end = text.indexOf('\n', m.index), whole = text.slice(start, end < 0 ? undefined : end), skip = Math.max(0, m.index - start - 40), lead = /^\s*/.exec(whole.slice(skip))![0].length
    out.push({ from: m.index, to: m.index + m[0].length, line, around: whole.slice(skip + Math.min(lead, m.index - start - skip), m.index - start + m[0].length + 80), at: m.index - start - skip - Math.min(lead, m.index - start - skip) })
    if (out.length >= most) break
  }
  return out
}

/** All text files with at least one hit. */
export function searchPack(pack: Pack, find: RegExp): { path: string; hits: Hit[] }[] {
  return pack.paths().filter(isSearchable).flatMap((path) => {
    const hits = hitsIn(pack.text(path)!, find)
    return hits.length ? [{ path, hits }] : []
  })
}

/** Replaces in one text. In patterns, $1 stands for the first group. */
export function replaceIn(text: string, find: RegExp, by: string, o: SearchOptions, only?: Hit): string {
  if (!only) return o.pattern ? text.replace(find, by) : text.replace(find, () => by)
  if (!o.pattern) return text.slice(0, only.from) + by + text.slice(only.to)
  // in the whole text, because a pattern can ask for what stands around it
  const here = new RegExp(find.source, `${find.flags.replace('g', '')}y`)
  here.lastIndex = only.from
  return text.replace(here, by)
}
