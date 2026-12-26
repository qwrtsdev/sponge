import { useEffect, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { bytesOf } from '../../core/pixel/image.ts'
import { CORNERS, DEFAULT_THEME, tooLight, type MenuTheme } from '../../core/templates/art.ts'
import { FRAME_KINDS, frameComponent, framePictures, type FrameKind, type FrameLook } from '../../core/templates/frames.ts'
import type { Component } from '../../core/ui/components.ts'
import { sliceOf } from '../../core/ui/paint.ts'
import { Button, Dialog, Switcher, Text } from '../kit.tsx'
import { ws } from '../workspace.ts'
import { CORNER_NAMES } from './ThemeDialog.tsx'

const KIND_NAMES: Record<FrameKind, string> = { button: tr('Button'), window: tr('Panel'), bar: tr('Title bar'), slot: tr('Slot') }

/** Draws a box or a button from a few settings and hands it over, ready to be put into the menu. */
export function FrameMaker({ onClose, onDone }: { onClose: () => void; onDone: (c: Component) => void }) {
  const [kind, setKind] = useState<FrameKind>('button'), [look, setLook] = useState<FrameLook>({ color: DEFAULT_THEME.button, edge: '#e0c04c', end: null, corners: 'step' }), [name, setName] = useState(''), canvas = useRef<HTMLCanvasElement>(null), change = (more: Partial<FrameLook>) => setLook({ ...look, ...more })
  useEffect(() => {
    const pen = canvas.current!.getContext('2d')!, all = framePictures(kind, look), w = all.length > 1 ? 96 : 200, h = kind === 'window' || kind === 'slot' ? 64 : 26
    pen.resetTransform()
    pen.clearRect(0, 0, 640, 160)
    pen.imageSmoothingEnabled = false
    pen.scale(2, 2)
    all.forEach(({ bitmap: b, slices }, i) => {
      const s = new OffscreenCanvas(b.width, b.height), [l, t, r, u] = sliceOf(slices)!, x0 = 160 - (all.length * (w + 8) - 8) / 2 + i * (w + 8), y0 = 40 - h / 2
      s.getContext('2d')!.putImageData(new ImageData(bytesOf(b), b.width, b.height), 0, 0)
      // nine parts: the corners stay as they are
      const xs = [[0, l, 0, l], [l, b.width - l - r, l, w - l - r], [b.width - r, r, w - r, r]] as const, ys = [[0, t, 0, t], [t, b.height - t - u, t, h - t - u], [b.height - u, u, h - u, u]] as const
      for (const [sx, sw, dx, dw] of xs) for (const [sy, sh, dy, dh] of ys) pen.drawImage(s, sx, sy, sw, sh, x0 + dx, y0 + dy, dw, dh)
    })
  }, [kind, look])
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={tr('Draw a frame')} onClose={onClose}>
        <canvas ref={canvas} className="frame-shown" width={640} height={160} role="img" aria-label={tr('Preview')} />
        <div className="label"><span>{tr('Kind')}</span><Switcher label={tr('Kind')} value={kind} options={FRAME_KINDS.map((k) => [k, KIND_NAMES[k]] as const)} onChange={setKind} /></div>
        <div className="label"><span>{tr('Corners')}</span><Switcher label={tr('Corners')} value={look.corners} options={CORNERS.map((c) => [c, CORNER_NAMES[c]] as const)} onChange={(corners: MenuTheme['corners']) => change({ corners })} /></div>
        <div className="inks">
          <label><input type="color" value={look.color} onChange={(e) => change({ color: e.target.value })} />{tr('Color')}</label>
          {kind === 'button' && <label><input type="color" value={look.edge} onChange={(e) => change({ edge: e.target.value })} />{tr('Edge on hover')}</label>}
          {kind === 'bar' && <span className="end"><label><input type="checkbox" className="check" checked={look.end !== null} onChange={(e) => change({ end: e.target.checked ? '#7a12f5' : null })} />{tr('Gradient to')}</label><input type="color" aria-label={tr('Gradient to')} disabled={look.end === null} value={look.end ?? look.color} onChange={(e) => change({ end: e.target.value })} /></span>}
        </div>
        <div className="label"><span>{tr('Name')}</span><Text live label={tr('Name')} value={name} placeholder={kind} onChange={setName} /></div>
        {tooLight(look.color) && <p className="small" role="status">{tr('White text is hard to read on a color this light.')}</p>}
        <p className="muted small">{tr('The pictures go into textures/ui/my. You can change them in the pixel editor.')}</p>
        <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main onClick={() => onDone(frameComponent(ws.pack!, kind, look, name || kind))}>{tr('Add to menu')}</Button></div>
      </Dialog>
    </div>
  )
}
