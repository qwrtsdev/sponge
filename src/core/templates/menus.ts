import { addChest } from './chests.ts'
import { insert, nodeAt, parse, remove, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { artFiles, CARD_ART, filesFor, MENU_ART, putFiles, skinOf, SWITCH_ART } from './art.ts'
import { cardShapes, type CardLayout, type Shape } from './full.ts'
import type { Skin, SkinId } from './skins.ts'
import { HIDE_EMPTY, OF_BUTTONS, place, TEXT } from './blocks.ts'
import { isObject } from '../ui/library.ts'

/**
 * Ready-made server menus. The server sends an ordinary form whose title begins with a marker such as "ui:grid:". The pack shows one
 * of its own layouts for it and hides the game's form. Forms without a marker stay as they are, and players without the pack still
 * get a form that works.
 */
export type LayoutId = 'grid' | 'games' | 'maps' | 'overview' | 'shop' | 'rewards' | 'chest' | 'large_chest' | 'list' | 'wide' | 'quests' | 'profile' | 'question' | 'confirm' | 'input' | 'free' | 'real_chest' | CardLayout
export const MARK = 'ui:'
export const markOf = (id: LayoutId): string => `${MARK}${isFreeLayout(id) ? 'free' : id}:`

/** How many buttons each layout always needs; the server fills up with empty ones. 0: any number. */
export const PLACES: Record<LayoutId, number> = { grid: 9, games: 12, maps: 4, overview: 4, shop: 17, rewards: 7, chest: 27, large_chest: 54, list: 0, wide: 0, quests: 0, profile: 0, question: 3, confirm: 2, input: 0, free: 0, real_chest: 27, lobby: 0, sections: 0, map: 0, store: 38, pass: 9, featured: 9, news: 2, stats: 26, reward: 2 }

/** Menus whose buttons stand anywhere. For the server they are all "ui:free…:". */
export const isFreeLayout = (id: LayoutId): boolean => id === 'free' || id === 'lobby' || id === 'sections' || id === 'map'
/** The menu for a title is made of cards, see cards.ts. */
export function takesCards(pack: Pack, title: string): boolean {
  const id = layoutOf(title)
  if (id !== 'free') return !!id && ['store', 'pass', 'featured', 'news', 'stats', 'reward'].includes(id)
  const mark = /^ui:free\d*:/.exec(title)![0]
  return Object.values((parse(pack.text(FILE) ?? '{}').value ?? {}) as Record<string, JsonObject>).some((v) => v?.$free === mark && v.$cards === true)
}

/** The layout that a title asks for. */
export const layoutOf = (title: string): LayoutId | undefined => (/^ui:free\d*:/.test(title) ? 'free' : (Object.keys(PLACES) as LayoutId[]).find((id) => title.startsWith(markOf(id))))
/** How many places the menu for a title has, or 0. A free one has as many as it has buttons. */
export const placesOf = (title: string, buttons: number): number => { const id = layoutOf(title); return id === 'free' ? buttons : id ? PLACES[id] : 0 }

const NS = 'menus', FILE = 'ui/menus.json'

/** No more lines than there is room for. The game cuts the rest off with dots, as on its own buttons. */
const lines = (n: number): JsonObject => ({ max_size: ['100% - 6px', n * 10] })
const row = (from: number, count: number, height: number, kind: string): JsonObject => ({ type: 'stack_panel', orientation: 'horizontal', size: ['100%', height], collection_name: 'form_buttons', controls: Array.from({ length: count }, (_, i) => ({ [`${kind}${i}@${NS}.${kind}`]: { collection_index: from + i } })) })

/**
 * How far something is, hidden in front of a text as color codes: "§0§6§5§r" is 65 percent. Players without the pack see nothing of
 * it, because the last code takes the colors away again.
 */
export const progressOf = (text: string): number | undefined => { const m = /^§([01])§(\d)§(\d)§r/.exec(text); return m ? Number(m[1]! + m[2] + m[3]) : undefined }
export const withoutProgress = (text: string): string => text.replace(/^§[01]§\d§\d§r/, '')
export const withProgress = (text: string, percent: number): string => [...String(Math.max(0, Math.min(100, Math.round(percent)))).padStart(3, '0')].map((d) => `§${d}`).join('') + '§r' + withoutProgress(text)
/** The three codes are nine bytes. */
const CODES = "('%.9s' * #form_button_text)", FIRST = "('%.3s' * #form_button_text)"

/** A chest that is really a form, so it needs one file for computers and phones. The text is the note at the pointer, and codes in front of it say how many there are, see {@link progressOf}. */
const chest = (skin: Skin, id: LayoutId, lines: number): { window: JsonObject; elements: JsonObject } => ({
  window: { $size: [214, 34 + lines * 22] },
  elements: {
    [`${id}_body`]: { type: 'panel', controls: [{ rows: { type: 'stack_panel', orientation: 'vertical', controls: Array.from({ length: lines }, (_, i) => ({ [`row${i}`]: row(i * 9, 9, 22, 'slot') })) } }] },
    slot: { type: 'panel', size: [22, 22], controls: [{ cell: { ...skin.cell.field, size: [22, 22] } }, { [`press@${NS}.slot_button`]: { size: [22, 22], bindings: [...HIDE_EMPTY, { binding_type: 'collection_details', binding_collection_name: 'form_buttons' }] } }] },
    'slot_button@common.button': { $pressed_button_name: 'button.form_button_click', controls: [
      { [`default@${NS}.slot_face`]: {} },
      { [`hover@${NS}.slot_face`]: { controls: [...SLOT_FACE, { light: { type: 'image', texture: 'textures/ui/White', alpha: 0.35, size: ['100% - 4px', '100% - 4px'], keep_ratio: false, layer: 3 } }, { note: { type: 'custom', renderer: 'hover_text_renderer', layer: 10, allow_clipping: false, bindings: [TEXT, { binding_type: 'view', source_property_name: '#form_button_text', target_property_name: '#hover_text' }] } }] } },
      { [`pressed@${NS}.slot_face`]: {} },
    ] },
    slot_face: { type: 'panel', controls: SLOT_FACE },
  },
})
const SLOT_FACE: JsonObject[] = [
  { [`icon@${NS}.icon`]: { size: [16, 16], layer: 1 } },
  { count: { type: 'label', text: '#count', ...place('bottom_right', -1, 0), color: [1, 1, 1], shadow: true, layer: 2, localize: false, bindings: [TEXT, { binding_type: 'view', source_property_name: `(${FIRST} = '§0')`, target_property_name: '#visible' }, { binding_type: 'view', source_property_name: `('§r' + ((${CODES} - '§') - 0))`, target_property_name: '#count' }] } },
]

const PICTURE: JsonObject[] = [
  { binding_name: '#form_button_texture', binding_name_override: '#texture', ...OF_BUTTONS },
  { binding_name: '#form_button_texture_file_system', binding_name_override: '#texture_file_system', ...OF_BUTTONS },
  { binding_type: 'view', source_property_name: "(not ((#texture = '') or (#texture = 'loading')))", target_property_name: '#visible' },
]
/** A picture from edge to edge. The name stands on it at the bottom, where it becomes darker. */
const ART_FACE: JsonObject = { type: 'panel', controls: [
  { picture: { type: 'image', size: ['100% - 4px', '100% - 4px'], keep_ratio: false, layer: 1, bindings: PICTURE } },
  { fade: { type: 'custom', renderer: 'gradient_renderer', size: ['100% - 4px', '60%'], ...place('bottom_middle', 0, -2), layer: 2, color1: [0, 0, 0, 0], color2: [0, 0, 0, 0.85], gradient_direction: 'vertical' } },
  { [`text@${NS}.button_text`]: { size: ['100% - 12px', 'default'], max_size: ['100% - 12px', 20], ...place('bottom_left', 6, -5), text_alignment: 'left', color: [1, 1, 1], shadow: true, layer: 3 } },
] }
/** A place that is filled by one button. */
const placed = (size: Json, face: string, gap = 3): JsonObject => ({ type: 'panel', size, bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: [`100% - ${gap}px`, `100% - ${gap}px`], $face: `${NS}.${face}` } }] })
const scrolled = (content: string, more: JsonObject = {}): JsonObject => ({ 'list@common.scrolling_panel': { size: ['100%', '100%'], ...place('bottom_middle'), $show_background: false, $scrolling_content: `${NS}.${content}`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 8px', '100%'], ...more } })
/** A list as long as the server likes. */
const endless = (line: string): JsonObject => ({ type: 'stack_panel', size: ['100%', '100%c'], ...place('top_left'), factory: { name: 'buttons', control_ids: { button: `@${NS}.${line}`, label: '@server_form.dynamic_label', header: '@server_form.dynamic_header', divider: `@${ROWS.divider}` } }, collection_name: 'form_buttons', bindings: [{ binding_name: '#form_button_contents', binding_name_override: '#collection_length' }] })
const pressLine = (height: number, face: string): JsonObject => ({ type: 'panel', size: ['100%', height], controls: [{ [`press@${NS}.button`]: { size: ['100%', height - 2], $face: `${NS}.${face}` } }] })

/** Only for a title with its mark, which is taken off. */
const SHOWN: JsonObject[] = [
  { binding_type: 'view', source_control_name: 'menus_root', source_property_name: '(not ((#title_text - $mark) = #title_text))', target_property_name: '#visible' },
  { binding_type: 'view', source_property_name: '(#visible)', target_property_name: '#enabled' },
]
const NAMED: JsonObject = { text: '#menu_title', bindings: [{ binding_type: 'view', source_control_name: 'menus_root', source_property_name: '(#title_text - $mark)', target_property_name: '#menu_title' }] }

const shared = (skin: Skin): JsonObject => ({
  /** The outer size must be fixed, because the element around it in the game's file has the size zero. */
  window: {
    type: 'panel',
    '$size|default': [280, 190],
    size: '$size',
    layer: 2,
    bindings: SHOWN,
    controls: [
      ...skin.window(NAMED),
      skin.close,
      { body: { type: 'panel', size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3, controls: [{ 'content@$body': {} }] } },
    ],
  },
  /** The same without a window: over the whole screen, with the world dark behind it. */
  full: {
    type: 'panel',
    size: ['100%', '100%'],
    layer: 2,
    bindings: SHOWN,
    controls: [
      { dark: { type: 'image', texture: 'textures/ui/White', color: [0.03, 0.03, 0.05], alpha: 0.82, size: ['100% + 400px', '100% + 400px'], keep_ratio: false } },
      { title: { type: 'label', ...NAMED, font_type: 'MinecraftTen', color: [1, 1, 1], shadow: true, layer: 3, max_size: ['100% - 40px', 16], ...place('top_left', 10, 7) } },
      { edge: { type: 'image', texture: 'textures/ui/White', color: [1, 1, 1], alpha: 0.2, size: ['100% - 16px', 1], keep_ratio: false, ...place('top_middle', 0, 25), layer: 1 } },
      // the light one, because everything behind it is dark
      { 'close@common.light_close_button': { $close_button_offset: [-3, 3], $close_button_visible_binding_type: 'none', layer: 6 } },
      { body: { type: 'panel', size: ['100% - 16px', '100% - 38px'], ...place('bottom_middle', 0, -7), layer: 3, controls: [{ 'content@$body': {} }] } },
    ],
  },
  'button@common.button': {
    $pressed_button_name: 'button.form_button_click',
    bindings: [{ binding_type: 'collection_details', binding_collection_name: 'form_buttons' }],
    controls: skin.press((ink) => ({ 'face@$face': { ...(skin.id === 'sponge' ? {} : { $ink: ink }), layer: 1 } })),
  },
  icon: {
    type: 'image',
    size: [24, 24],
    bindings: PICTURE,
  },
  button_text: { type: 'label', text: '#form_button_text', color: skin.id === 'sponge' ? [1, 1, 1] : '$ink', ...skin.onButton, layer: 1, size: ['100% - 6px', 'default'], text_alignment: 'center', bindings: [TEXT] },
  form_text: { type: 'label', text: '#form_text', ...skin.onWindow, size: ['100%', 'default'], bindings: [{ binding_name: '#form_text' }] },
  /** Picture above, text below. */
  tile_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [20, 20], ...place('top_middle', 0, 3) } }, { [`text@${NS}.button_text`]: { ...place('bottom_middle', 0, -4), ...lines(2) } }] },
  /** Picture on the left, text beside it. */
  line_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [20, 20], ...place('left_middle', 6) } }, { [`text@${NS}.button_text`]: { size: ['100% - 38px', 'default'], max_size: ['100% - 38px', 20], text_alignment: 'left', ...place('left_middle', 32) } }] },
  plain_face: { type: 'panel', controls: [{ [`text@${NS}.button_text`]: lines(2) }] },
  tab_face: { type: 'panel', controls: [{ [`text@${NS}.button_text`]: lines(1) }] },
})

