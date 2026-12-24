import { tr } from '../i18n.ts'
import { createBitmap, type Bitmap } from '../pixel/image.ts'
import { decodePng, decodeTga, encodePng, isPng } from '../pixel/png.ts'
import { parse, set, type Json, type JsonObject } from '../json.ts'

/** Unlike a folder: paths are always written with "/", relative to manifest.json. */
export type Files = Map<string, Uint8Array>

interface TextStep {
  path: string
  label: string
  /** Null: the file did not exist. */
  before: string | null
  after: string | null
  /** What was selected, so that undo can show it again. */
  mark: unknown
}

const decoder = new TextDecoder(), encoder = new TextEncoder()
const MOST_STEPS = 500

/**
 * One resource pack in memory. Files are bytes; text and pictures are decoded when somebody asks and then kept. Text changes made
 * with {@link editText} can be undone. Pictures have their own undo while they are open, see PixelDoc.
 */
export class Pack {
  private files: Files = new Map()
  private texts = new Map<string, string>()
  private bitmaps = new Map<string, Bitmap | null>()
  private listeners = new Set<(paths: ReadonlySet<string>) => void>()
  private steps: TextStep[] = []
  private done = 0
  /** Changed or deleted since the last save. */
  readonly unsaved = new Set<string>()
  version = 0

  constructor(files: Iterable<[string, Uint8Array]> = []) {
    for (const [path, bytes] of files) this.files.set(path, bytes)
  }

  // ---- reading ----

  has = (path: string): boolean => this.files.has(path)
  bytes = (path: string): Uint8Array | undefined => this.files.get(path)
  entries = (): IterableIterator<[string, Uint8Array]> => this.files.entries()
  get size(): number {
    return this.files.size
  }

