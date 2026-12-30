import { tr } from '../../i18n/tr.ts'
import { createBitmap, type Bitmap } from '../pixel/image.ts'
import { decodePng, decodeTga, encodePicture, isPng } from '../pixel/png.ts'
import { parse, set, type Json, type JsonObject } from '../json.ts'
import { isObject } from '../ui/library.ts'

/** Unlike a folder: paths are always written with "/", relative to manifest.json. */
export type Files = Map<string, Uint8Array>

/** What a file holds: text, or bytes for everything else. Null: there is no such file. */
export type Content = string | Uint8Array | null

interface TextStep {
  label: string
  /** When it was made, in milliseconds. */
  at: number
  /** What the files said before and after. Null: the file did not exist. */
  files: Map<string, { before: Content; after: Content }>
  /** What was selected, so that undo can show it again. */
  mark: unknown
  /** For changes of something that is no file, such as the examples: how to go back and forward. */
  beside?: Beside
}
export interface Beside {
  undo: () => void
  redo: () => void
}
/** One line of the history. */
export interface PastStep {
  label: string
  at?: number
  paths?: string[]
  /** The files on the disk are like after this step. */
  saved?: boolean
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
  /** The last step before the last save. Null: saved before the first one. */
  private savedAt: TextStep | null | undefined = null
  /** Different from what was saved last, or deleted since then. */
  readonly unsaved = new Set<string>()
  version = 0
  /** The files as they are on the disk. */
  private readonly disk: Files

  constructor(files: Iterable<[string, Uint8Array]> = []) {
    for (const [path, bytes] of files) this.files.set(path, bytes)
    this.disk = new Map(this.files)
  }

  // ---- reading ----

  has = (path: string): boolean => this.files.has(path)
  bytes = (path: string): Uint8Array | undefined => this.files.get(path)
  entries = (): IterableIterator<[string, Uint8Array]> => this.files.entries()
  get size(): number {
    return this.files.size
  }

