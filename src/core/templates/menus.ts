import { insert, nodeAt, parse, set, stringify, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { createBitmap, parseHex, type Bitmap } from '../pixel/image.ts'

/**
 * Ready-made server menus. The server sends an ordinary form whose title begins with a marker such as "ui:grid:". The pack shows one
 * of its own layouts for it and hides the game's form. Forms without a marker stay as they are, and players without the pack still
 * get a form that works.
 */
export type LayoutId = 'grid' | 'list' | 'shop' | 'question'
export const MARK = 'ui:'
export const markOf = (id: LayoutId): string => `${MARK}${id}:`

/** How many buttons each layout always needs; the server fills up with empty ones. 0: any number. */
export const PLACES: Record<LayoutId, number> = { grid: 9, list: 0, shop: 17, question: 3 }

const NS = 'menus', FILE = 'ui/menus.json', ART = 'textures/ui/menus/'

const own = { binding_type: 'collection', binding_collection_name: 'form_buttons' }
const TEXT: JsonObject = { binding_name: '#form_button_text', ...own }
/** An element without text belongs to a button the server does not use. */
const HIDE_EMPTY: JsonObject[] = [TEXT, { binding_type: 'view', source_property_name: "(not (#form_button_text = ''))", target_property_name: '#visible' }, { binding_type: 'view', source_property_name: '(#visible)', target_property_name: '#enabled' }]
const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const image = (name: string, more: JsonObject = {}): JsonObject => ({ type: 'image', texture: ART + name, ...more })
const row = (from: number, count: number, height: number, kind: string): JsonObject => ({ type: 'stack_panel', orientation: 'horizontal', size: ['100%', height], collection_name: 'form_buttons', controls: Array.from({ length: count }, (_, i) => ({ [`${kind}${i}@${NS}.${kind}`]: { collection_index: from + i } })) })

const SHARED: JsonObject = {
  /** The outer size must be fixed, because the element around it in the game's file has the size zero. */
  window: {
    type: 'panel',
    '$size|default': [280, 190],
    size: '$size',
    layer: 2,
    bindings: [
      { binding_type: 'view', source_control_name: 'menus_root', source_property_name: '(not ((#title_text - $mark) = #title_text))', target_property_name: '#visible' },
      { binding_type: 'view', source_property_name: '(#visible)', target_property_name: '#enabled' },
    ],
    controls: [
      { back: image('window', { layer: 1 }) },
      { bar: image('bar', { size: ['100% - 8px', 19], ...place('top_middle', 0, 4), layer: 2 }) },
      {
        title: {
          type: 'label',
          text: '#menu_title',
          color: [1, 1, 1],
          shadow: true,
          layer: 3,
          ...place('top_left', 11, 9),
          bindings: [{ binding_type: 'view', source_control_name: 'menus_root', source_property_name: '(#title_text - $mark)', target_property_name: '#menu_title' }],
        },
      },
      { 'close@common.close_button': { $close_button_offset: [-3, 3], layer: 6 } },
      { body: { type: 'panel', size: ['100% - 16px', '100% - 34px'], ...place('bottom_middle', 0, -8), layer: 3, controls: [{ 'content@$body': {} }] } },
    ],
  },
  'button@common.button': {
    $pressed_button_name: 'button.form_button_click',
    bindings: [{ binding_type: 'collection_details', binding_collection_name: 'form_buttons' }],
    controls: [
      { default: image('button', { controls: [{ 'face@$face': { layer: 1 } }] }) },
      { hover: image('button_hover', { controls: [{ 'face@$face': { layer: 1 } }] }) },
      { pressed: image('button_pressed', { controls: [{ 'face@$face': { layer: 1, offset: [0, 1] } }] }) },
    ],
  },
  icon: {
    type: 'image',
    size: [24, 24],
    bindings: [
      { binding_name: '#form_button_texture', binding_name_override: '#texture', ...own },
      { binding_name: '#form_button_texture_file_system', binding_name_override: '#texture_file_system', ...own },
      { binding_type: 'view', source_property_name: "(not ((#texture = '') or (#texture = 'loading')))", target_property_name: '#visible' },
    ],
  },
  button_text: { type: 'label', text: '#form_button_text', color: [1, 1, 1], shadow: true, layer: 1, size: ['100% - 6px', 'default'], text_alignment: 'center', bindings: [TEXT] },
  form_text: { type: 'label', text: '#form_text', color: [0.86, 0.85, 0.8], size: ['100%', 'default'], bindings: [{ binding_name: '#form_text' }] },
  /** Picture above, text below. */
  tile_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [20, 20], ...place('top_middle', 0, 3) } }, { [`text@${NS}.button_text`]: place('bottom_middle', 0, -4) }] },
  /** Picture on the left, text beside it. */
  line_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [20, 20], ...place('left_middle', 6) } }, { [`text@${NS}.button_text`]: { size: ['100% - 38px', 'default'], text_alignment: 'left', ...place('left_middle', 32) } }] },
  plain_face: { type: 'panel', controls: [{ [`text@${NS}.button_text`]: {} }] },
}

