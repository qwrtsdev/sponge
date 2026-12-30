import { tidyStacks } from '../core/ui/auto.ts'
import { takesCards } from '../core/templates/menus.ts'
import { renumber, type Renumbered } from '../core/ui/free.ts'
import { useSyncExternalStore } from 'react'
import { tr } from '../core/i18n.ts'
import type { Path } from '../core/json.ts'
import { createPack } from '../core/pack/create.ts'
import { forFile, kindOf, manifestOf, Pack, raiseVersion, sameBytes, type Files } from '../core/pack/pack.ts'
import { followForm, formName, isFormFile } from '../core/forms/form.ts'
import { misplaced, moving } from '../core/pack/places.ts'
import { findPacks, subFiles, unzip, zipFiles } from '../core/pack/zip.ts'
import { bytesOf, createBitmap } from '../core/pixel/image.ts'
import { crc32, decodePng, encodePng } from '../core/pixel/png.ts'
import { PixelDoc } from '../core/pixel/doc.ts'
import { checkFiles } from '../core/pack/check.ts'
import { checkPack, type Finding } from '../core/ui/check.ts'
import { isVanillaFile } from '../core/ui/data/vanilla.ts'
import type { El } from '../core/ui/build.ts'
import type { Edits } from '../core/ui/edit.ts'
import { Library } from '../core/ui/library.ts'
import type { Pictures, Texture } from '../core/ui/paint.ts'
import { builtinLibrary, packSources } from '../core/ui/screen.ts'
import { db } from '../storage/db.ts'
import { bridgeProject, browserStore, changesOf, dropDrafts, forgetProject, freeName, twinOf, keepDrafts, loadDrafts, placeOf, practiceStore, projectOfFolder, ICON, protectStorage, rememberProject, storeOf, withIcon, type Project } from '../storage/projects.ts'
import { mayWrite } from '../storage/folder.ts'
import type { Store } from '../storage/store.ts'
import { gameFilesAllowed, gameSidecar, gameTexture, loadGameUi, loadGameWords } from '../storage/vanilla.ts'
import { LOADING, PAUSE, PLAIN, TOAST } from './start/kits.ts'
import { isNewer, loadScenes, menusOf, OWN_FILE, ownFile, readOwn, takeOwn, type KeptLayers } from './ui/found.ts'
import { sceneOfFile, type Scene } from './ui/scenes.ts'
import { standIn } from '../core/ui/data/pictures.ts'
import { placeholder, textureOf } from './textures.ts'

/** Layers and frames of a picture, kept in the browser because a PNG cannot hold them. */
interface KeptArt {
  flat: Uint8Array
  width: number
  height: number
  cells: PixelDoc['cells']
  layers: { name: string; visible: boolean; locked: boolean; opacity: number; px: Uint32Array }[]
}

/** What part of a preview or picture is shown: the zoom, and what is in the middle. */
export interface Look {
  zoom: number
  x: number
  y: number
}
/** A picture that lies over the preview, such as a screenshot that somebody rebuilds. Kept in the browser, never in the pack. */
export interface Reference {
  image: ImageBitmap
  opacity: number
  shown: boolean
  /** Shows how both differ: black where they are the same. */
  compare: boolean
}
/** The version of this Sponge. */
const MINE = import.meta.env.SPONGE_VERSION as string
// no file can have this name
const REFERENCE = 'reference:'

/** Where somebody was in a pack. Comes back with it. */
interface Place {
  tabs: string[]
  active: string | null
  selected: string[]
  scene: number
  looks: [string, Look][]
  locked: string[]
  hidden: string[]
}

/**
 * Everything that is open. There is one of it; the interface reads from it and redraws when {@link version} changes. Fast things,
 * such as dragging, happen in the canvas and only arrive here when they are finished.
 */
class Workspace {
  version = 0
  project: Project | null = null
  store: Store | null = null
  pack: Pack | null = null
  tabs: string[] = []
  active: string | null = null
  /** Ids of the selected elements in the preview, the main one last. */
  selected: string[] = []
  scenes: Scene[] = []
  scene = 0
  /** Where the code view should show something. */
  reveal: { file: string; path: Path; at?: number; n: number } | null = null
  saving = false
  game: { state: 'off' | 'loading' | 'on' | 'failed'; done: number; all: number } = { state: 'off', done: 0, all: 0 }

  /** By the path of a picture, or "" for the menu preview. Only what was zoomed or moved by hand. */
  readonly looks = new Map<string, Look>()
  /** Ids of elements that cannot be picked in the preview, or are not drawn while editing. The pack does not know about it. */
  readonly locked = new Set<string>()
  readonly hidden = new Set<string>()
  reference: Reference | null = null
  private placeTimer = 0

  private listeners = new Set<() => void>()
  private gameLibrary: Library | null = null
  private library_: { version: number; library: Library } | null = null
  private findings_: { version: number; game: Library | null; findings: Finding[] } | null = null
  private uiVersion = 0
  /** Counts every change in the pack, menus or not. */
  private packVersion = 0
  private files_: { version: number; findings: Finding[] } | null = null
  /** Open drawings. {@link first} is the file as it was, and its pixels: the same picture written anew has other bytes. */
  private docs = new Map<string, { doc: PixelDoc; saved: number; first: { file: Uint8Array; pixels: Uint8Array } }>()
  private stopWatching: (() => void) | null = null
  private stopListening: (() => void) | null = null
  private draftTimer = 0

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  changed(): void {
    this.version++
    this.keepPlace()
    for (const l of this.listeners) l()
  }

