import { tr } from '../../i18n/tr.ts'
import { alpha, createBitmap, fromHsv, parseHex, rgba, toHex, toHsv, type Bitmap } from './image.ts'

export interface Palette {
  name: string
  colors: number[]
}

/** The colors of the "§" codes in Minecraft's chat, in the order 0–9, a–g. */
export const CHAT_COLORS = '000000 0000aa 00aa00 00aaaa aa0000 aa00aa ffaa00 aaaaaa 555555 5555ff 55ff55 55ffff ff5555 ff55ff ffff55 ffffff ddd605'
/** Dyes of wool, as the game writes them on maps. */
const DYES = 'f9fffe f9801d c74ebd 3ab3da fed83d 80c71f f38baa 474f52 9d9d97 169c9c 8932b8 3c44aa 835432 5e7c16 b02e26 1d1d21'

const list = (name: string, colors: string): Palette => ({ name, colors: colors.split(' ').map((c) => parseHex(c)!) })

export const PALETTES: Palette[] = [
  // Our own: ramps from dark to light whose hue moves a little, which looks better than only adding white.
  list(
    'Sponge 32',
    '17141f 2b2737 474255 6b6679 9691a1 c4c0c9 eceae8 ffffff 3a2417 6b4020 a3672b d69a3a f2cb4e fdf0a0 5b1a2b 9e2a35 d94a3d f58a5b fcc79a 1c3a34 2c6b45 5aa54a a8d65c 1b2a55 2a4f9a 3f8fd6 7fd0ef 3c1f55 743a94 b862b8 ee9ec4 0f6b72',
  ),
  list('Chat colors', CHAT_COLORS),
  list('Dyes', DYES),
  list('Grays', '000000 242424 494949 6d6d6d 929292 b6b6b6 dbdbdb ffffff'),
]

/** Reads .hex (Lospec), .gpl (GIMP, Aseprite) and .pal (JASC). Throws if there is no color in it. */
export function readPalette(name: string, text: string): Palette {
  const colors: number[] = []
  let title = name.replace(/\.\w+$/, '')
  for (const raw of text.split(/\r?\n/)) {
    const row = raw.trim()
    const named = /^Name:\s*(.+)$/i.exec(row)
    if (named) title = named[1]!
    const rgb = /^(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:\s|,|$)/.exec(row)
    if (rgb && rgb.slice(1, 4).every((n) => Number(n) < 256)) colors.push(rgba(Number(rgb[1]), Number(rgb[2]), Number(rgb[3])))
    else if (/^[#;]?\s*[0-9a-f]{6}([0-9a-f]{2})?$/i.test(row)) {
      const c = parseHex(row.replace(/^[#;]?\s*/, ''))
      if (c !== null) colors.push(c)
    }
  }
  if (!colors.length) throw new Error(tr('There are no colors in {0}', name))
  return { name: title, colors: [...new Set(colors)] }
}

export const writeHex = (p: Palette): string => p.colors.map((c) => toHex(c).slice(1, 7)).join('\n') + '\n'

/** All colors of a picture, the most used first. */
export function colorsOf(b: Bitmap, most = 256): number[] {
  const count = new Map<number, number>()
  for (const c of b.px) if (alpha(c)) count.set(c, (count.get(c) ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, most).map(([c]) => c)
}

/**
 * Darker and lighter steps of a color, the color itself in the middle. Dark steps turn a little to blue and light ones to yellow, which
 * looks livelier than only changing the brightness.
 */
export function shades(color: number, steps = 4): number[] {
  const [h, s, v] = toHsv(color), near = (to: number, part: number) => h + ((((to - h + 540) % 360) - 180) * part)
  const at = (n: number): number => {
    if (!n) return color
    const part = Math.abs(n) / steps
    return n < 0 ? fromHsv(near(250, s && part * 0.16), s && Math.min(1, s + part * 0.18), v * (1 - part * 0.78), alpha(color)) : fromHsv(near(60, s && part * 0.16), s * (1 - part * 0.72), v + (1 - v) * part * 0.92, alpha(color))
  }
  return Array.from({ length: steps * 2 + 1 }, (_, i) => at(i - steps))
}

/** Changes all colors of one family, such as every gold of a picture to diamond. Their shading stays: dark ones stay dark. */
export function recolor(b: Bitmap, from: number, to: number, reach: number): Bitmap {
  const [h1, s1, v1] = toHsv(from), [h2, s2, v2] = toHsv(to), ready = new Map<number, number>()
  const change = (c: number): number => {
    const [h, s, v] = toHsv(c), away = ((h - h1 + 540) % 360) - 180
    // grays have no hue, so they are only a family of their own
    if (s1 < 0.08 ? s >= 0.08 + reach / 600 : s < 0.08 || Math.abs(away) > reach) return c
    return fromHsv(h2 + (s1 < 0.08 ? 0 : away * 0.5), Math.max(0, Math.min(1, s1 < 0.08 ? s2 : (s / s1) * s2)), v <= v1 ? (v1 ? (v / v1) * v2 : v2) : v2 + ((v - v1) / (1 - v1)) * (1 - v2), alpha(c))
  }
  return createBitmap(b.width, b.height, b.px.map((c) => {
    if (!alpha(c)) return c
    let n = ready.get(c)
    if (n === undefined) ready.set(c, (n = change(c)))
    return n
  }))
}
