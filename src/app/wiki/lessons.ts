import { tr } from '../../core/i18n.ts'
import { LESSONS } from '../../learn/lessons.ts'
import { freeButton } from '../../core/ui/free.ts'
import type { El } from '../../core/ui/build.ts'
import { newSheet } from '../../core/pixel/glyphs.ts'
import { encodePng } from '../../core/pixel/png.ts'
import { GAME_PARTS, putPart } from '../../core/templates/parts.ts'
import { readForms } from '../../core/templates/read.ts'
import { fillKit, FORMS_KIT, FREE, KITS, NPC, type Kit } from '../start/kits.ts'
import type { LayoutId } from '../../core/templates/menus.ts'
import { onDesktop } from '../../storage/desktop.ts'
import { viewing } from '../prefs.ts'
import { newScene, type Scene } from '../ui/scenes.ts'
import type { Stage } from '../ui/stage.ts'
import { ws } from '../workspace.ts'

/** How things were when a step began. */
export interface Was { version: number; scenes: string; buttons: number; langs: number }
export interface Step {
  /** What it is about, as a CSS selector. */
  at: string
  title: string
  text: string
  /** Why it is like that in Minecraft. It is told when the step is done, because then it means something. */
  why?: string
  /** The person did it themselves: it goes on without a click. */
  done?: (was: Was) => boolean
  /** "Next" does it for them, so that nobody gets stuck. */
  help?: () => void
  begin?: () => void
  leave?: () => void
}
export interface Course { kit: Kit; begin?: () => void; steps: Step[] }

export const nowIs = (): Was => ({ version: ws.pack?.version ?? 0, scenes: JSON.stringify(ws.scenes), buttons: ws.pack && ws.scenes.length ? ws.currentScene.buttons.length : 0, langs: ws.pack?.paths().filter((p) => p.endsWith('.lang')).length ?? 0 })

// ---- what steps look at ----

const picked = (): boolean => ws.selected.length > 0
const wrote = (w: Was): boolean => JSON.stringify(ws.scenes) !== w.scenes
const changed = (w: Was): boolean => ws.pack!.version !== w.version
const there = (what: string) => (): boolean => !!document.querySelector(what)
const inUi = (what: string): boolean => ws.pack!.paths().some((p) => /^ui\/.*json$/.test(p) && ws.pack!.text(p)!.includes(what))
const some = (test: (b: Scene['buttons'][number]) => boolean): boolean => ws.currentScene.buttons.some(test)

// ---- what "Next" does ----

/** The preview that is open. The canvas knows it, because it is not a part of React. */
export const theStage: { now: Stage | null } = { now: null }
const pick = (find: (e: El) => boolean) => (): void => { const e = theStage.now?.screen?.all.find((x) => find(x) && !!theStage.now!.boxOf(x) && theStage.now!.reallyShown(x)); if (e) ws.select([e.id]) }
const pickButton = pick((e) => freeButton(e) === e)
const selectTwo = (): void => { const all = theStage.now?.screen?.all.filter((e) => freeButton(e) === e && theStage.now!.reallyShown(e)) ?? []; ws.select(all.slice(-2).map((e) => e.id)) }
const pickText = pick((e) => e.type === 'label' && theStage.now!.screen!.builder.indexOf(e, 'form_buttons') !== undefined)
const click = (what: string) => (): void => document.querySelector<HTMLElement>(what)?.click()
const press = (key: string, more: KeyboardEventInit = {}) => (): void => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }))
/** Brings a button of the page that is on or off into the wanted state. */
export const turn = (name: string, on: boolean): void => {
  const b = document.querySelector<HTMLElement>(`[data-tour=${name}]`)
  if (b && (b.getAttribute('aria-pressed') === 'true') !== on) b.click()
}
const show = (test: (s: Scene) => boolean) => (): void => {
  const at = ws.scenes.findIndex(test)
  // a lesson about something that is not there would only confuse
  if (at < 0) throw new Error('This lesson has lost its example')
  ws.setScenes(ws.scenes, at)
}
/** The examples that have this menu. Not by their number: a new group would move all others. */
const kitWith = (id: LayoutId): Kit => KITS.find((k) => k.id !== 'all' && k.layouts.includes(id))!, HUD_KIT = KITS.find((k) => k.id === 'hud')!
const button = (at: number, more: Partial<Scene['buttons'][number]>) => (): void => ws.changeScene((s) => ({ ...s, buttons: s.buttons.map((b, i) => (i === at ? { ...b, ...more } : b)) }))
const away = (): void => ws.select([])

