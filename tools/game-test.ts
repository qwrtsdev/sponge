/**
 * Makes an addon that shows every menu and every piece of Sponge in the real game, one after the other. No server is needed: open the
 * file with Minecraft, make a world with both packs, and use the compass.
 *
 *   node tools/game-test.ts [out.mcaddon] [number that is added to its name] [new: only what was not seen in the game yet]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zipSync, type Zippable } from 'fflate'
import { sceneFor } from '../src/app/start/kits.ts'
import { stringify, type Json, type JsonObject } from '../src/core/json.ts'
import { createPack, spongeIcon } from '../src/core/pack/create.ts'
import { played, sampleOf, type Scene } from '../src/app/ui/scenes.ts'
import { cardText } from '../src/core/templates/cards.ts'
import { addTag, tagBitmap } from '../src/core/pixel/tags.ts'
import { stackThem, tidyStacks } from '../src/core/ui/auto.ts'
import { isFreeBody, renumber } from '../src/core/ui/free.ts'
import { addMenu, listFile, PLACES, type LayoutId } from '../src/core/templates/menus.ts'
import { newSheet, sheetPath } from '../src/core/pixel/glyphs.ts'
import { encodePng } from '../src/core/pixel/png.ts'
import { HUD_PIECES, putHudPiece } from '../src/core/templates/hud.ts'
import { addHud, GAME_PARTS, putPart } from '../src/core/templates/parts.ts'
import { PIECES } from '../src/core/templates/pieces.ts'
import type { Between } from '../src/core/templates/servers.ts'
import { SKINS } from '../src/core/templates/skins.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { putComponent } from '../src/core/ui/components.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../src/core/ui/screen.ts'

/** One thing to look at. "ui" is a form of ours, "input" one with fields, "ask" one with two buttons, "title" goes to the screen, "chest" is a real one with items, "parts" fills scoreboard, chat and the line above the hotbar, "game" is a form without a mark. */
interface Test {
  name: string
  look: string
  kind: 'ui' | 'input' | 'ask' | 'title' | 'parts' | 'boss' | 'chest' | 'game' | 'npc' | 'travel'
  title: string
  text?: string
  buttons?: { text: string; picture: string; kind?: Between }[]
}
const tests: Test[] = [], NAME = `Sponge test ${process.argv[3] ?? ''}`.trim(), pack = createPack(NAME, 'Every menu and piece of Sponge')
for (const [from, to] of [['public/kits', 'icons'], ['public/kits/art', 'art']] as const) for (const f of readdirSync(from).filter((x) => x.endsWith('.png'))) pack.editTexts('x', [[`textures/ui/${to}/${f}`, new Uint8Array(readFileSync(`${from}/${f}`))]])

// ---- the menus ----

/** The form with fields and the question are sent in another way, see below. */
const SIMPLE = (Object.keys(PLACES) as LayoutId[]).filter((id) => id !== 'input' && id !== 'confirm' && id !== 'real_chest')
const LOOK: Partial<Record<LayoutId, string>> = { free: 'One big button and four small ones, each with a picture. Press Friends: the chat must say button 2.', grid: 'Nine tiles with pictures. A tile gets a yellow edge under the finger or mouse.', list: 'Lines on the left that scroll, a text on the right.', shop: 'Five categories, the money, twelve wares.', question: 'A text and two answers.',
  games: 'Four pictures in a row, six in all, the name at the bottom of each on a dark fade. No empty places below.', maps: 'Four wide landscapes with names and votes.', overview: 'One big picture on the left, a wide one and two small ones on the right.', rewards: 'Four days in the first row, two and a wide one in the second.',
  wide: 'A line in a frame, below it wide rows with faces in dark frames. They scroll.', quests: 'Rows with a bar each: about two thirds, less than half, full, empty. No strange signs in front of the texts.', profile: 'Your own model on the left with a text below it, five buttons on the right.',
  chest: 'Three rows of nine places with a few items, 64 and 16 at two of them. With a mouse, a note beside the pointer. Empty places cannot be pressed. Press the wool: the chat must say button 11.', large_chest: 'Six rows of nine places. Nothing sticks out of the window.' }
