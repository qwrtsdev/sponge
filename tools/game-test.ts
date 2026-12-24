/**
 * Makes an addon that shows every menu and every piece of Sponge in the real game, one after the other. No server is needed: open the
 * file with Minecraft, make a world with both packs, and use the compass.
 *
 *   node tools/game-test.ts [out.mcaddon]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zipSync, type Zippable } from 'fflate'
import { sceneFor } from '../src/app/kits.ts'
import { stringify, type Json, type JsonObject } from '../src/core/json.ts'
import { createPack, spongeIcon } from '../src/core/pack/create.ts'
import { addMenu, listFile, PLACES, type LayoutId } from '../src/core/templates/menus.ts'
import { newSheet, sheetPath } from '../src/core/pixel/glyphs.ts'
import { encodePng } from '../src/core/pixel/png.ts'
import { PIECES } from '../src/core/templates/pieces.ts'
import { SKINS } from '../src/core/templates/skins.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { putComponent } from '../src/core/ui/components.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../src/core/ui/screen.ts'

/** One thing to look at. "ui" is a form of ours, "input" one with fields, "title" goes to the screen, "game" is a form without a mark. */
interface Test {
  name: string
  look: string
  kind: 'ui' | 'input' | 'title' | 'game'
  title: string
  text?: string
  buttons?: { text: string; picture: string }[]
}
const tests: Test[] = [], pack = createPack('Sponge test', 'Every menu and piece of Sponge')
for (const f of readdirSync('public/kits')) pack.editTexts('x', [[`textures/ui/icons/${f}`, new Uint8Array(readFileSync(`public/kits/${f}`))]])

// ---- the four menus ----

/** The form with fields has a test of its own below. */
const SIMPLE = (Object.keys(PLACES) as LayoutId[]).filter((id) => id !== 'input')
const LOOK: Partial<Record<LayoutId, string>> = { grid: 'Nine tiles with pictures. A tile gets a yellow edge under the finger or mouse.', list: 'Lines on the left that scroll, a text on the right.', shop: 'Five categories, the money, twelve wares.', question: 'A text and two answers.' }
for (const id of SIMPLE) {
  addMenu(pack, id)
  const s = sceneFor(id), buttons = s.buttons.map(({ text, picture }) => ({ text, picture }))
  while (buttons.length < PLACES[id]) buttons.push({ text: '', picture: '' })
  tests.push({ name: `Menu: ${id}`, look: LOOK[id]!, kind: 'ui', title: s.title, text: s.text, buttons })
}

// ---- the pieces, each in a window of its own ----

const LOOKS: Record<string, string> = {
  window: 'A window in the window. Its X closes.', scroll: 'Six lines, about four are seen. Wheel, finger and the bar scroll.', grid: 'Six dark boxes, 3 by 2.', frame: 'One dark box.', line: 'A thin line.', text_button: 'Changes under the mouse and when pressed.', picture_button: 'The same with a star.',
  close: 'A second X, a bit lower than the first one.', switch: 'Gray, knob left. A click turns it yellow, knob right.', check: 'A click sets and removes the tick.', tabs: 'First page is shown. A click on Second shows the second page, without closing.', progress: 'About two thirds are yellow.',
  gradient: 'See-through on top, black below.', item: 'A diamond sword.', player: 'Your own model. It looks at the mouse.',
}
pack.editTexts('x', [['ui/test.json', '{\n  "namespace": "test"\n}\n']])
listFile(pack, 'ui/test.json', 'x')
const library = (): Library => new Library(packSources(pack), builtinLibrary())
const add = (file: string, entries: JsonObject): void => {
  const all = pack.json(file) as JsonObject
  pack.editTexts('x', [[file, `${stringify({ ...all, ...entries })}\n`]])
}
const window = (id: string, body: string, size: Json = [240, 170]): JsonObject => ({ [`${id}@menus.window`]: { $mark: `ui:${id}:`, $body: body, $size: size } })
const menus = (more: JsonObject): void => {
  const all = pack.json('ui/menus.json') as { menus_root: { controls: Json[] } }
  all.menus_root.controls.push(more)
  pack.editTexts('x', [['ui/menus.json', `${stringify(all as unknown as Json)}\n`]])
}
PIECES.forEach((p, i) => {
  add('ui/test.json', { [`p_${p.id}`]: { type: 'panel', controls: [] } })
  const lib = library(), root = openScreen(lib, `test.p_${p.id}`, { width: 480, height: 270, sample: { values: {}, collections: {} } }).root!
  putComponent(pack, lib, root, p.make(i + 1, SKINS.sponge))
  menus(window(`t_${p.id}`, `test.p_${p.id}`))
  tests.push({ name: `Piece: ${p.name}`, look: LOOKS[p.id] ?? p.help, kind: 'ui', title: `ui:t_${p.id}:${p.name}`, text: '', buttons: [{ text: 'one', picture: '' }] })
})

