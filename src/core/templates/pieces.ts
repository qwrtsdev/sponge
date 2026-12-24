import { stringify, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { encodePng } from '../pixel/png.ts'
import type { Component } from '../ui/components.ts'
import { MENU_ART, pictureOf } from './menus.ts'

/**
 * Things to add with one click, each a complete structure that works in the game by itself. They have their own pictures and use as
 * little of the game's files as possible, so that they look the same in the preview and an update of the game cannot break them.
 */
export interface Piece {
  id: string
  group: keyof typeof GROUPS
  name: string
  help: string
  /** Further words to find it by. */
  words?: string
  /** {@link n} makes the names of its own definitions new, so that two of a kind do not share their content. */
  make: (n: number) => Component
}
export const GROUPS = { box: 'Boxes and lists', button: 'Buttons', choice: 'Switches and tabs', look: 'Pictures and colors', game: 'Drawn by the game' } as const

const NS = 'pieces', ART = 'textures/ui/menus/'

// ---- pictures: rows of colors, see menus.ts ----

const line = (c: string, n: number): string => c.repeat(n)
/** A switch: a frame, a track, and a knob on the left or right. */
const knob = (on: boolean): string => Array.from({ length: 10 }, (_, y) => {
  if (y === 0 || y === 9) return line('k', 20)
  const track = line(on ? 'Y' : 'l', 10), k = y === 1 ? line(on ? 'y' : 'g', 8) : y >= 7 ? line(on ? 'z' : 'h', 8) : line(on ? 'y' : 'g', 8)
  return `k${on ? track + k : k + track}k`
}).join(' ')
const TICK = ['........', '.......y', '......yy', 'y....yy.', 'yy..yy..', '.yyyy...', '..yy....', '........']
const STAR = '....y.... ....y.... ...yyy... yyyyyyyyy .yyyyyyy. ..yyyyy.. ..yyzyy.. .yyz.zyy. .yz...zy.'
const box = (on: boolean): string => [line('k', 10), ...TICK.map((r) => `k${on ? r.replaceAll('.', 'l') : line('l', 8)}k`), line('k', 10)].join(' ')
const PICTURES: Record<string, [string, number]> = { ...MENU_ART, switch_on: [knob(true), 0], switch_off: [knob(false), 0], check_on: [box(true), 0], check_off: [box(false), 0], star: [STAR, 0] }

const files = (...names: string[]): [string, Uint8Array][] => names.flatMap((name) => {
  const { bitmap, slices } = pictureOf(PICTURES[name]!), out: [string, Uint8Array][] = [[`${ART}${name}.png`, encodePng(bitmap)]]
  if (slices) out.push([`${ART}${name}.json`, new TextEncoder().encode(`${stringify({ nineslice_size: slices, base_size: [bitmap.width, bitmap.height] })}\n`)])
  return out
})

// ---- building blocks ----

const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const image = (name: string, more: JsonObject = {}): JsonObject => ({ type: 'image', texture: ART + name, ...more })
const label = (text: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text, color: [1, 1, 1], shadow: true, ...more })
const make = (name: string, base: string, body: JsonObject, parts: Record<string, Json> = {}, pictures: string[] = []): Component => ({ name, key: base ? `${name}@${base}` : name, body, parts: Object.keys(parts).length ? { [NS]: parts } : {}, files: files(...pictures) })

const PRESS: Json = [
  { from_button_id: 'button.menu_select', to_button_id: 'button.menu_select', mapping_type: 'pressed' },
  { from_button_id: 'button.menu_ok', to_button_id: 'button.menu_ok', mapping_type: 'focused' },
]
/** All eight looks of a toggle. The game shows nothing for one that is missing. */
const looks = (on: string, off: string, onHover = on, offHover = off): JsonObject => ({
  checked_control: on, checked_hover_control: onHover, checked_locked_control: on, checked_locked_hover_control: on,
  unchecked_control: off, unchecked_hover_control: offHover, unchecked_locked_control: off, unchecked_locked_hover_control: off,
})
const toggle = (name: string, more: JsonObject): JsonObject => ({ type: 'toggle', toggle_name: name, sound_name: 'random.click', button_mappings: PRESS, ...more })
const button = (face: JsonObject, pressed = 'button.form_button_click'): JsonObject => ({
  $pressed_button_name: pressed,
  controls: [{ default: image('button', { controls: [{ face }] }) }, { hover: image('button_hover', { controls: [{ face }] }) }, { pressed: image('button_pressed', { controls: [{ face: { ...face, offset: [0, 1] } }] }) }],
})
const BUTTON_ART = ['button', 'button_hover', 'button_pressed']