const PARTS: Record<LayoutId, { window: JsonObject; elements: JsonObject }> = {
  grid: {
    window: {},
    elements: {
      grid_body: { type: 'panel', controls: [{ rows: { type: 'stack_panel', orientation: 'vertical', controls: [0, 3, 6].map((from, i) => ({ [`row${i}`]: row(from, 3, 52, 'tile') })) } }] },
      tile: { type: 'panel', size: [88, 52], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: [84, 48], $face: `${NS}.tile_face` } }] },
    },
  },
  list: {
    // five lines fit without scrolling
    window: { $size: [260, 190] },
    elements: {
      list_body: {
        type: 'panel',
        controls: [
          { 'list@common.scrolling_panel': { size: ['60%', '100%'], ...place('left_middle'), $show_background: false, $scrolling_content: `${NS}.list_content`, $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 4px', '100%'] } },
          { side: image('slot', { size: ['38%', '100%'], ...place('right_middle'), controls: [{ [`text@${NS}.form_text`]: { size: ['100% - 12px', 'default'], max_size: ['100% - 12px', '100% - 10px'], layer: 1, ...place('top_middle', 0, 6) } }] }) },
        ],
      },
      list_content: { type: 'stack_panel', size: ['100%', '100%c'], ...place('top_left'), factory: { name: 'buttons', control_ids: { button: `@${NS}.list_line` } }, collection_name: 'form_buttons', bindings: [{ binding_name: '#form_button_contents', binding_name_override: '#collection_length' }] },
      list_line: { type: 'panel', size: ['100%', 31], controls: [{ [`press@${NS}.button`]: { size: ['100%', 29], $face: `${NS}.line_face` } }] },
    },
  },
  shop: {
    window: { $size: [300, 212] },
    elements: {
      shop_body: { type: 'panel', controls: [{ rows: {
        type: 'stack_panel',
        orientation: 'vertical',
        controls: [
          { tabs: row(0, 5, 22, 'tab') },
          { money: { type: 'panel', size: ['100%', 14], controls: [{ [`text@${NS}.form_text`]: { text_alignment: 'center' } }] } },
          ...[5, 9, 13].map((from, i) => ({ [`row${i}`]: row(from, 4, 47, 'ware') })),
        ],
      } }] },
      tab: { type: 'panel', size: ['20%', 22], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: ['100% - 2px', 20], $face: `${NS}.plain_face` } }] },
      ware: { type: 'panel', size: ['25%', 47], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: ['100% - 3px', 45], $face: `${NS}.ware_face` } }] },
      ware_face: { type: 'panel', controls: [{ [`icon@${NS}.icon`]: { size: [16, 16], ...place('top_middle', 0, 3) } }, { [`text@${NS}.button_text`]: place('bottom_middle', 0, -4) }] },
    },
  },
  question: {
    window: { $size: [230, 120] },
    elements: {
      question_body: {
        type: 'panel',
        controls: [
          { [`text@${NS}.form_text`]: { size: ['100% - 10px', 'default'], text_alignment: 'center', ...place('top_middle', 0, 8) } },
          { answers: { ...row(0, 3, 28, 'answer'), size: ['100%c', 28], ...place('bottom_middle') } },
        ],
      },
      answer: { type: 'panel', size: [70, 28], bindings: HIDE_EMPTY, controls: [{ [`press@${NS}.button`]: { size: [66, 26], $face: `${NS}.plain_face` } }] },
    },
  },
}

// ---- pictures: the edge on top is light, the one below is thick and dark, like a block ----

