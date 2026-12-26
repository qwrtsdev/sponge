import type { Json, JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import type { Component } from '../ui/components.ts'
import { artFiles, CARD_ART, filesFor } from './art.ts'
import { cardElements } from './cards.ts'
import type { Skin } from './skins.ts'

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
  /** Something else for its picture, for a piece that shows nothing without values from the server. */
  shot?: (skin: Skin) => JsonObject
}
export const GROUPS = { box: 'Containers', button: 'Buttons', choice: 'Toggles and tabs', look: 'Bars and gradients', move: 'Animated objects', game: 'Game renderers', card: 'Card values' } as const

const NS = 'pieces'

// ---- building blocks ----

const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const label = (text: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text, color: [1, 1, 1], shadow: true, ...more })
const make = (name: string, base: string, body: JsonObject, parts: Record<string, Json> = {}): Component => ({ name, key: base ? `${name}@${base}` : name, body: whole(base, body), parts: Object.keys(parts).length ? { [NS]: parts } : {}, files: filesFor([body, parts]) })

/** What comes together moves together. Buttons and switches are one thing anyway. */
const whole = (base: string, body: JsonObject): JsonObject => (body.type === 'toggle' || (base && base !== 'common.scrolling_panel') || !(body.controls || body.grid_item_template || base) ? body : { ...body, $grouped: true })
/** Room for other things, which can be picked by themselves. */
const FRAME: JsonObject = { $grouped: false }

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

/** One value of a card, for faces of your own. It reads the text of the button that it is in, see cards.ts. */
const cardPiece = (id: string, name: string, help: string, words: string, sample: string, more: JsonObject = {}): Piece => ({
  id: `card_${id}`, group: 'card', name, help, words: `card value field ${words}`, shot: (): JsonObject => (sample ? { type: 'panel', size: [70, 20], controls: [{ text: label(sample, more) }] } : { type: 'image', texture: `textures/ui/menus/${id === 'state' ? 'state_7' : 'rare_4'}`, size: [40, 34] }),
  make: (_, skin) => ({ name: id, key: `${id}@menus.card_${id}`, body: { ...more, ...(sample ? {} : { size: ['100%', '100%'] }) }, parts: { menus: { [`card_${id}`]: cardElements(skin)[`card_${id}`]! } }, files: sample ? [] : artFiles(CARD_ART) }),
})

