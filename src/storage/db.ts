/** A few tables in the browser's own database (IndexedDB). Nothing here ever leaves the device. */
import { tr } from '../core/i18n.ts'
const TABLES = ['projects', 'files', 'drafts', 'art'] as const
type Table = (typeof TABLES)[number]

let opening: Promise<IDBDatabase> | null = null, opened: IDBDatabase | null = null

function open(): Promise<IDBDatabase> {
  return (opening ??= new Promise((done, fail) => {
    const r = indexedDB.open('sponge', 1)
    r.onupgradeneeded = () => TABLES.forEach((t) => r.result.createObjectStore(t))
    r.onsuccess = () => {
      // another tab wants to upgrade
      r.result.onversionchange = () => {
        r.result.close()
        opened = opening = null
      }
      // the browser closes it when it clears the data of the page
      r.result.onclose = () => void (opened = opening = null)
      opened = r.result
      done(r.result)
    }
    r.onerror = () => {
      opening = null
      fail(new Error(tr('This browser blocks storage, as private windows often do.')))
    }
  }))
}

async function run<T>(table: Table, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  // at once if it is open already, because a tab can be closing
  const db = opened ?? (await open())
  return new Promise((done, fail) => {
    const t = db.transaction(table, mode, { durability: 'relaxed' }), r = work(t.objectStore(table))
    t.oncomplete = () => done(r?.result as T)
    t.onabort = () => fail(t.error?.name === 'QuotaExceededError' ? new Error(tr('The browser has no space left for this pack')) : (t.error ?? new Error(tr('Saving in the browser failed'))))
  })
}

/** Everything that belongs to one project has keys that begin with its id. */
const ofProject = (id: string) => IDBKeyRange.bound([id], [id, []])

export const db = {
  get: <T>(table: Table, key: IDBValidKey) => run<T | undefined>(table, 'readonly', (s) => s.get(key) as IDBRequest<T | undefined>),
  put: (table: Table, key: IDBValidKey, value: unknown) => run(table, 'readwrite', (s) => s.put(value, key)),
  /** Gives an entry another key, if there is one. */
  move: (table: Table, from: IDBValidKey, to: IDBValidKey) => run<void>(table, 'readwrite', (s) => {
    const r = s.get(from)
    r.onsuccess = () => { if (r.result !== undefined) s.put(r.result, to), s.delete(from) }
  }),
  delete: (table: Table, key: IDBValidKey | IDBKeyRange) => run(table, 'readwrite', (s) => s.delete(key)),
  all: <T>(table: Table) => run<T[]>(table, 'readonly', (s) => s.getAll() as IDBRequest<T[]>),
  /** Several changes that happen together or not at all. */
  putMany: (table: Table, entries: [IDBValidKey, unknown][]) =>
    run<void>(table, 'readwrite', (s) => {
      for (const [k, v] of entries) if (v === undefined) s.delete(k)
      else s.put(v, k)
      // without waiting: a tab that closes now would give up what is not on its way
      s.transaction.commit()
    }),
  async entriesOf<T>(table: Table, project: string): Promise<[string, T][]> {
    const [keys, values] = await Promise.all([run<IDBValidKey[]>(table, 'readonly', (s) => s.getAllKeys(ofProject(project))), run<T[]>(table, 'readonly', (s) => s.getAll(ofProject(project)) as IDBRequest<T[]>)])
    return keys.map((k, i) => [(k as string[])[1]!, values[i]!])
  },
  deleteOf: (table: Table, project: string) => run(table, 'readwrite', (s) => s.delete(ofProject(project))),
}