const partsOf = (skin: Skin): Record<Exclude<LayoutId, 'input' | 'confirm' | 'real_chest'>, Shape> => ({
  ...cardShapes(skin),
  grid: {
    window: {},
    elements: {
      grid_body: { type: 'panel', controls: [{ rows: { type: 'stack_panel', orientation: 'vertical', controls: [0, 3, 6].map((from, i) => ({ [`row${i}`]: row(from, 3, 52, 'tile') })) } }] },
      tile: { type: 'panel', size: [88, 52], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: [84, 48], $face: `${NS}.tile_face` } }] },
    },
  },
  // every button stands where somebody put it, see core/ui/free.ts
  free: {
    window: { $size: [280, 190] },
    elements: {
      free_body: { type: 'collection_panel', size: ['100%', '100%'], collection_name: 'form_buttons', $free: markOf('free'), controls: ([['play', 0, 0, 128, 98, 'tile_face'], ['shop', 134, 0, 128, 46, 'line_face'], ['friends', 134, 52, 128, 46, 'line_face'], ['rewards', 0, 104, 128, 46, 'line_face'], ['settings', 134, 104, 128, 46, 'line_face']] as const).map(([name, x, y, w, h, face], i) => ({ [`${name}@${NS}.free_button`]: { collection_index: i, size: [w, h], ...place('top_left'), offset: [x, y], $face: `${NS}.${face}` } })) },
      free_button: { type: 'panel', '$face|default': `${NS}.tile_face`, size: [84, 48], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: ['100%', '100%'] } }] },
      art_face: ART_FACE,
    },
  },
  chest: chest(skin, 'chest', 3),
  large_chest: chest(skin, 'large_chest', 6),
  list: {
    // five lines fit without scrolling
    window: { $size: [260, 190] },
    elements: {
      list_body: {
        type: 'panel',
        controls: [
          { 'list@common.scrolling_panel': { size: ['60%', '100%'], ...place('left_middle'), $show_background: false, $scrolling_content: `${NS}.list_content`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 4px', '100%'] } },
          { side: skin.box({ size: ['38%', '100%'], ...place('right_middle'), controls: [{ [`text@${NS}.form_text`]: { size: ['100% - 12px', 'default'], max_size: ['100% - 12px', '100% - 10px'], layer: 1, ...place('top_middle', 0, 6) } }] }) },
        ],
      },
      list_content: endless('list_line'),
      list_line: pressLine(31, 'line_face'),
    },
  },
  games: {
    window: { $size: [312, 206] },
    elements: {
      games_body: { type: 'panel', controls: [scrolled('games_rows')] },
      // a row is gone when its first place is empty, so that nobody scrolls through nothing
      games_rows: { type: 'stack_panel', size: ['100%', '100%c'], ...place('top_left'), collection_name: 'form_buttons', controls: [0, 4, 8].map((from, i) => ({ [`row${i}`]: { type: 'panel', size: ['100%', 74], collection_index: from, bindings: HIDE_EMPTY, controls: [{ tiles: row(from, 4, 74, 'game') }] } })) },
      game: placed(['25%', 74], 'art_face'),
      art_face: ART_FACE,
    },
  },
  maps: {
    window: { $size: [300, 192] },
    elements: {
      maps_body: { type: 'panel', controls: [{ rows: { type: 'stack_panel', orientation: 'vertical', controls: [0, 2].map((from, i) => ({ [`row${i}`]: row(from, 2, 79, 'map') })) } }] },
      map: placed(['50%', 79], 'art_face', 4),
      art_face: ART_FACE,
    },
  },
  overview: {
    window: { $size: [312, 206] },
    elements: {
      overview_body: { type: 'panel', controls: [{ parts: { type: 'stack_panel', orientation: 'horizontal', size: ['100%', '100%'], controls: [
        { big: { ...row(0, 1, 172, 'over'), size: ['50%', '100%'] } },
        { right: { type: 'stack_panel', orientation: 'vertical', size: ['50%', '100%'], controls: [{ upper: { ...row(1, 1, 86, 'over'), size: ['100%', '50%'] } }, { lower: { ...row(2, 2, 86, 'over_half'), size: ['100%', '50%'] } }] } },
      ] } }] },
      over: placed(['100%', '100%'], 'art_face', 4),
      over_half: placed(['50%', '100%'], 'art_face', 4),
      art_face: ART_FACE,
    },
  },
  rewards: {
    window: { $size: [300, 192] },
    elements: {
      rewards_body: { type: 'panel', controls: [{ rows: { type: 'stack_panel', orientation: 'vertical', controls: [
        { row0: row(0, 4, 79, 'day') },
        { row1: { ...row(4, 2, 79, 'day'), controls: [...(row(4, 2, 79, 'day').controls as Json[]), { [`last@${NS}.last_day`]: { collection_index: 6 } }] } },
      ] } }] },
      day: placed(['25%', 79], 'day_face'),
      last_day: placed(['50%', 79], 'day_face'),
      day_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [32, 32], ...place('top_middle', 0, 9) } }, { [`text@${NS}.button_text`]: { ...place('bottom_middle', 0, -7), ...lines(2) } }] },
    },
  },
  wide: {
    window: { $size: [264, 198] },
    elements: {
      wide_body: { type: 'panel', controls: [
        { state: skin.box({ size: ['100%', 20], ...place('top_middle'), controls: [{ [`text@${NS}.form_text`]: { size: ['100% - 12px', 'default'], max_size: ['100% - 12px', 10], text_alignment: 'center', layer: 1 } }] }) },
        scrolled('wide_lines', { size: ['100%', '100% - 24px'] }),
      ] },
      wide_lines: endless('wide_line'),
      wide_line: pressLine(37, 'framed_face'),
      framed_face: { type: 'panel', controls: [{ frame: skin.box({ size: [28, 28], ...place('left_middle', 4), layer: 1, controls: [{ [`icon@${NS}.icon`]: { size: [24, 24], layer: 1 } }] }) }, { [`text@${NS}.button_text`]: { size: ['100% - 46px', 'default'], max_size: ['100% - 46px', 20], text_alignment: 'left', ...place('left_middle', 40) } }] },
    },
  },
  quests: {
    window: { $size: [280, 198] },
    elements: {
      quests_body: { type: 'panel', controls: [scrolled('quest_lines')] },
      quest_lines: endless('quest_line'),
      quest_line: pressLine(44, 'quest_face'),
      quest_face: { type: 'panel', controls: [
        { [`icon@${NS}.icon`]: { size: [20, 20], ...place('left_middle', 7) } },
        { [`text@${NS}.button_text`]: { size: ['100% - 42px', 'default'], max_size: ['100% - 42px', 20], text_alignment: 'left', ...place('top_left', 34, 6) } },
        // only with a progress in front of the text, see progressOf
        { bar: { ...skin.bar.empty, size: ['100% - 42px', 7], ...place('bottom_left', 34, -6), layer: 1, bindings: [TEXT, { binding_type: 'view', source_property_name: `((${FIRST} = '§0') or (${FIRST} = '§1'))`, target_property_name: '#visible' }], controls: [{ fill: { ...skin.bar.full, size: ['100% - 2px', '100% - 2px'], layer: 1, clip_direction: 'left', bindings: [TEXT, { binding_type: 'view', source_property_name: `((${CODES} - '§') - 0)`, target_property_name: '#n' }, { binding_type: 'view', source_property_name: '((100 - #n) * .01)', target_property_name: '#clip_ratio' }] } }] } },
      ] },
    },
  },
  profile: {
    window: { $size: [300, 200] },
    elements: {
      profile_body: { type: 'panel', controls: [
        { who: skin.box({ size: ['38%', '100%'], ...place('left_middle'), controls: [
          { player: { type: 'custom', renderer: 'live_player_renderer', size: [44, 78], ...place('top_middle', 0, 10), layer: 5, property_bag: { '#look_at_cursor': true } } },
          { [`text@${NS}.form_text`]: { size: ['100% - 12px', 'default'], max_size: ['100% - 12px', 60], text_alignment: 'center', layer: 1, ...place('top_middle', 0, 98) } },
        ] }) },
        scrolled('list_content', { size: ['60%', '100%'], ...place('right_middle'), $scrolling_pane_size: ['100% - 4px', '100%'] }),
      ] },
      list_content: endless('list_line'),
      list_line: pressLine(31, 'line_face'),
    },
  },
  shop: {
    window: { $size: [300, 208] },
    elements: {
      shop_body: { type: 'panel', controls: [{ rows: {
        type: 'stack_panel',
        orientation: 'vertical',
        controls: [
          { tabs: row(0, 5, 22, 'tab') },
          { money: { type: 'panel', size: ['100%', 14], controls: [{ [`text@${NS}.form_text`]: { text_alignment: 'center', max_size: ['100%', 10] } }] } },
          ...[5, 9, 13].map((from, i) => ({ [`row${i}`]: row(from, 4, 46, 'ware') })),
        ],
      } }] },
      tab: { type: 'panel', size: ['20%', 22], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: ['100% - 2px', 20], $face: `${NS}.tab_face` } }] },
      ware: { type: 'panel', size: ['25%', 46], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: ['100% - 3px', 44], $face: `${NS}.ware_face` } }] },
      ware_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [16, 16], ...place('top_middle', 0, 3) } }, { [`text@${NS}.button_text`]: { ...place('bottom_middle', 0, -4), ...lines(2) } }] },
    },
  },
  question: {
    window: { $size: [230, 120] },
    elements: {
      question_body: {
        type: 'panel',
        controls: [
          { [`text@${NS}.form_text`]: { size: ['100% - 10px', 'default'], max_size: ['100% - 10px', '100% - 38px'], text_alignment: 'center', ...place('top_middle', 0, 8) } },
          { answers: { ...row(0, 3, 28, 'answer'), size: ['100%c', 28], ...place('bottom_middle') } },
        ],
      },
      answer: { type: 'panel', size: [70, 28], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: [66, 26], $face: `${NS}.plain_face` } }] },
    },
  },
})