// ---- the look of the game: the four menus and the pieces again ----

for (const id of SIMPLE) {
  const other = createPack('x', '')
  addMenu(other, id, 'minecraft')
  const all = other.json('ui/menus.json') as JsonObject, entry = (all.menus_root as { controls: JsonObject[] }).controls[0]!, [key, body] = Object.entries(entry)[0]!
  const mine = pack.json('ui/menus.json') as JsonObject
  pack.editTexts('x', [['ui/menus.json', `${stringify({ ...mine, ...Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('mc_'))) })}\n`]])
  menus({ [`mc${key}`]: { ...(body as JsonObject), $mark: `ui:mc${id}:` } })
  const s = sceneFor(id, 'minecraft'), buttons = s.buttons.map(({ text, picture }) => ({ text, picture }))
  while (buttons.length < PLACES[id]) buttons.push({ text: '', picture: '' })
  tests.push({ name: `Minecraft look: ${id}`, look: 'Gray like the normal menus of the game, dark inside. Buttons get a white edge and white text under the finger or mouse.', kind: 'ui', title: s.title.replace(/^ui:/, 'ui:mc'), text: s.text, buttons })
}
{
  const shown = ['window', 'text_button', 'picture_button', 'switch', 'check', 'tabs', 'progress', 'grid', 'frame', 'line']
  shown.forEach((id, i) => {
    const p = PIECES.find((x) => x.id === id)!
    add('ui/test.json', { [`m_${id}`]: { type: 'panel', controls: [] } })
    const lib = library(), root = openScreen(lib, `test.m_${id}`, { width: 480, height: 270, sample: { values: {}, collections: {} } }).root!
    putComponent(pack, lib, root, p.make(50 + i, SKINS.minecraft))
    menus({ [`m_${id}@menus.mc_window`]: { $mark: `ui:m_${id}:`, $body: `test.m_${id}`, $size: [240, 170] } })
    tests.push({ name: `Minecraft look: ${p.name}`, look: `${LOOKS[id]?.replace(/yellow/g, 'filled') ?? p.help} In the pictures of the game.`, kind: 'ui', title: `ui:m_${id}:${p.name}`, text: '', buttons: [{ text: 'one', picture: '' }] })
  })
}

// ---- own characters in three sizes ----

for (const [page, field] of [[0xe2, 8], [0xe3, 16], [0xe4, 32]] as const) pack.editTexts('x', [[sheetPath(page), encodePng(newSheet(field, true))]])
tests.push({ name: 'Own characters', look: 'Behind each normal A stands an own one: first as high as the letter, then twice, then four times as high.', kind: 'game', title: 'Own characters', text: 'Normal A, own \ue241\n\nNormal A, own \ue341\n\n\nNormal A, own \ue441\n\n', buttons: [{ text: 'Own \ue250\ue26c\ue261\ue279', picture: '' }] })

// ---- the other way to build tabs: the page lies in the pressed tab ----

