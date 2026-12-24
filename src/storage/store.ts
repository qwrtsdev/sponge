import type { Files } from '../core/pack/pack.ts'

export interface Change {
  path: string
  /** Null: delete it. */
  bytes: Uint8Array | null
}

/** A place a pack is opened from and saved to. */
export interface Store {
  kind: 'folder' | 'bridge' | 'browser'
  name: string
  load(): Promise<Files>
  save(changes: Change[]): Promise<void>
  /** Tells about files that other programs changed. Returns how to stop. */
  watch?(onChange: (changes: Change[]) => void): () => void
  /** Sends the saved pack to the server. The lines of its output arrive in {@link onText}. Returns true if it worked. */
  deploy?(onText: (text: string) => void): Promise<boolean>
  /** Shows pictures of the menu on other devices in the same network. */
  live?: { addresses: string[]; screen: () => Promise<{ w: number; h: number; watching: boolean }>; show: (png: Uint8Array) => Promise<void> }
}

export const sameBytes = (a: Uint8Array | null | undefined, b: Uint8Array | null | undefined): boolean =>
  a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]))

const SKIP = new Set(['node_modules', '.git', '.DS_Store', 'Thumbs.db'])
export const isHidden = (name: string): boolean => SKIP.has(name) || name.endsWith('.crswap') || name.endsWith('.sponge-tmp')
