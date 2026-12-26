import type { Json, JsonObject } from '../json.ts'
import { cardElements, text } from './cards.ts'
import { ART, type Skin } from './skins.ts'

/** Menus made of cards, see cards.ts. Most of them fill the whole screen, as big servers do it. */
export type CardLayout = 'lobby' | 'store' | 'pass' | 'featured' | 'news' | 'stats' | 'reward' | 'sections' | 'map'
export interface Shape {
  window: JsonObject
  elements: Record<string, Json>
  /** Over the whole screen instead of in a window. */
  full?: true
}

const NS = 'menus'
const own = { binding_type: 'collection', binding_collection_name: 'form_buttons' }
const TEXT: JsonObject = { binding_name: '#form_button_text', ...own }
const view = (source: string, target: string): JsonObject => ({ binding_type: 'view', source_property_name: source, target_property_name: target })
const HIDE_EMPTY: JsonObject[] = [TEXT, view("(not (#form_button_text = ''))", '#visible'), view('(#visible)', '#enabled')]
const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const stack = (way: 'vertical' | 'horizontal', size: Json, controls: JsonObject[], more: JsonObject = {}): JsonObject => ({ type: 'stack_panel', orientation: way, size, ...more, controls })
/** Places for the server's buttons, one beside or below the other. */
const run = (way: 'vertical' | 'horizontal', size: Json, from: number, count: number, kind: string): JsonObject => stack(way, size, Array.from({ length: count }, (_, i) => ({ [`p${from + i}@${NS}.${kind}`]: { collection_index: from + i } })), { collection_name: 'form_buttons' })
/** A place that is filled by one card. */
const cell = (size: Json, face: string, gap = 3): JsonObject => ({ type: 'panel', size, bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.card_press`]: { size: [`100% - ${gap}px`, `100% - ${gap}px`], $face: `${NS}.${face}` } }] })
const one = (index: number, inside: JsonObject): JsonObject => ({ type: 'collection_panel', size: ['100%', '100%'], collection_name: 'form_buttons', controls: [{ [`p${index}`]: { type: 'panel', collection_index: index, ...inside } }] })
const label = (value: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text: value, color: [1, 1, 1], shadow: true, layer: 2, ...more })
const scrolled = (content: string, more: JsonObject): JsonObject => ({ 'list@common.scrolling_panel': { $show_background: false, $scrolling_content: `${NS}.${content}`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 6px', '100%'], ...more } })
/** Rows that are gone when their first place is empty, so that nobody scrolls through nothing. */
const rows = (from: number, count: number, columns: number, height: number, kind: string): JsonObject => stack('vertical', ['100%', '100%c'], Array.from({ length: count }, (_, i) => ({ [`row${i}`]: { type: 'panel', size: ['100%', height], collection_index: from + i * columns, bindings: HIDE_EMPTY, controls: [{ cells: run('horizontal', ['100%', height], from + i * columns, columns, kind) }] } })), { ...place('top_left'), collection_name: 'form_buttons' })
/** The text of the form, in one line. */
const said = (more: JsonObject): JsonObject => ({ [`text@${NS}.form_text`]: { max_size: ['100%', 10], ...more } })
/** The text of the form may say how full a bar is, see progressOf in menus.ts. */
const SAID = "('%.9s' * #form_text)"
const progress = (skin: Skin, more: JsonObject): JsonObject => ({ progress: { ...skin.bar.empty, ...more, controls: [
  { fill: { ...skin.bar.full, size: ['100% - 2px', '100% - 2px'], layer: 1, clip_direction: 'left', bindings: [{ binding_name: '#form_text' }, view(`(${SAID} - '§')`, '#digits'), view("(1 - ((('1' + #digits) - 1000) / 100))", '#clip_ratio')] } },
  { words: label('#words', { max_size: ['100%', 10], bindings: [{ binding_name: '#form_text' }, view(`(#form_text - ${SAID})`, '#words')] }) },
] } })
const free = (name: string, index: number, face: string, size: Json, more: JsonObject = {}): JsonObject => ({ [`${name}@${NS}.card_free_button`]: { collection_index: index, size, $face: `${NS}.${face}`, ...more } })
/** A menu whose parts can stand anywhere, see core/ui/free.ts. */
const freely = (controls: JsonObject[]): JsonObject => ({ type: 'collection_panel', size: ['100%', '100%'], collection_name: 'form_buttons', $free: 'ui:free:', $cards: true, controls })

