import { parse, type Json, type JsonObject } from '../core/json.ts'
import type { Pack } from '../core/pack/pack.ts'
import { bytesOf, type Bitmap } from '../core/pixel/image.ts'
import { gameSheet } from '../core/ui/data/gameGlyphs.ts'
import { standIn, unknownPicture } from '../core/ui/data/pictures.ts'
import { isObject } from '../core/ui/library.ts'
import { newSurface, sliceOf, STEVE, type Texture } from '../core/ui/paint.ts'
import { plainSkin } from '../core/ui/skin.ts'

/** Turns pixels into something the preview can draw. {@link sidecar} is the JSON file beside the picture. */
export function textureOf(b: Bitmap, sidecar: string | undefined): Texture {
  const image = newSurface(b.width, b.height), side = sidecar ? (parse(sidecar).value as Json) : null, s: JsonObject = isObject(side ?? undefined) ? (side as JsonObject) : {}
  ;(image.getContext('2d') as OffscreenCanvasRenderingContext2D).putImageData(new ImageData(bytesOf(b) as Uint8ClampedArray<ArrayBuffer>, b.width, b.height), 0, 0)
  const base = Array.isArray(s.base_size) ? ([Number(s.base_size[0]) || b.width, Number(s.base_size[1]) || b.height] as const) : ([b.width, b.height] as const)
  return { image, width: b.width, height: b.height, slices: sliceOf(s.nineslice_size), base }
}

/** A picture of the game while its files are not loaded: our own drawing of it, or a quiet question mark. Null: surely wrong. */
export function placeholder(name: string): Texture | null {
  const glyphs = /^font\/glyph_(E[01])$/.exec(name), sheet = glyphs && gameSheet(parseInt(glyphs[1]!, 16))
  if (sheet) return textureOf(sheet, undefined)
  if (name === STEVE) return textureOf(plainSkin(), undefined)
  const s = standIn(name)
  if (s) return { ...textureOf(s.bitmap, undefined), slices: sliceOf(s.slices) }
  return /^textures\/(ui|items|blocks|gui|misc|entity|map|particle)\//.test(name) ? textureOf(unknownPicture(), undefined) : null
}

export function findTexture(pack: Pack, name: string): Texture | null {
  const path = pack.texturePath(name), bitmap = path && pack.bitmap(path)
  return bitmap ? textureOf(bitmap, pack.text(path.replace(/\.\w+$/, '.json'))) : placeholder(name)
}
