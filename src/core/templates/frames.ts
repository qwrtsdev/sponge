import type { Json, JsonObject } from '../json.ts'
import { stringify } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { encodePng } from '../pixel/png.ts'
import type { Component } from '../ui/components.ts'
import { pictureOf, type MenuTheme } from './art.ts'

/** Boxes and buttons of one's own, drawn from a few settings instead of by hand. They are ordinary pictures afterwards. */
export const FRAME_KINDS = ['button', 'window', 'bar', 'slot'] as const
export type FrameKind = (typeof FRAME_KINDS)[number]
export type FrameLook = Pick<MenuTheme, 'end' | 'corners'> & { color: string; edge: string }

/** Which pictures belong to it: a button has three states. */
const STATES: Record<FrameKind, string[]> = { button: ['button', 'button_hover', 'button_pressed'], window: ['window'], bar: ['bar'], slot: ['slot'] }
/** The edge under the mouse has the second color, and only a bar can run from one color to another. */
const themeFor = (kind: FrameKind, l: FrameLook): MenuTheme => ({ main: kind === 'bar' ? l.color : l.edge, end: kind === 'bar' ? l.end : null, panel: l.color, button: l.color, corners: l.corners })
export const framePictures = (kind: FrameKind, look: FrameLook) => STATES[kind].map((n) => pictureOf(n, themeFor(kind, look)))

const nameIn = (pack: Pack, wanted: string): string => { const base = wanted.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'frame'; for (let n = 1; ; n++) { const name = `textures/ui/my/${base}${n > 1 ? n : ''}`; if (!pack.texturePath(name)) return name } }

/** The pictures with their borders, and an element that shows them: an image, or a button that the server hears. */
export function frameComponent(pack: Pack, kind: FrameKind, look: FrameLook, wanted: string): Component {
  const path = nameIn(pack, wanted), ends = kind === 'button' ? ['', '_hover', '_pressed'] : ['']
  const files = framePictures(kind, look).flatMap(({ bitmap, slices }, i): [string, Uint8Array][] => [[`${path}${ends[i]}.png`, encodePng(bitmap)], [`${path}${ends[i]}.json`, new TextEncoder().encode(`${stringify({ nineslice_size: slices as Json, base_size: [bitmap.width, bitmap.height] })}\n`)]])
  const image = (end = ''): JsonObject => ({ type: 'image', texture: path + end }), words: JsonObject = { type: 'label', text: 'Text', color: [1, 1, 1], shadow: true, layer: 1 }, name = path.split('/').pop()!
  return kind === 'button'
    ? { name, key: `${name}@common.button`, body: { size: [90, 26], $pressed_button_name: 'button.form_button_click', controls: [{ default: { ...image(), controls: [{ words }] } }, { hover: { ...image('_hover'), controls: [{ words }] } }, { pressed: { ...image('_pressed'), controls: [{ words: { ...words, offset: [0, 1] } }] } }] }, parts: {}, files }
    : { name, key: name, body: { ...image(), size: kind === 'bar' ? [120, 18] : [110, 60] }, parts: {}, files }
}