export const MENU_ART: Record<string, [string, number]> = {
  window: ['kkkkkkkkkkkk kaaaaaaaaaak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kabbbbbbbbak kaaaaaaaaaak kccccccccccc kkkkkkkkkkkk'.replace('kccccccccccc', 'kcccccccccck'), 4],
  bar: ['yyyyyyyy yYYYYYYy yYYYYYYy yYYYYYYy yYYYYYYy yYYYYYYy zzzzzzzz zzzzzzzz', 3],
  button: ['kkkkkkkkkk kddddddddk keeeeeeeek keeeeeeeek keeeeeeeek keeeeeeeek keeeeeeeek kffffffffk kffffffffk kkkkkkkkkk', 4],
  button_hover: ['yyyyyyyyyy yggggggggy yhhhhhhhhy yhhhhhhhhy yhhhhhhhhy yhhhhhhhhy yhhhhhhhhy yiiiiiiiiy yiiiiiiiiy yyyyyyyyyy', 4],
  button_pressed: ['yyyyyyyyyy yiiiiiiiiy yiiiiiiiiy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yjjjjjjjjy yyyyyyyyyy', 4],
  slot: ['kkkkkkkk kllllllk kllllllk kllllllk kllllllk kllllllk kllllllk mmmmmmmm', 2],
}
const INKS: Record<string, string> = { k: '17150f', a: '4a463a', b: '2f2c24', c: '211f19', y: 'e0c04c', Y: '8a7226', z: '5e4d18', d: '6a6453', e: '524d3f', f: '37342a', g: '8d8569', h: '6e674f', i: '4b4636', j: '3d3a2f', l: '211f19', m: '4a463a' }

export function pictureOf([rows, slices]: readonly [string, number]): { bitmap: Bitmap; slices: number } {
  const lines = rows.split(' ')
  return { bitmap: createBitmap(lines[0]!.length, lines.length, Uint32Array.from(lines.join(''), (c) => (c === '.' ? 0 : parseHex(INKS[c]!)!))), slices }
}

// ---- putting it into a pack ----

/** Adds a layout. What is there already stays, so several layouts can be added one after the other. */
export const addMenu = (pack: Pack, id: LayoutId): void => pack.together('Add menu', () => putMenu(pack, id))
function putMenu(pack: Pack, id: LayoutId): void {
  const label = 'Add menu'
  let text = pack.text(FILE) ?? `{\n  // Menus for forms whose title begins with "${MARK}". Made with Sponge, change what you like.\n  "namespace": "${NS}"\n}\n`
  if (!nodeAt(parse(text).root, ['menus_root'])) text = set(text, ['menus_root'], { type: 'panel', bindings: [{ binding_name: '#title_text' }], controls: [] })
  if (!hasChild(text, id)) text = insert(text, ['menus_root', 'controls'], 99, { [`${id}@${NS}.window`]: { $mark: markOf(id), $body: `${NS}.${id}_body`, ...PARTS[id].window } })
  for (const [name, body] of Object.entries({ ...PARTS[id].elements, ...SHARED })) if (!nodeAt(parse(text).root, [name]) && !Object.keys(parse(text).value as JsonObject).some((k) => k.split('@')[0] === name.split('@')[0])) text = set(text, [name], body)
  pack.editText(FILE, label, text)
  listFile(pack, FILE, label)
  hookForms(pack, label)
  for (const name of Object.keys(MENU_ART)) {
    if (pack.has(`${ART}${name}.png`)) continue
    const { bitmap, slices } = pictureOf(MENU_ART[name]!)
    pack.writeBitmap(`${ART}${name}.png`, bitmap)
    pack.editText(`${ART}${name}.json`, label, `${stringify({ nineslice_size: slices, base_size: [bitmap.width, bitmap.height] })}\n`)
  }
}

const hasChild = (text: string, id: string): boolean => (nodeAt(parse(text).root, ['menus_root', 'controls'])?.children ?? []).some((c) => String(c.children?.[0]?.children?.[0]?.value ?? '').split('@')[0] === id)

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

