import { stringify } from '../json.ts'
import { createBitmap, parseHex } from '../pixel/image.ts'
import { encodePng } from '../pixel/png.ts'
import { Pack } from './pack.ts'

const text = (s: string) => new TextEncoder().encode(s)

/** Our sponge, 16 x 16. Also the icon of new packs. */
const SPONGE = [
  'ooooooooooooooo.',
  'oyyyyyyyyyyyyyod',
  'oyyhyyyyyhhyyyod',
  'oyyyyddyyyyyyyod',
  'oyhyyddyyyyddyod',
  'oyyyyyyyyyyddyod',
  'oyyyyyyyhyyyyyod',
  'oyddyyyyyyyyyyod',
  'oyddyyyddyyyhyod',
  'oyyyyyyddyyyyyod',
  'oyyhyyyyyyyyyyod',
  'oyyyyyyyyyyddyod',
  'oyyyydyyhyyddyod',
  'oyyyyyyyyyyyyyod',
  'oooooooooooooood',
  '.ddddddddddddddd',
]
const COLORS: Record<string, string> = { o: 'a3872b', y: 'd9c24a', h: 'f0e07c', d: '6f5a1c' }

export function spongeIcon(scale = 4): Uint8Array<ArrayBuffer> {
  const n = 16 * scale, b = createBitmap(n, n)
  for (let i = 0; i < n * n; i++) {
    const c = SPONGE[Math.floor(i / n / scale)]![Math.floor((i % n) / scale)]!
    b.px[i] = COLORS[c] ? parseHex(COLORS[c])! : 0
  }
  return encodePng(b)
}

export function createPack(name: string, description: string, uuid: () => string = () => crypto.randomUUID()): Pack {
  const manifest = {
    format_version: 2,
    header: { name, description, uuid: uuid(), version: [1, 0, 0], min_engine_version: [1, 21, 0] },
    modules: [{ type: 'resources', uuid: uuid(), version: [1, 0, 0] }],
  }
  return new Pack([
    ['manifest.json', text(stringify(manifest) + '\n')],
    ['pack_icon.png', spongeIcon()],
  ])
}
