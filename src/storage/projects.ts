import { tr } from '../core/i18n.ts'
import { describePack, manifestOf, Pack, renewIds, type Files } from '../core/pack/pack.ts'
import { openBridge } from './bridge.ts'
import { db } from './db.ts'
import { fromKept, toKeep } from './desktop.ts'
import { folderStore } from './folder.ts'
import type { Change, Store } from './store.ts'

/** A pack that was opened here before. */
export interface Project {
  id: string
  name: string
  kind: Store['kind']
  opened: number
  /** Only for folders. Browsers can keep it, but ask for permission again. */
  folder?: FileSystemDirectoryHandle
  /** The picture of a pack that is not kept here, from the last time. Its folder cannot be read without asking. */
  icon?: Uint8Array | undefined
  /** The version of such a pack, from the last time. */
  version?: string | undefined
}

/** Files that only live in this browser. */
export function browserStore(id: string, name: string): Store {
  return {
    kind: 'browser',
    name,
    load: async () => new Map(await db.entriesOf<Uint8Array>('files', id)),
    save: (changes) => db.putMany('files', changes.map((c) => [[id, c.path], c.bytes ?? undefined])),
  }
}

/** A pack for a lesson. Nothing of it is written anywhere. */
export const practiceStore = (name: string): Store => ({ kind: 'practice', name, load: async () => new Map(), save: async () => {} })

export async function listProjects(): Promise<Project[]> {
  return (await db.all<Project>('projects')).map((p) => (p.folder ? { ...p, folder: fromKept(p.folder) } : p)).sort((a, b) => b.opened - a.opened)
}

export const ICON = 'pack_icon.png'
/** What is kept in Sponge has its picture there too. */
export const withIcon = (p: Project, pack: Pack): Project => (p.kind === 'browser' ? p : Object.assign(p, { icon: pack.bytes(ICON), version: manifestOf(pack)?.version }))
/** The picture of a pack that is not open, with what is not saved in it yet. */
export async function iconOf(p: Project): Promise<Uint8Array | null> {
  const draft = await db.get<{ bytes: Uint8Array | null }>('drafts', [p.id, ICON])
  return draft ? draft.bytes : ((p.kind === 'browser' ? await db.get<Uint8Array>('files', [p.id, ICON]) : p.icon) ?? null)
}

/** The manifest of a pack that is kept here and not open. */
async function numbersOf(p: Project): Promise<ReturnType<typeof manifestOf>> {
  const key = [p.id, 'manifest.json'], draft = await db.get<{ bytes: Uint8Array | null }>('drafts', key), bytes = draft?.bytes ?? (await db.get<Uint8Array>('files', key))
  return bytes ? manifestOf(new Pack([['manifest.json', bytes]])) : null
}
export const versionOf = async (p: Project): Promise<string> => (p.kind === 'browser' ? (await numbersOf(p))?.version : p.version) ?? ''

export const rememberProject = (p: Project): Promise<unknown> => db.put('projects', p.id, p.folder ? { ...p, folder: toKeep(p.folder) } : p)

/** Where somebody was in a pack. */
export const placeOf = (id: string): string => `sponge:place:${id}`

export async function forgetProject(id: string): Promise<void> {
  localStorage.removeItem(placeOf(id))
  localStorage.removeItem(`sponge:scenes:${id}`)
  for (const t of ['files', 'drafts', 'art'] as const) await db.deleteOf(t, id)
  await db.delete('projects', id)
}

/** A folder that is opened again must find its drafts, so it gets its old project back. */
export async function projectOfFolder(folder: FileSystemDirectoryHandle): Promise<Project> {
  for (const p of await listProjects()) if (p.folder && (await p.folder.isSameEntry(folder))) return { ...p, folder, opened: Date.now() }
  return { id: crypto.randomUUID(), name: folder.name, kind: 'folder', folder, opened: Date.now() }
}

export async function storeOf(p: Project): Promise<Store> {
  if (p.kind === 'browser') return browserStore(p.id, p.name)
  if (p.kind === 'folder' && p.folder) return folderStore(p.folder)
  throw new Error(tr('Start the bridge and open the address it prints'))
}

