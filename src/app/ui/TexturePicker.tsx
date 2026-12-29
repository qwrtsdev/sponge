import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import type { Value } from '../../core/ui/expr.ts'
import { kindOf } from '../../core/pack/pack.ts'
import { bring, KNOWN } from '../files/bring.ts'
import { chooseFiles } from '../files/choose.ts'
import { Button, Picker, Pop, Switcher, Text, Tool, useVoice } from '../kit.tsx'
import { fillPictures, OWN_PICTURES, urlOf } from '../start/kits.ts'
import { ws } from '../workspace.ts'

const GamePictures = lazy(() => import('./GamePictures.tsx').then((m) => ({ default: m.GamePictures })))

/** A small picture of a texture of the pack or of the game. */
export function Thumb({ name, size = 28 }: { name: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const draw = () => {
      const c = ref.current, t = name ? ws.pictures.texture(name) : null
      if (!c) return
      const pen = c.getContext('2d')!
      c.width = c.height = size * 2
      if (!t) return
      const k = Math.min(c.width / t.width, c.height / t.height), w = t.width * k, h = t.height * k
      pen.imageSmoothingEnabled = k < 1
      pen.drawImage(t.image, (c.width - w) / 2, (c.height - h) / 2, w, h)
    }
    draw()
    ws.onPicture.add(draw)
    return () => void ws.onPicture.delete(draw)
  }, [name, size, ws.version])
  return <canvas ref={ref} className="checker pixels" style={{ width: size, height: size, borderRadius: 2, flex: 'none' }} />
}

export const texturesOf = (): string[] => ws.pack!.paths().filter((p) => kindOf(p) === 'texture').map((p) => p.replace(/\.\w+$/, ''))

/** Those of the pack, those that come with Sponge, and those that the game has. */
function Pictures({ now, onPick }: { now: string; onPick: (id: string) => void }) {
  const { attempt } = useVoice(), own = texturesOf()
  // the icon of the pack and the parts of a window are nothing that anybody looks for
  const [from, setFrom] = useState<'pack' | 'sponge' | 'game'>(now && !ws.pack!.texturePath(now) ? 'game' : own.some((p) => /^textures\/(?!ui\/menus\/)/.test(p)) ? 'pack' : 'sponge')
  return (
    <div className="stack" style={{ gap: 6 }}>
      <Switcher label={tr('Source')} value={from} options={[['pack', tr('Your pack')], ['sponge', 'Sponge'], ['game', 'Minecraft']]} onChange={setFrom} />
      {from === 'pack' ? <div><Picker placeholder={tr('Find picture')} options={own.map((id) => ({ id, picture: <Thumb name={id} /> }))} onPick={onPick} /></div>
        : from === 'sponge' ? <div className="pictures scroll" role="group" aria-label={tr('Pictures of Sponge')}>{OWN_PICTURES.map((id) => { const name = id.replace('textures/ui/', ''); return <button key={id} type="button" className="tool" aria-label={name} title={name} onClick={() => void attempt(async () => (await fillPictures(ws.pack!, [id]), onPick(id)))}><img className="pixels" src={urlOf(id)} width={36} height={36} style={{ objectFit: 'contain' }} alt="" /></button> })}</div>
        : <Suspense fallback={null}><GamePictures onPick={onPick} /></Suspense>}
      <Button plain icon="upload" onClick={() => void attempt(async () => { const files = await chooseFiles(KNOWN, true), [first] = files.length ? (await bring(files)).pictures : []; if (first) onPick(first) })}>{tr('From your computer…')}</Button>
    </div>
  )
}

export function TexturePicker({ value, bound, onChange }: { value: string; bound?: Value; onChange: (v: string) => void }) {
  const file = value && ws.pack!.texturePath(value)
  return (
    <div style={{ display: 'grid', gap: 5 }}>
      <div className="row" style={{ gap: 5 }}>
        <Pop
          width={360}
          button={(b) => (
            <button type="button" className="choose-picture" {...b} style={{ padding: 0, border: 0, background: 'none', borderRadius: 2 }} aria-label={tr('Choose picture')} title={tr('Choose picture')}>
              <Thumb name={typeof bound === 'string' && bound ? bound : value} />
            </button>
          )}
        >
          {(close) => <Pictures now={value} onPick={(id) => (close(), onChange(id))} />}
        </Pop>
        <Text label={tr('texture')} mono value={value} onChange={onChange} placeholder="textures/ui/…" />
        {file && <Tool tiny icon="brush" label={tr('Draw it')} onClick={() => ws.open(file)} />}
      </div>
    </div>
  )
}
