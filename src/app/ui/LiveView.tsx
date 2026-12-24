import { useEffect, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { drawList, Painter } from '../../core/ui/paint.ts'
import { guiSize, openScreen } from '../../core/ui/screen.ts'
import type { Store } from '../../storage/store.ts'
import { Button, Dialog, Tool } from '../kit.tsx'
import { viewing } from '../prefs.ts'
import type { Scene } from '../scenes.ts'
import { ws } from '../workspace.ts'
import { screenOf } from './UiEditor.tsx'
import { drawWorld } from './world.ts'

/** The menu as a picture for a screen of this size, in the pixels of a phone. */
async function pictureFor(w: number, h: number, scene: Scene, path: string, painter: Painter): Promise<Uint8Array> {
  const g = guiSize(w, h, false), v = screenOf(g.w, g.h, true, scene, path), screen = openScreen(ws.library, v.root, { width: g.w, height: g.h, sample: v.sample })
  const c = new OffscreenCanvas(g.w * g.scale, g.h * g.scale), pen = c.getContext('2d')!
  pen.scale(g.scale, g.scale)
  pen.imageSmoothingEnabled = false
  if (viewing.get().backdrop === 'world') pen.drawImage(drawWorld(g.w, g.h), 0, 0)
  else pen.fillRect(0, 0, g.w, g.h)
  if (screen.root) painter.paint(pen, drawList(screen.root, screen.layout), screen.builder)
  return new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())
}

/** Sends the menu to a phone whenever it changes, in the size of that phone. Runs until it is switched off. */
export function LiveView({ live, scene, path, onStop }: { live: NonNullable<Store['live']>; scene: Scene; path: string; onStop: () => void }) {
  const [open, setOpen] = useState(true), [watching, setWatching] = useState(false), now = useRef({ scene, path })
  now.current = { scene, path }
  useEffect(() => {
    let gone = false, sent = ''
    const painter = new Painter(ws.pictures)
    void (async () => {
      while (!gone) {
        const s = await live.screen().catch(() => null), { scene, path } = now.current, key = `${ws.version} ${s?.w}x${s?.h} ${path}`
        if (gone) return
        setWatching(!!s?.watching)
        if (s?.watching && s.w && s.h && key !== sent) {
          await live.show(await pictureFor(s.w, s.h, scene, path, painter)).then(() => (sent = key), () => {})
        }
        await new Promise((ok) => setTimeout(ok, s?.watching ? 250 : 1_200))
      }
    })()
    return () => void (gone = true)
  }, [live])
  return (
    <>
      <div className="reference live" role="group" aria-label={tr('Live view')}>
        <button type="button" className="btn plain" onClick={() => setOpen(true)}>{watching ? tr('A phone is watching') : tr('Waiting for a phone')}</button>
        <Tool icon="close" label={tr('Stop the live view')} onClick={onStop} />
      </div>
      {open && (
        <Dialog title={tr('Live view on your phone')} onClose={() => setOpen(false)}>
          <p>{tr('Open this address on a phone in the same network. It shows the menu in the size of that phone, and every change at once.')}</p>
          {live.addresses.map((a) => <p key={a} className="mono note" style={{ fontSize: 17 }}>{a}</p>)}
          {!live.addresses.length && <p className="note">{tr('This computer is in no network.')}</p>}
          <p className="muted small">{tr('Others in your network could see the menu too if they had the address. They get pictures only, never your files.')}</p>
          <div className="ends"><Button main onClick={() => setOpen(false)}>{tr('Done')}</Button></div>
        </Dialog>
      )}
    </>
  )
}
