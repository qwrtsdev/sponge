import { useMemo, useRef } from 'react'
import { tr } from '../../core/i18n.ts'
import { createBitmap, paste } from '../../core/pixel/image.ts'
import { decodePng, encodePng } from '../../core/pixel/png.ts'
import { Button, useVoice } from '../kit.tsx'
import { SITE } from '../site.ts'

/** The picture that Minecraft shows beside the name of a pack. */
export function PackIcon({ png, onChange }: { png: Uint8Array<ArrayBuffer> | null; onChange: (png: Uint8Array<ArrayBuffer>) => void }) {
  const { attempt } = useVoice(), file = useRef<HTMLInputElement>(null), src = useMemo(() => (png ? URL.createObjectURL(new Blob([png], { type: 'image/png' })) : `${SITE}icon.png`), [png])
  return (
    <div className="row">
      <img className="pixels" src={src} width={48} height={48} alt="" />
      <Button onClick={() => file.current!.click()}>{tr('Choose icon')}</Button>
      <input ref={file} hidden type="file" accept="image/png" aria-label={tr('Choose icon')} onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) void attempt(async () => {
          const chosen = new Uint8Array(await f.arrayBuffer()), b = decodePng(chosen), side = Math.max(b.width, b.height)
          // the game wants a square one, so there is room around what is not
          if (b.width === b.height) return onChange(chosen)
          const square = createBitmap(side, side)
          paste(square, b, (side - b.width) >> 1, (side - b.height) >> 1)
          onChange(encodePng(square))
        })
      }} />
    </div>
  )
}
