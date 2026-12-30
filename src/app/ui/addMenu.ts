import { tr } from '../../core/i18n.ts'
import { kindOf, Pack } from '../../core/pack/pack.ts'
import { addMenu, copyMenu, dropMenu, isFreeLayout, layoutOf, markOf, PLACES, type LayoutId } from '../../core/templates/menus.ts'
import { addHud } from '../../core/templates/parts.ts'
import { BLANK, fileForForms, fillPictures, HUD, linked, picturesOf, PLAIN, sceneFor, TOAST, type PlainId } from '../start/kits.ts'
import { general } from '../prefs.ts'
import { freeSceneName, type Scene } from './scenes.ts'
import { ws } from '../workspace.ts'

/** A pack without menus has examples too, of what a server can send. The first menu takes their place, or they would look like menus that somebody made. */
export const examples = (): Scene[] => (ws.pack!.paths().some((p) => kindOf(p, ws.pack!.has) === 'ui') ? ws.scenes : [])

/** One example more, as part of a step that can be undone. */
function add(there: Scene[], scene: Scene): void {
  ws.changeScenes([...there, ...linked([{ ...scene, name: freeSceneName(there, scene.name) }], there.map((s) => s.name))], { at: there.length })
}

/** One more menu for the pack that is open, with its example. {@link blank}: a free one without any button. */
export async function addMenuTo(id: LayoutId, blank?: true): Promise<void> {
  const pack = ws.pack!, style = general.get().style, scene = blank ? BLANK : sceneFor(id, style), there = examples()
  // its pictures are part of the same step, so they are fetched before it
  const sketch = new Pack(pack.entries())
  addMenu(sketch, id, style, blank)
  const pictures = await picturesOf(sketch, scene.buttons.map((b) => b.picture))
  pack.together(tr('Add menu'), () => {
    // a second free menu has a title of its own
    const mark = addMenu(pack, id, style, blank)
    if (pictures.length) pack.editTexts(tr('Add menu'), pictures)
    add(there, { ...scene, title: isFreeLayout(id) ? scene.title.replace(/^ui:free:/, mark) : scene.title })
  })
}

export const SHARED = tr('Both menus share one design. Only words, pictures and actions are their own')
/** An example once more. A free menu gets a design of its own, or a button drawn into one would be in both. Tells whether it is so: menus with fixed places share theirs. */
export function copyExample(at = ws.scene): boolean {
  const s = ws.scenes[at]!, label = tr('Duplicate')
  let own = !layoutOf(s.title)
  ws.pack!.together(label, () => {
    const mark = copyMenu(ws.pack!, s.title)
    own ||= !!mark
    const title = mark ? s.title.replace(/^ui:free\d*:/, mark) : s.title
    ws.changeScenes([...ws.scenes, { ...structuredClone(s), spot: undefined, name: freeSceneName(ws.scenes, `${s.name} copy`), title }], { at: ws.scenes.length })
  })
  return own
}

/** Takes an example away, and the design of a free menu with it, unless another example shows the same. Buttons that led to it lead nowhere. */
export function deleteExample(at = ws.scene): void {
  const s = ws.scenes[at]!, left = ws.scenes.filter((x) => x !== s), mark = /^ui:free\d*:/.exec(s.title)?.[0]
  ws.pack!.together(tr('Delete'), () => {
    if (mark && !left.some((x) => x.title.startsWith(mark))) dropMenu(ws.pack!, s.title)
    ws.changeScenes(left.map((x) => ({ ...x, buttons: x.buttons.map((b) => (b.to === s.name ? { ...b, to: '' } : b)) })), { at: at < ws.scene ? ws.scene - 1 : at === ws.scene ? 0 : ws.scene })
  })
}

/** Buttons lead to an example by its name, so they learn the new one. */
export function renameExample(at: number, typed: string): void {
  const s = ws.scenes[at]!, name = freeSceneName(ws.scenes.filter((x) => x !== s), typed.trim() || s.name)
  if (name !== s.name) ws.changeScenes(ws.scenes.map((x, i) => ({ ...x, ...(i === at ? { name } : {}), buttons: x.buttons.map((b) => (b.to === s.name ? { ...b, to: name } : b)) })))
}

/** A new page for a button to open. */
export async function openNew(scene: number, button: number): Promise<void> {
  const pack = ws.pack!, there = ws.scenes, name = freeSceneName(there, BLANK.name)
  pack.together(tr('Add menu'), () => {
    const mark = addMenu(pack, 'free', general.get().style, true)
    add(there.map((s, i) => (i === scene ? { ...s, buttons: s.buttons.map((b, n) => (n === button ? { ...b, to: name } : b)) } : s)), { ...BLANK, title: BLANK.title.replace(/^ui:free:/, mark) })
  })
  await fillPictures(pack)
}

/** One of the forms that the game draws, as an example. Gives the file beside which it is shown. */
export function addPlain(kind: PlainId): string {
  const there = examples()
  let file = ''
  ws.pack!.together(tr('Add form'), () => {
    file = fileForForms(ws.pack!)
    add(there, structuredClone(PLAIN[kind]))
  })
  return file
}

/** Scoreboard, boss bar, chat and toasts, which the game has already and which get another look. With what they show. */
export function addScreenTexts(): void {
  const there = examples(), pack = ws.pack!
  pack.together(tr('Screen texts'), () => {
    addHud(pack, general.get().style)
    ws.changeScenes([...there, ...[HUD, TOAST].filter((s) => !there.some((x) => x.kind === s.kind)).map((s) => structuredClone(s))], { at: there.length })
  })
  ws.open('ui/hud_screen.json')
}

/** The form of the example gets a design. Only the mark in its title is new, and buttons without a text for places that stay empty. */
export async function giveDesign(id: LayoutId): Promise<void> {
  ws.pack!.together(tr('Choose a design'), () => {
    addMenu(ws.pack!, id, general.get().style)
    ws.changeScene((s) => ({ ...s, title: `${markOf(id)}${s.title}`, buttons: [...s.buttons, ...Array.from({ length: Math.max(0, PLACES[id] - s.buttons.length) }, () => ({ text: '', picture: '' }))] }))
  })
  // only what the design has in it, the pictures of its example are not needed
  await fillPictures(ws.pack!)
}
