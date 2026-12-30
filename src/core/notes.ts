/** A part of a line: plain, bold, code, or a link. */
export interface Bit { text: string; bold?: true; code?: true; link?: string }
export type Block = { kind: 'head' | 'text'; bits: Bit[] } | { kind: 'list'; items: Bit[][] }

/** Who reads this has the program already, and "What's new" is above all of it. */
const SKIPPED = /^(downloads?|install(ation)?)$/i, SAID = /^what[’']s new$/i

function bitsOf(line: string): Bit[] {
  const out: Bit[] = []
  let at = 0
  for (const m of line.matchAll(/\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index) })
    at = m.index + m[0].length
    if (m[1] !== undefined) out.push({ text: m[1].replaceAll('`', ''), bold: true })
    else if (m[2] !== undefined) out.push({ text: m[2], code: true })
    // to another page of the web, and nothing else
    else out.push({ text: m[3]!, ...(m[4]!.startsWith('https://') ? { link: m[4]! } : {}) })
  }
  if (at < line.length) out.push({ text: line.slice(at) })
  return out
}

/** The text of a release on GitHub, as far as it is of interest here. It comes from outside, so it is only ever text, never a page. */
export function readNotes(body: string): Block[] {
  const lines: { kind: 'head' | 'text' | 'item'; text: string }[] = []
  let skip = false, open = false
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim(), head = /^#{1,6}\s+(.*?)\s*#*$/.exec(line), item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line)
    if (head) {
      skip = SKIPPED.test(head[1]!)
      if (!skip && !SAID.test(head[1]!)) lines.push({ kind: 'head', text: head[1]! })
      open = false
    } else if (skip || !line || /^[|<]|^(-{3,}|\*{3,})$/.test(line)) open = false
    else if (item) lines.push({ kind: 'item', text: item[1]! }), (open = true)
    // a line that goes on
    else if (open) lines.at(-1)!.text += ` ${line}`
    else lines.push({ kind: 'text', text: line }), (open = true)
  }
  const out: Block[] = []
  for (const { kind, text } of lines) {
    const last = out.at(-1), bits = bitsOf(text)
    if (kind !== 'item') out.push({ kind, bits })
    else if (last?.kind === 'list') last.items.push(bits)
    else out.push({ kind: 'list', items: [bits] })
  }
  // a heading over nothing
  return out.filter((b, i) => b.kind !== 'head' || (out[i + 1] && out[i + 1]!.kind !== 'head'))
}
