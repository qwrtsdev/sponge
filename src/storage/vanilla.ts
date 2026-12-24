import { decodePng, decodeTga, isPng } from '../core/pixel/png.ts'
import type { Bitmap } from '../core/pixel/image.ts'
import type { Files } from '../core/pack/pack.ts'
import { VANILLA_FILES } from '../core/ui/data/vanilla.ts'
import type { SourceFile } from '../core/ui/library.ts'

/**
 * Mojang's own files. They belong to Mojang and are not part of this editor: after the user agrees, the user's browser loads them
 * straight from Mojang's public repository and keeps them for itself. Or the user picks a folder that has them.
 */
export const GAME_VERSION = '1.26.70'
const COMMIT = '8f675ac1018d3c170a8cc1027421275c7867ad2b'
const FROM = `https://raw.githubusercontent.com/Mojang/bedrock-samples/${COMMIT}/resource_pack/`
const CACHE = `sponge-game-${COMMIT.slice(0, 7)}`
const AGREED = 'sponge:game-files'

export const gameFilesAllowed = (): boolean => localStorage.getItem(AGREED) === 'yes'
export const allowGameFiles = (): void => localStorage.setItem(AGREED, 'yes')

async function read(path: string, online = true): Promise<Uint8Array | null> {
  const cache = await caches.open(CACHE), known = await cache.match(FROM + path)
  if (known) return known.status === 204 ? null : new Uint8Array(await known.arrayBuffer())
  if (!online) return null
  const r = await fetch(FROM + path, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (r.status === 404) {
    await cache.put(FROM + path, new Response(null, { status: 204 })) // remembered, so it is asked only once
    return null
  }
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`)
  await cache.put(FROM + path, r.clone())
  return new Uint8Array(await r.arrayBuffer())
}

/** All UI files, about 600 kB over the network the first time and nothing later. */
export async function loadGameUi(onProgress: (done: number, all: number) => void): Promise<SourceFile[]> {
  const paths = [...VANILLA_FILES.keys()], out: SourceFile[] = [], decoder = new TextDecoder()
  let next = 0, done = 0
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (next < paths.length) {
        const path = paths[next++]!, bytes = await read(path)
        if (bytes) out.push({ path, text: decoder.decode(bytes), origin: 'vanilla' })
        onProgress(++done, paths.length)
      }
    }),
  )
  if (out.length < 100) throw new Error('The game’s files could not be loaded')
  return out.sort((a, b) => a.path.localeCompare(b.path))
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
    })().catch(() => null)
    pictures.set(name, p)
  }
  return p
}

export async function gameSidecar(name: string): Promise<string | null> {
  const bytes = await read(name + '.json').catch(() => null)
  return bytes && new TextDecoder().decode(bytes)
}

/** Takes the files from a folder or zip of the user instead of the network. */
export async function keepGameFiles(files: Files): Promise<number> {
  const cache = await caches.open(CACHE)
  let n = 0
  for (const [path, bytes] of files) {
    if (!/^(ui|textures\/(ui|items|blocks)|font)\//.test(path)) continue
    await cache.put(FROM + path, new Response(bytes as Uint8Array<ArrayBuffer>))
    n++
  }
  return n
}

export async function forgetGameFiles(): Promise<void> {
  localStorage.removeItem(AGREED)
  pictures.clear()
  await caches.delete(CACHE)
}
