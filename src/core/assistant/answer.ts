import { isFormFile, readForm, writeForm } from '../forms/form.ts'
import { tr } from '../../i18n/tr.ts'
import { parse, remove, rename, set, stringify, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { isVanillaFile } from '../ui/data/vanilla.ts'
import { isObject, splitKey } from '../ui/library.ts'

export interface Change { path: string; isNew: boolean; added: string[]; changed: string[]; removed: string[] }
export interface Plan {
  changes: Change[]
  /** The files as they would be. */
  edits: Map<string, string>
  /** What could not be read, in words for the person and for the assistant. */
  problems: string[]
}

const PATH = /(?:^|[\s`(])((?:ui|forms)\/[\w\-./]+\.json)\b/
/** Something like "...", "rest unchanged" or "same as before" in place of the real thing. */
const leftOut = (body: string): boolean => { const bare = body.replace(/"(?:[^"\\\n]|\\.)*"/g, '""'); return /\.\.\.|…|(?:\/\/|\/\*).*\b(?:unchanged|same as before|rest of|remaining|existing)\b/i.test(bare) }

/** The code blocks of an answer with the file each one is for. Whole answers and single blocks can both be pasted. */
export function blocksIn(text: string): { path: string | null; body: string }[] {
  const fences = [...text.matchAll(/^[ \t]*(`{3,}|~{3,})([^\n]*)\n([^]*?)^[ \t]*\1[ \t]*$/gm)]
  const from = fences.length ? fences.map((m) => ({ info: m[2]!, body: m[3]!, before: text.slice(0, m.index).trimEnd().split('\n').at(-1) ?? '' })) : [{ info: '', body: text, before: '' }]
  return from.flatMap(({ info, body, before }) => {
    if (!/^\s*(?:\/\/[^\n]*\n\s*)*\{/.test(body)) return [] // code for the server, or only words
    return [{ path: (PATH.exec(body.split('{')[0]!) ?? PATH.exec(info) ?? PATH.exec(before))?.[1] ?? null, body }]
  })
}

/** What an answer would change. Nothing is written yet, and it can only touch menus and forms. */
export function planAnswer(pack: Pack, text: string): Plan {
  const plan: Plan = { changes: [], edits: new Map(), problems: [] }, now = (p: string): string | undefined => plan.edits.get(p) ?? pack.text(p)
  const blocks = blocksIn(text)
  if (text.trim() && !blocks.length) plan.problems.push(tr('There is no code block with JSON in it'))
  for (const { path, body } of blocks) {
    if (!path) { plan.problems.push(tr('One block does not say which file it is for. Its first line must be a comment such as // ui/menus.json')); continue }
    if (path.split('/').includes('..')) { plan.problems.push(tr('{0} is not a file of the pack', path)); continue }
    if (leftOut(body)) { plan.problems.push(tr('{0}: something was left out with "..." or a comment. The complete entries are needed', path)); continue }
    const { value, problems } = parse(body)
    if (!isObject(value) || problems.length) { plan.problems.push(tr('{0}: this is not valid JSON. Look at line {1} of the block', path, body.slice(0, problems[0]?.from ?? 0).split('\n').length)); continue }
    const change: Change = { path, isNew: now(path) === undefined, added: [], changed: [], removed: [] }
    if (isFormFile(path)) {
      const next = writeForm(readForm(body))
      if (next === now(path)) continue
      if (!change.isNew) change.changed.push(path.slice(6, -5))
      plan.edits.set(path, next)
    } else {
      if (change.isNew && typeof value.namespace !== 'string') { plan.problems.push(tr('{0} is a new file and needs a "namespace"', path)); continue }
      let next = now(path) ?? stringify({ namespace: value.namespace! }) + '\n'
      for (const [key, v] of Object.entries(value)) {
        if (key === 'namespace') continue
        const have = parse(next).value as JsonObject, { name } = splitKey(key), was = Object.keys(have).find((k) => k !== 'namespace' && splitKey(k).name === name)
        if (v === null) { if (was) next = remove(next, [was]), change.removed.push(name); continue }
        if (was === undefined) next = set(next, [key], v), change.added.push(name)
        else if (was !== key || JSON.stringify(have[was]) !== JSON.stringify(v)) {
          if (was !== key) next = rename(next, [was], key)
          next = set(next, [key], v)
          change.changed.push(name)
        }
      }
      if (!change.isNew && !change.added.length && !change.changed.length && !change.removed.length) continue
      plan.edits.set(path, next)
      // the game only reads files that are listed. Its own ones are
      if (change.isNew && !isVanillaFile(path)) {
        const list = now('ui/_ui_defs.json') ?? '{\n  "ui_defs": []\n}\n', defs = (parse(list).value as { ui_defs?: string[] } | undefined)?.ui_defs ?? []
        if (!defs.includes(path)) plan.edits.set('ui/_ui_defs.json', set(list, ['ui_defs'], [...defs, path]))
      }
    }
    const same = plan.changes.find((c) => c.path === path)
    if (same) for (const k of ['added', 'changed', 'removed'] as const) same[k].push(...change[k])
    else plan.changes.push(change)
  }
  return plan
}

/** What the assistant should hear when its answer did not work. */
export const complain = (problems: readonly string[]): string => `I pasted your answer into the editor, and it reports:\n\n${problems.map((p) => `- ${p}`).join('\n')}\n\nRepair this and send the changed files again in the same format: complete entries, and the path as a comment in the first line of each block.\n`
