import { tr } from '../core/i18n.ts'
import { decodePng, decodeTga, isPng } from '../core/pixel/png.ts'
import type { Bitmap } from '../core/pixel/image.ts'
import { VANILLA_FILES } from '../core/ui/data/vanilla.ts'
import type { SourceFile } from '../core/ui/library.ts'

/**
 * Mojang's own files. They belong to Mojang and are not part of this editor: after the user agrees, the user's browser loads them
 * straight from Mojang's public repository and keeps them for itself. Or the user picks a folder that has them.
 */
export const GAME_VERSIONS = {
  stable: { name: '1.26.70', commit: '8f675ac1018d3c170a8cc1027421275c7867ad2b' }, // v1.26.70.3
  preview: { name: '1.27.0.22', commit: 'b471bb1138abd81858007e2454f8dc2526869fa0' }, // v1.27.0.22-preview
} as const
export type GameVersion = keyof typeof GAME_VERSIONS
const CHOSEN = 'sponge:game-version'
export const gameVersion = (): GameVersion => (localStorage.getItem(CHOSEN) === 'preview' ? 'preview' : 'stable')
const from = (at: GameVersion): string => `https://raw.githubusercontent.com/Mojang/bedrock-samples/${GAME_VERSIONS[at].commit}/resource_pack/`
const cacheOf = (at: GameVersion): string => `sponge-game-${GAME_VERSIONS[at].commit.slice(0, 7)}`
const AGREED = 'sponge:game-files'

export const gameFilesAllowed = (): boolean => localStorage.getItem(AGREED) === 'yes'
/** Whether the question was answered, with yes or no. It is asked only once. */
export const gameFilesAsked = (): boolean => localStorage.getItem(AGREED) !== null
export const allowGameFiles = (yes = true): void => localStorage.setItem(AGREED, yes ? 'yes' : 'no')
export function chooseGameVersion(at: GameVersion): void {
  localStorage.setItem(CHOSEN, at)
  pictures.clear()
}

async function read(path: string, online = true, at = gameVersion()): Promise<Uint8Array | null> {
  const url = from(at) + path, cache = await caches.open(cacheOf(at)), known = await cache.match(url)
  if (known) return known.status === 204 ? null : new Uint8Array(await known.arrayBuffer())
  if (!online) return null
  const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (r.status === 404) {
    await cache.put(url, new Response(null, { status: 204 })) // remembered, so it is asked only once
    return null
  }
  if (!r.ok) throw new Error(tr('GitHub answered {0}', r.status))
  await cache.put(url, r.clone())
  return new Uint8Array(await r.arrayBuffer())
}

/** All UI files, about 600 kB over the network the first time and nothing later. */
export async function loadGameUi(onProgress: (done: number, all: number) => void): Promise<SourceFile[]> {
  const at = gameVersion(), paths = [...VANILLA_FILES.keys()], out: SourceFile[] = [], decoder = new TextDecoder()
  let next = 0, done = 0
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (next < paths.length) {
        const path = paths[next++]!, bytes = await read(path, true, at)
        if (bytes) out.push({ path, text: decoder.decode(bytes), origin: 'vanilla' })
        onProgress(++done, paths.length)
      }
    }),
  )
  if (out.length < 100) throw new Error(tr('The game’s files could not be loaded'))
  return out.sort((a, b) => a.path.localeCompare(b.path))
}

/** The English texts of the game by their key, such as "container.inventory". About 250 kB over the network, once. */
export async function loadGameWords(): Promise<Map<string, string>> {
  const text = await gameFile('texts/en_US.lang').catch(() => null)
  return new Map((text ?? '').split('\n').flatMap((l) => { const at = l.indexOf('='); return at < 1 || l.startsWith('#') ? [] : [[l.slice(0, at), l.slice(at + 1).replace(/\t+#.*$/, '').trimEnd()] as const] }))
}

const pictures = new Map<string, Promise<Bitmap | null>>()

export function gameTexture(name: string): Promise<Bitmap | null> {
  let p = pictures.get(name)
  if (!p) {
    p = (async () => {
      for (const end of ['.png', '.tga']) {
        const bytes = await read(name + end)
        if (bytes) return isPng(bytes) ? decodePng(bytes) : decodeTga(bytes)
      }
      return null
    })().catch(() => {
      // perhaps only the network was gone, so it may be asked again
      pictures.delete(name)
      return null
    })
    pictures.set(name, p)
  }
  return p
}

/** A text file of the game, or null if the game has none there. */
export async function gameFile(path: string, at?: GameVersion): Promise<string | null> {
  const bytes = await read(path, true, at)
  return bytes && new TextDecoder().decode(bytes)
}

export const gameSidecar = (name: string): Promise<string | null> => gameFile(name + '.json').catch(() => null)

export async function forgetGameFiles(): Promise<void> {
  allowGameFiles(false)
  pictures.clear()
  await Promise.all((Object.keys(GAME_VERSIONS) as GameVersion[]).map((v) => caches.delete(cacheOf(v))))
}
