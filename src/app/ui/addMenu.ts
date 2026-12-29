import { kindOf } from '../../core/pack/pack.ts'
import { addMenu, isFreeLayout, markOf, PLACES, type LayoutId } from '../../core/templates/menus.ts'
import { BLANK, fileForForms, fillKit, fillPictures, linked, PLAIN, sceneFor, type PlainId } from '../start/kits.ts'
import { general } from '../prefs.ts'
import { freeSceneName, titleMarks, type Scene } from './scenes.ts'
import { ws } from '../workspace.ts'

/** A pack without menus has examples too, of what a server can send. The first menu takes their place, or they would look like menus that somebody made. */
export const examples = (): Scene[] => (ws.pack!.paths().some((p) => kindOf(p, ws.pack!.has) === 'ui') ? ws.scenes : [])

/** One more menu for the pack that is open, with its example. {@link blank}: a free one without any button. */
export async function addMenuTo(id: LayoutId, blank?: true): Promise<void> {
  const style = general.get().style, scene = blank ? BLANK : sceneFor(id, style), there = examples()
  // a second free menu has a title of its own
  const marks = titleMarks(ws.pack!)
  await fillKit(ws.pack!, { layouts: [id], hud: false, blank }, style)
  const fresh = titleMarks(ws.pack!).find((m) => !marks.includes(m)), title = isFreeLayout(id) && fresh ? scene.title.replace(/^ui:free:/, fresh) : scene.title
  const name = freeSceneName(there, scene.name)
  ws.setScenes([...there, ...linked([{ ...scene, name, title }], there.map((s) => s.name))], there.length)
}

/** One of the forms that the game draws, as an example. Gives the file beside which it is shown. */
export function addPlain(kind: PlainId): string {
  const there = examples(), file = fileForForms(ws.pack!), scene = PLAIN[kind]
  ws.setScenes([...there, ...linked([{ ...structuredClone(scene), name: freeSceneName(there, scene.name) }], there.map((s) => s.name))], there.length)
  return file
}

/** The form of the example gets a design. Only the mark in its title is new, and buttons without a text for places that stay empty. */
export async function giveDesign(id: LayoutId): Promise<void> {
  addMenu(ws.pack!, id, general.get().style)
  // only what the design has in it, the pictures of its example are not needed
  await fillPictures(ws.pack!)
  ws.changeScene((s) => ({ ...s, title: `${markOf(id)}${s.title}`, buttons: [...s.buttons, ...Array.from({ length: Math.max(0, PLACES[id] - s.buttons.length) }, () => ({ text: '', picture: '' }))] }))
}
