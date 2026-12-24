import type { Files } from '../core/pack/pack.ts'
import { isHidden, type Change, type Store } from './store.ts'

/** Chrome and Edge have this. Brave has it behind a flag, Firefox and Safari do not. */
export const canOpenFolders = (): boolean => 'showDirectoryPicker' in window

export async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await window.showDirectoryPicker({ id: 'pack', mode: 'readwrite' })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null
    throw e
  }
}

/** Must be called from a click: the browser may show a question. */
export async function mayWrite(folder: FileSystemDirectoryHandle): Promise<boolean> {
  const mode = { mode: 'readwrite' } as const
  return (await folder.queryPermission(mode)) === 'granted' || (await folder.requestPermission(mode)) === 'granted'
}

async function walk(folder: FileSystemDirectoryHandle, prefix: string, found: (path: string, file: FileSystemFileHandle) => void): Promise<void> {
  const deeper: Promise<void>[] = []
  for await (const [name, entry] of folder.entries()) {
    if (isHidden(name)) continue
    if (entry.kind === 'directory') deeper.push(walk(entry as FileSystemDirectoryHandle, `${prefix}${name}/`, found))
    else found(prefix + name, entry as FileSystemFileHandle)
  }
  await Promise.all(deeper)
}

async function parentOf(root: FileSystemDirectoryHandle, path: string, create: boolean): Promise<[FileSystemDirectoryHandle, string]> {
  const parts = path.split('/'), name = parts.pop()!
  let at = root
  for (const p of parts) at = await at.getDirectoryHandle(p, { create })
  return [at, name]
}

export function folderStore(root: FileSystemDirectoryHandle): Store {
  /** When we last saw each file, to notice changes by other programs. */
  const seen = new Map<string, number>()
  const read = async (path: string, handle: FileSystemFileHandle): Promise<Uint8Array> => {
    const file = await handle.getFile()
    seen.set(path, file.lastModified)
    return new Uint8Array(await file.arrayBuffer())
  }
  return {
    kind: 'folder',
    name: root.name,
    async load() {
      const files: Files = new Map(), reading: Promise<void>[] = []
      await walk(root, '', (path, handle) => reading.push(read(path, handle).then((b) => void files.set(path, b))))
      await Promise.all(reading)
      return files
    },
    async save(changes) {
      for (const { path, bytes } of changes) {
        const [folder, name] = await parentOf(root, path, bytes !== null)
        if (!bytes) {
          await folder.removeEntry(name).catch((e: unknown) => {
            if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e
          })
          seen.delete(path)
          continue
        }
        const handle = await folder.getFileHandle(name, { create: true })
        // the browser writes into a second file and swaps them in close(), so a crash never leaves half a file
        const out = await handle.createWritable()
        try {
          await out.write(bytes as Uint8Array<ArrayBuffer>)
          await out.close()
        } catch (e) {
          await out.abort().catch(() => {})
          throw e
        }
        seen.set(path, (await handle.getFile()).lastModified)
      }
    },
    watch(onChange) {
      // Looking again when the user comes back from another program is enough, and works in every version of Chrome.
      let busy = false
      const look = async () => {
        if (busy || document.hidden) return
        busy = true
        try {
          const changes: Change[] = [], there = new Set<string>(), reading: Promise<void>[] = []
          await walk(root, '', (path, handle) => {
            there.add(path)
            reading.push(
              handle.getFile().then(async (file) => {
                if (seen.get(path) !== file.lastModified) changes.push({ path, bytes: await read(path, handle) })
              }),
            )
          })
          await Promise.all(reading)
          for (const path of [...seen.keys()]) if (!there.has(path)) {
            seen.delete(path)
            changes.push({ path, bytes: null })
          }
          if (changes.length) onChange(changes)
        } catch {
          // permission ran out or the folder is gone; saving will say so
        } finally {
          busy = false
        }
      }
      const run = () => void look()
      window.addEventListener('focus', run)
      document.addEventListener('visibilitychange', run)
      return () => {
        window.removeEventListener('focus', run)
        document.removeEventListener('visibilitychange', run)
      }
    },
  }
}

// ---- opening without folder access: files that were dropped or chosen ----

export async function readDropped(items: DataTransferItemList): Promise<{ files: Files; name: string } | { zip: Uint8Array; name: string } | null> {
  const entries = [...items].map((i) => i.webkitGetAsEntry()).filter((e): e is FileSystemEntry => !!e)
  const only = entries[0]
  if (entries.length === 1 && only?.isFile && /\.(zip|mcpack|mcaddon)$/i.test(only.name)) return { zip: await fileBytes(only as FileSystemFileEntry), name: only.name }
  const files: Files = new Map()
  const add = async (e: FileSystemEntry, prefix: string): Promise<void> => {
    if (isHidden(e.name)) return
    if (e.isFile) return void files.set(prefix + e.name, await fileBytes(e as FileSystemFileEntry))
    const reader = (e as FileSystemDirectoryEntry).createReader()
    for (;;) {
      // gives at most 100 at a time
      const some = await new Promise<FileSystemEntry[]>((done, fail) => reader.readEntries(done, fail))
      if (!some.length) return
      await Promise.all(some.map((c) => add(c, `${prefix}${e.name}/`)))
    }
  }
  await Promise.all(entries.map((e) => add(e, '')))
  return files.size ? { files, name: only!.name } : null
}

const fileBytes = (e: FileSystemFileEntry): Promise<Uint8Array> => new Promise((done, fail) => e.file((f) => f.arrayBuffer().then((b) => done(new Uint8Array(b)), fail), fail))

export async function readChosen(list: FileList): Promise<Files> {
  const files: Files = new Map()
  await Promise.all(
    [...list].map(async (f) => {
      const path = f.webkitRelativePath || f.name
      if (!path.split('/').some(isHidden)) files.set(path, new Uint8Array(await f.arrayBuffer()))
    }),
  )
  return files
}