export const PIECES: Piece[] = [
  // boxes and lists
  { id: 'window', group: 'box', name: 'Window', help: 'Frame with a title, a close button and room for more', words: 'dialog frame title', make: (n, skin) => make(`window${n}`, '', {
    type: 'panel', size: [200, 130], controls: [...skin.window({ text: 'Title' }), skin.close, { content: { type: 'panel', ...FRAME, size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3 } }],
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
          { content: { type: 'panel', ...FRAME, size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3, controls: [{ text: label('Text', { ...skin.onWindow, ...place('top_left', 2, 2) }) }] } },
        ],
      } },
    ] })
  } },
  { id: 'drawer', group: 'box', name: 'Side drawer', help: 'A button that opens a panel at the left edge, without the server', words: 'hamburger sidebar menu slide navigation', make: (n, skin) => {
    const [plain, over] = skin.press((ink) => ({ sign: { type: 'image', texture: 'textures/ui/menus/menu', color: ink, size: [10, 10], layer: 1 } })) as [JsonObject, JsonObject], cross = (name: string): JsonObject => ({ type: 'panel', controls: [{ cross: { type: 'image', texture: `textures/ui/close_button_${name}${skin.id === 'sponge' ? '_light' : ''}`, size: [15, 15] } }] })
    const choice = (index: number, more: JsonObject): JsonObject => toggle(`drawer${n}`, { radio_toggle_group: true, toggle_group_forced_index: index, toggle_group_default_selected: 0, ...more })
    return make(`drawer${n}`, '', { type: 'panel', size: [24, 24], controls: [
      { [`drawer${n}_open`]: choice(1, { controls: [{ on: plain.default! }, { off: plain.default! }, { on_over: over.hover! }, { off_over: over.hover! }] }) },
      { [`drawer${n}_panel`]: {
        type: 'input_panel', modal: true, size: [130, 170], ...place('top_left', -4, -4), layer: 25,
        button_mappings: [{ from_button_id: 'button.menu_cancel', to_button_id: 'button.menu_exit', mapping_type: 'global' }],
        bindings: [{ binding_type: 'view', source_control_name: `drawer${n}_open`, source_property_name: '#toggle_state', target_property_name: '#visible' }],
        controls: [
          ...skin.window({ text: 'Menu' }).map((p): JsonObject => (p.inside ? { inside: { ...(p.inside as JsonObject), alpha: 1 } } : p)),
          { [`drawer${n}_close`]: choice(0, { size: [21, 21], ...place('top_right', -3, 3), layer: 6, controls: [{ on: cross('default') }, { off: cross('default') }, { on_over: cross('hover') }, { off_over: cross('hover') }] }) },
          { content: { type: 'stack_panel', ...FRAME, size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3, controls: [{ text: label('Text', skin.onWindow) }] } },
        ],
      } },
    ] })
  } },
  { id: 'scroll', group: 'box', name: 'Scroll area', help: 'What does not fit can be scrolled', words: 'list', make: (n) => make(`scroll${n}`, 'common.scrolling_panel', {
    size: [120, 70], $show_background: false, $scrolling_content: `${NS}.scroll${n}_content`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 8px', '100%'],
  }, { [`scroll${n}_content`]: { type: 'stack_panel', ...FRAME, size: ['100%', '100%c'], ...place('top_left'), controls: [1, 2, 3, 4, 5, 6].map((i) => ({ [`entry${i}`]: { type: 'panel', size: ['100%', 16], controls: [{ text: label(`Line ${i}`, place('left_middle', 4)) }] } })) } }) },
  { id: 'grid', group: 'box', name: 'Grid cells', help: 'The same thing in rows and columns', words: 'grid table slots', make: (n, { cell }) => make(`grid${n}`, '', {
    type: 'grid', size: [cell.size * 3, cell.size * 2], grid_dimensions: [3, 2], grid_item_template: `${NS}.grid${n}_cell`,
  }, { [`grid${n}_cell`]: { type: 'panel', size: [cell.size, cell.size], controls: [{ back: cell.field }] } }) },
  { id: 'frame', group: 'box', name: 'Frame', help: 'Dark box behind other things', words: 'background slot panel', make: (n, skin) => make(`frame${n}`, '', skin.box({ size: [100, 50] })) },
  { id: 'line', group: 'box', name: 'Line', help: 'Separates what is above and below', words: 'divider separator', make: (n, skin) => make(`line${n}`, '', { ...skin.line }) },
  // buttons
  { id: 'text_button', group: 'button', name: 'Text button', help: 'Changes under the mouse and when pressed', words: 'press click', make: (n, skin) => button(n, [90, 26], skin.press((ink) => ({ face: words('Button', ink, skin) }))) },
  { id: 'picture_button', group: 'button', name: 'Picture button', help: 'With a picture instead of a text', words: 'icon press click', make: (n, skin) => button(n, [26, 26], skin.press(() => ({ face: { ...skin.star, layer: 1 } }))) },
  { id: 'hint', group: 'button', name: 'Button with tooltip', help: 'Shows a note beside the pointer', words: 'tooltip hover note', make: (n, skin) => {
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
    const page = (i: number, text: string): JsonObject => ({ [`page${i}`]: { type: 'panel', ...FRAME, bindings: [{ binding_type: 'view', source_control_name: `tabs${n}_${i}`, source_property_name: '#toggle_state', target_property_name: '#visible' }], controls: [{ text: { type: 'label', text, ...skin.onButton, color: [1, 1, 1] } }] } })
    return make(`tabs${n}`, '', { type: 'panel', size: [180, 90], controls: [
      { bar: { type: 'stack_panel', orientation: 'horizontal', size: ['100%', 22], ...place('top_left'), layer: 2, controls: [tab(0, 'First'), tab(1, 'Second')] } },
      { pages: skin.box({ size: ['100%', '100% - 22px'], ...place('bottom_left'), controls: [page(0, 'First page'), page(1, 'Second page')] }) },
    ] }, { [name]: toggle('$group', { size: ['50%', '100%'], radio_toggle_group: true, toggle_group_forced_index: '$index', toggle_group_default_selected: 0, controls: skin.tab((ink) => ({ text: words('$text', ink, skin) })) }) })
  } },
  // pictures and colors
  { id: 'progress', group: 'look', name: 'Progress bar', help: 'clip ratio is the part that is still empty', words: 'loading level health', make: (n, { bar }) => make(`progress${n}`, '', { ...bar.empty, size: bar.size, controls: [{ fill: { ...bar.full, layer: 1, clip_direction: 'left', clip_ratio: 0.3 } }] }) },
  { id: 'gradient', group: 'look', name: 'Gradient', help: 'From one color to another, also see-through', words: 'fade shade', make: (n) => make(`gradient${n}`, '', { type: 'custom', renderer: 'gradient_renderer', size: [120, 50], color1: [0, 0, 0, 0], color2: [0, 0, 0, 0.85], gradient_direction: 'vertical' }) },
  { id: 'speech', group: 'look', name: 'Speech bubble', help: 'A light box with a tail, for a figure or a picture beside it', words: 'comic talk say balloon', make: (n) => make(`speech${n}`, '', { type: 'panel', size: [130, 34], controls: [
    { box: { type: 'image', texture: 'textures/ui/menus/speech', size: ['100% - 6px', '100%'], ...place('right_middle'), controls: [{ text: { type: 'label', text: 'Something to say', color: [0.13, 0.13, 0.15], size: ['100% - 12px', 'default'], layer: 1 } }] } },
    { tail: { type: 'image', texture: 'textures/ui/menus/tail', size: [7, 7], ...place('left_middle', 0, 3), layer: 1 } },
  ] }) },
  { id: 'ribbon', group: 'look', name: 'Ribbon', help: 'A band with folded ends, over the edge of a box', words: 'banner title label heading', make: (n) => make(`ribbon${n}`, '', { type: 'image', texture: 'textures/ui/menus/ribbon', size: [90, 16], controls: [{ text: label('Ribbon', { layer: 1, offset: [0, -1] }) }] }) },
  { id: 'dots', group: 'look', name: 'Page dots', help: 'Shows which of several pages is open', words: 'pagination pages indicator', make: (n) => make(`dots${n}`, '', { type: 'stack_panel', orientation: 'horizontal', size: ['100%c', 6], controls: [0, 1, 2, 3, 4].map((i) => ({ [`dot${i}`]: { type: 'panel', size: [10, 6], controls: [{ dot: { type: 'image', texture: 'textures/ui/White', color: i ? [0.5, 0.5, 0.52] : [1, 1, 1], size: i ? [4, 4] : [6, 6] } }] } })) }) },
  // things that move. The chains are written so that they are right in the game, which holds the last value while it waits
  { id: 'ring', group: 'move', name: 'Loading spinner', help: 'Turns until the menu is closed', words: 'wait spinner busy', make: (n, { id }) => make(`ring${n}`, '', { type: 'image', ...(id === 'sponge' ? { texture: 'textures/ui/menus/ring', uv_size: [14, 14] } : { texture: 'textures/ui/loading_spin', uv_size: [7, 7] }), size: [14, 14], uv: `@${NS}.ring${n}_turn` }, {
    [`ring${n}_turn`]: { anim_type: 'flip_book', initial_uv: [0, 0], ...(id === 'sponge' ? { frame_count: 8, frame_step: 14 } : { frame_count: 10, frame_step: 7 }), fps: 10, orientation: 'horizontal' },
  }) },
  { id: 'shine', group: 'move', name: 'Shine effect', help: 'Every three seconds. Lay it over a button or a picture', words: 'shine gloss glint flash', make: (n) => {
    const half = (at: string, one: number, two: number): JsonObject => ({ type: 'custom', renderer: 'gradient_renderer', size: ['50%', '100%'], ...place(at), color1: [1, 1, 1, one], color2: [1, 1, 1, two], gradient_direction: 'horizontal' })
    return make(`shine${n}`, '', { type: 'panel', size: [90, 40], clips_children: true, layer: 10, controls: [{ light: { type: 'panel', size: [28, '100%'], ...place('left_middle'), offset: `@${NS}.shine${n}_run`, controls: [{ in: half('left_middle', 0, 0.55) }, { out: half('right_middle', 0.55, 0) }] } }] }, {
      [`shine${n}_run`]: { anim_type: 'offset', from: [-28, 0], to: ['100%', 0], duration: 0.8, easing: 'in_out_sine', next: `@${NS}.shine${n}_wait` },
      [`shine${n}_wait`]: { anim_type: 'wait', duration: 3, next: `@${NS}.shine${n}_run` },
    })
  } },
  { id: 'point', group: 'move', name: 'Moving arrow', help: 'Points down at something, for the first steps of new players', words: 'hint tutorial tap here guide', make: (n, skin) => make(`point${n}`, '', { type: 'panel', size: [14, 18], layer: 12, controls: [{ arrow: { ...skin.arrow, ...place('bottom_middle'), offset: `@${NS}.point${n}_down` } }] }, {
    [`point${n}_down`]: { anim_type: 'offset', from: [0, -5], to: [0, 0], duration: 0.45, easing: 'in_out_sine', next: `@${NS}.point${n}_up` },
    [`point${n}_up`]: { anim_type: 'offset', from: [0, 0], to: [0, -5], duration: 0.45, easing: 'in_out_sine', next: `@${NS}.point${n}_down` },
  }) },
  { id: 'rays', group: 'move', name: 'Light rays', help: 'Grow and shrink slowly behind something precious', words: 'sun burst glow reward shine', make: (n) => make(`rays${n}`, '', { type: 'panel', size: [96, 96], controls: [{ light: { type: 'image', texture: 'textures/ui/menus/rays', size: `@${NS}.rays${n}_grow` } }] }, {
    [`rays${n}_grow`]: { anim_type: 'size', from: ['88%', '88%'], to: ['100%', '100%'], duration: 1.4, easing: 'in_out_sine', next: `@${NS}.rays${n}_shrink` },
    [`rays${n}_shrink`]: { anim_type: 'size', from: ['100%', '100%'], to: ['88%', '88%'], duration: 1.4, easing: 'in_out_sine', next: `@${NS}.rays${n}_grow` },
  }) },
  { id: 'stripes', group: 'move', name: 'Animated pattern', help: 'Stripes that go on and on, behind other things', words: 'pattern tiles', make: (n) => make(`stripes${n}`, '', { type: 'panel', size: [120, 60], clips_children: true, controls: [
    // one tile bigger than its box, so there is never an empty edge
    { tiles: { type: 'image', texture: 'textures/ui/menus/stripes', tiled: true, uv_size: [16, 16], size: ['100% + 16px', '100% + 16px'], ...place('top_left'), color: [0.88, 0.75, 0.3], alpha: 0.18, offset: `@${NS}.stripes${n}_move` } },
  ] }, { [`stripes${n}_move`]: { anim_type: 'offset', from: [-16, 0], to: [0, 0], duration: 1.5, easing: 'linear', next: `@${NS}.stripes${n}_move` } }) },
  { id: 'news', group: 'move', name: 'News ticker', help: 'One line at a time, such as tips or news', words: 'ticker text tips', make: (n) => {
    const lines = ['First line', 'Second line', 'Third line'], steps = lines.flatMap((_, i): [string, JsonObject][] => [
      [`news${n}_hold${i}`, { anim_type: 'offset', from: [0, -10 * i], to: [0, -10 * i], duration: 2.5, easing: 'linear', next: `@${NS}.news${n}_move${i}` }],
      [`news${n}_move${i}`, { anim_type: 'offset', from: [0, -10 * i], to: [0, -10 * (i + 1)], duration: 0.3, easing: 'out_cubic', next: `@${NS}.news${n}_hold${(i + 1) % lines.length}` }],
    ])
    // the first line stands at the end once more, so that the beginning follows without a jump
    return make(`news${n}`, '', { type: 'panel', size: [130, 10], clips_children: true, controls: [{ lines: { type: 'stack_panel', size: ['100%', '100%c'], ...place('top_left'), offset: `@${NS}.news${n}_hold0`, controls: [...lines, lines[0]!].map((t, i) => ({ [`line${i}`]: { type: 'panel', size: ['100%', 10], controls: [{ text: label(t, place('left_middle')) }] } })) } }] }, Object.fromEntries(steps))
  } },
  { id: 'glow', group: 'move', name: 'Pulsing border', help: 'Shows what is important. Lay it around something', words: 'glow frame highlight', make: (n) => make(`glow${n}`, '', { type: 'image', texture: 'textures/ui/focus_border_white', size: [94, 30], color: [0.96, 0.82, 0.35], layer: 10, alpha: `@${NS}.glow${n}_in` }, {
    [`glow${n}_in`]: { anim_type: 'alpha', from: 0.3, to: 1, duration: 0.6, easing: 'in_out_sine', next: `@${NS}.glow${n}_out` },
    [`glow${n}_out`]: { anim_type: 'alpha', from: 1, to: 0.3, duration: 0.6, easing: 'in_out_sine', next: `@${NS}.glow${n}_in` },
  }) },
  { id: 'sparkle', group: 'move', name: 'Sparkles', help: 'Small stars that come and go. Lay them over something precious', words: 'stars shine rare', make: (n, skin) => {
    const star = (i: number, x: number, y: number): JsonObject => ({ [`star${i}`]: { type: 'panel', size: [9, 9], ...place('top_left', x, y), controls: [{ star: { ...skin.star, size: `@${NS}.sparkle${n}_hold${i}` } }] } })
    return make(`sparkle${n}`, '', { type: 'panel', size: [44, 34], layer: 10, controls: [star(0, 3, 2), star(1, 31, 9), star(2, 13, 22)] }, Object.fromEntries([0, 1, 2].flatMap((i): [string, JsonObject][] => [
      [`sparkle${n}_hold${i}`, { anim_type: 'size', from: [0, 0], to: [0, 0], duration: 0.1 + i * 0.45, easing: 'linear', next: `@${NS}.sparkle${n}_grow${i}` }],
      [`sparkle${n}_grow${i}`, { anim_type: 'size', from: [0, 0], to: [9, 9], duration: 0.3, easing: 'out_sine', next: `@${NS}.sparkle${n}_fade${i}` }],
      [`sparkle${n}_fade${i}`, { anim_type: 'size', from: [9, 9], to: [0, 0], duration: 0.4, easing: 'in_sine', next: `@${NS}.sparkle${n}_rest${i}` }],
      [`sparkle${n}_rest${i}`, { anim_type: 'size', from: [0, 0], to: [0, 0], duration: 0.9, easing: 'linear', next: `@${NS}.sparkle${n}_grow${i}` }],
    ])))
  } },
  { id: 'typing', group: 'move', name: 'Typewriter text', help: 'Appears letter by letter when the menu opens', words: 'typewriter terminal', make: (n) => make(`typing${n}`, '', { type: 'panel', size: [120, 10], controls: [
    { window: { type: 'panel', clips_children: true, ...place('left_middle'), size: `@${NS}.typing${n}_write`, controls: [{ text: label('Welcome back!', place('left_middle')) }] } },
  ] }, { [`typing${n}_write`]: { anim_type: 'size', from: [0, '100%'], to: ['100%', '100%'], duration: 1.6, easing: 'linear' } }) },
  // drawn by the game
  { id: 'item', group: 'game', name: 'Item', help: 'An item or block as in the inventory', words: 'icon sword block', make: (n) => make(`item${n}`, '', { type: 'custom', renderer: 'inventory_item_renderer', size: [16, 16], layer: 5, property_bag: { '#item_name': 'minecraft:diamond_sword', '#item_id_aux': 0 } }) },
  cardPiece('name', 'Card name', 'The name of a card, in a button of your own', 'title', 'Crown', {}),
  cardPiece('second', 'Second line', 'The line below the name', 'subtitle description', 'Hat', { color: [0.75, 0.75, 0.75] }),
  cardPiece('price', 'Price', 'Gone while the server sends none', 'cost money', '§e1080'),
  cardPiece('count', 'Count', 'Such as x3 or 1 / 4', 'amount number players', 'x3'),
  cardPiece('tag', 'Tag', 'A short word such as New!', 'badge new sale', 'New!'),
  cardPiece('rarity', 'Rarity frame', 'Another picture for each of six rarities', 'border color legendary', ''),
  cardPiece('state', 'State', 'Locked, chosen or done, as a layer over the card', 'lock check selected', ''),
  { id: 'player', group: 'game', name: 'Player', help: 'The model of whoever looks at the menu', words: 'skin model', make: (n) => make(`player${n}`, '', { type: 'custom', renderer: 'live_player_renderer', size: [40, 70], layer: 5, property_bag: { '#look_at_cursor': true } }) },
]

/** The first number that no piece of the pack uses yet. */
export function freeNumber(pack: Pack): number {
  const all = pack.paths().filter((p) => /^ui\/.*\.json$/.test(p)).map((p) => pack.text(p)!).join('\n'), used = new Set([...all.matchAll(/"(?:window|scroll|grid|frame|line|button|switch|check|tabs|progress|gradient|item|player|hint|popup|value|coins|quest|bar|message|timer|logo|ring|shine|stripes|news|glow|sparkle|typing)(\d+)/g)].map((m) => Number(m[1])))
  let n = 1
  while (used.has(n)) n++
  return n
}