// ---- a form with fields ----

/** Everything a server can put into such a form, and the row of the game for it. */
const ROWS = { label: 'server_form.custom_label', header: 'server_form.custom_header', divider: 'settings_common.option_group_section_divider', toggle: 'server_form.custom_toggle', slider: 'server_form.custom_slider', step_slider: 'server_form.custom_step_slider', dropdown: 'server_form.custom_dropdown', input: 'server_form.custom_input', multiselect: 'server_form.custom_multiselect' }

/** The rows are the game's own, because only they can send answers. In our look the switch is ours. */
function inputParts(skin: Skin): { window: JsonObject; elements: JsonObject } {
  const own = skin.id === 'sponge', side = (picture: JsonObject): JsonObject => ({ ...picture, size: [30, 15], ...place('left_middle') })
  return {
    window: { $size: [260, 200] },
    elements: {
      input_body: { type: 'panel', controls: [
        { 'rows@common.scrolling_panel': { size: ['100%', '100% - 32px'], ...place('top_middle'), $show_background: false, $scrolling_content: `${NS}.input_rows`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 8px', '100%'] } },
        own ? { 'send@common.button': { size: [120, 26], ...place('bottom_middle'), $pressed_button_name: 'button.submit_custom_form', $button_text: '#submit_text', controls: skin.press((ink) => ({ text: { type: 'label', text: '$button_text', color: ink, ...skin.onButton, layer: 1, size: ['100% - 6px', 'default'], ...lines(1), text_alignment: 'center', bindings: [{ binding_name: '$button_text', binding_type: 'global', binding_condition: 'once' }] } })) } }
          : { 'send@common_buttons.light_text_button': { size: [120, 26], ...place('bottom_middle'), $pressed_button_name: 'button.submit_custom_form', $button_text: '#submit_text', $button_text_binding_type: 'global', $button_binding_condition: 'once' } },
      ] },
      input_rows: {
        type: 'stack_panel',
        size: ['100% - 6px', '100%c'],
        ...place('top_left'),
        collection_name: 'custom_form',
        factory: { name: 'buttons', control_ids: Object.fromEntries(Object.entries({ ...ROWS, ...(own ? { toggle: `${NS}.input_toggle` } : {}) }).map(([k, v]) => [k, `@${v}`])) },
        bindings: [{ binding_name: '#custom_form_length', binding_name_override: '#collection_length' }],
      },
      ...(own ? {
        'input_toggle@server_form.custom_toggle': { $control_name: `${NS}.input_switch` },
        'input_switch@settings_common.option_toggle_control': Object.fromEntries(['', 'hover_', 'locked_', 'locked_hover_'].flatMap((s) => [[`$checked_${s}control`, `${NS}.switch_on`], [`$unchecked_${s}control`, `${NS}.switch_off`]])),
        switch_on: side(skin.toggle.on),
        switch_off: side(skin.toggle.off),
      } : {}),
    },
  }
}

// ---- a question with two buttons ----

/**
 * The game draws it in a window of its own (ui/popup_dialog.json), which it also uses for its own questions. The texts belong to that
 * window, so everything is read from "modal_bg_buttons", like the game does. It has no close button: one of the answers is wanted.
 */
const POPUP = 'modal_bg_buttons'
const fromPopup = (expression: string, to: string): JsonObject => ({ binding_type: 'view', source_control_name: POPUP, source_property_name: expression, target_property_name: to })

const confirmParts = ({ ask, press, onButton }: Skin): { window: JsonObject; elements: JsonObject } => ({
  window: {},
  elements: {
    confirm_window: {
      type: 'panel',
      size: ask.size,
      layer: 2,
      bindings: [fromPopup('(not ((#modal_title_text - $mark) = #modal_title_text))', '#visible'), { binding_type: 'view', source_property_name: '(#visible)', target_property_name: '#enabled' }],
      controls: [
        ...ask.frame({ text: '#menu_title', bindings: [fromPopup('(#modal_title_text - $mark)', '#menu_title')] }),
        { 'text@common.scrolling_panel': { layer: 3, $show_background: false, $scrolling_content: `${NS}.confirm_text`, ...ask.scroll } },
        ...(['left', 'rightcancel'] as const).map((side, i) => ({ [`${side}@${NS}.confirm_button`]: { $pressed_button_name: `popup_dialog.${side}_button`, $text: `#modal_${side}_button_text`, layer: 3, ...ask.answers[i] } })),
      ],
    },
    confirm_text: { type: 'stack_panel', size: ['100% - 4px', '100%c'], ...place('top_middle'), ...ask.column, controls: [{ gap: { type: 'panel', size: [0, 2] } }, { text: { type: 'label', text: '#text', size: ['100%', 'default'], ...ask.text, bindings: [fromPopup('#modal_label_text', '#text')] } }] },
    'confirm_button@common.button': { controls: press((ink) => ({ text: { type: 'label', text: '$text', color: ink, ...onButton, layer: 1, size: ['100% - 6px', 'default'], ...lines(2), text_alignment: 'center' } })) },
  },
})

// ---- putting it into a pack ----

/** Adds a layout, and says how titles for it begin. What is there already stays, so several can be added one after the other. {@link blank}: the window without anything in it. */
export function addMenu(pack: Pack, id: LayoutId, style: SkinId = 'sponge', blank = false): string {
  let mark = markOf(id)
  // there can be many free ones, each with a title of its own
  for (let n = 2; isFreeLayout(id) && (pack.text(FILE) ?? '').includes(`"${mark}"`); n++) mark = `${MARK}free${n}:`
  pack.together('Add menu', () => (id === 'real_chest' ? addChest(pack, style) : putMenu(pack, id, skinOf(pack, style), mark, blank)))
  return mark
}

/** The window and the buttons of the free menu for a title. Null for a design whose buttons have fixed places: any number of menus share one of those. */
function freeOf(pack: Pack, title: string): { at: number; key: string; window: JsonObject; body: string; content: JsonObject } | null {
  const mark = /^ui:free\d*:/.exec(title)?.[0], root = pack.json(FILE) as JsonObject | undefined
  if (!mark || !root) return null
  const windows = ((root.menus_root as JsonObject | undefined)?.controls ?? []) as JsonObject[], at = windows.findIndex((c) => (Object.values(c)[0] as JsonObject)?.$mark === mark), [key, window] = Object.entries(windows[at] ?? {})[0] ?? []
  const body = String((window as JsonObject | undefined)?.$body ?? '').replace(`${NS}.`, ''), content = root[body]
  return key && isObject(content) ? { at, key, window: window as JsonObject, body, content } : null
}

/** Takes the design of a free menu out of the pack. */
export function dropMenu(pack: Pack, title: string): void {
  const m = freeOf(pack, title)
  if (m) pack.editText(FILE, 'Delete menu', remove(remove(pack.text(FILE)!, ['menus_root', 'controls', m.at]), [m.body]))
}

/** A second menu that begins like a free one, buttons and all, and goes its own way from there. Gives its mark. */
export function copyMenu(pack: Pack, title: string): string | null {
  const m = freeOf(pack, title)
  if (!m) return null
  let n = 2
  while ((pack.text(FILE) ?? '').includes(`"${MARK}free${n}:"`)) n++
  const mark = `${MARK}free${n}:`, own = m.body.replace(/free\d*_body$/, `free${n}_body`)
  let text = insert(pack.text(FILE)!, ['menus_root', 'controls'], m.at + 1, { [m.key.replace(/^[^@]*/, `free${n}`)]: { ...m.window, $mark: mark, $body: `${NS}.${own}` } })
  text = set(text, [own], { ...m.content, $free: mark })
  pack.editText(FILE, 'Copy menu', text)
  return mark
}

/** Definitions of the second look have names of their own, so that a pack can have menus of both. */
const renamed = (v: Json, skin: Skin): Json => (skin.id === 'sponge' ? v : (JSON.parse(JSON.stringify(v).replace(/menus\.([a-z_]+)/g, 'menus.mc_$1')) as Json))

function putMenu(pack: Pack, layout: LayoutId, skin: Skin, mark: string, blank: boolean): void {
  const id = mark.slice(MARK.length, -1)
  const label = 'Add menu', { window, elements, full }: Shape = id === 'input' ? inputParts(skin) : id === 'confirm' ? confirmParts(skin) : partsOf(skin)[layout as Exclude<LayoutId, 'input' | 'confirm' | 'real_chest'>], mc = skin.id === 'sponge' ? '' : 'mc_'
  let text = pack.text(FILE) ?? `{\n  // Menus for forms whose title begins with "${MARK}". Made with Sponge, change what you like.\n  "namespace": "${NS}"\n}\n`
  if (id !== 'confirm' && !nodeAt(parse(text).root, ['menus_root'])) text = set(text, ['menus_root'], { type: 'panel', bindings: [{ binding_name: '#title_text' }], controls: [] })
  // a form with fields is another form of the game with a place of its own. The window looks for the title in "menus_root"
  const root = id === 'input' ? ['input_root', 'controls', 0, 'menus_root', 'controls'] : [id === 'confirm' ? 'confirm_root' : 'menus_root', 'controls']
  if (id === 'input' && !nodeAt(parse(text).root, ['input_root'])) text = set(text, ['input_root'], { type: 'panel', controls: [{ menus_root: { type: 'panel', bindings: [{ binding_name: '#title_text' }], controls: [] } }] })
  if (id === 'confirm' && !nodeAt(parse(text).root, ['confirm_root'])) text = set(text, ['confirm_root'], { type: 'panel', controls: [] })
  if (!hasChild(text, root, id)) text = insert(text, root, 99, renamed(id === 'confirm' ? { [`confirm@${NS}.confirm_window`]: { $mark: mark } } : { [`${id}@${NS}.${full ? 'full' : 'window'}`]: { $mark: mark, $body: `${NS}.${id}_body`, ...window } }, skin) as JsonObject)
  for (const [name, body] of Object.entries(renamed({ ...(id === layout && !blank ? elements : Object.fromEntries(Object.entries(elements).map(([k, v]) => (k === `${layout}_body` ? [`${id}_body`, { ...(v as JsonObject), $free: mark, ...(blank ? { controls: [] } : {}) }] : [k, v])))), ...(id === 'confirm' ? {} : shared(skin)) }, skin) as JsonObject).map(([k, v]) => [mc + k, v] as const)) if (!nodeAt(parse(text).root, [name]) && !Object.keys(parse(text).value as JsonObject).some((k) => k.split('@')[0] === name.split('@')[0])) text = set(text, [name], body)
  pack.editText(FILE, label, text)
  listFile(pack, FILE, label)
  if (id === 'confirm') hookPopup(pack, label)
  else hookForms(pack, label)
  // the place for forms has no size in the game, so nothing could be as big as the screen
  if (full) pack.editText('ui/server_form.json', label, set(pack.text('ui/server_form.json')!, ['main_screen_content', 'size'], ['100%', '100%']))
  if (id === 'input') hookInputs(pack, label)
  if (skin.id === 'sponge') putArt(pack, label, [...Object.keys(MENU_ART), ...(id === 'input' ? Object.keys(SWITCH_ART) : [])])
  // the frames, locks and tags of the cards are ours in every look
  putFiles(pack, label, [...filesFor(elements as JsonObject), ...('card_press@common.button' in elements ? artFiles(CARD_ART) : [])])
}

/** The pictures of our look, as far as the pack does not have them yet. */
export const putArt = (pack: Pack, label: string, names: string[] = Object.keys(MENU_ART)): void => putFiles(pack, label, artFiles(names))

const hasChild = (text: string, root: (string | number)[], id: string): boolean => (nodeAt(parse(text).root, root)?.children ?? []).some((c) => String(c.children?.[0]?.children?.[0]?.value ?? '').split('@')[0] === id)

export function listFile(pack: Pack, path: string, label: string): void {
  const text = pack.text('ui/_ui_defs.json') ?? '{\n  "ui_defs": []\n}\n', defs = (parse(text).value as { ui_defs?: Json[] } | undefined)?.ui_defs ?? []
  if (!defs.includes(path)) pack.editText('ui/_ui_defs.json', label, set(text, ['ui_defs'], [...defs, path]))
}

/** Lets our menus appear beside the game's form, and hides the game's one for titles with our marker. Only adds, never replaces. */
function hookForms(pack: Pack, label: string): void {
  const file = 'ui/server_form.json'
  let text = pack.text(file) ?? '{\n  "namespace": "server_form"\n}\n'
  if (text.includes(`@${NS}.menus_root`)) return
  const add = (name: string, array: string, value: Json) => {
    const at = nodeAt(parse(text).root, [name, 'modifications'])?.children?.length ?? 0
    text = insert(text, [name, 'modifications'], at, { array_name: array, operation: 'insert_back', value })
  }
  add('long_form', 'bindings', [{ binding_name: '#title_text' }, { binding_type: 'view', source_property_name: `((#title_text - '${MARK}') = #title_text)`, target_property_name: '#visible' }])
  add('main_screen_content', 'controls', [{ menus_factory: { type: 'panel', factory: { name: 'server_form_factory', control_ids: { long_form: `@${NS}.menus_root` } } } }])
  pack.editText(file, label, text)
}

/** The same for forms with fields. They come out of the factory that is there already, as tried in the game. */
function hookInputs(pack: Pack, label: string): void {
  const file = 'ui/server_form.json'
  let text = pack.text(file)!
  if (text.includes(`@${NS}.input_root`)) return
  const all = parse(text).value as { main_screen_content?: { modifications?: { value?: Json }[] } }
  all.main_screen_content?.modifications?.forEach((m, i) => (Array.isArray(m.value) ? m.value : []).forEach((v, k) => {
    if (JSON.stringify(v).includes(`@${NS}.menus_root`)) text = set(text, ['main_screen_content', 'modifications', i, 'value', k, 'menus_factory', 'factory', 'control_ids', 'custom_form'], `@${NS}.input_root`)
  }))
  const at = nodeAt(parse(text).root, ['custom_form', 'modifications'])?.children?.length ?? 0
  text = insert(text, ['custom_form', 'modifications'], at, { array_name: 'bindings', operation: 'insert_back', value: [{ binding_name: '#title_text' }, { binding_type: 'view', source_property_name: `((#title_text - '${MARK}') = #title_text)`, target_property_name: '#visible' }] })
  pack.editText(file, label, text)
}

/** Our question beside the one of the game. Other questions of the game, such as those before a world is deleted, have no marker and stay as they are. */
function hookPopup(pack: Pack, label: string): void {
  const file = 'ui/popup_dialog.json', input = 'modal_dialog_popup/modal_input'
  let text = pack.text(file) ?? '{\n  "namespace": "popup_dialog"\n}\n'
  if (text.includes(`@${NS}.confirm_root`)) return
  const count = (path: string[]): number => nodeAt(parse(text).root, path)?.children?.length ?? 0
  text = insert(text, [input, 'modifications'], count([input, 'modifications']), { array_name: 'controls', operation: 'insert_back', value: [{ [`menus@${NS}.confirm_root`]: {} }] })
  text = insert(text, [`${input}/${POPUP}`, 'bindings'], count([`${input}/${POPUP}`, 'bindings']), fromPopup(`((#modal_title_text - '${MARK}') = #modal_title_text)`, '#visible'))
  pack.editText(file, label, text)
}
