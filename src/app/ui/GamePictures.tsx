import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr } from '../../core/i18n.ts'
import { GAME_PICTURES } from '../../core/ui/data/gamePictures.ts'
import { GameFiles } from '../start/GameFiles.tsx'
import { Choice } from '../kit.tsx'
import { useWorkspace } from '../workspace.ts'
import { Thumb } from './TexturePicker.tsx'

const GROUPS = GAME_PICTURES.map(([name, lines]) => ({ name, all: lines.trim().split('\n').map((line) => { const at = line.indexOf(' '), path = at < 0 ? line : line.slice(0, at); return { path: `textures/${path}`, name: path.split('/').pop()!, words: `${line} ${name}`.toLowerCase() } }) }))

/** The pictures that the game has already. A pack only needs their names, so they cost no space. */
export function GamePictures({ onPick }: { onPick: (path: string) => void }) {
  const { game } = useWorkspace(), [group, setGroup] = useState(GROUPS[0]!.name), [typed, setTyped] = useState('')
  if (game.state !== 'on') return <div className="stack"><GameFiles why={tr('The game has more than 500 pictures for menus: frames, buttons, icons and items.')} /></div>
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean), found = words.length ? GROUPS.flatMap((g) => g.all).filter((p) => words.every((w) => p.words.includes(w))) : GROUPS.find((g) => g.name === group)!.all
  return (
    <>
      <div className="row" style={{ gap: 5 }}>
        <input className="field grow" aria-label={tr('Find picture')} placeholder={tr('Find picture')} autoFocus spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
        {!words.length && <div style={{ width: 128, flex: 'none' }}><Choice label={tr('Category')} value={group} options={GROUPS.map((g) => g.name)} onChange={setGroup} /></div>}
      </div>
      <div className="pictures scroll" role="group" aria-label={tr('Game textures')} key={typed + group}>
        {found.map((p) => <button key={p.path} type="button" className="tool" aria-label={p.name} title={p.name} onClick={() => onPick(p.path)}><Seen><Thumb name={p.path} size={36} /></Seen></button>)}
        {!found.length && <p className="muted small">{tr('Nothing found')}</p>}
      </div>
    </>
  )
}

/** Its content waits until it is looked at, so that not hundreds of pictures load at once. */
export function Seen({ children, size = 36 }: { children: ReactNode; size?: number }) {
  const ref = useRef<HTMLSpanElement>(null), [seen, setSeen] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && (setSeen(true), o.disconnect()), { rootMargin: '80px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return <span ref={ref} style={{ display: 'block', width: size, height: size }}>{seen && children}</span>
}
