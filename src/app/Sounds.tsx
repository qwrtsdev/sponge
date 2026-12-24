import { useEffect, useMemo, useRef, useState } from 'react'
import { tr } from '../core/i18n.ts'
import { addSound, GAME_SOUNDS, soundsOf } from '../core/pack/sounds.ts'
import { Button, Picker, Pop, Text, Tool, useVoice } from './kit.tsx'
import { useWorkspace, ws } from './workspace.ts'

const TYPES: Record<string, string> = { ogg: 'audio/ogg', wav: 'audio/wav', mp3: 'audio/mpeg' }
const typeOf = (path: string): string | undefined => TYPES[path.split('.').pop()!.toLowerCase()]

let playing: HTMLAudioElement | null = null
/** Plays a sound of the pack. False if the browser cannot, because it belongs to the game or is of a kind it does not know. */
export function playSound(name: string, volume = 1, pitch = 1): boolean {
  const files = soundsOf(ws.pack!).find((s) => s.name === name)?.files.filter(typeOf) ?? [], path = files[Math.floor(Math.random() * files.length)]
  if (!path) return false
  playing?.pause()
  const url = URL.createObjectURL(new Blob([ws.pack!.bytes(path)! as BlobPart], { type: typeOf(path)! })), a = (playing = new Audio(url))
  a.volume = Math.max(0, Math.min(1, volume))
  a.preservesPitch = false
  a.playbackRate = Math.max(0.25, Math.min(4, pitch))
  a.onended = a.onpause = () => URL.revokeObjectURL(url)
  void a.play().catch(() => {})
  return true
}

export const chooseSound = (): Promise<File | null> => new Promise((done) => {
  const i = document.createElement('input')
  i.type = 'file'
  i.accept = '.ogg,.wav,.mp3'
  i.onchange = () => done(i.files?.[0] ?? null)
  i.oncancel = () => done(null)
  i.click()
})
/** Lets the person choose a file and puts it into the pack. */
export async function newSound(): Promise<string | null> {
  const f = await chooseSound()
  return f && addSound(ws.pack!, f.name, new Uint8Array(await f.arrayBuffer()))
}

/** The sound of a button: from the pack, where it can be heard, or from the game. */
export function SoundField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { tell, attempt } = useVoice(), own = soundsOf(ws.pack!)
  const hear = (name: string) => playSound(name) || tell(tr('{0} is a sound of the game. It can only be heard there', name))
  return (
    <div className="row" style={{ gap: 2 }}>
      <Text label="sound_name" mono value={value} onChange={onChange} placeholder="random.click" />
      <Pop width={320} button={(b) => <Tool tiny icon="chevron-down" label={tr('Choose a sound')} {...b} />}>
        {(close) => (
          <>
            <Picker placeholder={tr('Find a sound')} options={[...own.map((s) => ({ id: s.name, note: tr('in your pack') })), ...GAME_SOUNDS.map((id) => ({ id, note: tr('The game') }))]} onPick={(id) => (close(), onChange(id), playSound(id))} />
            <Button plain icon="upload" onClick={() => void attempt(async () => {
              const name = await newSound()
              if (name) close(), onChange(name), playSound(name)
            })}>{tr('Add a sound file…')}</Button>
          </>
        )}
      </Pop>
      {value && <Tool tiny icon="play" label={tr('Listen')} onClick={() => hear(value)} />}
    </div>
  )
}

/** A sound file that is opened. */
export function SoundFile({ path }: { path: string }) {
  const pack = useWorkspace().pack!, type = typeOf(path), used = soundsOf(pack).filter((s) => s.files.includes(path)), [broken, setBroken] = useState(false), ref = useRef<HTMLAudioElement>(null)
  const url = useMemo(() => (type ? URL.createObjectURL(new Blob([pack.bytes(path)! as BlobPart], { type })) : null), [path, pack.version])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  return (
    <div className="empty">
      <div style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
        <h2>{path.split('/').pop()}</h2>
        {url && !broken ? <audio ref={ref} controls src={url} onError={() => setBroken(true)} aria-label={path} /> : <p>{tr('The browser cannot play this kind of file. The game can.')}</p>}
        {used.length ? <p>{tr('The game knows it as {0}', used.map((s) => s.name).join(', '))}</p> : <p>{tr('It has no name yet, so the game never plays it. sounds/sound_definitions.json gives it one.')}</p>}
      </div>
    </div>
  )
}
