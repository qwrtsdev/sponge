import { addMenu, isFreeLayout, markOf, PLACES, type LayoutId } from '../../core/templates/menus.ts'
import { fileForForms, fillKit, fillPictures, linked, PLAIN, sceneFor, type PlainId } from '../start/kits.ts'
import { general } from '../prefs.ts'
import { freeSceneName, titleMarks } from './scenes.ts'
import { ws } from '../workspace.ts'

/** One more menu for the pack that is open, with its example. */
export async function addMenuTo(id: LayoutId): Promise<void> {
  const style = general.get().style, scene = sceneFor(id, style)
  // a second free menu has a title of its own
  const marks = titleMarks(ws.pack!)
  await fillKit(ws.pack!, { layouts: [id], hud: false }, style)
  const fresh = titleMarks(ws.pack!).find((m) => !marks.includes(m)), title = isFreeLayout(id) && fresh ? scene.title.replace(/^ui:free:/, fresh) : scene.title
  const name = freeSceneName(ws.scenes, scene.name)
  ws.setScenes([...ws.scenes, ...linked([{ ...scene, name, title }], ws.scenes.map((s) => s.name))], ws.scenes.length)
}

/** One of the forms that the game draws, as an example. Gives the file beside which it is shown. */
export function addPlain(kind: PlainId): string {
  const file = fileForForms(ws.pack!), scene = PLAIN[kind]
  ws.setScenes([...ws.scenes, ...linked([{ ...structuredClone(scene), name: freeSceneName(ws.scenes, scene.name) }], ws.scenes.map((s) => s.name))], ws.scenes.length)
  return file
}

/** The form of the example gets a design. Only the mark in its title is new, and buttons without a text for places that stay empty. */
export async function giveDesign(id: LayoutId): Promise<void> {
  addMenu(ws.pack!, id, general.get().style)
  // only what the design has in it, the pictures of its example are not needed
  await fillPictures(ws.pack!)
  ws.changeScene((s) => ({ ...s, title: `${markOf(id)}${s.title}`, buttons: [...s.buttons, ...Array.from({ length: Math.max(0, PLACES[id] - s.buttons.length) }, () => ({ text: '', picture: '' }))] }))
}
