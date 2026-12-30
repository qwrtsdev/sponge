import { useEffect, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { Choice, useVoice } from '../kit.tsx'
import { faceOf, faces, loadNoto, makers, openFace, type Face } from './faces.ts'

/** Which letters are written. {@link onChange} comes when they are there. */
export function FacePick({ value, onChange }: { value: Face | undefined; onChange: (face: Face) => void }) {
  const { attempt } = useVoice(), file = useRef<HTMLInputElement>(null), face = faceOf(value), [, again] = useState(0)
  // chosen in a session before, so nothing has loaded it yet
  useEffect(() => { if (face === 'noto') void loadNoto().then(() => onChange('noto'), () => {}) }, [])
  return (
    <div className="face" title={makers(face)}>
      <Choice label={tr('Font')} value={face} options={faces()} onChange={(f) => (f === 'file' ? file.current?.click() : f === 'noto' ? void attempt(async () => (await loadNoto(), onChange(f))) : onChange(f))} />
      <input ref={file} hidden type="file" accept=".ttf,.otf,.woff,.woff2" aria-label={tr('Font file…')} onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) void attempt(async () => (await openFace(f), onChange('own'), again((n) => n + 1)))
      }} />
    </div>
  )
}
