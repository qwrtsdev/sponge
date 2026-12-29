/**
 * Sponge as a program (see desktop/). The web views of macOS and Linux know neither folders nor downloads, so the program lends a hand.
 * A folder here looks like the one of the browser, as far as folder.ts needs it.
 */
interface Tauri { invoke: <T>(command: string, args?: Record<string, unknown> | Uint8Array, more?: { headers: Record<string, string> }) => Promise<T> }
const tauri = (typeof window === 'undefined' ? undefined : (window as { __TAURI_INTERNALS__?: Tauri }).__TAURI_INTERNALS__)
export const onDesktop = !!tauri
/** Also in the frame of the wiki, which has no way to the other half of the program. */
export const inProgram = onDesktop || (typeof location !== 'undefined' && (location.protocol === 'tauri:' || location.hostname === 'tauri.localhost'))

interface Entry { name: string; dir: boolean; modified: number }

class DesktopFile {
  readonly kind = 'file'
  readonly path: string
  readonly name: string
  private modified: number | null
  constructor(path: string, name: string, modified: number | null = null) {
    this.path = path
    this.name = name
    this.modified = modified
  }
  async getFile(): Promise<{ lastModified: number; arrayBuffer: () => Promise<ArrayBuffer> }> {
    return { lastModified: this.modified ?? 0, arrayBuffer: () => tauri!.invoke<ArrayBuffer>('read', { path: this.path }) }
  }
  async createWritable(): Promise<{ write: (bytes: Uint8Array) => Promise<void>; close: () => Promise<void>; abort: () => Promise<void> }> {
    let bytes = new Uint8Array()
    return {
      write: async (b) => void (bytes = b as typeof bytes),
      close: async () => void (this.modified = await tauri!.invoke<number>('write', bytes, { headers: { path: encodeURIComponent(this.path) } })),
      abort: async () => {},
    }
  }
}

class DesktopFolder {
  readonly kind = 'directory'
  readonly path: string
  readonly name: string
  constructor(path: string) {
    this.path = path
    this.name = path.split(/[\\/]/).filter(Boolean).at(-1) ?? path
  }
  private readonly at = (name: string): string => `${this.path}/${name}`
  async *entries(): AsyncGenerator<[string, DesktopFile | DesktopFolder]> {
    for (const e of await tauri!.invoke<Entry[]>('list', { path: this.path })) yield [e.name, e.dir ? new DesktopFolder(this.at(e.name)) : new DesktopFile(this.at(e.name), e.name, e.modified)]
  }
  // folders come into being with their first file
  getDirectoryHandle = async (name: string): Promise<DesktopFolder> => new DesktopFolder(this.at(name))
  getFileHandle = async (name: string): Promise<DesktopFile> => new DesktopFile(this.at(name), name)
  removeEntry = (name: string): Promise<void> => tauri!.invoke('remove', { path: this.at(name) })
  queryPermission = async (): Promise<PermissionState> => ((await tauri!.invoke<boolean>('allowed', { path: this.path })) ? 'granted' : 'denied')
  requestPermission = (): Promise<PermissionState> => this.queryPermission()
  isSameEntry = async (other: { path?: string }): Promise<boolean> => other.path === this.path
}

const asHandle = (path: string): FileSystemDirectoryHandle => new DesktopFolder(path) as unknown as FileSystemDirectoryHandle
export async function pickDesktopFolder(): Promise<FileSystemDirectoryHandle | null> {
  const path = await tauri!.invoke<string | null>('pick')
  return path === null ? null : asHandle(path)
}
/** What is kept of a folder between two visits: the browser keeps its own whole, of ours only the path. */
export const toKeep = (folder: FileSystemDirectoryHandle): FileSystemDirectoryHandle => (onDesktop ? ({ path: (folder as unknown as DesktopFolder).path } as unknown as FileSystemDirectoryHandle) : folder)
export const fromKept = (folder: FileSystemDirectoryHandle): FileSystemDirectoryHandle => (onDesktop ? asHandle((folder as unknown as { path: string }).path) : folder)

/** The window should close. "here": somebody is asked first. "leave": now. */
export const answerClose = (what: 'here' | 'leave'): Promise<void> => tauri!.invoke(what)

/** The number of a version that is newer than this one, or null. */
export const newestVersion = (): Promise<string | null> => tauri!.invoke('newest')
/** Loads and installs it. The program ends with it, so this only comes back with an error. */
export const installNewest = (): Promise<void> => tauri!.invoke('update')

/** True: Discord shows it. Null takes it away. */
export const showOnDiscord = (doing: { details: string; pack: string; sign: string; version: string } | null): Promise<boolean> => tauri!.invoke('discord', { doing })

/** Asks where the file should go. False: closed without saving. */
/** Gives the place that was chosen, or null. */
export const saveOnDesktop = (name: string, bytes: Uint8Array): Promise<string | null> => tauri!.invoke('save', bytes, { headers: { name: encodeURIComponent(name) } })
