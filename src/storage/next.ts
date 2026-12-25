import { tr } from '../core/i18n.ts'
import { parse, type JsonObject } from '../core/json.ts'
import type { Pack } from '../core/pack/pack.ts'
import { isVanillaFile } from '../core/ui/data/vanilla.ts'
import { isObject, splitKey } from '../core/ui/library.ts'
import { gameFile } from './vanilla.ts'

export interface Change {
  file: string
  /** The element of the game that the pack changes. Without one the whole file is meant. */
  name?: string
  gone: boolean
}

const PREVIEW = 'https://raw.githubusercontent.com/Mojang/bedrock-samples/preview/'

/** What the pack takes hold of and what is different there: in {@link now} and {@link next}, the same file of the game twice. */
export function changesIn(file: string, own: JsonObject, now: string | null, next: string | null): Change[] {
  if (now === null) return []
  if (next === null) return [{ file, gone: true }]
  const read = (t: string): Map<string, string> => { const v = parse(t).value; return new Map(isObject(v) ? Object.entries(v).map(([k, x]) => [splitKey(k).name, `${k} ${JSON.stringify(x)}`]) : []) }
  const [a, b] = [read(now), read(next)], names = new Set(Object.keys(own).filter((k) => k !== 'namespace').map((k) => splitKey(k).name.split('/')[0]!))
  return [...names].filter((n) => a.has(n) && a.get(n) !== b.get(n)).map((name) => ({ file, name, gone: !b.has(name) }))
}

/** Compares the files of the game that a pack changes with those of the preview, which becomes the next version. */
export async function nextVersion(pack: Pack): Promise<{ version: string; changes: Change[]; files: number }> {
  const load = async (path: string): Promise<string | null> => {
    const r = await fetch(PREVIEW + path, { credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (r.status === 404) return null
    if (!r.ok) throw new Error(tr('GitHub answered {0}', r.status))
    return r.text()
  }
  const files = pack.paths().filter((p) => isVanillaFile(p) && isObject(pack.json(p) ?? undefined))
  const [version, ...found] = await Promise.all([load('version.json'), ...files.map(async (p) => changesIn(p, pack.json(p) as JsonObject, await gameFile(p, 'stable'), await load(`resource_pack/${p}`)))])
  return { version: String(((parse(version ?? '{}').value as JsonObject | undefined)?.latest as JsonObject | undefined)?.version ?? ''), changes: found.flat(), files: files.length }
}