const TRY: Step = { at: '[data-tour=try]', title: tr('Test as a player'), text: tr('Turn this on to use the menu like a player.'), why: tr('The game only tells the server which button was pressed. What happens then is up to the server and not to the pack.'), leave: () => turn('try', false) }
const CODE = (text: string): Step => ({ at: '[data-tour=code]', title: tr('Look at the code'), text, why: tr('The title begins with a mark such as ui:shop:. The pack looks for it to show this menu, and all other forms stay as they are.') })

/** The steps of every lesson, under the name it has in the wiki. */
export const COURSES: Record<string, Course> = {
  'first-menu': { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('This is your menu. Click the button that says Shop.'), why: tr('A menu is a tree of elements: the window holds the buttons, and a button holds its picture and its text. One click takes the button, a double click goes into it.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Edit the text'), text: tr('The first field has its text. The menu follows while you type.'), why: tr('These words are not in the pack. The server sends them every time it opens the menu, so it can change them without a new pack.'), done: wrote, help: button(1, { text: tr('My shop') }) },
    { at: '.stage', title: tr('Drag it'), text: tr('Drag the button to another place.'), why: tr('A place is a corner and a distance from it. The distance is in menu pixels, and the game draws those bigger on a bigger screen.'), done: changed, begin: () => picked() || pickButton() },
    TRY,
    { at: '[data-tour=menu]', title: tr('Export to Minecraft'), text: tr('Click the logo to export your pack for Minecraft. This one is only practice and is not saved.'), why: tr('A pack only changes how things look, and only for players who have it. Without it they see the gray form of the game, and it still works.') },
  ] },
  buttons: { kit: FREE, steps: [
    { at: '.stage', title: tr('Copy a button'), text: tr('Click a button and press Ctrl D. On a phone, hold your finger on it and choose Duplicate.'), why: tr('For the game, the buttons of a form are a list that begins with 0. Every button in the pack says which entry of the list it shows.'), done: (w) => ws.currentScene.buttons.length > w.buttons, help: () => (pickButton(), setTimeout(press('d', { ctrlKey: true }), 50)) },
    { at: '.stage', title: tr('Delete a button'), text: tr('Click a button and press Delete.'), why: tr('If a server sends more buttons than a menu has, the rest is not shown, and the game says nothing about it. So the menu and the code have to fit together.'), done: (w) => ws.currentScene.buttons.length < w.buttons, help: () => (pickButton(), setTimeout(press('Delete'), 50)) },
    { at: '.center', title: tr('Draw a button'), text: tr('Press B or choose the button above the menu, then draw a box in the menu.'), why: tr('A place without a button of the server stays there, but empty. That is why buttons in our menus hide when they have no text.'), done: (w) => ws.currentScene.buttons.length > w.buttons },
    { at: '.right', title: tr('Change the button layout'), text: tr('Button layout puts the picture above, beside or behind the text.'), why: tr('A button has a look for each state: normal, under the mouse and pressed. All three show the same picture and text here, so you change it once.'), done: changed, begin: pickButton },
    { at: '.stage', title: tr('Automatic numbering'), text: tr('A server knows buttons only by their number. Sponge keeps the numbers right, and every text stays at its button.') },
  ] },
  pictures: { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('Any button with a picture.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Choose another picture'), text: tr('The small picture in the panel opens a list of all pictures.'), why: tr('The server sends only the path of a picture, such as textures/ui/icons/crown. The picture itself has to be in the pack of the player.'), done: wrote, help: button(0, { picture: 'textures/ui/icons/crown' }) },
    { at: '.stage', title: tr('Open a picture'), text: tr('Double click a picture in the menu to draw on it.'), why: tr('Pictures in Minecraft have few pixels, often 16 x 16. The game enlarges them without smoothing, so they stay sharp.'), done: () => !!ws.active?.endsWith('.png'), help: () => ws.open('textures/ui/icons/crown.png'), begin: away },
    { at: '.stage', title: tr('Edit the texture'), text: tr('Pick a color and draw. Every menu with this picture changes too.'), why: tr('A pack wins over the game. A picture with the same path as one of Minecraft takes its place everywhere.'), done: () => [...ws.pack!.unsaved].some((p) => p.endsWith('.png')) },
    { at: '.tabs', title: tr('Back to the menu'), text: tr('The tab menus.json has your menu, with the new picture in it.'), done: () => ws.active === 'ui/menus.json', help: () => ws.open('ui/menus.json') },
  ] },
  install: { kit: FREE, steps: [
    { at: '[data-tour=menu]', title: tr('Export the pack'), text: onDesktop ? tr('Click the sponge and choose Export .mcpack. Then choose where the file should go.') : tr('Click the sponge and choose Export .mcpack. The file is then in your downloads.'), why: tr('An .mcpack is a zip file with another ending. Its manifest.json has the name, the version and an id by which Minecraft recognizes the pack.') },
    { at: '.stage', title: tr('Open it with Minecraft'), text: tr('Double click the file. For a phone or tablet, send it there and open it with Minecraft.'), why: tr('Minecraft copies the pack into its own folder. After that it does not need the file anymore.') },
    { at: '.stage', title: tr('Activate the pack'), text: tr('In the settings of your world: Resource packs, My packs, Activate. For a server, put it into its folder for packs.'), why: tr('Packs lie on top of each other. When two change the same thing, the upper one wins.') },
    CODE(tr('The pack is only the look. This code opens the menu, with your words in it. Choose your server and copy it.')),
    { at: '[data-tour=menu]', title: tr('Test in Minecraft'), text: tr('No server yet? Test in Minecraft, in this menu, makes a file that opens your menus in your own world, with a compass.'), why: tr('Only a server or a script can open a menu. The file has both: your pack, and a script with the code from before.') },
    { at: '[data-tour=menu]', title: tr('Update the pack'), text: tr('Choose Export new version. Minecraft keeps the old one when the number is the same.'), why: tr('Minecraft compares only the id and the version. The same number means the same pack, so it does not look at the new files.') },
  ] },
  layout: { kit: FREE, steps: [
    { at: '.stage', title: tr('Select two buttons'), text: tr('Click one, hold Shift and click another one.'), done: () => ws.selected.length > 1, help: () => selectTwo() },
    { at: '[data-tour=arrange]', title: tr('Apply auto layout'), text: tr('Choose Auto layout here.'), why: tr('This is a stack: the game puts its elements one after the other and decides their place itself. What an element says about its own place does not count there.'), done: () => inUi('"$gap"'), help: press('A', { shiftKey: true }) },
    { at: '.right', title: tr('Gap and padding'), text: tr('Write another number for Gap, and they move apart. Padding keeps the edge free.'), why: tr('The game\'s stacks know no gap and no padding. Sponge puts empty panels in between, as people do by hand.'), done: changed },
    { at: '.stage', title: tr('Change the order'), text: tr('Dragging moves the whole. Double click a button in it, then drag that one past the other.'), why: tr('In a stack, the order in the file is the order on the screen.'), done: changed },
    { at: '[data-tour=arrange]', title: tr('Swap elements'), text: tr('Select any two elements and choose Swap positions.'), why: tr('Outside of a stack, elements can lie on top of each other. The one with the higher layer is in front.'), done: changed },
  ] },
  colors: { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('Any button with a text.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Color a word'), text: tr('Click the small colored sign beside the text. Mark some letters, choose a color, then Apply.'), why: tr('The game reads § and the letter after it as a color. It counts until the next one, and §r goes back to normal.'), done: wrote, help: button(1, { text: '§6§lShop' }) },
    { at: '.stage', title: tr('Formatting codes'), text: tr('For the server a color is a code such as §a. Sponge writes them for you, and codes that you type work too.'), why: tr('The codes are part of the text, and the game knows them by itself. So players without your pack see the colors, too.') },
  ] },
  pieces: { kit: FREE, steps: [
    { at: '[data-tour=add]', title: tr('Open the library'), text: tr('Everything that you can put into a menu is in Add.'), done: there('.library'), help: click('[data-tour=add]') },
    { at: '.center', title: tr('Add tabs'), text: tr('Search for tabs and click them. They land in your menu.'), why: tr('Tabs belong to one group, and the game turns the others off when one is turned on. This happens in the pack alone, and the server does not hear of it.'), done: () => inUi('"toggle_name"') },
    { at: '.right', title: tr('Edit the contents'), text: tr('Contents lists the texts. Write other names for the tabs.'), why: tr('A page shows itself by a binding: a small rule that asks the tab whether it is on. With bindings, elements react to each other and to the server.'), done: changed },
    TRY,
  ] },
  animation: { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('It gets a movement.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Add an animation'), text: tr('Scroll the panel down to Animation, and choose Add animation, for example the transparency.'), why: tr('A movement is an entry of its own in the file, with a beginning, an end and a time. The element only says its name.'), done: () => inUi('"anim_type"') },
    { at: '[data-tour=play]', title: tr('Play the animation'), text: tr('This button plays it. In the game it starts when the menu opens.'), why: tr('It runs when the element appears. To see it again, the menu has to open again.') },
    { at: '.right', title: tr('Adjust the timing'), text: tr('Change the time in the same place.'), done: changed },
  ] },
  phones: { kit: kitWith('games'), begin: () => viewing.set({ device: 'pc', safe: false }), steps: [
    { at: '[data-tour=view]', title: tr('Switch the device'), text: tr('Choose View, Screen size, Phone.'), why: tr('Minecraft enlarges menus only by whole numbers. A phone can be very sharp and still have room for fewer menu pixels than a computer.'), done: () => viewing.get().device !== 'pc', help: () => viewing.set({ device: 'phone' }) },
    { at: '[data-tour=view]', title: tr('All screens at once'), text: tr('View, Screen size, All screen sizes shows what is cut off where.'), why: tr('The smallest screen has 320 x 210 menu pixels. A window that fits there fits everywhere.'), done: there('dialog.screens') },
    { at: '[data-tour=view]', title: tr('Safe areas'), text: tr('Turn on View, Safe areas.'), done: () => viewing.get().safe, help: () => viewing.set({ safe: true }) },
    { at: '.stage', title: tr('Inside the line'), text: tr('What is inside the dashed line fits on every screen. While playing you see the buttons of the game here, too.'), why: tr('Phones and tablets move everything in from the edges. While playing, the game\'s own buttons lie above yours and take the tap.'), leave: () => viewing.set({ device: 'pc', safe: false }) },
  ] },
  flow: { kit: kitWith('list'), steps: [
    { at: '[data-tour=flow]', title: tr('Open the flow view'), text: tr('Flow shows all menus of the pack.'), why: tr('The game shows one form at a time. A second menu is simply the next form that the server sends.'), done: there('.flow'), help: click('[data-tour=flow]') },
    { at: '.flow', title: tr('Connect a button'), text: tr('Drag from the circle beside a button to another menu.'), why: tr('The arrow is not in the pack. It is an order for the server: when this button is pressed, send that form.'), done: wrote, help: () => ws.changeScenes(ws.scenes.map((s, i) => (i ? s : { ...s, buttons: s.buttons.map((b, n) => (n ? b : { ...b, to: ws.scenes[1]!.name })) }))) },
    { at: '.flow, .stage', title: tr('Test the flow'), text: tr('Click the triangle beside the name of the first menu, then its button.'), why: tr('A press closes the form. The game has no way back by itself, so Back is a button for which the server sends the first menu again.'), done: () => document.querySelector('[data-tour=try]')?.getAttribute('aria-pressed') === 'true' && !document.querySelector('.flow'), help: click('.flow article header button'), leave: () => turn('try', false) },
    CODE(tr('It opens every menu that you connected, not only the first one.')),
  ] },
  values: { kit: kitWith('list'), steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('Click the text of a button in the list.'), done: picked, help: pickText },
    { at: '.right', title: tr('Add a placeholder'), text: tr('Write {votes} players into its text, with the braces.'), why: tr('A pack cannot count votes. The server puts the number into the text before it sends the form, so the game never sees the braces.'), done: () => some((b) => /\{\w+\}/.test(b.text)), help: button(0, { text: '{votes} players' }) },
    { at: '.right', title: tr('Set a preview value'), text: tr('Below the text there is a field for it now. The preview shows the example, and in the game your server puts in the real number.'), why: tr('An open menu does not change by itself. For a new number the server sends it again.'), done: (w) => wrote(w) && Object.values(ws.currentScene.values ?? {}).some(Boolean), help: () => ws.changeScene((s) => ({ ...s, values: { ...s.values, votes: '12' } })) },
    { at: '.right', title: tr('Add a condition'), text: tr('Switch on Conditional visibility. Below, you can try both cases.'), why: tr('The server decides who gets the button and does not send it to the others. A pack alone could only hide it.'), done: () => some((b) => !!b.when), help: button(1, { when: 'is_member' }), begin: () => picked() || pickText() },
    { at: '.right', title: tr('Repeat a button'), text: tr('Repeat per item makes a button for every entry of a list, such as friends.'), why: tr('A list has one pattern for a row, and the game makes as many of them as buttons arrive. So it needs no fixed number.'), done: () => some((b) => !!b.each), help: () => ws.changeScene((s) => ({ ...s, lists: { friends: [{ name: 'Alex' }, { name: 'Sam' }] }, buttons: s.buttons.map((b, i) => (i ? b : { ...b, text: '{name}', each: 'friends' })) })), begin: () => picked() || pickText() },
  ] },
  forms: { kit: kitWith('input'), steps: [
    { at: '[data-tour=example]', title: tr('Choose the form'), text: tr('Here is the list of all menus in the pack. Choose Form with fields.'), why: tr('Minecraft has three kinds of forms: with buttons, with fields, and the question with two buttons. A form with fields cannot have pictures or several buttons.'), done: () => ws.currentScene.kind === 'input', help: show((s) => s.kind === 'input') },
    { at: '[data-tour=example]', title: tr('Add a row'), text: tr('In the same window, the plus beside Rows has switches, sliders, lists and more.'), why: tr('The fields themselves come from the game, because only they can send an answer. The pack changes how they look.'), done: wrote },
    { at: '.stage', title: tr('Click a row'), text: tr('Its text can be written in the panel, as in every menu.'), done: picked, begin: away },
    CODE(tr('It also reads what the player answered.')),
  ] },
  chest: { kit: kitWith('real_chest'), begin: show((s) => s.kind === 'chest'), steps: [
    { at: '.stage', title: tr('Click a place'), text: tr('This chest holds real items. Click one of them.'), why: tr('This is not a form but the screen of a chest. The game knows every item in it, so it can show its count and its own name.'), done: picked, help: pick((e) => theStage.now!.screen!.builder.indexOf(e, 'container_items') === 11) },
    { at: '.right', title: tr('Choose the item'), text: tr('Write another name, for example diamond.'), why: tr('The name of the chest decides which window is shown, as the title does for a form. All other chests stay as they are.'), done: wrote, help: button(11, { picture: 'diamond' }) },
    { at: '.right', title: tr('Set the stack size'), text: tr('Change how many there are, or click another place in the small chest.'), why: tr('Players can take the items out. If they should not, the server has to say no every time somebody touches one, and the code does that.'), done: wrote },
    CODE(tr('Not every server can open a chest without a block. The code says so, and the menu Chest works everywhere.')),
  ] },
  screen: { kit: HUD_KIT, steps: [
    { at: '[data-tour=add]', title: tr('Add a HUD element'), text: tr('Choose Add, then Coin counter under HUD elements.'), why: tr('While playing there are no forms. A server can only send texts there, so the pack takes a normal title and shows it as a small box.'), done: () => ws.pack!.has('ui/pieces.json') },
    { at: '.stage', title: tr('Select the counter'), text: tr('They are at the top right.'), done: picked, begin: away },
    { at: '.right', title: tr('Change the value'), text: tr('Write it in the first field. In the game your server sends a new title for that.'), why: tr('The game shows one title at a time. The box keeps the last one that began with its mark, also when others follow.'), done: wrote },
    { at: '[data-tour=example]', title: tr('Scoreboard and boss bar'), text: tr('Choose the example Screen texts here and change what stands in them.'), why: tr('The game has these already, and every server fills them. The pack only gives them another look, so it counts on every server while the pack is on.'), done: wrote },
    CODE(tr('It sends the whole screen as you see it.')),
  ] },
  sounds: { kit: FREE, steps: [
    { at: '.right', title: tr('Choose a sound'), text: tr('A button is selected. Look for sound name in the panel and choose another one.'), why: tr('The button names the sound, and the game plays it on the press. The server has nothing to do with it.'), done: changed, begin: pick((e) => e.type === 'button' && theStage.now!.screen!.builder.indexOf(e, 'form_buttons') !== undefined) },
    TRY,
    { at: '.side', title: tr('Use a custom sound'), text: tr('The plus above the files adds an .ogg, .wav or .mp3 file. Your own sounds can be heard here, the ones of the game only in the game.'), why: tr('The game finds a sound by its name in sounds/sound_definitions.json. Sponge writes that entry for you.') },
  ] },
  languages: { kit: FREE, begin: () => { ws.pack!.has('texts/en_US.lang') || ws.pack!.editText('texts/en_US.lang', 'New file', 'menu.play=Play\n'); ws.open('texts/en_US.lang') }, steps: [
    { at: '.center', title: tr('One line for every text'), text: tr('The name is on the left, and beside it the text in every language.'), why: tr('There is one file for each language, such as texts/en_US.lang. The game takes the one for the language that the player has chosen.') },
    { at: '.center', title: tr('Add a language'), text: tr('Click Language and choose one.'), why: tr('The game only looks at languages that texts/languages.json names. Sponge keeps that list for you.'), done: (w) => nowIs().langs > w.langs },
    { at: '.center', title: tr('Write the text'), text: tr('Fill in the new column. Missing texts are marked.'), done: changed },
    { at: '.center', title: tr('Use it'), text: tr('Write menu.play as the text of an element. Every player sees the line for their language.') },
  ] },
  code: { kit: kitWith('games'), begin: () => viewing.set({ mode: 'design' }), steps: [
    { at: '[data-tour=modes]', title: tr('Code beside the menu'), text: tr('Choose the third sign.'), done: () => viewing.get().mode !== 'design', help: () => viewing.set({ mode: 'split' }) },
    { at: '.stage', title: tr('Select an element'), text: tr('The code scrolls to it and marks it.'), why: tr('Menus are JSON files in the folder ui. The name before the @ is the element, and the one after it is what it is based on, so a button only writes what is different.'), done: picked, help: pickText },
    { at: '.center', title: tr('Change the code'), text: tr('Change a number in a size, and the menu follows.'), why: tr('A plain number is menu pixels, and 100% is as much as the element around it. Both can stand together: 100% - 8px.'), done: changed },
    { at: 'footer.bottom', title: tr('Solve a mistake'), text: tr('There is a mistake in the file now. Click here: the list explains it and solves it with one click.'), why: tr('The game hardly says anything about mistakes. It skips what it does not understand, sometimes a whole file, and the menu just looks wrong.'), begin: () => { const t = ws.pack!.text('ui/menus.json')!; ws.pack!.editText('ui/menus.json', 'Typing', t.replace('"size"', '"sise"')) }, done: () => !ws.findings.some((f) => f.level === 'error'), help: () => ws.fixAll(), leave: () => viewing.set({ mode: 'design' }) },
  ] },
  groups: { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('One click takes the whole button, with its picture and text.'), why: tr('A button is a group from the start. In the file its parts lie inside of it, so they move together with it.'), done: picked, help: pickButton },
    { at: '.stage', title: tr('Go into the group'), text: tr('Double click its text. Now only this part is selected, and Esc leads out again.'), why: tr('Places in the game are counted from the element around. So the text keeps its place in the button, wherever the button goes.'), done: () => ws.selected.some((id) => theStage.now?.screen?.all.find((e) => e.id === id)?.type === 'label'), help: pickText },
    { at: '[data-tour=arrange]', title: tr('Make a group'), text: tr('Click a button, hold Shift, click another one, and press Ctrl G.'), why: tr('A group is an empty panel around both. The game knows no groups, only elements inside of elements.'), done: changed, help: () => { selectTwo(); setTimeout(press('g', { ctrlKey: true }), 50) } },
    { at: '.stage', title: tr('Drag the group'), text: tr('Both buttons move together.'), done: changed },
    { at: '[data-tour=arrange]', title: tr('Take it apart'), text: tr('Ctrl Shift G, or Ungroup here. The buttons stay where they are.'), why: tr('Without the panel, both count from the window again. Sponge writes the new numbers, so that nothing jumps.'), done: changed, help: press('G', { ctrlKey: true, shiftKey: true }) },
  ] },
  borders: { kit: FREE, begin: () => ws.open('textures/ui/menus/window.png'), steps: [
    { at: '.center', title: tr('The frame of your menu'), text: tr('This small picture is the window of every menu in the pack.'), why: tr('The game enlarges one small picture to the size of each window. That saves memory, and one change counts everywhere.') },
    { at: '.right', title: tr('Find the borders'), text: tr('Scroll the panel down to Nine-slice borders. Its numbers say how wide the edges are.'), why: tr('Two lines down and two across cut the picture into nine parts. The corners keep their size, and only the rest is stretched.') },
    { at: '.right', title: tr('Change a number'), text: tr('Write a bigger number, such as 6.'), why: tr('The numbers are not in the picture but in a small .json file with the same name beside it.'), done: changed },
    { at: '.tabs', title: tr('Back to the menu'), text: tr('The tab menus.json shows the window with its new border.'), done: () => ws.active === 'ui/menus.json', help: () => ws.open('ui/menus.json') },
  ] },
  'data-forms': { kit: FORMS_KIT, steps: [
    { at: '.dd-form', title: tr('Click a row'), text: tr('This form is made of rows. The panel on the right has everything about the one you click.'), why: tr('The game draws these forms itself, so a pack cannot change their look. In return they stay open and can change while somebody uses them.') },
    { at: '.dd-form', title: tr('Texts that follow'), text: tr('Click the yellow text. It says {volume}, the name of the slider, and shows its number.'), why: tr('The code gives the form a value that both share. When the slider moves, the game changes the text by itself.') },
    { at: '.right', title: tr('Rows with a condition'), text: tr('Click the slider and look under Conditions: it is only there while the music is on.'), why: tr('Rows cannot be added to an open form. So all of them are there from the beginning, and some are hidden.') },
    { at: '[data-tour=flow]', title: tr('Open the flow view'), text: tr('Flow shows all forms of the pack, and which button opens which.'), why: tr('A press runs a function of your code. It can open the next form, or do its work and leave this one open.'), done: there('.flow'), help: click('[data-tour=flow]') },
  ] },
  npc: { kit: HUD_KIT, steps: [
    { at: '[data-tour=add]', title: tr('Add an NPC dialog'), text: tr('Choose Add, then NPC dialog under Vanilla HUD styles.'), why: tr('The game has a window of its own for NPCs. The pack changes that one file, so it counts for every NPC on every server.'), done: () => ws.pack!.has('ui/npc_interact_screen.json'), help: () => { putPart(ws.pack!, GAME_PARTS.find((p) => p.id === 'npc')!, 'sponge'); if (!ws.scenes.some((s) => s.kind === 'npc')) ws.changeScenes([...ws.scenes, structuredClone(NPC)]) } },
    { at: '[data-tour=example]', title: tr('Look at the example'), text: tr('Choose NPC dialog in the list of examples here.'), why: tr('The name, the text and up to six buttons are written in the NPC or in a file of the behavior pack. The pack only gives them a place.'), done: () => ws.currentScene.kind === 'npc', help: show((s) => s.kind === 'npc') },
    { at: '[data-tour=example]', title: tr('Change what it says'), text: tr('Write another text or button in the same window.'), done: wrote, help: () => ws.changeScene((s) => ({ ...s, text: 'Welcome to the lobby!' })) },
    CODE(tr('It opens the dialog, or a form that does the same where a server has no NPCs of the game.')),
  ] },
  'read-code': { kit: FREE, steps: [
    { at: '[data-tour=example]', title: tr('Open the examples'), text: tr('Click the name of the menu. Below the examples is Examples from server code.'), why: tr('Your server may have forms already, only gray ones. Their code says everything a menu needs: title, buttons and pictures.') },
    { at: '[data-tour=example]', title: tr('Paste the code'), text: tr('Paste a plugin or script that opens a form. Next takes a small one, if you have none.'), why: tr('Sponge only reads the calls, such as addButton, and never runs the code. So texts that the server puts together show as they stand there.'), done: wrote, help: () => { const [f] = readForms("new ActionFormData().title('Warps').body('Where to?').button('Spawn').button('Arena').button('Shop')"); ws.changeScenes([...ws.scenes, newScene({ name: 'Warps', title: f!.title, text: f!.text, buttons: f!.buttons.map((b) => ({ ...b })) })]); ws.setScenes(ws.scenes, ws.scenes.length - 1) } },
    { at: '[data-tour=example]', title: tr('Give it a mark'), text: tr('Write ui:free: in front of the title. The gray form becomes a menu of the pack.'), why: tr('This is the only line that has to change in your server: the title. Everything else in the code stays as it is.'), done: () => /^ui:\w+:/.test(ws.currentScene.title) && ws.scene > 0, help: () => ws.changeScene((s) => ({ ...s, title: `ui:free:${s.title.replace(/^ui:\w+:/, '')}` })) },
  ] },
  glyphs: { kit: FREE, begin: () => { ws.pack!.editTexts('New file', [['font/glyph_E2.png', encodePng(newSheet(16, false))]]); ws.open('font/glyph_E2.png') }, steps: [
    { at: '.center', title: tr('Draw an icon'), text: tr('Every field of this sheet is one character. Draw something into the first one, such as a coin.'), why: tr('The game looks up letters in such sheets. Most of them are free, so your icon becomes a letter that nobody else uses.'), done: changed, help: () => { const s = newSheet(16, false); for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) if ((x - 7.5) ** 2 + (y - 7.5) ** 2 < 27) s.px[y * s.width + x] = 0xff40c8f0; ws.pack!.editTexts('New file', [['font/glyph_E2.png', encodePng(s)]]) } },
    { at: '.right', title: tr('Copy the character'), text: tr('The panel shows the character of the field that you point at or have chosen, ready to copy.'), why: tr('The first field of glyph_E2 has the number E200. In a chat or a plugin you can paste it like any other letter.') },
    { at: '.tabs', title: tr('Back to the menu'), text: tr('Now the icon goes into a text.'), done: () => ws.active === 'ui/menus.json', help: () => ws.open('ui/menus.json') },
    { at: '.right', title: tr('Put it into a text'), text: tr('Click a button in the menu. The colored sign beside its text opens an editor that has your icons.'), why: tr('For the game it is only a letter. So it works in names, in the chat and on the scoreboard too, for everybody who has the pack.'), done: () => some((b) => /[\ue200-\uf8ff]/.test(b.text)), help: button(1, { text: '\ue200 Shop' }), begin: pickButton },
  ] },
  history: { kit: FREE, steps: [
    { at: '.stage', title: tr('Change something'), text: tr('Drag a button somewhere else.'), why: tr('Sponge writes only the lines that change. Comments, order and everything you wrote by hand stay as they are.'), done: changed, begin: () => picked() || pickButton() },
    { at: `[aria-label="${tr('History')}"]`, title: tr('Open the history'), text: tr('The clock lists every step. A click goes back to it, and forward again.'), why: tr('A step is one change to the text of a file. Undo puts back exactly the old text, so nothing gets a little different each time.') },
    { at: 'footer.bottom', title: tr('See what is different'), text: tr('At the right stands how many files are not saved. A click compares them with the last time you saved.'), why: tr('Each difference can be taken back alone, while the others stay.') },
    { at: '[data-tour=menu]', title: tr('Give it a new version'), text: tr('In this menu, Export new version makes the number higher before it writes the file.'), why: tr('Players keep the pack they have until a higher number arrives. This is the most common reason why a change does not show.') },
  ] },
  ai: { kit: kitWith('games'), steps: [
    { at: '[data-tour=menu]', title: tr('Open Connect with AI'), text: tr('It is in the menu of the logo. Read what it has written about the pack, then close it.'), why: tr('An assistant sees neither your pack nor your server. The prompt tells it what each button is for and which number it has.'), done: there('dialog.ask') },
    { at: '[data-tour=flow]', title: tr('Say where buttons lead'), text: tr('Connect a button in Flow. The prompt then says it as a sentence.'), why: tr('What you have drawn is a plan for the server code. Buttons without an arrow are named as not decided, so that the assistant asks you.') },
    { at: '[data-tour=menu]', title: tr('Take the answer back'), text: tr('Paste answer, in the same window, shows what would change before anything happens.'), why: tr('An assistant can invent properties that the game does not know. Sponge checks the answer with the same rules as your own work.') },
  ] },
}
export const titleOf = (slug: string, at: 0 | 1): string => LESSONS.flatMap((g) => g.lessons).find((l) => l.slug === slug)?.title[at] ?? ''

const DONE = 'sponge:lessons'
/** Opens a pack for practice. It is not saved, and gone when the lesson is over. */
export async function prepareLesson(slug: string): Promise<Course | null> {
  const course = COURSES[slug]
  if (!course) return null
  await practice(course.kit)
  course.begin?.()
  return course
}
/** Opens an example that is never saved. */
export async function practice(kit: Kit): Promise<void> {
  viewing.set({ mode: 'design', dock: true })
  await ws.create(tr('Practice'), '', (pack) => fillKit(pack, kit), true)
  // from here on "changed" means changed by the person
  ws.pack!.markSaved(ws.pack!.paths())
  ws.setScenes(structuredClone(kit.scenes), 0)
  if (kit.open) ws.open(kit.open)
  ws.select([])
}
export function finished(slug: string): void {
  const all = new Set(JSON.parse(localStorage.getItem(DONE) ?? '[]') as string[])
  localStorage.setItem(DONE, JSON.stringify([...all.add(slug)]))
  // the wiki, where the lesson came from, shows an achievement for it
  sessionStorage.setItem('sponge:finished', slug)
}