  private order: readonly string[] | null = null
  private ordered: ReadonlySet<string> = new Set()
  /** All files in the order of a list. Sorting thousands takes a while, so it only happens when one comes or goes. */
  paths(): readonly string[] {
    if (!this.order) {
      this.order = [...this.files.keys()].sort(BY_NAME)
      this.ordered = new Set(this.order)
    }
    return this.order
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
      if (bytes) bitmap = isPng(bytes) ? decodePng(bytes) : /\.tga$/i.test(path) ? decodeTga(bytes) : null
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

  private changed(paths: Iterable<string>): void {
    const all = new Set(paths)
    for (const p of all) {
      if (this.files.has(p) !== this.ordered.has(p)) this.order = null
      this.texts.delete(p)
      this.bitmaps.delete(p)
      this.compare(p)
    }
    this.version++
    for (const l of this.listeners) l(all)
  }

  write(path: string, bytes: Uint8Array): void {
    this.files.set(checkPath(path), bytes)
    this.changed([path])
  }

  writeBitmap(path: string, bitmap: Bitmap): void {
    this.write(path, encodePicture(path, bitmap))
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
    this.onDisk(path, bytes)
    this.changed([path])
  }

  private onDisk(path: string, bytes: Uint8Array | null | undefined): void {
    if (bytes) this.disk.set(path, bytes)
    else this.disk.delete(path)
  }
  /** What was only changed back is not unsaved any more. */
  private compare(path: string): void {
    if (sameBytes(this.files.get(path), this.disk.get(path))) this.unsaved.delete(path)
    else this.unsaved.add(path)
  }
  /** The last saved bytes of a file, or null if it was not there. */
  saved = (path: string): Uint8Array | null => this.disk.get(path) ?? null

  /** {@link as} is what was written, because a file can change while it is saved. */
  markSaved(paths: Iterable<string>, as: ReadonlyMap<string, Uint8Array | undefined> = this.files): void {
    for (const p of paths) {
      this.onDisk(p, as.get(p))
      this.compare(p)
    }
    this.savedAt = this.steps[this.done - 1] ?? null
    this.version++
    for (const l of this.listeners) l(new Set())
  }

  // ---- text with undo ----

  /**
   * Changes a text file as one undo step. With {@link join} it becomes part of the last step if that has the same {@link label}, so that
   * dragging a box is one step.
   */
  editText(path: string, label: string, text: string | null, mark: unknown = null, join = false): void {
    this.editTexts(label, [[path, text]], mark, join)
  }

  /** Changes several files as one undo step: texts, or bytes for pictures and the like. */
  editTexts(label: string, texts: Iterable<readonly [string, Content]>, mark: unknown = null, join = false): void {
    const files: TextStep['files'] = new Map()
    for (const [path, after] of texts) {
      const before = typeof after === 'string' || (after === null && isText(path)) ? (this.text(path) ?? null) : (this.files.get(path) ?? null)
      if (before !== after) files.set(checkPath(path), { before, after })
    }
    if (!files.size) return
    const last = this.steps[this.done - 1]
    this.steps.length = this.done
    if (join && last?.label === label && last !== this.savedAt && [...files.keys()].every((p) => last.files.has(p))) {
      for (const [path, f] of files) last.files.get(path)!.after = f.after
      last.at = Date.now()
    } else {
      this.steps.push({ label, at: Date.now(), files, mark })
      if (this.steps.length > MOST_STEPS && this.steps.shift() === this.savedAt) this.savedAt = null
      this.done = this.steps.length
    }
    this.putTexts(files, 'after')
  }

  /** One step for a change that is not in the files. It is done already. With {@link join} it goes on with the last one of the same name. */
  note(label: string, beside: Beside, mark: unknown = null, join = false): void {
    const last = this.steps[this.done - 1]
    this.steps.length = this.done
    if (join && last?.label === label && last.beside && !last.files.size) last.beside = { undo: last.beside.undo, redo: beside.redo }
    else {
      this.steps.push({ label, at: Date.now(), files: new Map(), mark, beside })
      if (this.steps.length > MOST_STEPS && this.steps.shift() === this.savedAt) this.savedAt = null
      this.done = this.steps.length
    }
  }

  /** Makes one step of everything that {@link work} does. If it fails, nothing of it stays. */
  together(label: string, work: () => void): void {
    const last = this.steps[this.done - 1], done = this.done
    // nothing happened: steps that were taken back can still be done again
    const idle = (): boolean => this.done === done && this.steps[this.done - 1] === last
    try {
      work()
    } catch (e) {
      if (!idle()) {
        this.merge(label, last)
        this.undo()
        this.steps.length = this.done
      }
      throw e
    }
    if (!idle()) this.merge(label, last)
  }
  /** Everything after the step {@link last} becomes one. The oldest steps may be gone meanwhile. */
  private merge(label: string, last: TextStep | undefined): void {
    const made = this.steps.splice(last ? this.steps.indexOf(last) + 1 : 0), files: TextStep['files'] = new Map()
    for (const s of made) for (const [path, f] of s.files) files.set(path, { before: files.has(path) ? files.get(path)!.before : f.before, after: f.after })
    const side = made.flatMap((s) => s.beside ?? []), beside: Beside = { undo: () => side.toReversed().forEach((b) => b.undo()), redo: () => side.forEach((b) => b.redo()) }
    if (files.size || side.length) this.steps.push({ label, at: Date.now(), files, mark: made[0]!.mark, ...(side.length ? { beside } : {}) })
    this.done = this.steps.length
  }

  /** From here on nothing before can be undone, for a pack that was just made or opened. */
  forgetSteps(): void {
    this.steps = []
    this.done = 0
    this.savedAt = null
  }

  private putTexts(files: TextStep['files'], side: 'before' | 'after'): void {
    for (const [path, f] of files) {
      const now = f[side]
      if (now === null) this.files.delete(path)
      else this.files.set(path, typeof now === 'string' ? encoder.encode(now) : now)
    }
    this.changed(files.keys())
    for (const [path, f] of files) {
      const now = f[side]
      if (typeof now === 'string') this.texts.set(path, now)
    }
  }

  get canUndo(): boolean {
    return this.done > 0
  }
  get canRedo(): boolean {
    return this.done < this.steps.length
  }

  /** Returns what changed, for showing it. */
  undo(): { paths: string[]; label: string; mark: unknown } | null {
    const s = this.steps[this.done - 1]
    if (!s) return null
    this.done--
    if (s.files.size) this.putTexts(s.files, 'before')
    s.beside?.undo()
    return { ...s, paths: [...s.files.keys()] }
  }

  redo(): { paths: string[]; label: string; mark: unknown } | null {
    const s = this.steps[this.done]
    if (!s) return null
    this.done++
    if (s.files.size) this.putTexts(s.files, 'after')
    s.beside?.redo()
    return { ...s, paths: [...s.files.keys()] }
  }

  /** Everything that undo and redo know. {@link done} is how many of the steps count at the moment. */
  get history(): { steps: PastStep[]; done: number; savedAtStart: boolean } {
    return { steps: this.steps.map((s) => ({ label: s.label, at: s.at, paths: [...s.files.keys()], saved: s === this.savedAt })), done: this.done, savedAtStart: this.savedAt === null }
  }
}

const BY_NAME = new Intl.Collator('en', { numeric: true }).compare
/** Two files with the same content, or none twice. */
export const sameBytes = (a: ArrayLike<number> | null | undefined, b: ArrayLike<number> | null | undefined): boolean => {
  if (a === b || !a || !b) return a === b
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}

/** Paths come from zip files of strangers, so nothing may point outside the pack. */
export function checkPath(path: string): string {
  if (!path || path.length > 400 || /[\\\0:*?"<>|]/.test(path) || path.split('/').some((p) => !p || p === '.' || p === '..')) throw new Error(tr('"{0}" is not a usable file name', path))
  return path
}

// ---- kinds of files ----

const isText = (path: string): boolean => !['texture', 'glyphs', 'sound', 'other'].includes(kindOf(path))

export type Kind = 'ui' | 'form' | 'texture' | 'nineslice' | 'glyphs' | 'manifest' | 'lang' | 'json' | 'text' | 'sound' | 'other'

export function kindOf(path: string, has?: (path: string) => boolean): Kind {
  if (path === 'manifest.json') return 'manifest'
  if (/^font\/glyph_[0-9A-F]{2}\.(png|tga)$/i.test(path)) return 'glyphs'
  if (/\.(png|tga)$/i.test(path)) return 'texture'
  if (/^ui\/.*\.json$/i.test(path)) return 'ui'
  if (/^forms\/[^/]+\.json$/.test(path)) return 'form'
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
  /** Lowest version of the game. */
  game: string
  /** With commas between them. */
  authors: string
  url: string
  license: string
}

export function manifestOf(pack: Pack): Manifest | null {
  const m = pack.json('manifest.json') as { header?: JsonObject; metadata?: Json } | undefined, h = m?.header
  if (!m || !h) return null
  const name = String(h.name ?? ''), version = h.version, more = isObject(m.metadata) ? m.metadata : {}, numbers = (v: Json | undefined): string => (Array.isArray(v) ? v.join('.') : String(v ?? ''))
  return { name: translated(pack, name), description: translated(pack, String(h.description ?? '')), uuid: String(h.uuid ?? ''), version: numbers(version), game: numbers(h.min_engine_version), authors: Array.isArray(more.authors) ? more.authors.join(', ') : '', url: String(more.url ?? ''), license: String(more.license ?? '') }
}

/** "pack.name" stands for a line in texts/en_US.lang. */
function translated(pack: Pack, key: string): string {
  if (!/^pack\.\w+$/.test(key)) return key
  return new RegExp(`^${key.replace('.', '\\.')}=(.*)$`, 'm').exec(pack.text('texts/en_US.lang') ?? '')?.[1]?.trim() ?? key
}

/** Changes what players read in their pack list. A name that stands for a line in the language file is changed there. */
export function describePack(pack: Pack, field: 'name' | 'description', value: string): void {
  const raw = (pack.json('manifest.json') as { header?: JsonObject } | undefined)?.header?.[field], lang = pack.text('texts/en_US.lang'), label = field === 'name' ? 'Change name' : 'Change description'
  const line = typeof raw === 'string' && /^pack\.\w+$/.test(raw) ? new RegExp(`^${raw.replace('.', '\\.')}=.*$`, 'm') : null
  if (line && lang && line.test(lang)) pack.editText('texts/en_US.lang', label, lang.replace(line, () => `${raw as string}=${value}`))
  else pack.editText('manifest.json', label, set(pack.text('manifest.json')!, ['header', field], value))
}

/** Numbers of its own for a copy, because Minecraft takes two packs with the same one for the same pack. */
export function renewIds(pack: Pack, uuid: () => string = () => crypto.randomUUID()): void {
  let text = set(pack.text('manifest.json')!, ['header', 'uuid'], uuid())
  const { modules } = parse(text).value as { modules?: Json[] }
  modules?.forEach((_, i) => { text = set(text, ['modules', i, 'uuid'], uuid()) })
  pack.editText('manifest.json', 'Change name', text)
}

/** What a manifest can say besides. An empty text takes it away again. */
export function setFact(pack: Pack, field: 'game' | 'authors' | 'url' | 'license', value: string): void {
  const text = pack.text('manifest.json')!, m = parse(text).value as { header?: JsonObject; metadata?: Json }, put = (path: string[], v: Json | undefined): void => pack.editText('manifest.json', 'Change manifest', set(text, path, v))
  if (field === 'game') return put(['header', 'min_engine_version'], Array.isArray(m.header?.min_engine_version ?? []) ? value.split('.').map(Number) : value)
  const next = field === 'authors' ? value.split(',').map((a) => a.trim()).filter(Boolean) : value.trim(), rest = Object.keys(isObject(m.metadata) ? m.metadata : {}).filter((k) => k !== field)
  if (next.length) put(['metadata', field], next)
  else if (rest.length) put(['metadata', field], undefined)
  else if (m.metadata !== undefined) put(['metadata'], undefined)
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
/** A name as part of a file name. Letters of every language stay, only what a system does not take goes, and what is too long for it: 60 Thai letters are 180 of its 255 bytes. */
export const forFile = (name: string): string => [...name.replace(/§./g, '')].slice(0, 60).join('').replace(/[^\p{L}\p{M}\p{N}._]+/gu, '-').replace(/^[-.]+|-+$/g, '') || 'pack'
export const raiseVersion = (pack: Pack): boolean => changeVersion(pack, 'Raise version', (v) => {
  if (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number')) return [v[0]!, v[1]!, (v[2] as number) + 1]
  const semver = typeof v === 'string' && /^(\d+\.\d+\.)(\d+)$/.exec(v)
  return semver ? semver[1]! + (Number(semver[2]) + 1) : null
})
