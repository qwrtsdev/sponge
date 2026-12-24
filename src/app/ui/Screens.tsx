import { useEffect, useMemo, useRef } from 'react'
import { tr } from '../../core/i18n.ts'
import { drawList, Painter, type Item } from '../../core/ui/paint.ts'
import { openScreen, type Screen } from '../../core/ui/screen.ts'
import { Dialog } from '../kit.tsx'
import { viewing } from '../prefs.ts'
import type { Scene } from '../scenes.ts'
import { useWorkspace, ws } from '../workspace.ts'
import { DEVICES, screenFor } from './UiEditor.tsx'
import { drawWorld } from './world.ts'

/** The same menu on every device, to see at once where something is cut off. A click goes on with that one. */
export function Screens({ path, scene, onClose }: { path: string; scene: Scene; onClose: () => void }) {
  return (
    <Dialog title={tr('All screen sizes at once')} className="screens" onClose={onClose}>
      <div className="devices scroll">
        {DEVICES.map((d) => <One key={d[0]} device={d} path={path} scene={scene} onPick={() => (viewing.set({ device: d[0] }), onClose())} />)}
      </div>
    </Dialog>
  )
}

function One({ device, path, scene, onPick }: { device: (typeof DEVICES)[number]; path: string; scene: Scene; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), { version } = useWorkspace(), v = screenFor(device, scene, path)
  const { screen, items } = useMemo((): { screen: Screen; items: Item[] } => {
    const screen = openScreen(ws.library, v.root, { width: v.width, height: v.height, sample: v.sample })
    return { screen, items: screen.root ? drawList(screen.root, screen.layout) : [] }
  }, [version, scene, path])
  // texts and pictures that reach over the edge. What is bigger than the whole screen is meant to cover it
  const cut = items.filter(({ box: b }) => b.w > 0 && b.h > 0 && b.w <= v.width && b.h <= v.height && !b.clip && (b.x < -1 || b.y < -1 || b.x + b.w > v.width + 1 || b.y + b.h > v.height + 1)).length
  useEffect(() => {
    const painter = new Painter(ws.pictures)
    const draw = () => {
      const pen = ref.current?.getContext('2d')
      if (!pen) return
      pen.resetTransform()
      pen.scale(2, 2)
      pen.imageSmoothingEnabled = false
      pen.drawImage(drawWorld(v.width, v.height), 0, 0)
      painter.paint(pen, items, screen.builder)
    }
    draw()
    ws.onPicture.add(draw)
    return () => void ws.onPicture.delete(draw)
  }, [items])
  return (
    <button type="button" className="device" onClick={onPick}>
      <canvas ref={ref} width={v.width * 2} height={v.height * 2} aria-hidden />
      <span>{device[1]}</span>
      <span className={`small ${cut ? 'bad' : 'muted'}`}>{cut ? tr(cut === 1 ? tr('{0} thing reaches over the edge') : tr('{0} things reach over the edge'), cut) : tr('{0} x {1} pixels for menus', v.width, v.height)}</span>
    </button>
  )
}
