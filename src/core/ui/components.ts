import { parse, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { putFiles } from '../templates/art.ts'
import { listFile } from '../templates/menus.ts'
import type { El } from './build.ts'
import { addChild, freeName, nodeValue, targetOf } from './edit.ts'
import { isObject, splitKey, type Library } from './library.ts'

/** An element with everything it needs, so that it works in another pack too. */
export interface Component {
  name: string
  /** With what it is based on, such as "tile@menus.tile". */
  key: string
  body: JsonObject
  /** Definitions it is made from: namespace, then key and body. */
  parts: Record<string, Record<string, Json>>
  /** Pictures and the files beside them. */
  files: [string, Uint8Array][]
}

/** Every text in a value, keys too. */
function* texts(v: Json): Generator<string> {
  if (typeof v === 'string') yield v
  else if (Array.isArray(v)) for (const x of v) yield* texts(x)
  else if (isObject(v)) for (const [k, x] of Object.entries(v)) {
    yield k
    yield* texts(x)
  }
}

export function takeComponent(pack: Pack, library: Library, el: El, name: string): Component | null {
  const t = targetOf(pack, el), text = t && pack.text(t.file)
  if (!t || t.borrowed || !text) return null
  const key = String(t.path.at(-1)), out: Component = { name, key, body: nodeValue(text, t.path) as JsonObject, parts: {}, files: [] }, home = library.namespaces.get(t.file) ?? '', seen = new Set<string>()
  const follow = (v: Json, ns: string): void => {
    for (const s of texts(v)) {
      const texture = pack.texturePath(s)
      if (texture && !out.files.some(([p]) => p === texture)) for (const p of [texture, texture.replace(/\.\w+$/, '.json')]) if (pack.has(p)) out.files.push([p, pack.bytes(p)!.slice()])
      // "tile@menus.tile" as a key, "@menus.tile" or "menus.tile" as a value
      const id = s.includes('@') ? s.slice(s.lastIndexOf('@') + 1) : /^[\w-]+\.[\w-]+$/.test(s) ? s : null
      if (!id) continue
      const def = library.defs.get(id.includes('.') ? id : `${ns}.${id}`), part = def?.parts.at(-1)
      if (!def || part?.origin !== 'pack' || seen.has(def.id)) continue
      seen.add(def.id)
      const from = library.namespaces.get(part.file) ?? '', body = nodeValue(pack.text(part.file)!, part.path), own = String(part.path[0])
      if (part.path.length !== 1) continue
      ;(out.parts[from] ??= {})[own] = body
      follow({ [own]: body }, from)
    }
  }
  // a base without a namespace means the file it stood in, which another file would not know. A variable is known only where it stood
  const { name: own, base } = splitKey(key), meant = base?.startsWith('$') ? el.scope.get(base) : base
  if (base && typeof meant === 'string') out.key = `${own}@${meant.includes('.') ? meant.replace(/^@/, '') : `${home}.${meant}`}`
  follow({ [out.key]: out.body }, home)
  // values that came from around it go along, but not those that the game sets everywhere
  let game = el.scope
  while (game.parent) game = game.parent
  for (const s of new Set([...texts(out.body), ...texts(out.parts)].flatMap((x) => x.match(/\$[\w.]+/g) ?? []))) {
    const v = el.scope.parent?.get(s)
    if (v !== undefined && out.body[s] === undefined && game.get(s) === undefined) out.body[s] = v
  }
  // what they name has to be there too
  follow(out.body, home)
  return out
}

/** Puts a component into an element. Definitions and pictures that the pack has already stay as they are. Returns the new name. */
export function putComponent(pack: Pack, library: Library, parent: El, c: Component): string {
  const { name: wanted, base } = splitKey(c.key), name = freeName(new Set(parent.children.map((x) => x.name)), wanted), child = addChild(pack, library, parent, name + (base ? `@${base}` : ''), structuredClone(c.body))
  pack.editTexts('Add component', child.edits)
  for (const [ns, defs] of Object.entries(c.parts)) {
    const file = [...library.namespaces].find(([f, n]) => n === ns && pack.has(f))?.[0] ?? `ui/${ns}.json`
    let text = pack.text(file) ?? `{\n  "namespace": ${JSON.stringify(ns)}\n}\n`
    const there = new Set(Object.keys((parse(text).value ?? {}) as JsonObject).map((k) => splitKey(k).name))
    for (const [k, body] of Object.entries(defs)) if (!there.has(splitKey(k).name)) text = set(text, [k], body)
    pack.editText(file, 'Add component', text)
    listFile(pack, file, 'Add component')
  }
  putFiles(pack, 'Add component', c.files)
  return name
}
