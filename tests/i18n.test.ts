import { readdirSync, readFileSync } from 'node:fs'
import { parseAst } from 'rolldown/parseAst'
import { describe, expect, it } from 'vitest'
import { fill } from '../src/core/i18n.ts'
import { TH } from '../src/core/th.ts'
import { ANCHORS, ANIMATIONS, BINDINGS, PROPERTIES, TYPES } from '../src/core/ui/data/schema.ts'
import { ANIMATION, BINDING, FIELDS, SIDECAR } from '../src/core/suggest.ts'
import { HUD_PIECES } from '../src/core/templates/hud.ts'
import { GAME_PARTS } from '../src/core/templates/parts.ts'
import { GROUPS, PIECES } from '../src/core/templates/pieces.ts'
import { PALETTES } from '../src/core/pixel/palette.ts'

type Node = { type: string; [k: string]: unknown }
/** Calls that name an undo step, and which argument is the name. The history shows it. */
const STEPS: Record<string, number> = { apply: 0, editTexts: 0, edit: 0, restructure: 0, transformAll: 0, inArea: 0, rebuildFrames: 0, editText: 1, together: 0, change: 1, changeVersion: 1 }

/** Every text that the code hands to tr() or mix(), every name of an undo step, and every text at all. */
function texts(): { asked: Set<string>; all: Set<string> } {
  const asked = new Set<string>(), all = new Set<string>()
  const visit = (n: unknown, inside: boolean): void => {
    if (Array.isArray(n)) return n.forEach((x) => visit(x, inside))
    if (!n || typeof n !== 'object') return
    const node = n as Node
    if (node.type === 'Literal' && typeof node.value === 'string') {
      all.add(node.value)
      if (inside) asked.add(node.value)
    }
    if (node.type === 'CallExpression' && /^(tr|mix)$/.test(String((node.callee as Node).name))) {
      const [first, ...rest] = node.arguments as Node[]
      // tr(one ? 'a' : 'b'): both, but not what the condition compares with
      const pick = (x: Node): void => (x.type === 'ConditionalExpression' ? (pick(x.consequent as Node), pick(x.alternate as Node)) : x.type === 'Literal' ? visit(x, true) : visit(x, false))
      pick(first!)
      return visit(rest, false)
    }
    if (node.type === 'CallExpression') {
      const callee = node.callee as Node, name = String(callee.name ?? (callee.property as Node | undefined)?.name), label = (node.arguments as Node[])[STEPS[name] ?? -1]
      for (const l of label?.type === 'ConditionalExpression' ? [label.consequent, label.alternate] as Node[] : [label]) if (l?.type === 'Literal' && typeof l.value === 'string' && /^[A-Z]/.test(l.value)) asked.add(l.value)
    }
    for (const k in node) if (k !== 'type') visit(node[k], inside)
  }
  for (const f of readdirSync('src', { recursive: true, withFileTypes: true })) if (f.isFile() && /\.tsx?$/.test(f.name) && f.name !== 'th.ts') visit(parseAst(readFileSync(`${f.parentPath}/${f.name}`, 'utf8'), { lang: f.name.endsWith('x') ? 'tsx' : 'ts' }).body, false)
  for (const t of [...Object.values(TYPES), ...Object.values(BINDINGS), ...Object.values(ANIMATIONS), ...PROPERTIES.flatMap((p) => [p.name, p.help, p.group, ...(p.editor.kind === 'choice' ? p.editor.of.filter((v) => v.length > 2) : [])]), ...ANCHORS, ...[...PIECES, ...HUD_PIECES, ...GAME_PARTS].flatMap((p) => [p.name, p.help]), ...Object.values(GROUPS), ...[...FIELDS.flatMap((f) => f.fields), ...SIDECAR, ...ANIMATION, ...BINDING].map((f) => f[1]), ...PALETTES.map((p) => p.name).filter((n) => !/\d/.test(n))]) asked.add(t)
  return { asked, all }
}

describe('Thai', () => {
  const { asked, all } = texts()
  it('has every text of the page', () => expect([...asked].filter((t) => TH[t] === undefined)).toEqual([]))
  it('has nothing left over', () => expect(Object.keys(TH).filter((t) => !asked.has(t) && !all.has(t))).toEqual([]))
  it('keeps every value and is really Thai', () => {
    const places = (s: string) => [...new Set(s.match(/\{\d\}/g))].sort().join()
    expect(Object.entries(TH).filter(([en, th]) => places(en) !== places(th)).map(([en]) => en)).toEqual([])
    expect(Object.entries(TH).filter(([en, th]) => en !== '{0}' && !/[\u0E00-\u0E7F]/.test(th)).map(([en]) => en)).toEqual([])
  })
  it('fills in values', () => expect(fill('{1} of {0}', [7, 'a'])).toBe('a of 7'))
})
