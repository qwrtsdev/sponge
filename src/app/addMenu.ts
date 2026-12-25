import type { LayoutId } from '../core/templates/menus.ts'
import { fillKit, sceneFor } from './kits.ts'
import { general } from './prefs.ts'
import { ws } from './workspace.ts'

/** One more menu for the pack that is open, with its example. */
export async function addMenuTo(id: LayoutId): Promise<void> {
  const style = general.get().style, scene = sceneFor(id, style), names = new Set(ws.scenes.map((s) => s.name))
  await fillKit(ws.pack!, { layouts: [id], hud: false }, style)
  let name = scene.name
  // buttons find their menu by its name
  for (let n = 2; names.has(name); n++) name = `${scene.name} ${n}`
  ws.setScenes([...ws.scenes, { ...scene, name }], ws.scenes.length)
}
