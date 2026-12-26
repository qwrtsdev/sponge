import type { Pack } from './pack.ts'

export const langFile = (language: string): string => `texts/${language}.lang`
export const languagesOf = (pack: Pack): string[] => pack.paths().flatMap((p) => /^texts\/(\w+)\.lang$/.exec(p)?.[1] ?? []).sort((a, b) => Number(b === 'en_US') - Number(a === 'en_US') || a.localeCompare(b))

/** One line of a .lang file: "key=text", perhaps with a comment behind a tab. */
const LINE = /^([^#=\s][^=]*)=(.*?)(\t+#.*)?\r?$/

export interface Row {
  key: string
  /** By language. A missing one has no entry. */
  texts: Record<string, string>
}

/** All texts of all languages, in the order of the first file. */
export function readTable(pack: Pack): { languages: string[]; rows: Row[] } {
  const languages = languagesOf(pack), rows = new Map<string, Row>()
  for (const l of languages) for (const line of pack.text(langFile(l))!.split('\n')) {
    const m = LINE.exec(line)
    if (!m) continue
    const key = m[1]!.trim(), row = rows.get(key) ?? { key, texts: {} }
    row.texts[l] = m[2]!
    rows.set(key, row)
  }
  return { languages, rows: [...rows.values()] }
}

/** Writes one text and leaves everything else in the file alone. Null takes the line away. */
export function putText(file: string, key: string, value: string | null): string {
  const lines = file.split('\n'), clean = value?.replace(/[\r\n\t]+/g, ' ') ?? null
  // a key can be there twice by mistake. All of them change, or the old text of another one would stay
  const mine = (l: string): boolean => LINE.exec(l)?.[1]!.trim() === key
  if (lines.some(mine)) return (clean === null ? lines.filter((l) => !mine(l)) : lines.map((l) => {
    const m = mine(l) && LINE.exec(l)
    return m ? `${m[1]}=${clean}${m[3] ?? ''}${l.endsWith('\r') ? '\r' : ''}` : l
  })).join('\n')
  if (clean === null) return file
  const end = lines.at(-1) === '' ? lines.length - 1 : lines.length
  lines.splice(end, 0, `${key}=${clean}`)
  return lines.join('\n') + (end === lines.length - 1 ? '\n' : '')
}

/** The list of languages that the game reads. */
export const withLanguage = (list: string | undefined, language: string): string => {
  let all: unknown
  try {
    all = JSON.parse(list ?? '[]')
  } catch {
    all = []
  }
  const now = Array.isArray(all) ? all.filter((x) => typeof x === 'string') : []
  return `${JSON.stringify(now.includes(language) ? now : [...now, language], null, 2)}\n`
}