/** With the values of the cards in their texts, and the title that this menu listens to. */
const sent = (id: LayoutId, style: 'sponge' | 'minecraft', mark: string): Scene => { const s = played(sceneFor(id, style)); return { ...s, title: s.title.replace(/^ui:\w+:/, mark) } }
Object.assign(LOOK, {
  lobby: 'The whole screen: five tabs, a card with swords on the left, you in the middle, a big yellow button Play, three cards on the right. Nothing is cut off at the edges of the screen, and nothing lies under the notch of a phone. Press Play: the chat must say button 8.',
  store: 'The whole screen: icons at the left edge, cards with a colored frame, names in the middle, prices at the bottom right. Golden stats is dark with a lock: pressing it does nothing. Hold a finger or the mouse on Gold crown: a note with three lines. Press Hunter bow: the chat must say button 10.',
  pass: 'The whole screen: five steps with numbers on top, the first with a green tick, the last three dark with a lock, below them a bar that is two thirds full.',
  featured: 'A wide picture with Islands, below it cards in rows of two that scroll, a line at the bottom.', news: 'A picture of snow, a text, a yellow button and a dark one.', stats: 'You on the left, two tabs, numbers in two columns.',
  reward: 'The whole screen: a short white flash, a crown that grows and stays, light rays behind it that slowly grow and shrink.', sections: 'Two headings, three pictures, two wide cards with 1 / 4 and 3 / 4 at the right.', map: 'A map with five icons. Hold a finger or the mouse on one: a note with its name.',
})
for (const id of SIMPLE) {
  const s = sent(id, 'sponge', addMenu(pack, id)), buttons = s.buttons.map(({ text, picture }) => ({ text, picture }))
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
  tests.push({ name: `Piece: ${p.name}`, look: p.id === 'popup' ? 'A button Open. Press it: a small window lies over it. Its X closes only the small window, and Open works again. The big window stays.' : LOOKS[p.id] ?? p.help, kind: 'ui', title: `ui:t_${p.id}:${p.name}`, text: '', buttons: [{ text: 'one', picture: '' }] })
})

// ---- the look of the game: the four menus and the pieces again ----

for (const id of SIMPLE) {
  const other = createPack('x', '')
  addMenu(other, id, 'minecraft')
  const all = other.json('ui/menus.json') as JsonObject, entry = (all.menus_root as { controls: JsonObject[] }).controls[0]!, [key, body] = Object.entries(entry)[0]!
  const mine = pack.json('ui/menus.json') as JsonObject
  pack.editTexts('x', [['ui/menus.json', `${stringify({ ...mine, ...Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('mc_'))) })}\n`]])
  menus({ [`mc${key}`]: { ...(body as JsonObject), $mark: `ui:mc${id}:` } })
  const s = sent(id, 'minecraft', `ui:${id}:`), buttons = s.buttons.map(({ text, picture }) => ({ text, picture }))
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
})
menus(window('t_inner', 'test.inner_tabs'))
// ---- what the app writes since version 1.1: forms with fields, rows between buttons, pieces for the screen ----