export const PIECES: Piece[] = [
  // boxes and lists
  { id: 'window', group: 'box', name: 'Window', help: 'Frame with a title, a close button and room for more', words: 'dialog frame title', make: (n) => make(`window${n}`, '', {
    type: 'panel', size: [200, 130], controls: [
      { back: image('window', { layer: 1 }) }, { bar: image('bar', { size: ['100% - 8px', 19], ...place('top_middle', 0, 4), layer: 2 }) }, { title: label('Title', { layer: 3, ...place('top_left', 11, 9) }) },
      { 'close@common.close_button': { $close_button_offset: [-3, 3], layer: 6 } }, { content: { type: 'panel', size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3 } },
    ],
  }, {}, ['window', 'bar']) },
  { id: 'scroll', group: 'box', name: 'Scroll area', help: 'What does not fit can be scrolled', words: 'list', make: (n) => make(`scroll${n}`, 'common.scrolling_panel', {
    size: [120, 70], $show_background: false, $scrolling_content: `${NS}.scroll${n}_content`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 8px', '100%'],
  }, { [`scroll${n}_content`]: { type: 'stack_panel', size: ['100%', '100%c'], ...place('top_left'), controls: [1, 2, 3, 4, 5, 6].map((i) => ({ [`entry${i}`]: { type: 'panel', size: ['100%', 16], controls: [{ text: label(`Line ${i}`, place('left_middle', 4)) }] } })) } }) },
  { id: 'grid', group: 'box', name: 'Cells', help: 'The same thing in rows and columns', words: 'grid table slots', make: (n) => make(`grid${n}`, '', {
    type: 'grid', size: [96, 64], grid_dimensions: [3, 2], grid_item_template: `${NS}.grid${n}_cell`,
  }, { [`grid${n}_cell`]: { type: 'panel', size: [32, 32], controls: [{ back: image('slot', { size: [30, 30] }) }] } }, ['slot']) },
  { id: 'frame', group: 'box', name: 'Frame', help: 'Dark box behind other things', words: 'background slot panel', make: (n) => make(`frame${n}`, '', image('slot', { size: [100, 50] }), {}, ['slot']) },
  { id: 'line', group: 'box', name: 'Line', help: 'Separates what is above and below', words: 'divider separator', make: (n) => make(`line${n}`, '', { type: 'image', texture: 'textures/ui/White', color: [0.55, 0.52, 0.42], size: ['100% - 8px', 1], keep_ratio: false }) },
  // buttons
  { id: 'text_button', group: 'button', name: 'Text button', help: 'Changes under the mouse and when pressed', words: 'press click', make: (n) => make(`button${n}`, 'common.button', { size: [90, 26], ...button(label('Button', { layer: 1 })) }, {}, BUTTON_ART) },
  { id: 'picture_button', group: 'button', name: 'Picture button', help: 'With a picture instead of a text', words: 'icon press click', make: (n) => make(`button${n}`, 'common.button', { size: [26, 26], ...button({ type: 'image', texture: `${ART}star`, size: [18, 18], layer: 1 }) }, {}, [...BUTTON_ART, 'star']) },
  { id: 'close', group: 'button', name: 'Close button', help: 'Closes the menu', words: 'exit x', make: () => make('close', 'common.close_button', {}) },
  // switches and tabs
  { id: 'switch', group: 'choice', name: 'Switch', help: 'On or off. The server does not hear about it', words: 'toggle on off', make: (n) => make(`switch${n}`, '', toggle(`switch${n}`, { size: [20, 10], ...looks('on', 'off'), controls: [{ on: image('switch_on') }, { off: image('switch_off') }] }), {}, ['switch_on', 'switch_off']) },
  { id: 'check', group: 'choice', name: 'Checkbox', help: 'A tick with a text. The server does not hear about it', words: 'toggle tick', make: (n) => {
    const row = (art: string, color: number[]): JsonObject => ({ type: 'panel', controls: [{ box: image(art, { size: [10, 10], ...place('left_middle') }) }, { text: label('Text', { color, ...place('left_middle', 14) }) }] })
    return make(`check${n}`, '', toggle(`check${n}`, { size: [80, 12], ...looks('on', 'off', 'on', 'off_hover'), controls: [{ on: row('check_on', [1, 1, 1]) }, { off: row('check_off', [0.8, 0.78, 0.72]) }, { off_hover: row('check_off', [1, 1, 1]) }] }), {}, ['check_on', 'check_off'])
  } },
  { id: 'tabs', group: 'choice', name: 'Tabs', help: 'Pages that change without the server', words: 'pages toggle', make: (n) => {
    const face = (art: string, color: number[]): JsonObject => image(art, { controls: [{ text: label('$text', { color, layer: 1 }) }] })
    const tab = (i: number, text: string): JsonObject => ({ [`tabs${n}_${i}@${NS}.tab`]: { $group: `tabs${n}`, $index: i, $text: text } })
    const page = (i: number, text: string): JsonObject => ({ [`page${i}`]: { type: 'panel', bindings: [{ binding_type: 'view', source_control_name: `tabs${n}_${i}`, source_property_name: '#toggle_state', target_property_name: '#visible' }], controls: [{ text: label(text) }] } })
    return make(`tabs${n}`, '', { type: 'panel', size: [180, 90], controls: [
      { bar: { type: 'stack_panel', orientation: 'horizontal', size: ['100%', 22], ...place('top_left'), layer: 2, controls: [tab(0, 'First'), tab(1, 'Second')] } },
      { pages: image('slot', { size: ['100%', '100% - 22px'], ...place('bottom_left'), controls: [page(0, 'First page'), page(1, 'Second page')] }) },
    ] }, { tab: toggle('$group', { size: ['50%', '100%'], radio_toggle_group: true, toggle_group_forced_index: '$index', toggle_group_default_selected: 0, ...looks('on', 'off', 'on', 'over'), controls: [{ on: face('bar', [1, 1, 1]) }, { off: face('button', [0.8, 0.78, 0.72]) }, { over: face('button_hover', [1, 1, 1]) }] }) }, ['slot', 'bar', 'button', 'button_hover'])
  } },
  // pictures and colors
  { id: 'progress', group: 'look', name: 'Progress bar', help: 'clip ratio is the part that is still empty', words: 'loading level health', make: (n) => make(`progress${n}`, '', image('slot', { size: [120, 10], controls: [
    { fill: { type: 'image', texture: 'textures/ui/White', color: [0.88, 0.75, 0.3], size: ['100% - 4px', '100% - 4px'], keep_ratio: false, layer: 1, clip_direction: 'left', clip_ratio: 0.3 } },
  ] }), {}, ['slot']) },
  { id: 'gradient', group: 'look', name: 'Gradient', help: 'From one color to another, also see-through', words: 'fade shade', make: (n) => make(`gradient${n}`, '', { type: 'custom', renderer: 'gradient_renderer', size: [120, 50], color1: [0, 0, 0, 0], color2: [0, 0, 0, 0.85], gradient_direction: 'vertical' }) },
  // drawn by the game
  { id: 'item', group: 'game', name: 'Item', help: 'An item or block as in the inventory', words: 'icon sword block', make: (n) => make(`item${n}`, '', { type: 'custom', renderer: 'inventory_item_renderer', size: [16, 16], layer: 5, property_bag: { '#item_name': 'minecraft:diamond_sword', '#item_id_aux': 0 } }) },
  { id: 'player', group: 'game', name: 'Player', help: 'The model of whoever looks at the menu', words: 'skin model', make: (n) => make(`player${n}`, '', { type: 'custom', renderer: 'live_player_renderer', size: [40, 70], layer: 5, property_bag: { '#look_at_cursor': true } }) },
]

/** The first number that no piece of the pack uses yet. */
export function freeNumber(pack: Pack): number {
  const all = pack.paths().filter((p) => /^ui\/.*\.json$/.test(p)).map((p) => pack.text(p)!).join('\n'), used = new Set([...all.matchAll(/"(?:window|scroll|grid|frame|line|button|switch|check|tabs|progress|gradient|item|player)(\d+)/g)].map((m) => Number(m[1])))
  let n = 1
  while (used.has(n)) n++
  return n
}
