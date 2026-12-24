import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { tr } from '../core/i18n.ts'
import { kindOf } from '../core/pack/pack.ts'
import { alpha, bytesOf, createBitmap, parseHex, toHex, toHsv, type Bitmap } from '../core/pixel/image.ts'
import { recolor } from '../core/pixel/palette.ts'
import { encodePng } from '../core/pixel/png.ts'
import { Button, Dialog, Icon, useVoice } from './kit.tsx'
import { ws } from './workspace.ts'

const TO = ['55dcd3', 'f2cb4e', 'c8c8c8', '3fbf5c', 'd2322d', '8a4fd0', '3a6fd8', 'e58a2f', 'a3672b', 'f29ec4'].map((c) => parseHex(c)!)

/** Changes one color family in all pictures of a folder, such as every gold icon to diamond. */
export function Recolor({ folder, onClose }: { folder: string; onClose: () => void }) {
  const { attempt, tell } = useVoice(), pictures = useMemo(() => (ws.flushAll(), ws.pack!.paths().filter((p) => p.startsWith(`${folder}/`) && ['texture', 'glyphs'].includes(kindOf(p))).flatMap((path) => {
    const bitmap = ws.pack!.bitmap(path)
    return bitmap ? [{ path, bitmap }] : []
  })), [folder])
  const [off, setOff] = useState<ReadonlySet<string>>(new Set()), some = pictures.filter((p) => !off.has(p.path)), families = useMemo(() => familiesOf(pictures.map((p) => p.bitmap)), [pictures])
  // begins with a real color, outlines are seldom meant
  const [from, setFrom] = useState(() => families.find((c) => toHsv(c)[1] > 0.3 && toHsv(c)[2] > 0.3) ?? families[0] ?? 0), [to, setTo] = useState(TO[0]!), [reach, setReach] = useState(28), [layered, setLayered] = useState<string[]>([])
  useEffect(() => void ws.layered(pictures.map((p) => p.path)).then(setLayered), [pictures])
  const after = useMemo(() => new Map(pictures.map((p) => [p.path, recolor(p.bitmap, from, to, reach)])), [pictures, from, to, reach])
  const changed = some.filter((p) => after.get(p.path)!.px.some((c, i) => c !== p.bitmap.px[i])), losing = changed.filter((p) => layered.includes(p.path)).length
  const swatch = (c: number, on: boolean, pick: () => void) => <button key={c} type="button" className="swatch" style={{ '--c': toHex(c) } as CSSProperties} aria-pressed={on} aria-label={toHex(c)} title={toHex(c)} onClick={pick} />
  return (
    <Dialog title={tr('Recolor the pictures in {0}', folder.split('/').pop()!)} className="wide" onClose={onClose}>
      {!pictures.length ? <p>{tr('There are no pictures in this folder.')}</p> : (
        <>
          <div className="recolor">
            <div><h3>{tr('This color')}</h3><div className="swatches" role="group" aria-label={tr('This color')}>{families.map((c) => swatch(c, c === from, () => setFrom(c)))}</div></div>
            <Icon name="arrow-right" />
            <div>
              <h3>{tr('becomes this one')}</h3>
              <div className="swatches" role="group" aria-label={tr('becomes this one')}>
                {TO.map((c) => swatch(c, c === to, () => setTo(c)))}
                <input type="color" className="swatch" aria-label={tr('Another color')} title={tr('Another color')} value={toHex(to).slice(0, 7)} onChange={(e) => setTo(parseHex(e.target.value)!)} />
              </div>
            </div>
          </div>
          <label className="row"><span className="nowrap">{tr('Similar colors')}</span><input type="range" className="grow" min={4} max={90} value={reach} onChange={(e) => setReach(Number(e.target.value))} /></label>
          <div className="cards scroll">
            {pictures.map((p) => (
              <label key={p.path} className="pick" title={p.path}>
                <Show bitmap={off.has(p.path) ? p.bitmap : after.get(p.path)!} />
                <span className="row" style={{ gap: 5 }}><input type="checkbox" className="check" checked={!off.has(p.path)} onChange={() => setOff((o) => {
                  const next = new Set(o)
                  if (!next.delete(p.path)) next.add(p.path)
                  return next
                })} /><span className="cut small">{p.path.split('/').pop()!.replace(/\.\w+$/, '')}</span></span>
              </label>
            ))}
          </div>
          {losing > 0 && <p className="note small">{tr('Pictures with layers become flat: {0}. Undo brings the layers back.', losing)}</p>}
        </>
      )}
      <div className="ends">
        <Button onClick={onClose}>{tr('Cancel')}</Button>
        <Button main disabled={!changed.length} onClick={() => void attempt(() => {
          ws.pack!.editTexts(tr('Recolor pictures'), changed.map((p) => [p.path.replace(/\.(tga|jpe?g)$/i, '.png'), encodePng(after.get(p.path)!)]))
          tell(tr('{0} pictures recolored. Undo takes it back at once', changed.length))
          onClose()
        })}>{tr('Recolor {0}', changed.length)}</Button>
      </div>
    </Dialog>
  )
}

/** One color for each family that is used a lot, the biggest first. The strongest color stands for its family. */
function familiesOf(bitmaps: Bitmap[]): number[] {
  const all = new Map<string, { n: number; best: number; score: number }>()
  for (const b of bitmaps) {
    const count = new Map<number, number>()
    for (const c of b.px) if (alpha(c) > 100) count.set(c, (count.get(c) ?? 0) + 1)
    for (const [c, n] of count) {
      const [h, s, v] = toHsv(c), key = s < 0.12 || v < 0.14 ? 'gray' : String(Math.round(h / 24) % 15), f = all.get(key) ?? { n: 0, best: c, score: -1 }, score = (s + 0.3) * v * Math.sqrt(n)
      f.n += n
      if (score > f.score) [f.best, f.score] = [c, score]
      all.set(key, f)
    }
  }
  return [...all.values()].sort((a, b) => b.n - a.n).slice(0, 12).map((f) => f.best)
}

function Show({ bitmap }: { bitmap: Bitmap }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, b = createBitmap(bitmap.width, bitmap.height, bitmap.px.slice())
    c.width = b.width
    c.height = b.height
    c.getContext('2d')!.putImageData(new ImageData(bytesOf(b), b.width, b.height), 0, 0)
  }, [bitmap])
  return <canvas ref={ref} className="checker pixels" />
}
