import { isFreeLayout, type LayoutId } from '../../core/templates/menus.ts'
import { fillKit, linked, sceneFor } from '../start/kits.ts'
import { general } from '../prefs.ts'
import { titleMarks } from './scenes.ts'
import { ws } from '../workspace.ts'

/** One more menu for the pack that is open, with its example. */
export async function addMenuTo(id: LayoutId): Promise<void> {
  const style = general.get().style, scene = sceneFor(id, style), names = new Set(ws.scenes.map((s) => s.name))
  // a second free menu has a title of its own
  const marks = titleMarks(ws.pack!)
  await fillKit(ws.pack!, { layouts: [id], hud: false }, style)
  const fresh = titleMarks(ws.pack!).find((m) => !marks.includes(m)), title = isFreeLayout(id) && fresh ? scene.title.replace(/^ui:free:/, fresh) : scene.title
  let name = scene.name
  // buttons find their menu by its name
  for (let n = 2; names.has(name); n++) name = `${scene.name} ${n}`
  ws.setScenes([...ws.scenes, ...linked([{ ...scene, name, title }], ws.scenes.map((s) => s.name))], ws.scenes.length)
}
