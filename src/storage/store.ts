import type { Files } from '../core/pack/pack.ts'

export interface Change {
  path: string
  /** Null: delete it. */
  bytes: Uint8Array | null
}

/** A place a pack is opened from and saved to. */
export interface Store {
  /** "practice" is only there until the tab is closed: a lesson. */
  kind: 'folder' | 'bridge' | 'browser' | 'practice'
  name: string
  load(): Promise<Files>
  save(changes: Change[]): Promise<void>
  /** Tells about files that other programs changed. Returns how to stop. */
  watch?(onChange: (changes: Change[]) => void): () => void
  /** Sends the saved pack to the server. The lines of its output arrive in {@link onText}. Returns true if it worked. */
  deploy?(onText: (text: string) => void): Promise<boolean>
}

export const sameBytes = (a: Uint8Array | null | undefined, b: Uint8Array | null | undefined): boolean =>
  a === b || (!!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]))

const SKIP = new Set(['node_modules', '.git', '.DS_Store', 'Thumbs.db'])
export const isHidden = (name: string): boolean => SKIP.has(name) || name.endsWith('.crswap') || name.endsWith('.sponge-tmp')