addMenu(pack, 'input')
{
  const other = createPack('x', '')
  addMenu(other, 'input', 'minecraft')
  const all = other.json('ui/menus.json') as JsonObject, mine = pack.json('ui/menus.json') as JsonObject
  type Root = { controls: { menus_root: { controls: JsonObject[] } }[] }
  const [key, body] = Object.entries((all.input_root as unknown as Root).controls[0]!.menus_root.controls[0]!)[0]!
  ;(mine.input_root as unknown as Root).controls[0]!.menus_root.controls.push({ [`mc${key}`]: { ...(body as JsonObject), $mark: 'ui:mcinput:' } })
  pack.editTexts('x', [['ui/menus.json', `${stringify({ ...mine, ...Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('mc_'))) })}\n`]])
}
addMenu(pack, 'confirm')
{
  const other = createPack('x', '')
  addMenu(other, 'confirm', 'minecraft')
  const all = other.json('ui/menus.json') as JsonObject, mine = pack.json('ui/menus.json') as JsonObject, [key, body] = Object.entries((all.confirm_root as { controls: JsonObject[] }).controls[0]!)[0]!
  ;(mine.confirm_root as { controls: JsonObject[] }).controls.push({ [`mc${key}`]: { ...(body as JsonObject), $mark: 'ui:mcconfirm:' } })
  pack.editTexts('x', [['ui/menus.json', `${stringify({ ...mine, ...Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('mc_'))) })}\n`]])
}
const ASKED = 'Press Yes, please: the chat must say button 0. Then look at it once more and press No: button 1.', asking = { text: 'Is this text readable?', buttons: [{ text: 'Yes, please', picture: '' }, { text: 'No', picture: '' }] }
const FIELDS = 'Change everything and send it: the chat shows what arrived.'
const between: Test['buttons'] = [{ text: 'Play', picture: '', kind: 'header' }, { text: 'Solo', picture: 'textures/ui/icons/bedwars' }, { text: 'Duo', picture: 'textures/ui/icons/bedwars' }, { text: '', picture: '', kind: 'divider' }, { text: 'Only for members', picture: '', kind: 'label' }, { text: 'My numbers', picture: 'textures/ui/icons/stats' }]
const ROWS = 'A big heading above the buttons, then a line and a small text before the last button. Press Solo: the chat must say button 0.'
tests.push(
  { name: 'Form with fields', look: `Our window with yellow switches and a white X. ${FIELDS}`, kind: 'input', title: 'ui:input:Form with fields' },
  { name: 'Form with fields, Minecraft look', look: `Gray like the game. ${FIELDS}`, kind: 'input', title: 'ui:mcinput:Form with fields' },
  { name: 'Yes or no', look: `Our window with a yellow title bar, no X, two buttons side by side. ${ASKED}`, kind: 'ask', title: 'ui:confirm:Yes or no', ...asking },
  { name: 'Yes or no, Minecraft look', look: `Gray, the title on the left, two wide buttons one above the other. ${ASKED}`, kind: 'ask', title: 'ui:mcconfirm:Yes or no', ...asking },
  { name: 'Yes or no of the game', look: 'The same as the one before, to the pixel, but drawn by the game itself.', kind: 'ask', title: 'Yes or no', ...asking },
  { name: 'Heading, text and line', look: ROWS, kind: 'ui', title: 'ui:list:Bed Wars', text: 'Some text', buttons: between },
  { name: 'Heading, text and line, Minecraft look', look: ROWS, kind: 'ui', title: 'ui:mclist:Bed Wars', text: 'Some text', buttons: between },
)
const SEEN: Record<string, string> = {
  value: 'Top right: 120 coins, and no big title. Above it is a star, the logo, which is there all the time.',
  coins: 'Below the bar on the right: a small coin and 340.',
  quest: 'On the left: a box with three lines, a yellow heading, white and gray.',
  bar: 'On the right, below the logo: a bar that is about two thirds yellow.',
  message: 'Comes from the top and stays a moment below the three buttons of a phone or tablet, then leaves. Coins, quest and bar are still there.',
  timer: 'At the top: a text with a yellow bar below it, which becomes empty within four seconds. Then both are gone.',
}
Object.assign(SEEN, {
  status: 'At the top in the middle: a box with Duels and a second line. It stays.', row: 'At the top left: a coin and 10K.', tap: 'Above the hotbar: a box with Tap here, and a yellow arrow that moves up and down.',
  map: 'On the right: a small map with a red dot a bit right of its middle, and Forest below it.', alert: 'A box slides in from the right with a star and two lines, stays three seconds and leaves.',
})
for (const p of HUD_PIECES) {
  const { mark, also } = putHudPiece(pack, p, SKINS.sponge)
  if (mark) tests.push({ name: p.name, look: SEEN[p.id] ?? p.help, kind: 'title', title: mark + p.value })
  also.forEach((m, i) => tests.push({ name: `${p.name}, ${m.slice(0, -1)}`, look: `The row at the top left has one more value, ${p.also![i]![1].replace(/§./g, '')}. The others are still there.`, kind: 'title', title: m + p.also![i]![1] }))
}
addHud(pack)
tests.push(
  { name: 'Scoreboard, chat and line', look: 'Right: a dark frame with a yellow heading and three lines, no red numbers. Above the hotbar: a yellow text in a frame. In the chat every message has a frame of its own.', kind: 'parts', title: '' },
  { name: 'Boss bar', look: 'At the top: a dark frame with Round 2 of 3 and a bar in it that is a bit more than half full. It goes away after eight seconds.', kind: 'boss', title: '' },
)
tests.push({ name: 'A value goes away', look: 'The box with 120 coins is gone. Everything else is still there.', kind: 'title', title: 'coins:' })