export async function bridgeProject(address: string): Promise<{ project: Project; store: Store }> {
  const store = await openBridge(address)
  return { project: { id: `bridge:${store.info.folder}`, name: store.info.name, kind: 'bridge', opened: Date.now() }, store }
}

// ---- drafts: changes that are not saved yet survive a closed tab ----

export const loadDrafts = async (id: string): Promise<Change[]> => (await db.entriesOf<{ bytes: Uint8Array | null }>('drafts', id)).map(([path, d]) => ({ path, bytes: d.bytes }))

/** Only {@link paths}, which have changed since the last time, or everything that is not saved. One that was changed back needs no draft. */
export function keepDrafts(id: string, pack: Pack, paths: Iterable<string> = pack.unsaved): Promise<unknown> {
  const entries = [...paths].map((path): [IDBValidKey, unknown] => [[id, path], pack.unsaved.has(path) ? { bytes: pack.bytes(path) ?? null } : undefined])
  return db.putMany('drafts', entries)
}

export const dropDrafts = (id: string, paths: Iterable<string>): Promise<unknown> => db.putMany('drafts', [...paths].map((p) => [[id, p], undefined]))

/** A pack that is not open, with what is not saved in it yet. */
async function read(p: Project): Promise<{ store: Store; pack: Pack; drafts: Map<string, Uint8Array | null> }> {
  const store = await storeOf(p), files = await store.load(), drafts = new Map((await loadDrafts(p.id)).map((d) => [d.path, d.bytes]))
  for (const [path, bytes] of drafts) bytes ? files.set(path, bytes) : files.delete(path)
  if (!files.has('manifest.json')) throw new Error(tr('Not a resource pack: manifest.json is missing'))
  return { store, pack: new Pack(files), drafts }
}

/** A name that no other pack in the list has: "Lobby (2)". */
export async function freeName(name: string): Promise<string> {
  const taken = new Set((await listProjects()).map((p) => p.name))
  for (let n = 2; ; n++) if (!taken.has(`${name} (${n})`)) return taken.has(name) ? `${name} (${n})` : name
}

/** A pack in Sponge with the same number as this one, which is the same pack in another state. */
export async function twinOf(pack: Pack): Promise<{ project: Project; version: string } | null> {
  const mine = manifestOf(pack)?.uuid
  for (const project of mine ? await listProjects() : []) {
    if (project.kind !== 'browser') continue
    const other = await numbersOf(project)
    if (other && other.uuid === mine) return { project, version: other.version }
  }
  return null
}

/** The pack once more, always in Sponge and never in a folder, with its examples and layers. */
export async function copyProject(p: Project): Promise<void> {
  const { pack } = await read(p), id = crypto.randomUUID(), name = `${manifestOf(pack)?.name || p.name} copy`
  describePack(pack, 'name', name)
  renewIds(pack)
  await browserStore(id, name).save(changesOf(new Map(pack.entries())))
  // the layers of the pictures too
  await db.putMany('art', (await db.entriesOf('art', p.id)).map(([path, kept]) => [[id, path], kept]))
  const examples = localStorage.getItem(`sponge:scenes:${p.id}`)
  if (examples) localStorage.setItem(`sponge:scenes:${id}`, examples)
  await rememberProject({ id, name, kind: 'browser', opened: Date.now() })
}

/** Only for packs in Sponge: nobody expects a change in a folder that is not open. */
export async function renameProject(p: Project, name: string): Promise<void> {
  const { store, pack, drafts } = await read(p)
  describePack(pack, 'name', name)
  const changes = [...pack.unsaved].map((path): Change => ({ path, bytes: pack.bytes(path) ?? null }))
  // what was not saved before is not saved now either
  await db.putMany('drafts', changes.filter((c) => drafts.has(c.path)).map((c) => [[p.id, c.path], { bytes: c.bytes }]))
  await store.save(changes.filter((c) => !drafts.has(c.path)))
  await rememberProject({ ...p, name })
}

/** Asks the browser not to clean up our data when the disk gets full. */
export const protectStorage = (): Promise<boolean> => navigator.storage?.persist?.() ?? Promise.resolve(false)

export const changesOf = (files: Files): Change[] => [...files].map(([path, bytes]) => ({ path, bytes }))
