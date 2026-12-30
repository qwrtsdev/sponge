import { set, type Json, type JsonObject } from '../../core/json.ts'
import type { PixelDoc } from '../../core/pixel/doc.ts'
import { newUiFile } from '../files/Files.tsx'
import { ws } from '../workspace.ts'

/** Where the animated pictures of a pack are described. */
export const FLIPBOOKS = 'ui/animations.json'

/** Describes the frames of a picture for menus, so that it plays there and does not show all of them below each other. Gives what an element is based on. */
export function flipbook(path: string, doc: PixelDoc): string {
  const name = path.split('/').pop()!.replace(/\.\w+$/, '').replace(/\W+/g, '_') || 'picture', c = doc.cells!, pack = ws.pack!
  ws.flush(path)
  const anim: JsonObject = { anim_type: 'flip_book', initial_uv: [0, 0], frame_count: doc.cellCount, frame_step: c.h, fps: c.fps ?? 8, orientation: 'vertical' }
  const image: JsonObject = { type: 'image', texture: path.replace(/\.\w+$/, ''), uv: `@animations.${name}_frames`, uv_size: [c.w, c.h], size: [c.w, c.h] }
  pack.together('Animation for the UI', () => {
    if (!pack.has(FLIPBOOKS)) newUiFile(FLIPBOOKS, { namespace: 'animations' })
    pack.editText(FLIPBOOKS, 'Animation for the UI', set(set(pack.text(FLIPBOOKS)!, [`${name}_frames`], anim), [name], image as Json))
  })
  return `animations.${name}`
}
