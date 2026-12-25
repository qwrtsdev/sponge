import { tr } from '../core/i18n.ts'
import { LESSONS } from '../learn/lessons.ts'
import { freeButton } from '../core/ui/free.ts'
import type { El } from '../core/ui/build.ts'
import { forgetProject } from '../storage/projects.ts'
import { FREE, KITS, type Kit } from './kits.ts'
import { viewing } from './prefs.ts'
import type { Scene } from './scenes.ts'
import type { Stage } from './ui/stage.ts'
import { ws } from './workspace.ts'

/** How things were when a step began. */
export interface Was { version: number; scenes: string; buttons: number; langs: number }
export interface Step {
  /** What it is about, as a CSS selector. */
  at: string
  title: string
  text: string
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
const pickText = pick((e) => e.type === 'label' && theStage.now!.screen!.builder.indexOf(e, 'form_buttons') !== undefined)
const click = (what: string) => (): void => document.querySelector<HTMLElement>(what)?.click()
const press = (key: string, more: KeyboardEventInit = {}) => (): void => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }))
/** Brings a button of the page that is on or off into the wanted state. */
export const turn = (name: string, on: boolean): void => {
  const b = document.querySelector<HTMLElement>(`[data-tour=${name}]`)
  if (b && (b.getAttribute('aria-pressed') === 'true') !== on) b.click()
}
const show = (test: (s: Scene) => boolean) => (): void => ws.setScenes(ws.scenes, Math.max(0, ws.scenes.findIndex(test)))
const button = (at: number, more: Partial<Scene['buttons'][number]>) => (): void => ws.changeScene((s) => ({ ...s, buttons: s.buttons.map((b, i) => (i === at ? { ...b, ...more } : b)) }))
const away = (): void => ws.select([])

const TRY: Step = { at: '[data-tour=try]', title: tr('Try it like a player'), text: tr('Turn this on to use the menu like a player.'), leave: () => turn('try', false) }
const CODE = (text: string): Step => ({ at: '[data-tour=code]', title: tr('Look at the code'), text })

