import { useMemo, useState, type ReactNode } from 'react'
import { tr } from '../core/i18n.ts'
import { diffLines, takeBack, type Hunk } from '../core/diff.ts'
import { kindOf } from '../core/pack/pack.ts'
import { bytesOf } from '../core/pixel/image.ts'
import { decodePng, isPng } from '../core/pixel/png.ts'
import { fileIcon } from './Files.tsx'
import { Button, Dialog, Icon } from './kit.tsx'
import { useWorkspace, ws } from './workspace.ts'

const decoder = new TextDecoder()

/** What is different from the last save, file by file and line by line. Every difference can be taken back alone. */
export function Compare({ onClose }: { onClose: () => void }) {
  const w = useWorkspace(), pack = w.pack!, files = useMemo(() => (ws.flushAll(), pack.differing()), [pack, pack.version]), [chosen, setChosen] = useState<string | null>(null)
  const path = chosen && files.includes(chosen) ? chosen : files[0]
  return (
    <Dialog title={tr('Changes since the last save')} className="compare" onClose={onClose}>
      {!path ? <p>{tr('Everything is like it was saved.')}</p> : (
        <div className="both">
          <div className="scroll" role="group" aria-label={tr('Files')}>
            {files.map((f) => (
              <button key={f} type="button" className="item" aria-current={f === path ? 'true' : undefined} title={f} onClick={() => setChosen(f)}>
                <Icon name={fileIcon(f)} size={12} />
                <span className="cut grow">{f.split('/').pop()}</span>
                {!pack.saved(f) ? <span className="muted small">{tr('new')}</span> : !pack.has(f) && <span className="muted small">{tr('deleted')}</span>}
              </button>
            ))}
          </div>
          <File key={path} path={path} />
        </div>
      )}
      <div className="ends">
        <Button onClick={onClose}>{tr('Close')}</Button>
        <Button main icon="save" disabled={!files.length || w.saving} onClick={() => void ws.save().then(onClose)}>{tr('Save')}</Button>
      </div>
    </Dialog>
  )
}

function File({ path }: { path: string }) {
  const { pack: p } = useWorkspace(), pack = p!, old = pack.saved(path), now = pack.bytes(path) ?? null
  const all = <Button icon="undo" onClick={() => pack.editTexts(tr('Take back changes'), [[path, old && isText(path) ? decoder.decode(old) : old]])}>{old ? tr('Take the whole file back') : tr('Remove the file again')}</Button>
  let body: ReactNode
  if (isPicture(path)) body = <div className="pictures">{[[tr('Saved'), old], [tr('Now'), now]].map(([name, bytes]) => <figure key={name as string}><Picture bytes={bytes as Uint8Array | null} /><figcaption className="muted small">{name as string}</figcaption></figure>)}</div>
  else if (!isText(path)) body = <p className="muted">{tr('This kind of file can only be taken back as a whole.')}</p>
  else body = <Lines path={path} old={old ? decoder.decode(old) : ''} now={now ? pack.text(path)! : ''} />
  return <div className="file"><div className="row"><span className="mono small cut grow" title={path}>{path}</span>{all}</div>{body}</div>
}
const isText = (path: string): boolean => !['texture', 'glyphs', 'sound', 'other'].includes(kindOf(path))
const isPicture = (path: string): boolean => ['texture', 'glyphs'].includes(kindOf(path))

const AROUND = 2, MOST = 400
function Lines({ path, old, now }: { path: string; old: string; now: string }) {
  const a = old.split('\n'), b = now.split('\n'), hunks = useMemo(() => diffLines(a, b), [old, now])
  const line = (kind: '' | 'gone' | 'new', n: number, text: string) => <div key={`${kind}${n}`} className={kind}><span className="muted num">{n + 1}</span><span>{kind === 'gone' ? '-' : kind === 'new' ? '+' : ' '}</span><code>{text}</code></div>
  const block = (h: Hunk, i: number) => (
    <section key={i} aria-label={tr('Change {0}', i + 1)}>
      <Button plain icon="undo" onClick={() => ws.pack!.editText(path, tr('Take back changes'), takeBack(a, b, h).join('\n'))}>{tr('Take back')}</Button>
      {b.slice(Math.max(0, h.c - AROUND), h.c).map((t, k) => line('', Math.max(0, h.c - AROUND) + k, t))}
      {a.slice(h.a, h.b).slice(0, MOST).map((t, k) => line('gone', h.a + k, t))}
      {b.slice(h.c, h.d).slice(0, MOST).map((t, k) => line('new', h.c + k, t))}
      {b.slice(h.d, h.d + AROUND).map((t, k) => line('', h.d + k, t))}
    </section>
  )
  return <div className="lines scroll">{hunks.slice(0, 200).map(block)}{hunks.length > 200 && <p className="muted small">{tr('and {0} more', hunks.length - 200)}</p>}</div>
}

function Picture({ bytes }: { bytes: Uint8Array | null }) {
  const b = useMemo(() => {
    try {
      return bytes && isPng(bytes) ? decodePng(bytes) : null
    } catch {
      return null
    }
  }, [bytes])
  if (!b) return <div className="none muted small">{tr('not there')}</div>
  return <canvas className="checker pixels" width={b.width} height={b.height} ref={(c) => c?.getContext('2d')!.putImageData(new ImageData(bytesOf(b), b.width, b.height), 0, 0)} />
}
