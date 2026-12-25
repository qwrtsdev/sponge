import { stringify, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { encodePng } from '../pixel/png.ts'
import type { Component } from '../ui/components.ts'
import { MENU_ART, pictureOf, SWITCH_ART } from './menus.ts'
import { ART, type Skin } from './skins.ts'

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
  make: (n: number, skin: Skin) => Component
}
export const GROUPS = { box: 'Boxes and lists', button: 'Buttons', choice: 'Switches and tabs', look: 'Pictures and colors', game: 'Drawn by the game' } as const

const NS = 'pieces'

// ---- pictures: rows of colors, see menus.ts ----

const line = (c: string, n: number): string => c.repeat(n)
/** A switch: a frame, a track, and a knob on the left or right. */
const TICK = ['........', '.......y', '......yy', 'y....yy.', 'yy..yy..', '.yyyy...', '..yy....', '........']
const STAR = '....y.... ....y.... ...yyy... yyyyyyyyy .yyyyyyy. ..yyyyy.. ..yyzyy.. .yyz.zyy. .yz...zy.'
const box = (on: boolean): string => [line('k', 10), ...TICK.map((r) => `k${on ? r.replaceAll('.', 'l') : line('l', 8)}k`), line('k', 10)].join(' ')
const COIN = '..kkkkkk.. .kyyyyyyk. kyyyyyyyYk kyyYYYyyYk kyyYyyyyYk kyyYyyyyYk kyyYYYyyYk kyyyyyyyYk .kYYYYYYk. ..kkkkkk..'
const PICTURES: Record<string, [string, number]> = { ...MENU_ART, ...SWITCH_ART, check_on: [box(true), 0], check_off: [box(false), 0], star: [STAR, 0], coin: [COIN, 0] }

/** The pictures of ours that something uses, with the files beside them. */
export function filesFor(v: Json): [string, Uint8Array][] {
  const names = new Set([...JSON.stringify(v).matchAll(/"textures\/ui\/menus\/(\w+)"/g)].map((m) => m[1]!))
  return [...names].flatMap((name) => {
    const { bitmap, slices } = pictureOf(PICTURES[name]!), out: [string, Uint8Array][] = [[`${ART}${name}.png`, encodePng(bitmap)]]
    if (slices) out.push([`${ART}${name}.json`, new TextEncoder().encode(`${stringify({ nineslice_size: slices, base_size: [bitmap.width, bitmap.height] })}\n`)])
    return out
  })
}

// ---- building blocks ----

const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const label = (text: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text, color: [1, 1, 1], shadow: true, ...more })
const make = (name: string, base: string, body: JsonObject, parts: Record<string, Json> = {}): Component => ({ name, key: base ? `${name}@${base}` : name, body, parts: Object.keys(parts).length ? { [NS]: parts } : {}, files: filesFor([body, parts]) })

const PRESS: Json = [
  { from_button_id: 'button.menu_select', to_button_id: 'button.menu_select', mapping_type: 'pressed' },
  { from_button_id: 'button.menu_ok', to_button_id: 'button.menu_ok', mapping_type: 'focused' },
]
/** All eight looks of a toggle. The game shows nothing for one that is missing. */
const LOOKS: JsonObject = {
  checked_control: 'on', checked_hover_control: 'on_over', checked_locked_control: 'on', checked_locked_hover_control: 'on',
  unchecked_control: 'off', unchecked_hover_control: 'off_over', unchecked_locked_control: 'off', unchecked_locked_hover_control: 'off',
}
const toggle = (name: string, more: JsonObject): JsonObject => ({ type: 'toggle', toggle_name: name, sound_name: 'random.click', button_mappings: PRESS, ...LOOKS, ...more })
const words = (text: string, ink: Json, skin: Skin): JsonObject => ({ type: 'label', text, color: ink, ...skin.onButton, layer: 1 })
const button = (n: number, size: Json, controls: JsonObject[]): Component => make(`button${n}`, 'common.button', { size, $pressed_button_name: 'button.form_button_click', controls })

