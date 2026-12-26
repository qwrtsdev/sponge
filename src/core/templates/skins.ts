import type { Json, JsonObject } from '../json.ts'
import { place } from './blocks.ts'

/**
 * How menus and pieces look. "sponge" has pictures of its own, which go into the pack. "minecraft" is the normal look of the game to
 * the pixel: measured in the game's own form, and made from the game's pictures by their name. Every player has those, so nothing
 * of Mojang's is copied into a pack or into this editor.
 */
export type SkinId = 'sponge' | 'minecraft'
export interface Skin {
  id: SkinId
  /** Frame, title bar and title of a window; {@link title} is what the label needs to show the text. */
  window: (title: JsonObject) => JsonObject[]
  /** The close button in a window. */
  close: JsonObject
  /** A dark box in the window. */
  box: (more?: JsonObject) => JsonObject
  /** One field of a grid. */
  cell: { size: number; field: JsonObject }
  /** The three looks of a button. {@link face} gets the color of its text. */
  press: (face: (ink: Json) => JsonObject) => JsonObject[]
  /** The four looks of a tab: on, off, and both under the mouse. */
  tab: (face: (ink: Json) => JsonObject) => JsonObject[]
  /** Text on a button and on the window. */
  onButton: JsonObject
  onWindow: JsonObject
  toggle: { size: [number, number]; on: JsonObject; off: JsonObject; onHover: JsonObject; offHover: JsonObject }
  tick: { size: [number, number]; on: JsonObject; off: JsonObject; onHover: JsonObject; offHover: JsonObject; ink: Json; quiet: Json }
  /** {@link full} says how it is cut: without that, the game cuts only between whole pixels of the picture, and these are tiny. */
  bar: { size: [number, number]; empty: JsonObject; full: JsonObject }
  line: JsonObject
  star: JsonObject
  coin: JsonObject
  /** Points down. */
  arrow: JsonObject
  /** Width and height of the pack's own logo, see skinOf in art.ts. */
  logo?: [number, number]
  /** The question with two buttons: its size and frame, the text that scrolls, and where the two answers are. */
  ask: { size: [number, number]; frame: (title: JsonObject) => JsonObject[]; scroll: JsonObject; column: JsonObject; text: JsonObject; answers: [JsonObject, JsonObject] }
}

export const ART = 'textures/ui/menus/'

/** As big as it fits into a box, without another shape. */
const fit = ([w, h]: [number, number], most: [number, number]): [number, number] => { const k = Math.min(most[0] / w, most[1] / h); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))] }
/** The logo of the pack where a big picture is wanted, or our star while there is none. "$brand" says how big it may be, so that a logo which is chosen later finds these places, see setLogo in art.ts. */
export const brand = (skin: Skin, most: [number, number], star: number): JsonObject => {
  const small = skin.id === 'sponge' ? star : Math.floor(star / 16) * 16
  return { ...(skin.logo ? { type: 'image', texture: `${ART}logo`, size: fit(skin.logo, most) } : { ...skin.star, size: [small, small] }), $brand: [...most, skin.star.texture!, small] }
}
/** The same place with another logo, or with the star again. */
export function rebrand(old: JsonObject, logo: [number, number] | null): JsonObject {
  const [w, h, star, small] = old.$brand as [number, number, string, number]
  return { ...old, texture: logo ? `${ART}logo` : star, size: logo ? fit(logo, [w, h]) : [small, small] }
}
/** Puts a logo at the right end of a title bar, and leaves room for it beside the title. */
export function logoAt(window: JsonObject[], logo: [number, number] | null): JsonObject[] {
  if (!logo) return window
  const [w, h] = fit(logo, [70, 15])
  return window.flatMap((c): JsonObject[] => ('title' in c ? [{ title: { ...(c.title as JsonObject), max_size: [`100% - ${46 + w}px`, (c.title as { max_size: number[] }).max_size[1]!] } }, { logo: { type: 'image', texture: `${ART}logo`, size: [w, h], ...place('top_right', -24, 5 + Math.floor((15 - h) / 2)), layer: 3 } }] : [c]))
}
const own = (name: string, more: JsonObject = {}): JsonObject => ({ type: 'image', texture: ART + name, ...more })
const game = (name: string, more: JsonObject = {}): JsonObject => ({ type: 'image', texture: `textures/ui/${name}`, ...more })
const list = (...all: JsonObject[]): JsonObject[] => all
const WHITE = [1, 1, 1], LIGHT = [0.8, 0.78, 0.72]

const spongeWindow = (title: JsonObject): JsonObject[] => list({ back: own('window', { layer: 1 }) }, { bar: own('bar', { size: ['100% - 8px', 19], ...place('top_middle', 0, 4), layer: 2 }) }, { title: { type: 'label', ...title, max_size: ['100% - 40px', 10], color: WHITE, shadow: true, layer: 3, ...place('top_left', 11, 9) } })