  // ---- where somebody was ----

  setLook(of: string, look: Look | null): void {
    if (look) this.looks.set(of, look)
    else if (!this.looks.delete(of)) return
    this.keepPlace()
  }
  /** Locks or hides elements, or takes that back when all of them are already. */
  toggleMark(mark: 'locked' | 'hidden', ids: string[]): void {
    const set = this[mark], on = !ids.every((id) => set.has(id))
    for (const id of ids) on ? set.add(id) : set.delete(id)
    this.changed()
  }
  /** Whether an element or something around it is locked or hidden. */
  isMarked(mark: 'locked' | 'hidden', el: El | null): boolean {
    if (this[mark].size) for (let at = el; at; at = at.parent) if (this[mark].has(at.id)) return true
    return false
  }
  /** Takes a picture as reference, or none. */
  async setReference(file: Blob | null): Promise<void> {
    const id = [this.project!.id, REFERENCE]
    this.reference = file && { image: await createImageBitmap(file), opacity: 0.5, shown: true, compare: false }
    this.changed()
    if (this.kept) await (file ? db.put('art', id, file) : db.delete('art', id))
  }
  changeReference(more: Partial<Reference>): void {
    if (this.reference) this.reference = { ...this.reference, ...more }
    this.changed()
  }
  private keepPlace(): void {
    clearTimeout(this.placeTimer)
    this.placeTimer = window.setTimeout(this.writePlace, 300)
  }
  private writePlace = (): void => {
    clearTimeout(this.placeTimer)
    this.placeTimer = 0
    if (!this.kept) return
    const place: Place = { tabs: this.tabs, active: this.active, selected: this.selected, scene: this.scene, looks: [...this.looks], locked: [...this.locked], hidden: [...this.hidden] }
    this.remember(placeOf(this.project!.id), place)
  }
  /** The small storage of the browser can be full, or forbidden. That must not break the change itself. */
  private remember(key: string, what: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(what))
    } catch {
      this.lost ??= tr('There is no space left for this pack')
    }
  }
  /** Opens what was open the last time, without files that are gone. */
  private restorePlace(id: string, pack: Pack): boolean {
    try {
      const p = JSON.parse(localStorage.getItem(placeOf(id)) ?? 'null') as Place | null, tabs = p?.tabs.filter(pack.has) ?? []
      if (!p || !tabs.length) return false
      this.tabs = tabs
      this.active = p.active && tabs.includes(p.active) ? p.active : tabs[0]!
      this.selected = p.selected
      this.scene = Math.min(p.scene, this.scenes.length - 1)
      for (const [of, look] of p.looks) this.looks.set(of, look)
      for (const id of p.locked ?? []) this.locked.add(id)
      for (const id of p.hidden ?? []) this.hidden.add(id)
      return true
    } catch {
      return false // from an older version, so it begins like the first time
    }
  }

  // ---- opening ----

  async start(pack: Pack, project: Project, store: Store, isNew: boolean): Promise<void> {
    // the pack that is open may be the same one
    this.settle()
    // first, or a pack whose window is closed at once has its files but is in no list
    project.opened = Date.now()
    if (project.kind !== 'practice') await rememberProject(withIcon(project, pack))
    // before anything else: from here on until it listens to the pack nothing may wait, or a change in between goes unnoticed
    const drafts = isNew ? [] : await loadDrafts(project.id)
    this.close()
    if (project.kind === 'browser') sessionStorage.setItem('sponge:open', project.id)
    this.project = project
    this.store = store
    this.pack = pack
    this.uiVersion++
    this.packVersion++
    pack.forgetSteps()
    if (isNew) for (const p of pack.paths()) pack.unsaved.add(p)
    for (const d of drafts) d.bytes ? pack.write(d.path, d.bytes) : pack.delete(d.path)
    this.stopListening = pack.subscribe((paths) => {
      for (const p of paths) {
        // a picture changed, but not by drawing in it: what is open is out of date
        if (p !== this.flushing && this.docs.delete(p)) this.redrawn.set(p, (this.redrawn.get(p) ?? 0) + 1)
        if (/^ui\//.test(p)) this.uiVersion++
        this.packVersion++
        this.unkept.add(p)
        this.textures.delete(p.replace(/\.\w+$/, ''))
      }
      this.selected = this.selected.slice()
      clearTimeout(this.draftTimer)
      // unsaved work must survive a closed tab. What a tab writes while it closes gets lost, so this may not wait long
      this.draftTimer = window.setTimeout(this.keepWork, 100)
      this.changed()
    })
    this.stopWatching = store.watch?.((changes) => this.takeOver(changes)) ?? null
    this.shownBy.clear()
    this.scenes = loadScenes(project.id, pack)
    this.scene = 0
    // the menus somebody made, and not the files that only bring them into the screens of the game
    const ui = pack.paths().filter((p) => kindOf(p) === 'ui' && !/\/_\w+\.json$/.test(p)), own = ui.filter((p) => !/\/(server_form|popup_dialog|chest_screen|pocket_containers)\.json$/.test(p))
    // one with something to see, if there is any among the first
    const seen = [...own, ...ui].slice(0, 40).find((p) => { const at = sceneOfFile(p, this.scenes, 0, this.library, pack); return typeof at === 'number' && this.scenes[at]!.kind !== 'element' })
    const first = ui.find((p) => p === 'ui/menus.json') ?? seen ?? own[0] ?? ui[0] ?? pack.paths().find((p) => p.startsWith('textures/') && p.endsWith('.png'))
    if (!this.restorePlace(project.id, pack) && first) this.open(first)
    // looked at when everything else is there
    void db.get<Blob>('art', [project.id, REFERENCE]).then(async (kept) => {
      if (!kept || this.project?.id !== project.id) return
      this.reference = { image: await createImageBitmap(kept), opacity: 0.5, shown: false, compare: false }
      this.changed()
    }).catch(() => {})
    if (this.kept) this.hold(project.id)
    if (store.kind === 'browser') void protectStorage()
    if (gameFilesAllowed()) void this.loadGame()
    this.changed()
  }

  /** Whether anything of the open pack may be written down. A lesson leaves nothing behind. */
  get kept(): boolean {
    return !!this.project && this.project.kind !== 'practice'
  }

  /** With {@link practice} it is only there until the tab is closed. */
  async create(name: string, description: string, fill?: (pack: Pack) => Promise<void>, practice = false): Promise<void> {
    const pack = createPack(name, description), id = crypto.randomUUID()
    await fill?.(pack)
    const store = practice ? practiceStore(name) : browserStore(id, name)
    await store.save(changesOf(new Map(pack.entries())))
    pack.markSaved(pack.paths())
    await this.start(pack, { id, name, kind: practice ? 'practice' : 'browser', opened: Date.now() }, store, false)
  }

  /**
   * A pack from a file. It becomes a copy in the browser; the file itself is not touched. {@link again} is asked when that pack is here
   * already, and says whether the new one takes its place. Null: neither of them.
   */
  async import(name: string, all: Files, again?: (name: string, here: string, file: string) => Promise<boolean | null>): Promise<void> {
    const roots = findPacks(all)
    if (!roots.length) throw new Error(tr('No resource pack found: it needs a manifest.json with a module of type "resources"'))
    const files = new Map(subFiles(all, roots[0]!)), own = takeOwn(files), pack = new Pack(files), id = crypto.randomUUID(), twin = again && (await twinOf(pack)), instead = twin ? await again(twin.project.name, twin.version, manifestOf(pack)!.version) : false
    if (instead === null) return
    if (own.menus) this.remember(`sponge:scenes:${id}`, own.menus)
    await Promise.all(Object.entries(own.layers).map(([path, k]) => this.keepLayers(id, pack, path, k).catch(() => {}))) // without them it is a picture all the same
    // the one beside it can be told from the other
    const plain = manifestOf(pack)?.name || name.replace(/\.\w+$/, ''), title = twin && !instead ? await freeName(plain) : plain, store = browserStore(id, title)
    await store.save(changesOf(files))
    await this.start(pack, { id, name: title, kind: 'browser', opened: Date.now() }, store, false)
    // only when the new one is there
    if (instead) await forgetProject(twin!.project.id)
    this.compare(own.made)
  }

  /** The next glyph sheet that opens is for rank tags, and begins with one. */
  tagNext = false
  /** The version that made the pack, if this one is too old to know all that may be in it. */
  newer: string | null = null
  compare(made: string | undefined): void {
    if (!made || !isNewer(made, MINE)) return
    this.newer = made
    this.changed()
  }

  importZip = async (name: string, zip: Uint8Array, again?: Parameters<Workspace['import']>[2]): Promise<void> => this.import(name, await unzip(zip), again)

  async openFolder(folder: FileSystemDirectoryHandle): Promise<void> {
    if (!(await mayWrite(folder))) throw new Error(tr('Sponge may not use this folder. Open it again'))
    const project = await projectOfFolder(folder), store = await storeOf(project)
    await this.openStore(project, store)
  }

  async openBridge(address: string): Promise<void> {
    const { project, store } = await bridgeProject(address)
    await this.openStore(project, store)
  }

  /** Loads the page again and comes back to the pack. A folder has to be allowed again by hand, so its pack only waits in the list. */
  async restart(): Promise<void> {
    if (this.kept && this.project && this.pack) await keepDrafts(this.project.id, this.pack)
    location.reload()
  }

  async reopen(p: Project): Promise<void> {
    if (p.kind === 'folder' && p.folder && !(await mayWrite(p.folder))) throw new Error(tr('Sponge may not use this folder. Open it again'))
    await this.openStore(p, await storeOf(p))
  }

  private async openStore(project: Project, store: Store): Promise<void> {
    const files = await store.load()
    if (!files.has('manifest.json')) {
      const roots = findPacks(files)
      throw new Error(roots.length ? tr('The pack is one folder deeper: open "{0}"', roots[0]!.replace(/\/$/, '')) : files.size ? tr('Not a resource pack: manifest.json is missing') : tr('The folder is empty. Create a pack first'))
    }
    await this.start(new Pack(files), project, store, false)
    this.compare(readOwn(this.pack!.text(OWN_FILE)).made)
  }

  private keepWork = (): void => {
    clearTimeout(this.draftTimer)
    this.draftTimer = 0
    if (!this.kept || !this.pack) return
    const { project } = this, told = (why: string | null): void => { if (this.project === project) this.setLost(why) }
    const paths = [...this.unkept], name = manifestOf(this.pack)?.name
    this.unkept.clear()
    // the list of all packs has the name that is in the pack
    if (project!.kind === 'browser' && name && name !== project!.name) {
      project!.name = name
      void rememberProject(project!)
    }
    this.writing = keepDrafts(project!.id, this.pack, paths).then(() => told(null), (e: unknown) => {
      if (this.project === project) for (const p of paths) this.unkept.add(p)
      told(e instanceof Error ? e.message : String(e))
    })
  }
  private writing: Promise<void> = Promise.resolve()
  /** Ends when everything is written down, so that the program can be closed. */
  settled = (): Promise<void> => (this.settle(), this.writing)
  /** Files that changed since the last draft. */
  private readonly unkept = new Set<string>()
  /** Why the changes cannot be kept, or null. Somebody who does not know would close Sponge and lose them. */
  lost: string | null = null
  private setLost(why: string | null): void {
    if (this.lost === why) return
    this.lost = why
    this.changed()
  }
  /** Writes down at once what otherwise waits for a quiet moment: drawings, changes, and where somebody was. */
  settle = (): void => {
    this.flushAll()
    if (this.draftTimer) this.keepWork()
    if (this.placeTimer) this.writePlace()
  }

  close(): void {
    this.settle()
    sessionStorage.removeItem('sponge:open')
    this.stopWatching?.()
    this.stopListening?.()
    this.newer = null
    this.cells.clear()
    this.docs.clear()
    this.textures.clear()
    this.looks.clear()
    this.locked.clear()
    this.hidden.clear()
    this.reference = null
    clearTimeout(this.checkTimer)
    this.unkept.clear()
    this.release?.()
    this.release = null
    this.twice = false
    this.conflicts = []
    this.lost = null
    this.tabs = []
    this.active = null
    this.selected = []
    this.pack = this.project = this.store = null
    this.library_ = this.findings_ = this.files_ = null
    this.changed()
  }

  /** Files that changed outside. A file with unsaved changes here is kept, and the user is told. */
  conflicts: string[] = []
  private takeOver(changes: { path: string; bytes: Uint8Array | null }[]): void {
    const pack = this.pack!
    // a folder that is gone takes along what was in it
    const all = changes.flatMap((c) => (c.bytes || pack.has(c.path) ? [c] : pack.paths().filter((p) => p.startsWith(`${c.path}/`)).map((path) => ({ path, bytes: null }))))
    for (const c of all) {
      const mine = pack.bytes(c.path)
      if (mine && sameBytes(mine, c.bytes)) continue
      if (pack.unsaved.has(c.path)) {
        if (!this.conflicts.includes(c.path)) this.conflicts = [...this.conflicts, c.path]
        continue
      }
      this.docs.delete(c.path)
      pack.takeOver(c.path, c.bytes)
    }
    this.changed()
  }
  /** The same pack is open in another tab. What is saved last would win there, without a word. */
  twice = false
  private release: (() => void) | null = null
  /** Holds the pack until it is closed. Only browsers without this know nothing of other tabs. */
  private hold(id: string, last = false): void {
    void navigator.locks?.request(`sponge:${id}`, { ifAvailable: true }, (lock) => {
      if (this.project?.id !== id) return
      if (lock) return new Promise<void>((done) => (this.release = done))
      // a page that is loaded again can still be closing
      if (!last) return void setTimeout(() => this.hold(id, true), 1_500)
      this.twice = true
      this.changed()
    }).catch(() => {})
  }
  knowsTwice(): void {
    this.twice = false
    this.changed()
  }
  forgetConflicts(): void {
    this.conflicts = []
    this.changed()
  }

  // ---- tabs ----

  open(path: string): void {
    if (!this.tabs.includes(path)) this.tabs = [...this.tabs, path]
    const other = this.active !== path
    if (other) {
      this.selected = []
      if (this.active) this.shownBy.set(this.active, this.currentScene.name)
    }
    this.active = path
    if (other && this.pack && kindOf(path, this.pack.has) === 'ui' && !/\/_\w+\.json$/.test(path)) this.follow(path)
    this.changed()
  }

  /** The name of the example that was open with a file. */
  private readonly shownBy = new Map<string, string>()
  /** The preview shows the file that was opened. */
  private follow(path: string): void {
    const before = this.scenes.findIndex((s) => s.name === this.shownBy.get(path))
    // of these nobody has an example before their file is opened
    const at = sceneOfFile(path, this.scenes, before < 0 ? this.scene : before, this.library, this.pack!, [PLAIN.confirm, PLAIN.input, PAUSE, LOADING, TOAST])
    if (typeof at === 'object') at && this.setScenes([...this.scenes, at], this.scenes.length)
    else if (at !== this.scene) this.setScenes(this.scenes, at)
  }

  closeTab(path: string): void {
    const i = this.tabs.indexOf(path)
    this.flush(path)
    this.tabs = this.tabs.filter((t) => t !== path)
    if (this.active === path) this.active = this.tabs[Math.min(i, this.tabs.length - 1)] ?? null
    this.changed()
  }

  /** Puts a tab at another place in the bar. */
  moveTab(path: string, to: number): void {
    if (!this.tabs.includes(path)) return
    this.tabs = this.tabs.filter((t) => t !== path).toSpliced(Math.max(0, to), 0, path)
    this.changed()
  }

  /** Files that have other names or places now, each with the old one first. */
  private renamed(moves: Iterable<readonly [string, string]>): void {
    const all = new Map(moves)
    this.tabs = this.tabs.map((t) => all.get(t) ?? t)
    if (this.active) this.active = all.get(this.active) ?? this.active
    for (const [from, to] of all) {
      this.docs.delete(from)
      // its layers are kept under the name
      if (this.kept) void db.move('art', [this.project!.id, from], [this.project!.id, to]).catch(() => {})
    }
    this.changed()
  }
  /** Gives files other names or places, together with everything that names them. One step for Undo. Says how many places these were, and which picture a menu lost. */
  moveFiles(wanted: Iterable<readonly [string, string]>, label: string): { places: number; lost: string | null } {
    const pack = this.pack!, all = [...wanted]
    for (const [from] of all) this.flush(from)
    const { moves, edits, places, lost } = moving(pack, all), there = [...moves], back = there.map(([from, to]) => [to, from] as const)
    // the examples name pictures too
    const names = new Map(there.map((m) => m.map((p) => p.replace(/\.\w+$/, '')) as [string, string]))
    let more = 0
    const scenes = JSON.parse(JSON.stringify(this.scenes), (_, v: unknown) => (typeof v === 'string' && names.has(v) ? (more++, names.get(v)) : v)) as Scene[]
    pack.together(label, () => {
      pack.editTexts(label, edits)
      for (const [from, to] of there) if (isFormFile(from) && isFormFile(to)) pack.editTexts(label, followForm(pack, formName(from), formName(to)))
      if (more) this.changeScenes(scenes, { label })
      this.renamed(there)
      pack.note(label, { undo: () => this.renamed(back), redo: () => this.renamed(there) })
    })
    return { places: places + more, lost }
  }
  private strays: { of: string; found: ReadonlyMap<string, string> } = { of: '', found: new Map() }
  /** Files in a place where nobody looks for them, and why. */
  get misplaced(): ReadonlyMap<string, string> {
    const { pack } = this, of = `${this.project?.id} ${pack?.version}`
    if (pack && this.strays.of !== of) this.strays = { of, found: misplaced(pack) }
    return this.strays.found
  }

  select(ids: string[]): void {
    this.selected = ids
    this.changed()
  }

  show(file: string, path: Path, at?: number): void {
    this.reveal = { file, path, n: (this.reveal?.n ?? 0) + 1, ...(at === undefined ? {} : { at }) }
    this.open(file)
  }

  // ---- the screen ----

  get library(): Library {
    if (this.library_?.version !== this.uiVersion) this.library_ = { version: this.uiVersion, library: new Library(this.pack ? packSources(this.pack) : [], this.gameLibrary ?? builtinLibrary()) }
    return this.library_.library
  }

  get findings(): Finding[] {
    if (!this.pack) return []
    if (this.findings_?.version !== this.uiVersion || this.findings_.game !== this.gameLibrary) this.findings_ = { version: this.uiVersion, game: this.gameLibrary, findings: checkPack(this.pack, this.library, isVanillaFile, !!this.gameLibrary) }
    if (this.files_?.version !== this.packVersion) this.files_ = { version: this.packVersion, findings: checkFiles(this.pack) }
    return [...this.findings_.findings, ...this.files_.findings]
  }

  private checkTimer = 0
  /** The mistakes for the page. While somebody types they come a moment later: looking through all menus takes longer than drawing one. */
  get checked(): Finding[] {
    if (!this.pack || !this.findings_ || !this.files_) return this.findings
    if (this.findings_.version === this.uiVersion && this.findings_.game === this.gameLibrary && this.files_.version === this.packVersion) return this.findings
    clearTimeout(this.checkTimer)
    this.checkTimer = window.setTimeout(() => void (this.findings, this.changed()), 250)
    return [...this.findings_.findings, ...this.files_.findings]
  }

  /** Mistakes that a pack would have with other files and does not have now. */
  mistakesWith(edits: ReadonlyMap<string, string>): Finding[] {
    const next = new Pack(new Map(this.pack!.entries())), known = new Set(this.findings.map((f) => `${f.file} ${f.message}`))
    next.editTexts('x', [...edits])
    return [...checkPack(next, new Library(packSources(next), this.gameLibrary ?? builtinLibrary()), isVanillaFile, !!this.gameLibrary), ...checkFiles(next)].filter((f) => f.level !== 'info' && !known.has(`${f.file} ${f.message}`))
  }

  get currentScene(): Scene {
    return this.scenes[this.scene] ?? this.scenes[0]!
  }

  /** The same as a step that can be undone, for everything a person changes in the examples. */
  changeScenes(scenes: Scene[], { at = this.scene, label = tr('Change the example'), join = false }: { at?: number; label?: string; join?: boolean } = {}): void {
    const was = this.scenes, from = this.scene
    if (scenes === was) return
    this.pack?.note(label, { undo: () => this.setScenes(was, from), redo: () => this.setScenes(scenes, at) }, { selected: this.selected }, join)
    this.setScenes(scenes, at)
  }
  /** Another state of the example that is open. "soon" is for a slider: what follows within a second is the same change. */
  changeScene(change: (s: Scene) => Scene, how: boolean | 'soon' = false): void {
    const h = this.pack!.history, join = how === 'soon' ? Date.now() - (h.steps[h.done - 1]?.at ?? 0) < 1000 : how
    this.changeScenes(this.scenes.map((s, i) => (i === this.scene ? change(s) : s)), { join })
  }

  setScenes(scenes: Scene[], at = this.scene): void {
    const old = this.scene
    this.scenes = scenes
    this.scene = Math.max(0, Math.min(scenes.length - 1, at))
    // the panel would show something of the menu from before
    if (this.scene !== old) this.selected = []
    if (this.kept) this.remember(`sponge:scenes:${this.project!.id}`, scenes)
    this.changed()
  }

  private gameLoad = 0
  /** What the keys of the game say in English. */
  gameWords: ReadonlyMap<string, string> = new Map()
  loadGame = async (): Promise<void> => {
    if (this.game.state === 'loading' || this.game.state === 'on') return
    const load = ++this.gameLoad // another version may be chosen meanwhile
    this.game = { state: 'loading', done: 0, all: 1 }
    this.changed()
    try {
      const words = loadGameWords(), files = await loadGameUi((done, all) => {
        if (load !== this.gameLoad) return
        this.game = { state: 'loading', done, all }
        if (done % 20 === 0) this.changed()
      })
      const said = await words
      if (load !== this.gameLoad) return
      this.gameWords = said
      this.gameLibrary = new Library(files)
      this.library_ = null
      this.textures.clear()
      this.game = { state: 'on', done: 1, all: 1 }
    } catch {
      if (load !== this.gameLoad) return
      this.game = { state: 'failed', done: 0, all: 1 }
    }
    this.changed()
  }
  dropGame(): void {
    this.gameLoad++
    this.gameLibrary = this.library_ = null
    this.gameWords = new Map()
    this.textures.clear()
    this.game = { state: 'off', done: 0, all: 0 }
    this.changed()
  }

  // ---- pictures for the preview ----

  private textures = new Map<string, Texture | null>()
  /** Pictures of the game that are on their way. */
  private awaited = new Set<string>()
  /** Called when a picture arrived later. */
  onPicture = new Set<() => void>()

  readonly pictures: Pictures = {
    texture: (name) => {
      const known = this.textures.get(name)
      if (known !== undefined) return known
      const pack = this.pack
      if (!pack || this.awaited.has(name)) return pack ? undefined : null
      const path = pack.texturePath(name), open = path && this.docs.get(path)?.doc
      if (path) {
        const bitmap = open ? open.flatten() : pack.bitmap(path)
        const t = bitmap && textureOf(bitmap, pack.text(path.replace(/\.\w+$/, '.json')))
        this.textures.set(name, t)
        return t
      }
      if (this.game.state !== 'on' || name.startsWith('font/')) {
        const t = placeholder(name)
        this.textures.set(name, t)
        return t
      }
      this.awaited.add(name)
      const load = this.gameLoad
      void Promise.all([gameTexture(name), name.startsWith('textures/ui/') ? gameSidecar(name) : null]).then(([bitmap, sidecar]) => {
        this.awaited.delete(name)
        // meanwhile the pack got one of its own, or another version of the game was chosen
        if (load !== this.gameLoad || this.pack?.texturePath(name)) return void this.onPicture.forEach((l) => l())
        // Mojang's repository lacks a few pictures that the game has, above all the plain white one
        this.textures.set(name, bitmap ? textureOf(bitmap, sidecar ?? undefined) : standIn(name) ? placeholder(name) : null)
        for (const l of this.onPicture) l()
      })
      return undefined
    },
  }

  // ---- drawings ----

  /** The open drawing of a picture. Comes with its layers if the file is still the one they were saved with. */
  async doc(path: string): Promise<PixelDoc | null> {
    const known = this.docs.get(path)
    if (known) return known.doc
    const pack = this.pack!, bitmap = pack.bitmap(path)
    if (!bitmap) return null
    const doc = new PixelDoc({ ...bitmap, px: bitmap.px.slice() })
    const kept = await db.get<KeptArt>('art', [this.project!.id, path]).catch(() => undefined)
    if (kept && kept.width === bitmap.width && kept.height === bitmap.height && sameBytes(kept.flat, bytesOf(bitmap))) {
      doc.restore(kept.layers.map((l) => ({ ...l, bitmap: { width: kept.width, height: kept.height, px: l.px } })), kept.cells)
    } else if (kindOf(path) === 'glyphs') doc.restore(null, { kind: 'glyphs', w: bitmap.width / 16, h: bitmap.height / 16 })
    if (this.docs.has(path)) return this.docs.get(path)!.doc
    this.docs.set(path, { doc, saved: doc.version, first: { file: pack.bytes(path)!, pixels: new Uint8Array(bytesOf(bitmap).slice()) } })
    doc.subscribe(() => {
      this.textures.delete(path.replace(/\.\w+$/, ''))
      for (const l of this.onPicture) l()
      if (doc.version !== this.docs.get(path)?.saved && !pack.unsaved.has(path)) {
        pack.unsaved.add(path)
        this.changed()
      }
      clearTimeout(this.artTimer)
      // writing a big picture takes longer, and should not happen between two strokes
      this.artTimer = window.setTimeout(() => this.flushAll(), Math.min(700, 120 + (doc.width * doc.height) / 200))
    })
    return doc
  }
  private artTimer = 0
  private flushing: string | null = null
  /** The field of a glyph sheet that is selected when it opens. */
  readonly cells = new Map<string, number>()
  showCell(path: string, cell: number): void {
    this.cells.set(path, cell)
    // also if it is open already
    this.redrawn.set(path, (this.redrawn.get(path) ?? 0) + 1)
    this.open(path)
  }
  /** Goes up when an open picture was replaced, so that the editor opens it again. */
  readonly redrawn = new Map<string, number>()

  /** Which of these pictures have layers that a change from outside would lose. */
  async layered(paths: string[]): Promise<string[]> {
    const kept = await Promise.all(paths.map((p) => db.get<KeptArt>('art', [this.project!.id, p]).catch(() => undefined)))
    return paths.filter((p, i) => (this.docs.get(p)?.doc.layers.length ?? (kept[i] && sameBytes(kept[i].flat, bytesOf(this.pack!.bitmap(p) ?? { width: 0, height: 0, px: new Uint32Array() })) ? kept[i].layers.length : 1)) > 1)
  }

  /** Writes an open drawing into the pack. */
  flush(path: string): void {
    const open = this.docs.get(path)
    if (!open || !this.pack || open.saved === open.doc.version) return
    open.saved = open.doc.version
    const { doc } = open, flat = doc.flatten()
    this.flushing = path
    try {
      if (sameBytes(bytesOf(flat), open.first.pixels)) this.pack.write(path, open.first.file)
      else this.pack.writeBitmap(path, flat)
    } finally {
      this.flushing = null
    }
    const kept: KeptArt = { width: doc.width, height: doc.height, flat: new Uint8Array(bytesOf(flat).slice()), cells: doc.cells, layers: doc.layers.map((l) => ({ name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, px: l.bitmap.px.slice() })) }
    if (this.kept) void db.put('art', [this.project!.id, path], kept).catch(() => {})
  }

  /** The same picture under another name, with its layers. */
  async copyPicture(path: string, to: string): Promise<void> {
    this.flush(path)
    const { id } = this.project!, kept = this.kept && (await db.get('art', [id, path]).catch(() => undefined))
    if (kept) await db.put('art', [id, to], kept)
    this.pack!.write(to, this.pack!.bytes(path)!.slice())
  }

  // ---- changing and saving ----

  /** Does what a finding suggests. */
  fix(f: Finding): void {
    if (f.fix) this.apply(f.fix.label, f.fix.make(this.pack!))
  }

  /** Solves everything where only one thing can be meant. Looks again after every step, because one change can solve or move others. */
  fixAll(): number {
    let n = 0
    for (const seen = new Set<string>(); n < 500; n++) {
      const f = this.findings.find((x) => x.fix?.safe && !seen.has(`${x.file} ${x.path.join('/')} ${x.message}`))
      if (!f) break
      seen.add(`${f.file} ${f.path.join('/')} ${f.message}`)
      this.fix(f)
    }
    return n
  }

  /** One undo step for one or several files. */
  apply(label: string, edits: Edits, join = false): void {
    const pack = this.pack!, moves: Renumbered[] = [], files = [...edits].map(([path, text]) => {
      if (typeof text !== 'string' || !path.endsWith('.json')) return [path, text] as const
      const r = renumber(tidyStacks(text), pack.text(path))
      moves.push(...r.moves)
      return [path, r.text] as const
    })
    if (!moves.length) return pack.editTexts(label, files, { selected: this.selected }, join)
    // the examples of a free menu keep their words at the same buttons
    pack.together(label, () => {
      pack.editTexts(label, files, { selected: this.selected })
      this.changeScenes(this.scenes.map((s) => {
        const m = moves.find((x) => s.title.startsWith(x.mark))
        return m ? { ...s, buttons: m.from.map((from, n) => (from === null ? undefined : s.buttons[from]) ?? { text: `Button ${n + 1}`, picture: '', ...(takesCards(pack, s.title) ? { card: {} } : {}) }) } : s
      }))
    })
  }

  undo(): void {
    const s = this.pack?.undo()
    if (s) this.back(s)
  }
  redo(): void {
    const s = this.pack?.redo()
    if (s) this.back(s)
  }
  /** Goes back or forward until this many steps count: in the open picture, or in the texts of the pack. */
  stepTo(count: number): void {
    const doc = this.drawing
    if (doc) return doc.stepTo(count)
    let last: ReturnType<Pack['undo']> = null
    while (this.pack!.history.done > count) last = this.pack!.undo()
    while (this.pack!.history.done < count) last = this.pack!.redo()
    if (last) this.back(last)
  }
  /** The picture that is open right now. It has a history of its own. */
  get drawing(): PixelDoc | null {
    return (this.active && this.docs.get(this.active)?.doc) || null
  }
  private back(s: { paths: string[]; mark: unknown }): void {
    const mark = s.mark as { selected?: string[] } | null
    // a file that this step has taken away again
    for (const t of this.tabs.filter((t) => s.paths.includes(t) && !this.pack!.has(t))) this.closeTab(t)
    // shows what changed, unless it is in sight already. Menus show changes of any file
    const other = this.active && (s.paths.includes(this.active) || kindOf(this.active) === 'ui') ? undefined : s.paths.find(this.pack!.has)
    if (other) this.open(other)
    if (mark?.selected) this.selected = mark.selected
    this.changed()
  }

  flushAll(): void {
    for (const p of this.docs.keys()) this.flush(p)
  }

  async save(): Promise<void> {
    const { pack, store, project } = this
    if (!pack || !store || !project || this.saving) return
    this.flushAll()
    const paths = [...pack.unsaved]
    if (!paths.length) return
    this.saving = true
    this.changed()
    try {
      const before = new Map(paths.map((p) => [p, pack.bytes(p)]))
      await store.save(paths.map((path) => ({ path, bytes: pack.bytes(path) ?? null })))
      // at once: what changes while the drafts are deleted would count as saved, and be lost
      pack.markSaved(paths, before)
      // what changed again meanwhile is not saved, and its draft can be gone if it was only changed back
      const done = paths.filter((p) => !pack.unsaved.has(p) || void this.unkept.add(p))
      if (done.length < paths.length && this.project === project) this.keepWork()
      await dropDrafts(project.id, done)
      if (done.includes(ICON)) await rememberProject(withIcon(project, pack))
    } finally {
      this.saving = false
      this.changed()
    }
  }

  /** The layers and frames of all pictures, as far as they belong to the picture that is in the pack now. */
  private async layersOf(pack: Pack): Promise<Record<string, KeptLayers>> {
    const out: Record<string, KeptLayers> = {}
    for (const [path, k] of await db.entriesOf<KeptArt>('art', this.project!.id)) {
      const b = k.layers && (k.layers.length > 1 || k.cells) && pack.has(path) ? pack.bitmap(path) : null
      if (!b || !sameBytes(k.flat, bytesOf(b))) continue
      out[path] = { of: crc32(pack.bytes(path)!), ...(k.cells ? { cells: k.cells } : {}), layers: k.layers.map(({ px, ...l }) => ({ ...l, png: btoa(Array.from(encodePng(createBitmap(k.width, k.height, px)), (x) => String.fromCharCode(x)).join('')) })) }
    }
    return out
  }
  private async keepLayers(id: string, pack: Pack, path: string, { of, cells, layers }: KeptLayers): Promise<void> {
    const b = pack.has(path) && crc32(pack.bytes(path)!) === of ? pack.bitmap(path) : null
    if (!b || !layers.length) return
    const all = layers.map(({ png, ...l }) => ({ ...l, b: decodePng(Uint8Array.from(atob(png), (c) => c.charCodeAt(0))) }))
    if (all.some((l) => l.b.width !== b.width || l.b.height !== b.height)) return
    const kept: KeptArt = { width: b.width, height: b.height, flat: new Uint8Array(bytesOf(b).slice()), cells: cells ?? null, layers: all.map(({ b: own, ...l }) => ({ ...l, px: own.px.slice() })) }
    await db.put('art', [id, path], kept)
  }

  async export(raise: boolean): Promise<{ name: string; bytes: Uint8Array<ArrayBuffer>; raised: boolean }> {
    this.flushAll()
    const pack = this.pack!, raised = raise && raiseVersion(pack), m = manifestOf(pack)
    // only if the pack alone would not tell the same
    const menus = JSON.stringify(menusOf(pack)) === JSON.stringify(this.scenes) ? null : this.scenes, layers = await this.layersOf(pack), own = menus || Object.keys(layers).length > 0
    return { name: `${forFile(m?.name || this.project!.name)}${m?.version && /^\d/.test(m.version) ? `-${m.version}` : ''}.mcpack`, bytes: await zipFiles([...pack.entries(), ...(own ? [[OWN_FILE, ownFile({ menus, layers, made: MINE })] as [string, Uint8Array]] : [])]), raised }
  }
}

export const ws = new Workspace()

/** Draws the component again when something in the workspace changed. */
export function useWorkspace(): Workspace {
  useSyncExternalStore(ws.subscribe, () => ws.version)
  return ws
}
