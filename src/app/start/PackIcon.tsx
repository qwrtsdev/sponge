import { useMemo, useRef } from 'react'
import { tr } from '../../core/i18n.ts'
import { decodePng } from '../../core/pixel/png.ts'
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
          const chosen = new Uint8Array(await f.arrayBuffer()), { width, height } = decodePng(chosen)
          if (width !== height) throw new Error(tr('The icon of a pack should be square'))
          onChange(chosen)
        })
      }} />
    </div>
  )
}