/** Quieter texts on the screen: a framed line above the hotbar and a scoreboard without the red numbers. */
export const addHud = (pack: Pack): void => pack.together('Add screen texts', () => putHud(pack))
function putHud(pack: Pack): void {
  const label = 'Add screen texts'
  const put = (file: string, namespace: string, changes: JsonObject) => {
    let text = pack.text(file) ?? `{\n  "namespace": "${namespace}"\n}\n`
    for (const [k, v] of Object.entries(changes)) if (!nodeAt(parse(text).root, [k])) text = set(text, [k], v)
    pack.editText(file, label, text)
  }
  put('ui/hud_screen.json', 'hud', { hud_actionbar_text: { texture: `${ART}slot`, size: ['100%c + 16px', '100%c + 8px'] } })
  put('ui/scoreboards.json', 'scoreboard', {
    'scoreboard_sidebar/main': { texture: `${ART}slot`, size: ['100%cm + 12px', '100%c + 6px'] },
    'scoreboard_sidebar/main/lists/horizontal_padding': { size: [0, 0] },
    'scoreboard_sidebar/main/lists/scores': { ignored: true },
  })
  const { bitmap, slices } = pictureOf(MENU_ART['slot']!)
  if (!pack.has(`${ART}slot.png`)) {
    pack.writeBitmap(`${ART}slot.png`, bitmap)
    pack.editText(`${ART}slot.json`, label, `${stringify({ nineslice_size: slices, base_size: [bitmap.width, bitmap.height] })}\n`)
  }
}

// ---- code for the server ----

export interface FormSample {
  title: string
  text: string
  buttons: { text: string; picture: string }[]
}

const quote = (s: string, q: string): string => q + s.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(q, `\\${q}`) + q

/** Code that opens this menu. Written so that it can be pasted and then filled with life. */
export function serverCode(f: FormSample, language: 'java' | 'js'): string {
  const layout = (Object.keys(PLACES) as LayoutId[]).find((id) => f.title.startsWith(markOf(id))), places = layout ? PLACES[layout] : 0
  // empty ones at the end are filled up by a loop
  const used = f.buttons.slice(0, f.buttons.findLastIndex((b) => b.text || b.picture) + 1)
  if (language === 'java') {
    const q = (s: string) => quote(s, '"'), pictures = used.map((b) => b.picture).filter(Boolean)
    // the folder that all pictures share is written only once
    let folder = pictures[0]?.replace(/[^/]*$/, '') ?? ''
    while (!pictures.every((p) => p.startsWith(folder))) folder = folder.replace(/[^/]*\/$/, '')
    return [
      '// PowerNukkitX',
      'import org.powernukkitx.Player;',
      ...(pictures.length ? ['import org.powernukkitx.form.element.simple.ButtonImage;'] : []),
      'import org.powernukkitx.form.window.SimpleForm;',
      '',
      'void openMenu(Player player) {',
      `    SimpleForm form = new SimpleForm(${q(f.title)}, ${q(f.text)});`,
      ...used.map((b, i) => (b.text || b.picture ? `    form.addButton(${q(b.text)}, ${b.picture ? `picture(${q(b.picture.slice(folder.length))}), ` : ''}p -> chosen(p, ${i}));` : '    form.addButton(""); // stays empty')),
      ...(places > used.length ? [`    for (int i = ${used.length}; i < ${places}; i++) form.addButton(""); // the layout has ${places} places`] : []),
      '    form.send(player);',
      '}',
      '',
      'void chosen(Player player, int button) {',
      '    player.sendMessage("Button " + button);',
      '}',
      '',
      ...(pictures.length ? ['ButtonImage picture(String name) {', `    return new ButtonImage(ButtonImage.Type.PATH, ${folder ? `${q(folder)} + ` : ''}name);`, '}', ''] : []),
    ].join('\n')
  }
  const q = (s: string) => quote(s, "'")
  return [
    "// Script API. Use ActionFormData: the newer CustomForm is not drawn with JSON UI",
    "import { ActionFormData } from '@minecraft/server-ui'",
    '',
    'export async function openMenu(player) {',
    `  const form = new ActionFormData().title(${q(f.title)}).body(${q(f.text)})`,
    ...used.map((b) => `  form.button(${q(b.text)}${b.picture ? `, ${q(b.picture)}` : ''})`),
    ...(places > used.length ? [`  for (let i = ${used.length}; i < ${places}; i++) form.button('') // the layout has ${places} places`] : []),
    '  const answer = await form.show(player)',
    '  if (answer.canceled) return',
    ...used.flatMap((b, i) => (b.text || b.picture ? [`  if (answer.selection === ${i}) player.sendMessage(${q(`You chose ${b.text.replace(/§./g, '').split('\n')[0] || `button ${i}`}`)})`] : [])),
    '}',
    '',
  ].join('\n')
}