/** The steps of every lesson, under the name it has in the wiki. */
export const COURSES: Record<string, Course> = {
  'first-menu': { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('This is your menu. Click the button that says Shop.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Write your own words'), text: tr('The first field has its text. The menu follows while you type.'), done: wrote, help: button(1, { text: tr('My shop') }) },
    { at: '.stage', title: tr('Drag it'), text: tr('Drag the button to another place.'), done: changed, begin: () => picked() || pickButton() },
    TRY,
    { at: '[data-tour=menu]', title: tr('Take it into the game'), text: tr('Save keeps the pack in this browser. Click the logo to export it for Minecraft.') },
  ] },
  buttons: { kit: FREE, steps: [
    { at: '.stage', title: tr('Copy a button'), text: tr('Click a button and press Ctrl D. On a phone, hold your finger on it and choose Duplicate.'), done: (w) => ws.currentScene.buttons.length > w.buttons, help: () => (pickButton(), setTimeout(press('d', { ctrlKey: true }), 50)) },
    { at: '.stage', title: tr('Take one away'), text: tr('Click a button and press Delete.'), done: (w) => ws.currentScene.buttons.length < w.buttons, help: () => (pickButton(), setTimeout(press('Delete'), 50)) },
    { at: '.center', title: tr('Draw a new one'), text: tr('Press B or choose the button above the menu, then draw a box in the menu.'), done: (w) => ws.currentScene.buttons.length > w.buttons },
    { at: '.right', title: tr('Give it another look'), text: tr('Look of the button puts the picture above, beside or behind the text.'), done: changed, begin: pickButton },
    { at: '.stage', title: tr('Nothing to count'), text: tr('A server knows buttons only by their number. Sponge keeps the numbers right, and every text stays at its button.') },
  ] },
  pictures: { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('Any button with a picture.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Choose another picture'), text: tr('The small picture in the panel opens a list of all pictures.'), done: wrote, help: button(0, { picture: 'textures/ui/icons/crown' }) },
    { at: '.stage', title: tr('Open a picture'), text: tr('Double click a picture in the menu to draw on it.'), done: () => !!ws.active?.endsWith('.png'), help: () => ws.open('textures/ui/icons/crown.png'), begin: away },
    { at: '.stage', title: tr('Paint on it'), text: tr('Pick a color and draw. Every menu with this picture changes too.'), done: () => [...ws.pack!.unsaved].some((p) => p.endsWith('.png')) },
    { at: '.tabs', title: tr('Back to the menu'), text: tr('The tab menus.json has your menu, with the new picture in it.'), done: () => ws.active === 'ui/menus.json', help: () => ws.open('ui/menus.json') },
  ] },
  install: { kit: FREE, steps: [
    { at: '[data-tour=menu]', title: tr('Get the file'), text: tr('Click the sponge and choose Export .mcpack. The file is then in your downloads.') },
    { at: '.stage', title: tr('Open it with Minecraft'), text: tr('Double click the file. For a phone or tablet, send it there and open it with Minecraft.') },
    { at: '.stage', title: tr('Turn it on'), text: tr('In the settings of your world: Resource packs, My packs, Activate. For a server, put it into its folder for packs.') },
    CODE(tr('The pack is only the look. This code opens the menu, with your words in it. Choose your server and copy it.')),
    { at: '[data-tour=menu]', title: tr('After a change'), text: tr('Choose Export new version. Minecraft keeps the old one when the number is the same.') },
  ] },
  layout: { kit: FREE, steps: [
    { at: '.stage', title: tr('Select two buttons'), text: tr('Click one, hold Shift and click another one.'), done: () => ws.selected.length > 1, help: () => { const all = theStage.now?.screen?.all.filter((e) => freeButton(e) === e && theStage.now!.reallyShown(e)) ?? []; ws.select(all.slice(-2).map((e) => e.id)) } },
    { at: '[data-tour=arrange]', title: tr('Put them into a row'), text: tr('Choose Auto layout here.'), done: () => inUi('"$gap"'), help: press('A', { shiftKey: true }) },
    { at: '.right', title: tr('Gap and padding'), text: tr('Write another number for Gap, and they move apart. Padding keeps the edge free.'), done: changed },
    { at: '.stage', title: tr('Change the order'), text: tr('Drag one of the two past the other. The rest makes room.'), done: changed },
    { at: '[data-tour=arrange]', title: tr('Swap two'), text: tr('Select any two elements and choose Swap places.'), done: changed },
  ] },
  colors: { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('Any button with a text.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Color a word'), text: tr('Click the small colored sign beside the text. Mark some letters, choose a color, then Use this text.'), done: wrote, help: button(1, { text: '§6§lShop' }) },
    { at: '.stage', title: tr('No codes to learn'), text: tr('For the server a color is a code such as §a. Sponge writes them for you, and codes that you type work too.') },
  ] },
  pieces: { kit: FREE, steps: [
    { at: '[data-tour=add]', title: tr('Open the library'), text: tr('Everything that you can put into a menu is in Add.'), done: there('.library'), help: click('[data-tour=add]') },
    { at: '.center', title: tr('Add tabs'), text: tr('Search for tabs and click them. They land in your menu.'), done: () => inUi('"toggle_name"') },
    { at: '.right', title: tr('Change what is in it'), text: tr('In it lists the texts. Write other names for the tabs.'), done: changed },
    TRY,
  ] },
  animation: { kit: FREE, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('It gets a movement.'), done: picked, help: pickButton },
    { at: '.right', title: tr('Add a movement'), text: tr('Scroll the panel down to Animation, and choose Add animation, for example the transparency.'), done: () => inUi('"anim_type"') },
    { at: '[data-tour=play]', title: tr('Watch it'), text: tr('This button plays it. In the game it starts when the menu opens.') },
    { at: '.right', title: tr('Slower or faster'), text: tr('Change the time in the same place.'), done: changed },
  ] },
  phones: { kit: KITS[1]!, begin: () => viewing.set({ device: 'pc', safe: false }), steps: [
    { at: '[data-tour=view]', title: tr('See it on a phone'), text: tr('Choose View, Screen size, Phone.'), done: () => viewing.get().device !== 'pc', help: () => viewing.set({ device: 'phone' }) },
    { at: '[data-tour=view]', title: tr('All screens at once'), text: tr('View, Screen size, All screen sizes shows what is cut off where.'), done: there('dialog.screens') },
    { at: '[data-tour=view]', title: tr('Safe areas'), text: tr('Turn on View, Safe areas.'), done: () => viewing.get().safe, help: () => viewing.set({ safe: true }) },
    { at: '.stage', title: tr('Inside the line'), text: tr('What is inside the dashed line fits on every screen. While playing you see the buttons of the game here, too.'), leave: () => viewing.set({ device: 'pc', safe: false }) },
  ] },
  flow: { kit: KITS[3]!, steps: [
    { at: '[data-tour=flow]', title: tr('Open the table'), text: tr('Flow shows all menus of the pack.'), done: there('.flow'), help: click('[data-tour=flow]') },
    { at: '.flow', title: tr('Connect a button'), text: tr('Drag from the circle beside a button to another menu.'), done: wrote, help: () => ws.changeScenes(ws.scenes.map((s, i) => (i ? s : { ...s, buttons: s.buttons.map((b, n) => (n ? b : { ...b, to: ws.scenes[1]!.name })) }))) },
    { at: '.flow', title: tr('Try the way'), text: tr('Click the triangle beside the name of the first menu, then its button.'), done: () => document.querySelector('[data-tour=try]')?.getAttribute('aria-pressed') === 'true' && !document.querySelector('.flow'), help: click('.flow article header button') },
    { ...CODE(tr('It opens every menu that you connected, not only the first one.')), begin: () => setTimeout(() => turn('try', false), 4000) },
  ] },
  values: { kit: KITS[3]!, steps: [
    { at: '.stage', title: tr('Click a button'), text: tr('Click the text of a button in the list.'), done: picked, help: pickText },
    { at: '.right', title: tr('Write a value'), text: tr('Write {votes} players into its text, with the braces.'), done: () => some((b) => /\{\w+\}/.test(b.text)), help: button(0, { text: '{votes} players' }) },
    { at: '.right', title: tr('Give an example'), text: tr('Below the text there is a field for it now. The preview shows the example, and in the game your server puts in the real number.'), done: (w) => wrote(w) && Object.values(ws.currentScene.values ?? {}).some(Boolean), help: () => ws.changeScene((s) => ({ ...s, values: { ...s.values, votes: '12' } })) },
    { at: '.right', title: tr('Only for some players'), text: tr('Switch on Show only if. Below, you can try both cases.'), done: () => some((b) => !!b.when), help: button(1, { when: 'is_member' }), begin: () => picked() || pickText() },
    { at: '.right', title: tr('One for each'), text: tr('Repeat for each makes a button for every entry of a list, such as friends.'), done: () => some((b) => !!b.each), help: () => ws.changeScene((s) => ({ ...s, lists: { friends: [{ name: 'Alex' }, { name: 'Sam' }] }, buttons: s.buttons.map((b, i) => (i ? b : { ...b, text: '{name}', each: 'friends' })) })), begin: () => picked() || pickText() },
  ] },
  forms: { kit: KITS[4]!, steps: [
    { at: '[data-tour=example]', title: tr('Choose the form'), text: tr('Here is the list of all menus in the pack. Choose Form with fields.'), done: () => ws.currentScene.kind === 'input', help: show((s) => s.kind === 'input') },
    { at: '[data-tour=example]', title: tr('Add a row'), text: tr('In the same window, the plus beside Rows has switches, sliders, lists and more.'), done: wrote },
    { at: '.stage', title: tr('Click a row'), text: tr('Its text can be written in the panel, as in every menu.'), done: picked, begin: away },
    CODE(tr('It also reads what the player answered.')),
  ] },
  chest: { kit: KITS[2]!, begin: show((s) => s.kind === 'chest'), steps: [
    { at: '.stage', title: tr('Click a place'), text: tr('This chest holds real items. Click one of them.'), done: picked, help: pick((e) => theStage.now!.screen!.builder.indexOf(e, 'container_items') === 11) },
    { at: '.right', title: tr('Choose the item'), text: tr('Write another name, for example diamond.'), done: wrote, help: button(11, { picture: 'diamond' }) },
    { at: '.right', title: tr('More of them'), text: tr('Change how many there are, or click another place in the small chest.'), done: wrote },
    CODE(tr('Not every server can open a chest without a block. The code says so, and the menu Chest works everywhere.')),
  ] },
  screen: { kit: KITS[5]!, steps: [
    { at: '[data-tour=add]', title: tr('Add a piece'), text: tr('Choose Add, then Coins with a picture under On the screen while playing.'), done: () => ws.pack!.has('ui/pieces.json') },
    { at: '.stage', title: tr('Click the coins'), text: tr('They are at the top right.'), done: picked, begin: away },
    { at: '.right', title: tr('Another number'), text: tr('Write it in the first field. In the game your server sends a new title for that.'), done: wrote },
    { at: '[data-tour=example]', title: tr('Scoreboard and boss bar'), text: tr('Choose the example Screen texts here and change what stands in them.'), done: wrote },
    CODE(tr('It sends the whole screen as you see it.')),
  ] },
  sounds: { kit: FREE, steps: [
    { at: '.right', title: tr('Choose a sound'), text: tr('A button is selected. Look for sound name in the panel and choose another one.'), done: changed, begin: pick((e) => e.type === 'button' && theStage.now!.screen!.builder.indexOf(e, 'form_buttons') !== undefined) },
    TRY,
    { at: '.side', title: tr('A sound of your own'), text: tr('The plus above the files adds an .ogg, .wav or .mp3 file. Your own sounds can be heard here, the ones of the game only in the game.') },
  ] },
  languages: { kit: FREE, begin: () => { ws.pack!.has('texts/en_US.lang') || ws.pack!.editText('texts/en_US.lang', 'New file', 'menu.play=Play\n'); ws.open('texts/en_US.lang') }, steps: [
    { at: '.center', title: tr('One line for every text'), text: tr('The name is on the left, and beside it the text in every language.') },
    { at: '.center', title: tr('Add a language'), text: tr('Click Language and choose one.'), done: (w) => nowIs().langs > w.langs },
    { at: '.center', title: tr('Write the text'), text: tr('Fill in the new column. Missing texts are marked.'), done: changed },
    { at: '.center', title: tr('Use it'), text: tr('Write menu.play as the text of an element. Every player sees the line for their language.') },
  ] },
  code: { kit: KITS[1]!, begin: () => viewing.set({ mode: 'design' }), steps: [
    { at: '[data-tour=modes]', title: tr('Code beside the menu'), text: tr('Choose the third sign.'), done: () => viewing.get().mode !== 'design', help: () => viewing.set({ mode: 'split' }) },
    { at: '.stage', title: tr('Click something'), text: tr('The code scrolls to it and marks it.'), done: picked, help: pickText },
    { at: '.center', title: tr('Change the code'), text: tr('Change a number in a size, and the menu follows.'), done: changed },
    { at: 'footer.bottom', title: tr('Solve a mistake'), text: tr('There is a mistake in the file now. Click here: the list explains it and solves it with one click.'), begin: () => { const t = ws.pack!.text('ui/menus.json')!; ws.pack!.editText('ui/menus.json', 'Typing', t.replace('"size"', '"sise"')) }, done: () => !ws.findings.some((f) => f.level === 'error'), help: () => ws.fixAll(), leave: () => viewing.set({ mode: 'design' }) },
  ] },
}
export const titleOf = (slug: string, at: 0 | 1): string => LESSONS.flatMap((g) => g.lessons).find((l) => l.slug === slug)?.title[at] ?? ''

const PRACTICE = 'sponge:practice', DONE = 'sponge:lessons'
/** Opens a pack for practice. There is only one, so the one of the lesson before goes. */
export async function prepareLesson(slug: string, make: (kit: Kit, name: string) => Promise<void>): Promise<Course | null> {
  const course = COURSES[slug]
  if (!course) return null
  const old = localStorage.getItem(PRACTICE)
  if (old) await forgetProject(old)
  viewing.set({ mode: 'design', dock: true })
  await make(course.kit, tr('Practice'))
  localStorage.setItem(PRACTICE, ws.project!.id)
  ws.select([])
  course.begin?.()
  return course
}
export function finished(slug: string): void {
  const all = new Set(JSON.parse(localStorage.getItem(DONE) ?? '[]') as string[])
  localStorage.setItem(DONE, JSON.stringify([...all.add(slug)]))
}
