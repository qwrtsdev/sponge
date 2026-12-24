import { useEffect, useRef } from 'react'
import { tr } from '../../core/i18n.ts'
import type { Value } from '../../core/ui/expr.ts'
import { kindOf } from '../../core/pack/pack.ts'
import { Picker, Pop, Text, Tool } from '../kit.tsx'
import { ws } from '../workspace.ts'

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

export function TexturePicker({ value, bound, onChange }: { value: string; bound?: Value; onChange: (v: string) => void }) {
  const file = value && ws.pack!.texturePath(value)
  return (
    <div style={{ display: 'grid', gap: 5 }}>
      <div className="row" style={{ gap: 5 }}>
        <Pop
          width={320}
          button={(b) => (
            <button type="button" {...b} style={{ padding: 0, border: 0, background: 'none', borderRadius: 2 }} aria-label={tr('Choose picture')} title={tr('Choose picture')}>
              <Thumb name={typeof bound === 'string' && bound ? bound : value} />
            </button>
          )}
        >
          {(close) => <Picker placeholder={tr('Find picture')} options={texturesOf().map((id) => ({ id, picture: <Thumb name={id} /> }))} onPick={(id) => (close(), onChange(id))} />}
        </Pop>
        <Text label={tr('texture')} mono value={value} onChange={onChange} placeholder="textures/ui/…" />
        {file && <Tool tiny icon="brush" label={tr('Draw it')} onClick={() => ws.open(file)} />}
      </div>
    </div>
  )
}