export const cardShapes = (skin: Skin): Record<CardLayout, Shape> => {
  const cards = cardElements(skin), more = (elements: Record<string, Json>): Record<string, Json> => ({ ...cards, ...elements })
  const freeButton: JsonObject = { type: 'panel', '$face|default': `${NS}.card_face`, size: [84, 96], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.card_press`]: { size: ['100%', '100%'] } }] }
  return {
    lobby: { full: true, window: {}, elements: more({
      lobby_body: freely([
        { tabs: stack('horizontal', ['100%', 24], ['play', 'store', 'pass', 'friends', 'stats'].map((n, i) => free(n, i, 'card_tab_face', ['20%', 24])), { ...place('top_middle'), collection_name: 'form_buttons' }) },
        free('featured', 5, 'card_face', ['27%', '100% - 90px'], { ...place('top_left', 0, 32), $icon: [64, 64] }),
        free('season', 6, 'card_row_face', ['27%', 48], place('bottom_left')),
        { player: { type: 'custom', renderer: 'live_player_renderer', size: [64, 112], ...place('center', 0, -18), layer: 5, property_bag: { '#look_at_cursor': true } } },
        free('mode', 7, 'card_row_face', ['40%', 30], place('bottom_middle', 0, -44)),
        free('start', 8, 'card_main_face', ['40%', 38], place('bottom_middle')),
        free('party', 9, 'card_banner_face', ['27%', '100% - 130px'], place('top_right', 0, 32)),
        free('discord', 10, 'card_row_face', ['27%', 40], place('bottom_right', 0, -48)),
        free('news', 11, 'card_row_face', ['27%', 40], place('bottom_right')),
      ]),
      card_free_button: freeButton,
    }) },
    store: { full: true, window: {}, elements: more({
      store_body: { type: 'panel', controls: [
        { groups: { ...run('vertical', [32, '100%c'], 0, 8, 'store_group'), ...place('top_left') } },
        said({ size: ['100% - 48px', 'default'], ...place('top_right', -8, 2), text_alignment: 'right' }),
        scrolled('store_rows', { size: ['100% - 40px', '100% - 18px'], ...place('bottom_right') }),
      ] },
      store_rows: rows(8, 6, 5, 106, 'store_card'),
      store_group: cell([32, 30], 'card_sign_face', 2),
      store_card: cell(['20%', 106], 'card_face', 4),
    }) },
    pass: { full: true, window: {}, elements: more({
      // in the middle, because a tablet has much more room than a phone
      pass_body: { type: 'panel', controls: [{ all: { type: 'panel', size: ['100%', 200], controls: [
        { steps: { ...run('horizontal', ['100% - 64px', 112], 0, 5, 'pass_step'), ...place('top_middle', 0, 6) } },
        { back: { ...run('horizontal', [28, 40], 5, 1, 'pass_turn'), ...place('top_left', 0, 42) } },
        { next: { ...run('horizontal', [28, 40], 6, 1, 'pass_turn'), ...place('top_right', 0, 42) } },
        progress(skin, { size: ['100% - 64px', 14], ...place('top_middle', 0, 126) }),
        { below: { ...run('horizontal', ['100% - 64px', 40], 7, 2, 'pass_half'), ...place('bottom_middle') } },
      ] } }] },
      pass_step: cell(['20%', 112], 'step_face', 6),
      pass_turn: cell([28, 40], 'card_tab_face', 2),
      pass_half: cell(['50%', 40], 'card_row_face', 6),
      /** The number of the step stands on the edge at the top. */
      step_face: { type: 'panel', controls: [
        { [`rarity@${NS}.card_rarity`]: {} },
        { [`icon@${NS}.icon`]: { size: [32, 32], offset: [0, -4], layer: 2 } },
        { number: skin.box({ size: [28, 14], ...place('top_middle', 0, 2), layer: 5, controls: [text('count')] }) },
        text('name', { size: ['100% - 8px', 'default'], max_size: ['100% - 8px', 20], text_alignment: 'center', ...place('bottom_middle', 0, -6) }),
        { [`tagged@${NS}.card_tagged`]: {} }, { [`state@${NS}.card_state`]: {} },
      ] },
    }) },
    featured: { window: { $size: [312, 206] }, elements: more({
      featured_body: { type: 'panel', controls: [
        { banner: { ...run('horizontal', ['100%', 74], 0, 1, 'featured_banner'), ...place('top_middle') } },
        scrolled('featured_rows', { size: ['100%', '100% - 96px'], ...place('top_middle', 0, 76) }),
        { foot: skin.box({ size: ['100%', 16], ...place('bottom_middle'), layer: 1, controls: [said({ size: ['100% - 12px', 'default'], text_alignment: 'center', layer: 1 })] }) },
      ] },
      featured_rows: rows(1, 4, 2, 42, 'featured_half'),
      featured_banner: cell(['100%', 74], 'card_banner_face'),
      featured_half: cell(['50%', 42], 'card_row_face'),
    }) },
    news: { window: { $size: [268, 206] }, elements: more({
      news_body: { type: 'panel', controls: [
        { picture: skin.box({ size: ['60%', 76], ...place('top_middle', 0, 2), layer: 1, controls: [{ of: one(0, { size: ['100%', '100%'], controls: [{ [`icon@${NS}.icon`]: { size: ['100% - 2px', '100% - 2px'], keep_ratio: false, layer: 1 } }] }) }] }) },
        scrolled('news_text', { size: ['100% - 6px', '100% - 116px'], ...place('top_middle', 0, 83) }),
        { answers: stack('horizontal', ['100%', 30], [{ [`p0@${NS}.news_first`]: { collection_index: 0 } }, { [`p1@${NS}.news_other`]: { collection_index: 1 } }], { ...place('bottom_middle'), collection_name: 'form_buttons' }) },
      ] },
      news_text: stack('vertical', ['100% - 4px', '100%c'], [{ [`text@${NS}.form_text`]: { size: ['100%', 'default'] } }], place('top_left')),
      news_first: cell(['50%', 30], 'card_main_face'),
      news_other: cell(['50%', 30], 'card_tab_face'),
    }) },
    stats: { window: { $size: [312, 206] }, elements: more({
      stats_body: { type: 'panel', controls: [
        { who: skin.box({ size: ['32%', '100%'], ...place('left_middle'), controls: [
          { player: { type: 'custom', renderer: 'live_player_renderer', size: [44, 78], ...place('top_middle', 0, 12), layer: 5, property_bag: { '#look_at_cursor': true } } },
          { [`text@${NS}.form_text`]: { size: ['100% - 12px', 'default'], max_size: ['100% - 12px', 60], text_alignment: 'center', layer: 1, ...place('top_middle', 0, 100) } },
        ] }) },
        { tabs: { ...run('horizontal', ['67%', 22], 0, 2, 'stats_tab'), ...place('top_right') } },
        scrolled('stats_rows', { size: ['67%', '100% - 26px'], ...place('bottom_right') }),
      ] },
      stats_rows: rows(2, 12, 2, 17, 'stats_line'),
      stats_tab: cell(['50%', 22], 'card_tab_face', 2),
      // nothing to press
      stats_line: { type: 'panel', size: ['50%', 17], bindings: HIDE_EMPTY, controls: [{ [`face@${NS}.card_line_face`]: {} }] },
    }) },
    reward: { full: true, window: {}, elements: more({
      reward_body: { type: 'panel', controls: [
        { rays: { type: 'image', texture: `${ART}rays`, size: [190, 190], offset: [0, -24], layer: 1, anims: [`@${NS}.reward_rays`] } },
        { picture: { type: 'panel', size: [72, 72], offset: [0, -24], layer: 3, controls: [{ of: one(0, { size: ['100%', '100%'], controls: [{ [`icon@${NS}.icon`]: { size: [72, 72], anims: [`@${NS}.reward_pop`] } }] }) }] } },
        { flash: { type: 'image', texture: 'textures/ui/White', size: ['100% + 400px', '100% + 400px'], keep_ratio: false, layer: 6, alpha: 0, anims: [`@${NS}.reward_flash`] } },
        { words: { [`type`]: 'panel', size: ['100%', 24], offset: [0, 42], layer: 4, controls: [said({ size: ['100%', 'default'], max_size: ['100%', 24], text_alignment: 'center' })] } },
        { answers: { ...run('horizontal', ['64%', 34], 0, 2, 'reward_answer'), ...place('bottom_middle', 0, -6) } },
      ] },
      reward_answer: cell(['50%', 34], 'card_main_face', 6),
      reward_flash: { anim_type: 'alpha', easing: 'out_cubic', from: 0.9, to: 0, duration: 0.6 },
      reward_pop: { anim_type: 'size', easing: 'out_back', from: [8, 8], to: [72, 72], duration: 0.45 },
      reward_rays: { anim_type: 'size', easing: 'in_out_sine', from: [180, 180], to: [206, 206], duration: 1.4, next: `@${NS}.reward_rays_back` },
      reward_rays_back: { anim_type: 'size', easing: 'in_out_sine', from: [206, 206], to: [180, 180], duration: 1.4, next: `@${NS}.reward_rays` },
    }) },
    sections: { window: { $size: [312, 206] }, elements: more({
      sections_body: freely([
        { heading: label('New game', { ...place('top_left', 3, 2), font_type: 'MinecraftTen' }) },
        ...['first', 'second', 'third'].map((n, i) => free(n, i, 'card_banner_face', [94, 70], place('top_left', 3 + i * 98, 16))),
        { heading2: label('Open games', { ...place('top_left', 3, 92), font_type: 'MinecraftTen' }) },
        ...['join', 'join2'].map((n, i) => free(n, i + 3, 'card_row_face', [290, 30], place('top_left', 3, 106 + i * 33))),
      ]),
      card_free_button: freeButton,
    }) },
    map: { window: { $size: [312, 206] }, elements: more({
      map_body: freely([
        { land: { type: 'image', texture: 'textures/ui/art/map', size: ['100%', '100%'], keep_ratio: false } },
        ...([['spawn', 134, 72], ['forest', 44, 40], ['desert', 214, 118], ['snow', 206, 22], ['islands', 62, 126]] as const).map(([n, x, y], i) => free(n, i, 'card_point_face', [26, 26], { ...place('top_left', x, y), layer: 2 })),
      ]),
      card_free_button: freeButton,
    }) },
  }
}