export const PIECES: Piece[] = [
  // boxes and lists
  { id: 'window', group: 'box', name: 'Window', help: 'Frame with a title, a close button and room for more', words: 'dialog frame title', make: (n, skin) => make(`window${n}`, '', {
    type: 'panel', size: [200, 130], controls: [...skin.window({ text: 'Title' }), skin.close, { content: { type: 'panel', size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3 } }],
  }) },
  // two switches of which one is always on: "open" shows the window, and "close" in the window takes its place
  { id: 'popup', group: 'box', name: 'Popup', help: 'A button that opens a small window over the menu, without the server', words: 'dialog modal window open more', make: (n, skin) => {
    const [plain, over] = skin.press((ink) => ({ face: words('Open', ink, skin) })) as [JsonObject, JsonObject], cross = (name: string): JsonObject => ({ type: 'panel', controls: [{ cross: { type: 'image', texture: `textures/ui/close_button_${name}${skin.id === 'sponge' ? '_light' : ''}`, size: [15, 15] } }] })
    const choice = (index: number, more: JsonObject): JsonObject => toggle(`popup${n}`, { radio_toggle_group: true, toggle_group_forced_index: index, toggle_group_default_selected: 0, ...more })
    return make(`popup${n}`, '', { type: 'panel', size: [90, 26], controls: [
      { [`popup${n}_open`]: choice(1, { controls: [{ on: plain.default! }, { off: plain.default! }, { on_over: over.hover! }, { off_over: over.hover! }] }) },
      { [`popup${n}_window`]: {
        type: 'input_panel', modal: true, size: [170, 100], layer: 20,
        // nothing behind it can be clicked. The back key closes the whole menu, as without it
        button_mappings: [{ from_button_id: 'button.menu_cancel', to_button_id: 'button.menu_exit', mapping_type: 'global' }],
        bindings: [{ binding_type: 'view', source_control_name: `popup${n}_open`, source_property_name: '#toggle_state', target_property_name: '#visible' }],
        controls: [
          // solid, or the menu would shine through
          ...skin.window({ text: 'Title' }).map((p): JsonObject => (p.inside ? { inside: { ...(p.inside as JsonObject), alpha: 1 } } : p)),
          { [`popup${n}_close`]: choice(0, { size: [21, 21], ...place('top_right', -3, 3), layer: 6, controls: [{ on: cross('default') }, { off: cross('default') }, { on_over: cross('hover') }, { off_over: cross('hover') }] }) },
          { content: { type: 'panel', size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3, controls: [{ text: label('Text', { ...skin.onWindow, ...place('top_left', 2, 2) }) }] } },
        ],
      } },
    ] })
  } },
  { id: 'scroll', group: 'box', name: 'Scroll area', help: 'What does not fit can be scrolled', words: 'list', make: (n) => make(`scroll${n}`, 'common.scrolling_panel', {
    size: [120, 70], $show_background: false, $scrolling_content: `${NS}.scroll${n}_content`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 8px', '100%'],
  }, { [`scroll${n}_content`]: { type: 'stack_panel', size: ['100%', '100%c'], ...place('top_left'), controls: [1, 2, 3, 4, 5, 6].map((i) => ({ [`entry${i}`]: { type: 'panel', size: ['100%', 16], controls: [{ text: label(`Line ${i}`, place('left_middle', 4)) }] } })) } }) },
  { id: 'grid', group: 'box', name: 'Cells', help: 'The same thing in rows and columns', words: 'grid table slots', make: (n, { cell }) => make(`grid${n}`, '', {
    type: 'grid', size: [cell.size * 3, cell.size * 2], grid_dimensions: [3, 2], grid_item_template: `${NS}.grid${n}_cell`,
  }, { [`grid${n}_cell`]: { type: 'panel', size: [cell.size, cell.size], controls: [{ back: cell.field }] } }) },
  { id: 'frame', group: 'box', name: 'Frame', help: 'Dark box behind other things', words: 'background slot panel', make: (n, skin) => make(`frame${n}`, '', skin.box({ size: [100, 50] })) },
  { id: 'line', group: 'box', name: 'Line', help: 'Separates what is above and below', words: 'divider separator', make: (n, skin) => make(`line${n}`, '', { ...skin.line }) },
  // buttons
  { id: 'text_button', group: 'button', name: 'Text button', help: 'Changes under the mouse and when pressed', words: 'press click', make: (n, skin) => button(n, [90, 26], skin.press((ink) => ({ face: words('Button', ink, skin) }))) },
  { id: 'picture_button', group: 'button', name: 'Picture button', help: 'With a picture instead of a text', words: 'icon press click', make: (n, skin) => button(n, [26, 26], skin.press(() => ({ face: { ...skin.star, layer: 1 } }))) },
  { id: 'hint', group: 'button', name: 'Button with a hint', help: 'Shows a note beside the pointer', words: 'tooltip hover note', make: (n, skin) => {
    const [plain, over, pressed] = skin.press((ink) => ({ face: words('Button', ink, skin) })) as [JsonObject, JsonObject, JsonObject], hover = over.hover as JsonObject
    return button(n, [90, 26], [plain, { hover: { ...hover, controls: [...(hover.controls as Json[]), { hint: { type: 'custom', renderer: 'hover_text_renderer', layer: 5, allow_clipping: false, property_bag: { '#hover_text': '§eA note\n§7with a second line' } } }] } }, pressed])
  } },
  { id: 'close', group: 'button', name: 'Close button', help: 'Closes the menu', words: 'exit x', make: () => make('close', 'common.close_button', {}) },
  // switches and tabs
  { id: 'switch', group: 'choice', name: 'Switch', help: 'On or off. The server does not hear about it', words: 'toggle on off', make: (n, { toggle: t }) => make(`switch${n}`, '', toggle(`switch${n}`, { size: t.size, controls: [{ on: t.on }, { off: t.off }, { on_over: t.onHover }, { off_over: t.offHover }] })) },
  { id: 'check', group: 'choice', name: 'Checkbox', help: 'A tick with a text. The server does not hear about it', words: 'toggle tick', make: (n, { tick, id }) => {
    const row = (picture: JsonObject, color: Json): JsonObject => ({ type: 'panel', controls: [{ box: { ...picture, size: tick.size, ...place('left_middle') } }, { text: { type: 'label', text: 'Text', color, ...(id === 'sponge' ? { shadow: true } : {}), ...place('left_middle', tick.size[0] + (id === 'sponge' ? 4 : 6)) } }] })
    return make(`check${n}`, '', toggle(`check${n}`, { size: [80, 12], controls: [{ on: row(tick.on, tick.ink) }, { off: row(tick.off, tick.quiet) }, { on_over: row(tick.onHover, tick.ink) }, { off_over: row(tick.offHover, tick.ink) }] }))
  } },
  { id: 'tabs', group: 'choice', name: 'Tabs', help: 'Pages that change without the server', words: 'pages toggle', make: (n, skin) => {
    const name = skin.id === 'sponge' ? 'tab' : 'mc_tab', tab = (i: number, text: string): JsonObject => ({ [`tabs${n}_${i}@${NS}.${name}`]: { $group: `tabs${n}`, $index: i, $text: text } })
    const page = (i: number, text: string): JsonObject => ({ [`page${i}`]: { type: 'panel', bindings: [{ binding_type: 'view', source_control_name: `tabs${n}_${i}`, source_property_name: '#toggle_state', target_property_name: '#visible' }], controls: [{ text: { type: 'label', text, ...skin.onButton, color: [1, 1, 1] } }] } })
    return make(`tabs${n}`, '', { type: 'panel', size: [180, 90], controls: [
      { bar: { type: 'stack_panel', orientation: 'horizontal', size: ['100%', 22], ...place('top_left'), layer: 2, controls: [tab(0, 'First'), tab(1, 'Second')] } },
      { pages: skin.box({ size: ['100%', '100% - 22px'], ...place('bottom_left'), controls: [page(0, 'First page'), page(1, 'Second page')] }) },
    ] }, { [name]: toggle('$group', { size: ['50%', '100%'], radio_toggle_group: true, toggle_group_forced_index: '$index', toggle_group_default_selected: 0, controls: skin.tab((ink) => ({ text: words('$text', ink, skin) })) }) })
  } },
  // pictures and colors
  { id: 'progress', group: 'look', name: 'Progress bar', help: 'clip ratio is the part that is still empty', words: 'loading level health', make: (n, { bar }) => make(`progress${n}`, '', { ...bar.empty, size: bar.size, controls: [{ fill: { ...bar.full, layer: 1, clip_direction: 'left', clip_ratio: 0.3 } }] }) },
  { id: 'gradient', group: 'look', name: 'Gradient', help: 'From one color to another, also see-through', words: 'fade shade', make: (n) => make(`gradient${n}`, '', { type: 'custom', renderer: 'gradient_renderer', size: [120, 50], color1: [0, 0, 0, 0], color2: [0, 0, 0, 0.85], gradient_direction: 'vertical' }) },
  // drawn by the game
  { id: 'item', group: 'game', name: 'Item', help: 'An item or block as in the inventory', words: 'icon sword block', make: (n) => make(`item${n}`, '', { type: 'custom', renderer: 'inventory_item_renderer', size: [16, 16], layer: 5, property_bag: { '#item_name': 'minecraft:diamond_sword', '#item_id_aux': 0 } }) },
  { id: 'player', group: 'game', name: 'Player', help: 'The model of whoever looks at the menu', words: 'skin model', make: (n) => make(`player${n}`, '', { type: 'custom', renderer: 'live_player_renderer', size: [40, 70], layer: 5, property_bag: { '#look_at_cursor': true } }) },
]

/** The first number that no piece of the pack uses yet. */
export function freeNumber(pack: Pack): number {
  const all = pack.paths().filter((p) => /^ui\/.*\.json$/.test(p)).map((p) => pack.text(p)!).join('\n'), used = new Set([...all.matchAll(/"(?:window|scroll|grid|frame|line|button|switch|check|tabs|progress|gradient|item|player|hint|popup|value|coins|quest|bar|message|timer|logo)(\d+)/g)].map((m) => Number(m[1])))
  let n = 1
  while (used.has(n)) n++
  return n
}
