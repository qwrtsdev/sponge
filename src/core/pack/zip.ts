import { tr } from '../../i18n/tr.ts'
import { Unzip, UnzipInflate, zip, type AsyncZippable } from 'fflate'
import { checkPath, type Files, type Pack } from './pack.ts'

/** Our own limits, in contrast to what the library says about broken files. */
class TooMuch extends Error {}

const MOST_BYTES = 1024 * 1024 * 1024
const MOST_FILES = 50_000

/** Unpacks piece by piece and stops when it gets too much, so that a zip bomb cannot take all memory. */
export async function unzip(file: Uint8Array): Promise<Files> {
  const files: Files = new Map()
  let total = 0
  const open: Promise<void>[] = []
  const reader = new Unzip((entry) => {
    if (entry.name.endsWith('/')) return
    if (files.size >= MOST_FILES) throw new TooMuch(tr('This file holds too many files'))
    const name = entry.name.replace(/\\/g, '/').replace(/^\.?\//, '')
    const parts: Uint8Array[] = []
    open.push(
      new Promise((done, fail) => {
        entry.ondata = (error, data, last) => {
          if (error) return fail(new Error(tr('{0} is damaged', name)))
          total += data.length
          if (total > MOST_BYTES) return fail(new TooMuch(tr('This file is bigger than 1 GB when unpacked')))
          parts.push(data)
          if (!last) return
          try {
            checkPath(name)
            files.set(name, join(parts))
          } catch {
            // a name the game could not use either
          }
          done()
        }
      }),
    )
    entry.start()
  })
  reader.register(UnzipInflate)
  try {
    for (let at = 0; at < file.length; at += 1 << 20) reader.push(file.subarray(at, at + (1 << 20)), at + (1 << 20) >= file.length)
  } catch (e) {
    throw new Error(e instanceof TooMuch ? e.message : tr('This is not a zip file, or it is damaged'))
  }
  await Promise.all(open)
  if (!files.size) throw new Error(tr('This is not a zip file, or it is empty'))
  return files
}

export function join(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  if (parts.length === 1) return parts[0]!.slice()
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** Packs that lie in the files: the folders with a manifest.json that describes resources. The one closest to the top comes first. */
export function findPacks(files: Files): string[] {
  const found: string[] = []
  for (const [path, bytes] of files) {
    if (!/(^|\/)manifest\.json$/.test(path)) continue
    if (/"type"\s*:\s*"resources"/.test(new TextDecoder().decode(bytes))) found.push(path.slice(0, -'manifest.json'.length))
  }
  return found.sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
}

/** Takes one folder out of a bigger one. {@link root} is "" or ends with "/". */
export function subFiles(files: Files, root: string): Files {
  if (!root) return files
  return new Map([...files].filter(([p]) => p.startsWith(root)).map(([p, b]) => [p.slice(root.length), b]))
}

/** A .mcpack is a zip with manifest.json at the top. */
export const zipPack = (pack: Pack): Promise<Uint8Array<ArrayBuffer>> => zipFiles(pack.entries())
/** Hidden files stay out. */
export function zipFiles(files: Iterable<[string, Uint8Array]>): Promise<Uint8Array<ArrayBuffer>> {
  const all: AsyncZippable = {}
  for (const [path, bytes] of files) {
    if (path.split('/').some((p) => p.startsWith('.'))) continue
    all[path] = [bytes, { level: /\.(png|ogg|jpe?g|fsb)$/i.test(path) ? 0 : 9 }]
  }
  return new Promise((done, fail) => zip(all, { mtime: '1980-01-02' }, (error, data) => (error ? fail(error) : done(data as Uint8Array<ArrayBuffer>))))
}
