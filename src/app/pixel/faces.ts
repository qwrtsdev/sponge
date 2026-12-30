import { tr } from '../../core/i18n.ts'
import { contentRect, cut, parseHex, toHex, type Bitmap } from '../../core/pixel/image.ts'
import { textBitmap, type Lettering } from '../../core/pixel/letters.ts'
import { layoutText } from '../../core/ui/text.ts'

/** The letters of the text tool and of a rank tag: pixels, Noto Sans, or a font file of the person, which stays on the computer. */
export type Face = 'pixel' | 'noto' | 'own'

let ownName = ''
export const faces = (): [Face | 'file', string][] => [['pixel', tr('Minecraft, Makham')], ['noto', 'Noto Sans'], ...(ownName ? [['own', ownName] as [Face, string]] : []), ['file', tr('Font file…')]]
/** Who made the letters. */
export const makers = (face: Face): string => (face === 'pixel' ? tr('Letters by Idrees Hassan, Thai (Makham) by Salahuddin Benno') : face === 'noto' ? tr('Noto Sans by Google, Thai by Monotype and Cadson Demak, as in THLanguage Bedrock by MineGarp') : ownName)

/** Reads a font of the person. It is there until Sponge is closed. */
export async function openFace(file: File): Promise<void> {
  const font = await new FontFace('Own letters', await file.arrayBuffer()).load().catch(() => null)
  if (!font) throw new Error(tr('{0} is not a font', file.name))
  for (const f of document.fonts) if (f.family.includes('Own letters')) document.fonts.delete(f)
  document.fonts.add(font)
  ownName = file.name.replace(/\.\w+$/, '')
}
/** The font of a session before is gone. */
export const faceOf = (face: Face | undefined): Face => (face === 'noto' || (face === 'own' && ownName) ? face : 'pixel')
export const loadNoto = (): Promise<unknown> => Promise.all([document.fonts.load('20px "Noto Sans"', 'a'), document.fonts.load('20px "Form Thai"', 'ก'), document.fonts.load('bold 20px "Form Thai"', 'ก')])

/** A text in one of the faces. A capital is as high as in the letters of the game: seven pixels times {@link Lettering.scale}. */
export function writeText(face: Face, o: Lettering): ReturnType<typeof textBitmap> {
  if (face === 'pixel') return textBitmap(o)
  const none = { bitmap: null, missing: [], above: 0 }, high = 7 * o.scale, step = high * 2, pad = step, family = face === 'noto' ? '"Noto Sans", "Form Thai", sans-serif' : '"Own letters", sans-serif'
  const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
  pen.font = `100px ${family}`
  const size = (high * 100) / (pen.measureText('H').actualBoundingBoxAscent || 70)
  // letters of one color stay together, or marks would lose the letter that they stand on
  const lines = layoutText(`${o.bold ? '§l' : ''}${o.text}`, Infinity).map((l) => l.glyphs.reduce<{ text: string; ink: number; bold: boolean }[]>((runs, g) => {
    const ink = g.color ? parseHex(g.color)! : o.color, last = runs.at(-1)
    if (last && last.ink === ink && last.bold === g.bold) last.text += g.char
    else runs.push({ text: g.char, ink, bold: g.bold })
    return runs
  }, []))
  const fontOf = (bold: boolean): string => `${bold ? 'bold ' : ''}${size}px ${family}`
  const wide = Math.max(0, ...lines.map((runs) => runs.reduce((n, r) => ((pen.font = fontOf(r.bold)), n + pen.measureText(r.text).width), 0)))
  const w = Math.ceil(wide) + 2 * pad, h = lines.length * step + 2 * pad
  if (!wide || w > 4096 || h > 4096) return none
  pen.canvas.width = w
  pen.canvas.height = h
  for (const [d, dark] of o.shadow ? [[o.scale, true], [0, false]] as const : [[0, false]] as const) lines.forEach((runs, i) => {
    let x = pad
    for (const r of runs) {
      pen.font = fontOf(r.bold)
      pen.fillStyle = toHex(dark ? ((r.ink >>> 2) & 0x3f3f3f) | 0xff000000 : r.ink)
      pen.fillText(r.text, x + d, pad + i * step + high + d)
      x += pen.measureText(r.text).width
    }
  })
  const all: Bitmap = { width: w, height: h, px: new Uint32Array(pen.getImageData(0, 0, w, h).data.buffer) }, ink = contentRect(all)
  if (!ink) return none
  const top = Math.min(pad, ink.y)
  return { bitmap: cut(all, { x: ink.x, y: top, w: ink.w, h: ink.y + ink.h - top }), missing: [], above: pad - top }
}