  paths(): string[] {
    return [...this.files.keys()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  }

  text(path: string): string | undefined {
    const known = this.texts.get(path)
    if (known !== undefined) return known
    const bytes = this.files.get(path)
    if (!bytes) return undefined
    const text = decoder.decode(bytes)
    this.texts.set(path, text)
    return text
  }

  json(path: string): Json | undefined {
    const text = this.text(path)
    return text === undefined ? undefined : parse(text).value
  }

  /** The picture, or null if the file is missing or broken. Do not change it. */
  bitmap(path: string): Bitmap | null {
    const known = this.bitmaps.get(path)
    if (known !== undefined) return known
    const bytes = this.files.get(path)
    let bitmap: Bitmap | null = null
    try {
      if (bytes) bitmap = isPng(bytes) ? decodePng(bytes) : path.endsWith('.tga') ? decodeTga(bytes) : null
    } catch {
      bitmap = null // shown as a missing picture
    }
    this.bitmaps.set(path, bitmap)
    return bitmap
  }

  /** The file of a texture named the way the game does it, without ending. The game prefers TGA. */
  texturePath(name: string): string | null {
    if (/\.(png|tga|jpg|jpeg)$/i.test(name)) return this.files.has(name) ? name : null
    for (const end of ['.tga', '.png', '.jpg', '.jpeg']) if (this.files.has(name + end)) return name + end
    return null
  }

  // ---- changing ----

  subscribe(listener: (paths: ReadonlySet<string>) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private changed(paths: Iterable<string>, unsaved = true): void {
    const all = new Set(paths)
    for (const p of all) {
      this.texts.delete(p)
      this.bitmaps.delete(p)
      if (unsaved) this.unsaved.add(p)
      else this.unsaved.delete(p)
    }
    this.version++
    for (const l of this.listeners) l(all)
  }

  write(path: string, bytes: Uint8Array): void {
    this.files.set(checkPath(path), bytes)
    this.changed([path])
  }

  writeBitmap(path: string, bitmap: Bitmap): void {
    this.write(path, encodePng(bitmap))
    this.bitmaps.set(path, createBitmap(bitmap.width, bitmap.height, bitmap.px.slice()))
  }

  delete(path: string): void {
    if (this.files.delete(path)) this.changed([path])
  }

  rename(from: string, to: string): void {
    const bytes = this.files.get(from)
    if (!bytes || from === to) return
    if (this.files.has(to)) throw new Error(tr('{0} exists already', to))
    this.files.delete(from)
    this.files.set(checkPath(to), bytes)
    this.changed([from, to])
  }

  /** Takes over what changed in the folder. Such a change is not "unsaved", and cannot be undone here. */
  takeOver(path: string, bytes: Uint8Array | null): void {
    if (bytes) this.files.set(checkPath(path), bytes)
    else this.files.delete(path)
    this.changed([path], false)
  }

  markSaved(paths: Iterable<string>): void {
    for (const p of paths) this.unsaved.delete(p)
    this.version++
    for (const l of this.listeners) l(new Set())
  }

  // ---- text with undo ----

  /**
   * Changes a text file as one undo step. Steps with the same {@link label} that begin with "~" join, so that dragging a box is one step.
   */
  editText(path: string, label: string, text: string | null, mark: unknown = null, join = false): void {
    const before = this.text(path) ?? null
    if (before === text) return
    const last = this.steps[this.done - 1]
    if (join && last && last.path === path && last.label === label) {
      last.after = text
      this.steps.length = this.done
    } else {
      this.steps.length = this.done
      this.steps.push({ path, label, before, after: text, mark })
      if (this.steps.length > MOST_STEPS) this.steps.shift()
      this.done = this.steps.length
    }
    this.putText(path, text)
  }

  private putText(path: string, text: string | null): void {
    if (text === null) this.files.delete(path)
    else this.files.set(checkPath(path), encoder.encode(text))
    this.changed([path])
    if (text !== null) this.texts.set(path, text)
  }

  get canUndo(): boolean {
    return this.done > 0
  }
  get canRedo(): boolean {
    return this.done < this.steps.length
  }

  /** Returns what changed, for showing it. */
  undo(): { path: string; label: string; mark: unknown } | null {
    const s = this.steps[this.done - 1]
    if (!s) return null
    this.done--
    this.putText(s.path, s.before)
    return s
  }

  redo(): { path: string; label: string; mark: unknown } | null {
    const s = this.steps[this.done]
    if (!s) return null
    this.done++
    this.putText(s.path, s.after)
    return s
  }
}

/** Paths come from zip files of strangers, so nothing may point outside the pack. */
export function checkPath(path: string): string {
  if (!path || path.length > 400 || /[\\\0:*?"<>|]/.test(path) || path.split('/').some((p) => !p || p === '.' || p === '..')) throw new Error(tr('"{0}" is not a usable file name', path))
  return path
}

// ---- kinds of files ----

export type Kind = 'ui' | 'texture' | 'nineslice' | 'glyphs' | 'manifest' | 'lang' | 'json' | 'text' | 'sound' | 'other'

export function kindOf(path: string, has?: (path: string) => boolean): Kind {
  if (path === 'manifest.json') return 'manifest'
  if (/^font\/glyph_[0-9A-F]{2}\.(png|tga)$/i.test(path)) return 'glyphs'
  if (/\.(png|tga)$/i.test(path)) return 'texture'
  if (/^ui\/.*\.json$/i.test(path)) return 'ui'
  if (/^textures\/.*\.json$/i.test(path) && has && (has(path.replace(/json$/i, 'png')) || has(path.replace(/json$/i, 'tga')))) return 'nineslice'
  if (/\.(json|material|geo)$/i.test(path)) return 'json'
  if (/\.lang$/i.test(path)) return 'lang'
  if (/\.(txt|md|js|ts|mcfunction|vertex|fragment)$/i.test(path)) return 'text'
  if (/\.(ogg|wav|fsb|mp3)$/i.test(path)) return 'sound'
  return 'other'
}

// ---- manifest ----

export interface Manifest {
  name: string
  description: string
  version: string
  uuid: string
}

export function manifestOf(pack: Pack): Manifest | null {
  const m = pack.json('manifest.json') as { header?: JsonObject } | undefined, h = m?.header
  if (!h) return null
  const name = String(h.name ?? ''), version = h.version
  return { name: translated(pack, name), description: translated(pack, String(h.description ?? '')), uuid: String(h.uuid ?? ''), version: Array.isArray(version) ? version.join('.') : String(version ?? '') }
}

/** "pack.name" stands for a line in texts/en_US.lang. */
function translated(pack: Pack, key: string): string {
  if (!/^pack\.\w+$/.test(key)) return key
  return new RegExp(`^${key.replace('.', '\\.')}=(.*)$`, 'm').exec(pack.text('texts/en_US.lang') ?? '')?.[1]?.trim() ?? key
}

/** Changes what players read in their pack list. A name that stands for a line in the language file is changed there. */
export function describePack(pack: Pack, field: 'name' | 'description', value: string): void {
  const raw = (pack.json('manifest.json') as { header?: JsonObject } | undefined)?.header?.[field], lang = pack.text('texts/en_US.lang'), label = `Change ${field}`
  const line = typeof raw === 'string' && /^pack\.\w+$/.test(raw) ? new RegExp(`^${raw.replace('.', '\\.')}=.*$`, 'm') : null
  if (line && lang && line.test(lang)) pack.editText('texts/en_US.lang', label, lang.replace(line, () => `${raw as string}=${value}`))
  else pack.editText('manifest.json', label, set(pack.text('manifest.json')!, ['header', field], value))
}

/** Writes a new version for the pack and its modules. {@link next} gets the old one and returns null for "leave it". */
function changeVersion(pack: Pack, label: string, next: (v: Json | undefined) => Json | null): boolean {
  let text = pack.text('manifest.json')
  const m = text && (parse(text).value as { header?: JsonObject; modules?: JsonObject[] } | undefined), first = m ? next(m.header?.version) : null
  if (!text || !m || first === null) return false
  text = set(text, ['header', 'version'], first)
  m.modules?.forEach((mod, i) => {
    const v = next(mod.version)
    if (v !== null) text = set(text!, ['modules', i, 'version'], v)
  })
  pack.editText('manifest.json', label, text)
  return true
}

/** {@link version} is "1.2.3". Lists of numbers stay lists. */
export const setVersion = (pack: Pack, version: string): boolean => changeVersion(pack, 'Change version', (v) => (Array.isArray(v) ? version.split('.').map(Number) : version))

/**
 * Raises the last number of the version. Minecraft keeps downloaded packs and only takes a new one when the version is higher.
 * Versions that are filled in by a build script, such as "@VERSION@", stay.
 */
export const raiseVersion = (pack: Pack): boolean => changeVersion(pack, 'Raise version', (v) => {
  if (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number')) return [v[0]!, v[1]!, (v[2] as number) + 1]
  const semver = typeof v === 'string' && /^(\d+\.\d+\.)(\d+)$/.exec(v)
  return semver ? semver[1]! + (Number(semver[2]) + 1) : null
})