tests.push(
  { name: 'Tabs, second way', look: 'Page one is shown. A click on Second shows Page two.', kind: 'ui', title: 'ui:t_inner:Tabs, second way', text: '', buttons: [{ text: 'one', picture: '' }] },
  { name: 'Input form of the game', look: 'The same, but gray and plain, as without the pack.', kind: 'input', title: 'Input form of the game' },
  { name: 'Button form of the game', look: 'Gray and plain, as without the pack.', kind: 'game', title: 'Plain form', text: 'Some text', buttons: [{ text: 'One', picture: '' }, { text: 'Two', picture: 'textures/ui/icons/crown' }] },
  { name: 'Normal title', look: 'A big title as always.', kind: 'title', title: '§bNormal title' },
)


// ---- a real chest with a window of its own, chosen by its name ----
{
  const mark = addMenu(pack, 'real_chest'), how = 'A minecart with a chest stands in front of you for 40 seconds. Open it.'
  tests.push(
    { name: 'Real chest', look: `${how} You should see a yellow title bar with Real chest, three rows with a sword, apples, torches and gold, and your own items below. Move an item, and close it with the X.`, kind: 'chest', title: `${mark}Real chest` },
    { name: 'Chest of the game', look: `${how} It must look as always.`, kind: 'chest', title: 'Chest of the game' },
  )
}

// ---- buttons that stand anywhere, and two of them in a stack with gap and padding ----
{
  const mark = addMenu(pack, 'free'), scene = sceneFor('free'), title = scene.title.replace(/^ui:free:/, mark), { sample, root } = sampleOf({ ...scene, title }, {})
  const shown = openScreen(library(), root, { width: 480, height: 270, sample }), body = shown.all.find((e) => isFreeBody(e) && e.children.some((c) => shown.layout.boxes.has(c)) && e.chain.some((c) => c.body.$free === mark))!
  const r = stackThem(pack, body.children.filter((c) => /^(rewards|settings)$/.test(c.name)), (e) => shown.layout.boxes.get(e), 'stack')!
  for (const [f, text] of r.edits) pack.editText(f, 'x', renumber(tidyStacks(text.replace(/"\$gap": \d+/, '"$gap": 20').replace(/"\$padding": 0/, '"$padding": 4')), pack.text(f)).text)
  tests.push({ name: 'Free menu with a stack', look: 'Play is big, Shop and Friends on the right. Rewards and Settings below stand further apart than the others, and Settings reaches over the edge a little. Press Settings: the chat must say button 4.', kind: 'ui', title, text: '', buttons: scene.buttons.map(({ text, picture }) => ({ text, picture })) })
}
// ---- parts of the game that are built anew, and the scoreboard with a picture ----
for (const id of ['npc', 'loading', 'sidebar_logo', 'pause']) putPart(pack, GAME_PARTS.find((p) => p.id === id)!, 'sponge')
const NPC = { title: 'Mira the smith', text: 'Good to see you! Bring me five iron ingots, and I will make a sword for you.', buttons: ['Here they are', 'What do you sell?', 'See you later'].map((text) => ({ text, picture: '' })) }
tests.push(
  { name: 'NPC dialog', look: 'Our window with a yellow title bar: the figure on the left, its words on the right, three buttons below. Press the second: the chat must say button 1.', kind: 'npc', ...NPC },
  { name: 'Loading screen', look: 'You go onto the roof of the Nether for some seconds and come back. While it loads: dark, a yellow star, a text and perhaps a bar. Or the normal screen of the game?', kind: 'travel', title: '' },
)
tests.find((t) => t.name === 'Scoreboard, chat and line')!.look += ' A yellow star stands above the heading.'

// ---- the same words in each kind of letters, in a frame that is as big as the words. The white line is 100 wide: a ruler for a photo ----
{
  const words = 'Sponge makes menus 0123', row = (name: string, more: JsonObject): JsonObject => ({ [name]: { type: 'panel', size: ['100%', '100%c + 4px'], controls: [{ frame: { type: 'image', texture: 'textures/ui/White', color: [0.45, 0.2, 0.2], keep_ratio: false, size: ['100%c', '100%c'], anchor_from: 'top_left', anchor_to: 'top_left', controls: [{ words: { type: 'label', text: words, layer: 1, ...more } }] } }] } })
  add('ui/test.json', { letters: { type: 'stack_panel', size: ['100% - 20px', '100%c'], controls: [{ ruler: { type: 'image', texture: 'textures/ui/White', keep_ratio: false, size: [100, 2] } }, { gap: { type: 'panel', size: ['100%', 4] } }, row('normal', {}), row('smooth', { font_type: 'smooth' }), row('smooth_two', { font_type: 'smooth', text: `${words}\n${words}` }), row('smooth_large', { font_type: 'smooth', font_size: 'large' }), row('ten', { font_type: 'MinecraftTen' })] } })
  menus(window('t_letters', 'test.letters'))
  tests.push({ name: 'Letters', look: 'The same words in five rows, each on a red field. Please take a screenshot of this one.', kind: 'ui', title: 'ui:t_letters:Letters', text: '', buttons: [{ text: 'one', picture: '' }] })
}