const press: Json = [{ from_button_id: 'button.menu_select', to_button_id: 'button.menu_select', mapping_type: 'pressed' }, { from_button_id: 'button.menu_ok', to_button_id: 'button.menu_ok', mapping_type: 'focused' }]
const states = (on: string, off: string): JsonObject => Object.fromEntries(['', 'hover_', 'locked_', 'locked_hover_'].flatMap((s) => [[`checked_${s}control`, on], [`unchecked_${s}control`, off]]))
const label = (text: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text, color: [1, 1, 1], shadow: true, layer: 1, ...more })
add('ui/test.json', {
  inner_tab: { type: 'toggle', size: [70, 22], toggle_name: 'inner', radio_toggle_group: true, toggle_group_forced_index: '$index', toggle_group_default_selected: 0, ...states('on', 'off'), button_mappings: press, controls: [
    { on: { type: 'panel', controls: [{ face: { type: 'image', texture: 'textures/ui/menus/bar', controls: [{ text: label('$text') }] } }, { page: label('$page', { offset: ['$move', 50] }) }] } }, { off: { type: 'image', texture: 'textures/ui/menus/button', controls: [{ text: label('$text') }] } } ] },
  inner_tabs: { type: 'panel', controls: [{ bar: { type: 'stack_panel', orientation: 'horizontal', size: [140, 22], controls: [{ 'a@test.inner_tab': { $index: 0, $text: 'First', $page: 'Page one', $move: 35 } }, { 'b@test.inner_tab': { $index: 1, $text: 'Second', $page: 'Page two', $move: -35 } }] } }] },
  hint_body: { type: 'panel', controls: [{ 'button@common.button': { size: [110, 26], $pressed_button_name: 'button.form_button_click', bindings: [{ binding_type: 'collection_details', binding_collection_name: 'form_buttons' }], controls: [
    { default: { type: 'image', texture: 'textures/ui/menus/button', controls: [{ text: label('Point at me') }] } },
    { hover: { type: 'image', texture: 'textures/ui/menus/button_hover', controls: [{ text: label('Point at me') }, { hint: { type: 'custom', renderer: 'hover_text_renderer', layer: 5, allow_clipping: false, property_bag: { '#hover_text': '§eCosts 10 coins\n§7A second line' } } }] } },
    { pressed: { type: 'image', texture: 'textures/ui/menus/button_pressed', controls: [{ text: label('Point at me') }] } } ] } }] },
  // the rows of the input form are the game's own, only the switch is ours
  input_body: { type: 'panel', controls: [
    { 'rows@common.scrolling_panel': { size: ['100%', '100% - 32px'], anchor_from: 'top_middle', anchor_to: 'top_middle', $show_background: false, $scrolling_content: 'test.input_rows', $scroll_size: [5, '100% - 2px'], $scrolling_pane_size: ['100% - 8px', '100%'] } },
    { 'send@common_buttons.light_text_button': { size: [120, 26], anchor_from: 'bottom_middle', anchor_to: 'bottom_middle', $pressed_button_name: 'button.submit_custom_form', $button_text: '#submit_text', $button_text_binding_type: 'global', $button_binding_condition: 'once' } },
  ] },
  input_rows: { type: 'stack_panel', size: ['100% - 6px', '100%c'], anchor_from: 'top_left', anchor_to: 'top_left', collection_name: 'custom_form', factory: { name: 'buttons', control_ids: {
    label: '@server_form.custom_label', header: '@server_form.custom_header', divider: '@settings_common.option_group_section_divider', toggle: '@test.row_toggle', slider: '@server_form.custom_slider', step_slider: '@server_form.custom_step_slider', dropdown: '@server_form.custom_dropdown', input: '@server_form.custom_input', multiselect: '@server_form.custom_multiselect' } },
    bindings: [{ binding_name: '#custom_form_length', binding_name_override: '#collection_length' }] },
  'row_toggle@server_form.custom_toggle': { $control_name: 'test.toggle_control' },
  'toggle_control@settings_common.option_toggle_control': Object.fromEntries(['', 'hover_', 'locked_', 'locked_hover_'].flatMap((s) => [[`$checked_${s}control`, 'test.switch_on'], [`$unchecked_${s}control`, 'test.switch_off']])),
  switch_on: { type: 'image', texture: 'textures/ui/menus/switch_on', size: [30, 15], anchor_from: 'left_middle', anchor_to: 'left_middle' },
  switch_off: { type: 'image', texture: 'textures/ui/menus/switch_off', size: [30, 15], anchor_from: 'left_middle', anchor_to: 'left_middle' },
  input_root: { type: 'panel', controls: [{ menus_root: { type: 'panel', bindings: [{ binding_name: '#title_text' }], controls: [window('input', 'test.input_body', [260, 200])] } }] },
  // ---- on the screen ----
  latch: { type: 'panel', size: [0, 0], property_bag: { '#saved': '' }, bindings: [{ binding_name: '#hud_title_text_string' }, { binding_name: '#hud_title_text_string', binding_name_override: '#saved', binding_condition: 'visibility_changed' },
    { binding_type: 'view', source_property_name: '((($cut * #hud_title_text_string) = $key) and (not (#hud_title_text_string = #saved)))', target_property_name: '#visible' }] },
  coins: { type: 'image', texture: 'textures/ui/menus/slot', size: ['100%c + 12px', 16], anchor_from: 'top_right', anchor_to: 'top_right', offset: [-6, 40], controls: [{ text: label('#t', { localize: false, bindings: [{ binding_type: 'view', source_control_name: 'coins_latch', source_property_name: "('§r' + (#saved - 'coins:'))", target_property_name: '#t' }] }) }] },
  health: { type: 'image', texture: 'textures/ui/menus/slot', size: [104, 8], anchor_from: 'top_right', anchor_to: 'top_right', offset: [-6, 60], controls: [{ fill: { type: 'image', texture: 'textures/ui/White', color: [0.88, 0.75, 0.3], size: [100, 4], keep_ratio: false, layer: 1, clip_direction: 'left', bindings: [
    { binding_type: 'view', source_control_name: 'hp_latch', source_property_name: "((#saved - 'hp:') - 0)", target_property_name: '#n' }, { binding_type: 'view', source_property_name: '((100 - #n) * .01)', target_property_name: '#clip_ratio' }] } }] },
  note: { type: 'image', texture: 'textures/ui/menus/window', size: [150, 34], anchor_from: 'top_middle', anchor_to: 'top_middle', layer: 60, visible: "(not (($title_text - 'note:') = $title_text))", anims: ['@test.note_in'], controls: [{ text: label("($title_text - 'note:')") }] },
  note_in: { anim_type: 'offset', easing: 'out_cubic', from: [0, -40], to: [0, 6], duration: 0.25, next: '@test.note_wait' },
  note_wait: { anim_type: 'wait', duration: 3, next: '@test.note_out' },
  note_out: { anim_type: 'offset', easing: 'in_cubic', from: [0, 6], to: [0, -40], duration: 0.25, destroy_at_end: 'hud_title_text' },
})
menus(window('t_inner', 'test.inner_tabs'))
menus(window('t_hint', 'test.hint_body'))
{
  const all = pack.json('ui/server_form.json') as { main_screen_content: { modifications: { value: { menus_factory: { factory: { control_ids: JsonObject } } }[] }[] } }
  all.main_screen_content.modifications[0]!.value[0]!.menus_factory.factory.control_ids.custom_form = '@test.input_root'
  pack.editTexts('x', [['ui/server_form.json', `${stringify({ ...(all as unknown as JsonObject), custom_form: { modifications: [{ array_name: 'bindings', operation: 'insert_back', value: [{ binding_name: '#title_text' }, { binding_type: 'view', source_property_name: "((#title_text - 'ui:') = #title_text)", target_property_name: '#visible' }] }] } })}\n`]])
}
const MARKS = ['coins:', 'hp:', 'note:']
pack.editTexts('x', [['ui/hud_screen.json', `${stringify({
  namespace: 'hud',
  hud_title_text: { modifications: [{ array_name: 'bindings', operation: 'insert_back', value: [{ binding_name: '#hud_title_text_string' }, { binding_type: 'view', source_property_name: `(${MARKS.reduce((t, m) => `(${t} - '${m}')`, '#hud_title_text_string')} = #hud_title_text_string)`, target_property_name: '#visible' }] }] },
  root_panel: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [
    { 'coins_latch@test.latch': { $key: 'coins:', $cut: '%.6s' } }, { 'hp_latch@test.latch': { $key: 'hp:', $cut: '%.3s' } }, { 'coins@test.coins': {} }, { 'health@test.health': {} },
    { note_host: { type: 'panel', size: ['100%', '100%'], factory: { name: 'hud_title_text_factory', control_ids: { hud_title_text: 'note@test.note' } } } },
  ] }] },
})}\n`]])

tests.push(
  { name: 'Tabs, second way', look: 'Page one is shown. A click on Second shows Page two.', kind: 'ui', title: 'ui:t_inner:Tabs, second way', text: '', buttons: [{ text: 'one', picture: '' }] },
  { name: 'Note at the pointer', look: 'Point at the button, or hold it on a phone: a yellow and a gray line appear.', kind: 'ui', title: 'ui:t_hint:Note at the pointer', text: '', buttons: [{ text: 'one', picture: '' }] },
  { name: 'Input form', look: 'In our window. Change everything and send it: the chat shows what arrived.', kind: 'input', title: 'ui:input:Input form' },
  { name: 'Input form of the game', look: 'The same, but gray and plain, as without the pack.', kind: 'input', title: 'Input form of the game' },
  { name: 'Button form of the game', look: 'Gray and plain, as without the pack.', kind: 'game', title: 'Plain form', text: 'Some text', buttons: [{ text: 'One', picture: '' }, { text: 'Two', picture: 'textures/ui/icons/crown' }] },
  { name: 'Value that stays', look: 'Top right: 120 coins. It stays, and no big title is shown.', kind: 'title', title: 'coins:§e120 coins' },
  { name: 'Bar with a value', look: 'Below the coins: a bar, 30 percent yellow. The coins are still there.', kind: 'title', title: 'hp:30' },
  { name: 'Message that slides in', look: 'Comes from the top, stays three seconds, leaves again. Coins and bar stay.', kind: 'title', title: 'note:§aQuest done' },
  { name: 'Normal title', look: 'A big title as always.', kind: 'title', title: '§bNormal title' },
)

// ---- the pack with the script ----

// what the game's own files have is not known here
const problems = checkPack(pack, library(), isVanillaFile, false).filter((f) => f.level === 'error' && !/"(server_form|settings_common|common_buttons)\./.test(f.message))
for (const f of problems) console.log('MISTAKE', f.file, f.message)
const rp = pack.json('manifest.json') as { header: { uuid: string; version: number[]; min_engine_version: number[] } }
const manifest = {
  format_version: 2,
  header: { name: 'Sponge test, script', description: 'Opens the tests. Use the compass', uuid: crypto.randomUUID(), version: [1, 0, 0], min_engine_version: [1, 21, 90] },
  modules: [{ type: 'script', language: 'javascript', entry: 'scripts/main.js', uuid: crypto.randomUUID(), version: [1, 0, 0] }],
  dependencies: [{ module_name: '@minecraft/server', version: '2.0.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }, { uuid: rp.header.uuid, version: rp.header.version }],
}
const script = `import { ItemStack, system, world } from '@minecraft/server'
import { ActionFormData, ModalFormData } from '@minecraft/server-ui'

