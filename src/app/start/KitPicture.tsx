import { useEffect, useRef } from 'react'
import { tr } from '../../core/i18n.ts'
import { startOf } from '../../core/forms/form.ts'
import { createPack } from '../../core/pack/create.ts'
import type { SkinId } from '../../core/templates/skins.ts'
import { FormView } from '../forms/FormView.tsx'
import { drawWorld } from '../ui/background.ts'
import { menuPainter } from '../ui/preview.ts'
import { dressed, fillKit, type Kit } from './kits.ts'

const noop = (): void => {}
/** One after the other, so that a page full of pictures can be used while they come. */
let before: Promise<unknown> = Promise.resolve()

/** Shows the real thing: the same engine draws the kit's own files. */
export function KitPicture({ kit, style = 'sponge' }: { kit: Pick<Kit, 'layouts' | 'hud' | 'forms' | 'scenes'>; style?: SkinId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let gone = false
    before = before.then(async () => {
      if (gone) return
      const pack = createPack(tr('Preview'), '', () => '')
      await fillKit(pack, kit, style).catch(() => {})
      const pen = ref.current?.getContext('2d'), w = 400, h = 225
      if (gone || !pen) return
      pen.resetTransform()
      pen.imageSmoothingEnabled = false
      pen.scale(2, 2)
      pen.drawImage(drawWorld(w, h), 0, 0)
      if (kit.scenes[0]) menuPainter(pack)(pen, dressed(kit.scenes[0], style), w, h)
      await new Promise((done) => setTimeout(done))
    }).catch(() => {})
    return () => void (gone = true)
  }, [kit, style])
  if (kit.forms) return <span className="kit-picture kit-form" aria-hidden inert><FormView form={kit.forms} state={startOf(kit.forms)} onState={noop} play chosen={-1} onChoose={noop} onOrder={noop} onPress={noop} onClose={noop} scale={1} still /></span>
  return <canvas ref={ref} className="kit-picture" width={800} height={450} aria-hidden />
}