// ---- what is written in no document: Thai in a card, a rank as one character, addresses, and names in the slots of the hotbar ----
{
  const names = [['ดาบไฟแห่งขุนเขา', 'อาวุธ', '§e1080'], ['มงกุฎทอง', 'หมวก', '042'], ['A', 'One letter', '7'], ['Ab', 'Two letters', '#1']] as const
  const buttons = [...Array.from({ length: 8 }, () => ({ text: '', picture: '' })), ...names.map(([n, second, price], i) => ({ text: cardText(n, { second, price, rarity: i + 1 }), picture: 'textures/ui/icons/crown' }))]
  while (buttons.length < PLACES.store) buttons.push({ text: '', picture: '' })
  tests.push({ name: 'Thai in cards', look: 'Four cards: two with Thai names, then A and Ab. Every name stands in the middle of its card, and the prices are 1080, 042, 7 and #1. Please take a screenshot of this one.', kind: 'ui', title: 'ui:store:Thai', text: '', buttons })
  const tag = (text: string, fill: string, end: string | null = null): string => addTag(pack, tagBitmap({ text, fill, end, ink: '#ffffff', capitals: true })!)!
  const [owner, vip, legend] = [tag('Owner', '#c8102e'), tag('VIP', '#c08a10'), tag('Legend', '#7a3fc0', '#c2409b')]
  tests.push({ name: 'Rank tags', look: `Here in the chat: ${owner} Alex, ${vip} Sam, ${legend} Robin. And in the window. Each tag is as high as the letters and stands on the same line. Please take a screenshot of this one.`, kind: 'game', title: `${legend} Rank tags`, text: `${owner} Alex\n${vip} Sam\n${legend} Robin\n\nNormal text`, buttons: [{ text: `${vip} In a button`, picture: '' }] })
  // the wikis say that only addresses of Microsoft open. This one is asked for on purpose
  const all = pack.json('ui/pieces.json') as Record<string, { controls: Record<string, JsonObject>[] }>, window = all.pause_links!.controls[1]!.links_window as unknown as { controls: JsonObject[] }
  window.controls.push({ 'web@common_buttons.hyperlink_button': { size: [94, 20], anchor_from: 'bottom_right', anchor_to: 'bottom_right', offset: [-12, -12], layer: 5, $button_text: 'Open (test)', property_bag: { '#hyperlink': 'https://discord.gg/minecraft' } } })
  pack.editTexts('x', [['ui/pieces.json', `${stringify(all as unknown as Json)}\n`]])
  tests.push({ name: 'Pause menu', look: 'Close this and open the pause menu. A yellow star stands above, the buttons are dark, Store is yellow. At the top left: Join our Discord. Press it: a window with a code. Does the camera of a phone read the code? Does "Open (test)" open a web page?', kind: 'game', title: 'Pause menu', text: 'Close this window, then open the pause menu.', buttons: [{ text: 'OK', picture: '' }] })
  // the slots of the hotbar with the names of their items, only for this title
  const hud = pack.json('ui/hud_screen.json') as { root_panel: { modifications: { value: Json[] }[] } }
  hud.root_panel.modifications[0]!.value.push({ slot_names: { type: 'stack_panel', orientation: 'horizontal', size: [270, 24], anchor_from: 'bottom_middle', anchor_to: 'bottom_middle', offset: [0, -66], layer: 50, collection_name: 'hotbar_items', bindings: [{ binding_name: '#hud_title_text_string' }, { binding_type: 'view', source_property_name: "(('%.4s' * #hud_title_text_string) = 'hot:')", target_property_name: '#visible' }],
    controls: Array.from({ length: 9 }, (_, i) => ({ [`slot${i}`]: { type: 'image', texture: 'textures/ui/menus/slot', size: [30, 24], collection_index: i, controls: [{ name: { type: 'label', text: '#n', size: [28, 'default'], font_scale_factor: 0.6, color: [1, 1, 1], layer: 2, bindings: [{ binding_name: '#hover_text', binding_name_override: '#n', binding_type: 'collection', binding_collection_name: 'hotbar_items' }] } }] } })) } })
  pack.editTexts('x', [['ui/hud_screen.json', `${stringify(hud as unknown as Json)}\n`]])
  tests.push({ name: 'Names of the hotbar', look: 'Put some items into the hotbar first. Nine boxes stand above it for some seconds. Do they have the names of your items in them?', kind: 'title', title: 'hot:x' })
}