const TESTS = ${JSON.stringify(tests, null, 1)}

/** Opens a test, tells what should be seen, and offers the next one. */
async function run(player, i) {
  const t = TESTS[i]
  if (!t) return player.sendMessage('§aThat was all. Thank you!')
  player.sendMessage(\`§e\${i + 1}/\${TESTS.length} \${t.name}§r: \${t.look}\`)
  try {
    if (t.kind === 'title') {
      player.onScreenDisplay.setTitle(t.title, { fadeInDuration: 0, stayDuration: 80, fadeOutDuration: 0 })
      return system.runTimeout(() => next(player, i), 100)
    }
    if (t.kind === 'input') {
      const f = new ModalFormData().title(t.title)
      f.header('Header').label('A text above').textField('Name', 'Type here', { defaultValue: 'Alex' }).divider()
      f.toggle('Music', { defaultValue: true }).slider('Volume', 0, 10, { valueStep: 1, defaultValue: 4 }).dropdown('Mode', ['Solo', 'Team', 'Squad'], { defaultValueIndex: 1 }).submitButton('Save it')
      const r = await f.show(player)
      player.sendMessage(r.canceled ? '§7closed' : \`§7arrived: \${JSON.stringify(r.formValues)}\`)
    } else {
      const f = new ActionFormData().title(t.title).body(t.text ?? '')
      for (const b of t.buttons) b.picture ? f.button(b.text, b.picture) : f.button(b.text)
      const r = await f.show(player)
      player.sendMessage(r.canceled ? '§7closed' : \`§7pressed button \${r.selection}\`)
    }
  } catch (e) {
    player.sendMessage(\`§cThe game refused it: \${e}\`)
  }
  system.runTimeout(() => next(player, i), 10)
}
async function next(player, i) {
  const r = await new ActionFormData().title('Sponge test').body(\`\${i + 1}/\${TESTS.length} \${TESTS[i].name}\\n\\n\${TESTS[i].look}\\n\`).button('Next: ' + (TESTS[i + 1]?.name ?? 'end')).button('Once more').button('List').show(player)
  if (r.selection === 0) run(player, i + 1)
  if (r.selection === 1) run(player, i)
  if (r.selection === 2) list(player)
}
async function list(player) {
  const f = new ActionFormData().title('Sponge test').body('What do you want to see?')
  TESTS.forEach((t, i) => f.button(\`\${i + 1}. \${t.name}\`))
  const r = await f.show(player)
  if (!r.canceled) run(player, r.selection)
}

world.afterEvents.itemUse.subscribe(({ source, itemStack }) => itemStack.typeId === 'minecraft:compass' && system.run(() => list(source)))
system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => id === 'sponge:test' && sourceEntity && list(sourceEntity))
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn) return
  player.getComponent('minecraft:inventory')?.container?.addItem(new ItemStack('minecraft:compass'))
  player.sendMessage('§eSponge test: use the compass, or type /scriptevent sponge:test')
})
`
const out: Zippable = {}, text = (s: string) => new TextEncoder().encode(s)
for (const [path, bytes] of pack.entries()) out[`sponge_test_rp/${path}`] = bytes
out['sponge_test_bp/manifest.json'] = text(`${JSON.stringify(manifest, null, 2)}\n`)
out['sponge_test_bp/scripts/main.js'] = text(script)
out['sponge_test_bp/pack_icon.png'] = spongeIcon()
const file = process.argv[2] ?? 'sponge-test.mcaddon'
writeFileSync(file, zipSync(out))
console.log(`${file}: ${tests.length} tests, ${Object.keys(out).length} files, ${problems.length} mistakes`)