const sponge: Skin = {
  id: 'sponge',
  window: spongeWindow,
  // the light one of the game asks a value whether it is there, which a form does not have
  close: { 'close@common.light_close_button': { $close_button_offset: [-3, 3], $close_button_visible_binding_type: 'none', layer: 6 } },
  box: (more) => own('slot', more),
  cell: { size: 32, field: own('slot', { size: [30, 30] }) },
  press: (face) => list({ default: own('button', { controls: [face(WHITE)] }) }, { hover: own('button_hover', { controls: [face(WHITE)] }) }, { pressed: own('button_pressed', { controls: [moved(face(WHITE))] }) }),
  tab: (face) => list({ on: own('bar', { controls: [face(WHITE)] }) }, { off: own('button', { controls: [face(LIGHT)] }) }, { on_over: own('bar', { controls: [face(WHITE)] }) }, { off_over: own('button_hover', { controls: [face(WHITE)] }) }),
  onButton: { shadow: true },
  onWindow: { color: [0.86, 0.85, 0.8] },
  toggle: { size: [20, 10], on: own('switch_on'), off: own('switch_off'), onHover: own('switch_on'), offHover: own('switch_off') },
  tick: { size: [10, 10], on: own('check_on'), off: own('check_off'), onHover: own('check_on'), offHover: own('check_off'), ink: WHITE, quiet: LIGHT },
  bar: { size: [120, 10], empty: own('slot'), full: { type: 'image', texture: `${ART}fill`, size: ['100% - 4px', '100% - 4px'], keep_ratio: false, clip_pixelperfect: false } },
  line: { type: 'image', texture: `${ART}line`, size: ['100% - 8px', 1], keep_ratio: false },
  star: own('star', { size: [18, 18] }),
  coin: own('coin', { size: [10, 10] }),
  arrow: own('arrow', { size: [12, 12] }),
  ask: {
    size: [230, 120],
    frame: spongeWindow,
    scroll: { size: ['100% - 16px', '100% - 70px'], ...place('top_middle', 0, 30), $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 4px', '100%'] },
    column: {},
    text: { color: [0.86, 0.85, 0.8], text_alignment: 'center' },
    answers: [{ size: [100, 26], ...place('bottom_left', 12, -11) }, { size: [100, 26], ...place('bottom_right', -12, -11) }],
  },
}

/** The text sinks by one pixel with a pressed button. */
function moved(face: JsonObject): JsonObject {
  return Object.fromEntries(Object.entries(face).map(([k, v]) => [k, { ...(v as JsonObject), offset: [0, 1] }]))
}

/** A button of the game: a face one pixel smaller than its border, which is dark and turns white under the mouse. */
const block = (picture: string, border: Json, inside: JsonObject): JsonObject => ({ type: 'panel', controls: list({ back: game(picture, { size: ['100% - 2px', '100% - 2px'] }) }, { border: game('focus_border_white', { color: border, layer: 1 }) }, ...[inside].map((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, { ...(v as JsonObject), layer: 2 }])))) })
const EDGE = [0.075, 0.075, 0.075], GRAY = [0.3, 0.3, 0.3], DARK = [0.1216, 0.1216, 0.1216]

const minecraft: Skin = {
  id: 'minecraft',
  window: (title) => list({ inside: game('control', { size: ['100% - 8px', '100% - 8px'], alpha: 0.8, layer: 1 }) }, { back: game('dialog_background_hollow_3', { layer: 2 }) }, { title: { type: 'label', ...title, max_size: ['100% - 40px', 10], color: GRAY, layer: 3, ...place('top_middle', 0, 9) } }),
  close: { 'close@common.close_button': { layer: 6 } },
  box: (more) => game('control', { alpha: 0.8, ...more }),
  cell: { size: 18, field: game('cell_image') },
  press: (face) => list({ default: block('button_borderless_light', EDGE, face(GRAY)) }, { hover: block('button_borderless_lighthover', WHITE, face(WHITE)) }, { pressed: block('button_borderless_lightpressed', WHITE, moved(face(WHITE))) }),
  tab: (face) => list({ on: block('button_borderless_lightpressednohover', EDGE, face(DARK)) }, { off: block('button_borderless_light', EDGE, face(GRAY)) }, { on_over: block('button_borderless_lightpressed', WHITE, face(WHITE)) }, { off_over: block('button_borderless_lighthover', WHITE, face(WHITE)) }),
  onButton: {},
  onWindow: { color: WHITE },
  toggle: { size: [30, 16], on: game('toggle_on'), off: game('toggle_off'), onHover: game('toggle_on_hover'), offHover: game('toggle_off_hover') },
  tick: { size: [10, 10], on: game('checkbox_check'), off: game('checkbox_space'), onHover: game('checkbox_checkHover'), offHover: game('checkbox_spaceHover'), ink: WHITE, quiet: WHITE },
  bar: { size: [120, 5], empty: game('experiencebarempty'), full: game('experiencebarfull', { size: ['100%', '100%'], clip_pixelperfect: false }) },
  line: game('divider', { size: ['100% - 8px', 1] }),
  star: game('filledStar', { size: [16, 16] }),
  coin: { type: 'image', texture: 'textures/items/gold_nugget', size: [16, 16] },
  arrow: own('arrow', { size: [12, 12] }),
  // the numbers of popup_dialog.modal_dialog_popup
  ask: {
    size: [214, 175],
    frame: (title) => list({ inside: game('control', { size: ['100% - 8px', '100% - 8px'], layer: 1 }) }, { back: game('dialog_background_hollow_1', { layer: 2 }) }, { title: { type: 'label', ...title, max_size: ['90%', 10], color: GRAY, layer: 3, ...place('top_left', 9, 9) } }),
    scroll: { size: ['100% - 16px', '100% - 96px'], ...place('top_middle', 0, 23), $scroll_size: [5, '100% - 4px'], $scrolling_pane_size: ['100% - 1px', '100% - 3px'], $scrolling_pane_offset: [2, 0] },
    column: { offset: [2, 0] },
    text: { color: WHITE, font_type: 'smooth' },
    answers: [{ size: ['100% - 14px', 31], ...place('bottom_middle', 0, -40) }, { size: ['100% - 14px', 31], ...place('bottom_middle', 0, -7) }],
  },
}

export const SKINS: Record<SkinId, Skin> = { sponge, minecraft }
