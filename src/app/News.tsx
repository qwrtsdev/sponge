import { useEffect, useState, type ReactNode } from 'react'
import { tr } from '../core/i18n.ts'
import { readNotes, type Bit, type Block } from '../core/notes.ts'
import { Button, Dialog, Icon } from './kit.tsx'
import { installUpdate, useUpdates } from './updates.ts'

/** Asked for once per version, and only when somebody wants to read it. */
const known = new Map<string, Block[]>()
async function notesOf(version: string): Promise<Block[]> {
  const r = await fetch(`https://api.github.com/repos/qwrtsdev/sponge/releases/tags/v${version}`, { signal: AbortSignal.timeout(10_000) })
  if (!r.ok) throw new Error(String(r.status))
  const all = readNotes(String(((await r.json()) as { body?: string }).body ?? ''))
  if (!all.length) throw new Error('nothing to read')
  known.set(version, all)
  return all
}

const words = (bits: Bit[]): ReactNode => bits.map((b, i) => (b.link ? <a key={i} href={b.link} target="_blank" rel="noreferrer">{b.text}</a> : b.bold ? <strong key={i}>{b.text}</strong> : b.code ? <code key={i}>{b.text}</code> : b.text))

/** What a newer version brings, from its page on GitHub. */
export function News({ version, onClose }: { version: string; onClose: () => void }) {
  const [notes, setNotes] = useState<Block[] | null | undefined>(known.get(version)), { step } = useUpdates()
  useEffect(() => { if (!known.has(version)) void notesOf(version).then(setNotes, () => setNotes(null)) }, [version])
  return (
    <Dialog title={tr('What’s new in {0}', version)} className="news" onClose={onClose}>
      <div className="scroll" tabIndex={0} aria-busy={notes === undefined}>
        {notes === undefined ? <p className="muted">{tr('Loading')}</p> : notes === null ? <p>{tr('GitHub did not answer. Try again later')}</p> : notes.map((b, i) => (b.kind === 'list' ? <ul key={i}>{b.items.map((x, n) => <li key={n}>{words(x)}</li>)}</ul> : b.kind === 'head' ? <h3 key={i}>{words(b.bits)}</h3> : <p key={i}>{words(b.bits)}</p>))}
      </div>
      <div className="ends">
        <a href={`https://github.com/qwrtsdev/sponge/releases/tag/v${version}`} target="_blank" rel="noreferrer">{tr('Open on GitHub')}</a>
        <Button data-first onClick={onClose}>{tr('Close')}</Button>
        {step === 'found' && <Button main icon="download" onClick={() => (onClose(), void installUpdate())}>{tr('Update')}</Button>}
      </div>
    </Dialog>
  )
}

/** How far the update is. */
export function UpdateBar() {
  const { done } = useUpdates(), name = done < 100 ? tr('Downloading') : tr('Installing')
  return (
    <div className="update-bar">
      <div className="row"><Icon name={done < 100 ? 'download' : 'reload'} size={12} /><span className="grow">{name}</span>{done < 100 && <span className="num">{done}%</span>}</div>
      <progress max={100} value={done} aria-label={name} />
    </div>
  )
}
