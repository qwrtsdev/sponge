import { tr } from '../core/i18n.ts'
import type { Files, Pack } from '../core/pack/pack.ts'
import { openBridge } from './bridge.ts'
import { db } from './db.ts'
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
  return (await db.all<Project>('projects')).sort((a, b) => b.opened - a.opened)
}

export const rememberProject = (p: Project): Promise<unknown> => db.put('projects', p.id, p)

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

/** Only {@link paths}, which have changed since the last time, or everything that is not saved. */
export function keepDrafts(id: string, pack: Pack, paths: Iterable<string> = pack.unsaved): Promise<unknown> {
  const entries = [...paths].filter((p) => pack.unsaved.has(p)).map((path): [IDBValidKey, unknown] => [[id, path], { bytes: pack.bytes(path) ?? null }])
  return db.putMany('drafts', entries)
}

export const dropDrafts = (id: string, paths: Iterable<string>): Promise<unknown> => db.putMany('drafts', [...paths].map((p) => [[id, p], undefined]))

/** Asks the browser not to clean up our data when the disk gets full. */
export const protectStorage = (): Promise<boolean> => navigator.storage?.persist?.() ?? Promise.resolve(false)

export const changesOf = (files: Files): Change[] => [...files].map(([path, bytes]) => ({ path, bytes }))