/** Not seen right in the game yet, in this order. These come first. */
const FRESH = ['Menu: store', 'Thai in cards', 'Menu: lobby', 'Menu: pass', 'Menu: reward', 'Menu: featured', 'Menu: news', 'Menu: stats', 'Menu: sections', 'Menu: map', 'Minecraft look: lobby', 'Rank tags', 'Pause menu', 'Status box', 'Row of values', 'Row of values, gems', 'Row of values, kills', 'Small map', 'Pointing arrow', 'Side notification', 'Names of the hotbar', 'Piece: Side drawer', 'Piece: Moving arrow', 'Piece: Light rays', 'Piece: Speech bubble', 'Piece: Ribbon', 'Letters', 'Loading screen', 'Real chest']
for (const name of FRESH) if (!tests.some((t) => t.name === name)) throw new Error(`There is no test "${name}"`)
const turn = (t: Test): number => (FRESH.indexOf(t.name) + 1 || FRESH.length + 1)
tests.sort((a, b) => turn(a) - turn(b))
if (process.argv[4] === 'new') tests.splice(FRESH.length)
for (const t of tests) if (FRESH.includes(t.name)) t.name = `New: ${t.name}`

// ---- the pack with the script ----

// what the game's own files have is not known here
const problems = checkPack(pack, library(), isVanillaFile, false).filter((f) => f.level === 'error' && !/chest|container/.test(f.file) && !/"(server_form|settings_common|common_buttons)\./.test(f.message))
for (const f of problems) console.log('MISTAKE', f.file, f.message)
const rp = pack.json('manifest.json') as { header: { uuid: string; version: number[]; min_engine_version: number[] } }
const manifest = {
  format_version: 2,
  header: { name: `${NAME}, script`, description: 'Opens the tests. Use the compass', uuid: crypto.randomUUID(), version: [1, 0, 0], min_engine_version: [1, 21, 90] },
  modules: [{ type: 'data', uuid: crypto.randomUUID(), version: [1, 0, 0] }, { type: 'script', language: 'javascript', entry: 'scripts/main.js', uuid: crypto.randomUUID(), version: [1, 0, 0] }],
  dependencies: [{ module_name: '@minecraft/server', version: '2.0.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }, { uuid: rp.header.uuid, version: rp.header.version }],
}
const script = `import { DisplaySlotId, ItemStack, ObjectiveSortOrder, system, world } from '@minecraft/server'
import { ActionFormData, MessageFormData, ModalFormData } from '@minecraft/server-ui'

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
    if (t.kind === 'parts') {
      const o = world.scoreboard.getObjective('sponge') ?? world.scoreboard.addObjective('sponge', '§l§eSPONGE'), side = DisplaySlotId.Sidebar
      ;['§7Lobby 1', 'Players: §a12', 'Coins: §6340'].forEach((line, n) => o.setScore(line, 3 - n))
      world.scoreboard.setObjectiveAtDisplaySlot(side, { objective: o, sortOrder: ObjectiveSortOrder.Descending })
      player.onScreenDisplay.setActionBar('§ePress jump twice to fly')
      player.sendMessage('§7Sam joined the game')
      return system.runTimeout(() => (world.scoreboard.clearObjectiveAtDisplaySlot(side), next(player, i)), 140)
    }
    if (t.kind === 'chest') {
      const at = player.location, to = player.getViewDirection(), cart = player.dimension.spawnEntity('minecraft:chest_minecart', { x: at.x + to.x * 2.5, y: at.y + 0.5, z: at.z + to.z * 2.5 })
      cart.nameTag = t.title
      const box = cart.getComponent('minecraft:inventory')?.container
      for (const [id, slot, count] of [['diamond_sword', 0, 1], ['apple', 4, 16], ['torch', 13, 64], ['gold_ingot', 26, 9]]) box?.setItem(slot, new ItemStack(\`minecraft:\${id}\`, count))
      return system.runTimeout(() => {
        try { cart.remove() } catch {}
        next(player, i)
      }, 800)
    }
    if (t.kind === 'npc') {
      const at = player.location, to = player.getViewDirection(), npc = player.dimension.spawnEntity('minecraft:npc', { x: at.x + to.x * 2.5, y: at.y, z: at.z + to.z * 2.5 })
      npc.addTag('sponge_test')
      system.runTimeout(() => player.runCommand('dialogue open @e[type=npc,tag=sponge_test,c=1] @s sponge_test'), 10)
      return system.runTimeout(() => (npc.remove(), next(player, i)), 400)
    }
    if (t.kind === 'travel') {
      const { x, y, z } = player.location, home = player.dimension
      player.teleport({ x: x / 8, y: 129, z: z / 8 }, { dimension: world.getDimension('minecraft:nether') })
      return system.runTimeout(() => (player.teleport({ x, y, z }, { dimension: home }), system.runTimeout(() => next(player, i), 160)), 200)
    }
    if (t.kind === 'boss') {
      const boss = player.dimension.spawnEntity('sponge:boss', player.location)
      boss.nameTag = 'Round 2 of 3'
      boss.getComponent('minecraft:health').setCurrentValue(60)
      return system.runTimeout(() => (boss.remove(), next(player, i)), 160)
    }
    if (t.kind === 'input') {
      const f = new ModalFormData().title(t.title)
      f.header('Header').label('A text above').textField('Name', 'Type here', { defaultValue: 'Alex' }).divider()
      f.toggle('Music', { defaultValue: true }).slider('Volume', 0, 10, { valueStep: 1, defaultValue: 4 }).dropdown('Mode', ['Solo', 'Team', 'Squad'], { defaultValueIndex: 1 }).submitButton('Save it')
      const r = await f.show(player)
      player.sendMessage(r.canceled ? '§7closed' : \`§7arrived: \${JSON.stringify(r.formValues)}\`)
    } else if (t.kind === 'ask') {
      const r = await new MessageFormData().title(t.title).body(t.text).button1(t.buttons[0].text).button2(t.buttons[1].text).show(player)
      player.sendMessage(r.canceled ? '§7closed' : \`§7pressed button \${r.selection}\`)
    } else {
      const f = new ActionFormData().title(t.title).body(t.text ?? '')
      for (const b of t.buttons) b.kind === 'divider' ? f.divider() : b.kind ? f[b.kind](b.text) : b.picture ? f.button(b.text, b.picture) : f.button(b.text)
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
system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity, initiator }) => {
  if (id === 'sponge:test' && sourceEntity) list(sourceEntity)
  if (id === 'sponge:npc') initiator?.sendMessage(\`§7pressed button \${message}\`)
})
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
// nobody sees it, but it has a boss bar
out['sponge_test_bp/entities/boss.json'] = text(stringify({ format_version: '1.21.0', 'minecraft:entity': { description: { identifier: 'sponge:boss', is_spawnable: false, is_summonable: true }, components: { 'minecraft:boss': { should_darken_sky: false, hud_range: 55, name: 'Round 2 of 3' }, 'minecraft:health': { value: 100, max: 100 }, 'minecraft:physics': { has_gravity: false, has_collision: false }, 'minecraft:damage_sensor': { triggers: { cause: 'all', deals_damage: false } }, 'minecraft:collision_box': { width: 0.1, height: 0.1 } } } }))
out['sponge_test_bp/dialogue/test.json'] = text(stringify({ format_version: '1.17', 'minecraft:npc_dialogue': { scenes: [{ scene_tag: 'sponge_test', npc_name: NPC.title, text: NPC.text, buttons: NPC.buttons.map((b, i) => ({ name: b.text, commands: [`/scriptevent sponge:npc ${i}`] })) }] } }))
out['sponge_test_bp/pack_icon.png'] = spongeIcon()
const file = process.argv[2] ?? 'sponge-test.mcaddon'
writeFileSync(file, zipSync(out))
console.log(`${file}: ${tests.length} tests, ${Object.keys(out).length} files, ${problems.length} mistakes`)
