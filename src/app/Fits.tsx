import { useMemo, useState } from 'react'
import { tr } from '../core/i18n.ts'
import type { Path } from '../core/json.ts'
import { suggest } from '../core/suggest.ts'
import { Tool } from './kit.tsx'
import { viewing } from './prefs.ts'
import { useWorkspace, ws } from './workspace.ts'

const FEW = 14

/** What can be written where the cursor stands. A click writes it. */
export function Fits({ path, at }: { path: string; at: number }) {
  const { version } = useWorkspace(), [note, setNote] = useState(''), [open, setOpen] = useState<string | null>(null)
  const groups = useMemo(() => suggest(path, ws.pack?.text(path) ?? '', at, ws.pack!, ws.library), [path, at, version])
  const take = (label: string, text: string, to: Path) => {
    ws.apply(tr('Add {0}', label), new Map([[path, text]]))
    ws.show(path, to)
  }
  return (
    <section className="fits" aria-label={tr('Fits here')}>
      <div className="head">
        <h3 style={{ flex: 'none' }}>{tr('Fits here')}</h3>
        <span className="grow cut muted small">{note}</span>
        <Tool tiny icon="close" label={tr('Close')} onClick={() => viewing.set({ fits: false })} />
      </div>
      <div className="scroll" onPointerLeave={() => setNote('')}>
        {groups.map((g) => {
          const all = open === g.title || g.items.length <= FEW + 2
          return (
            <div key={g.title} className="fit">
              <span className="muted small">{g.title}</span>
              {(all ? g.items : g.items.slice(0, FEW)).map((i) => (
                <button key={i.label} type="button" className="btn" title={i.help} onPointerEnter={() => setNote(i.help)} onFocus={() => setNote(i.help)} onClick={() => take(i.label, i.write(ws.pack!.text(path)!), i.path)}>{i.label}</button>
              ))}
              {!all && <button type="button" className="btn plain" onClick={() => setOpen(g.title)}>{tr('{0} more', g.items.length - FEW)}</button>}
            </div>
          )
        })}
        {!groups.length && <p className="muted small">{tr('Put the cursor into an element, and this shows what can be added.')}</p>}
      </div>
    </section>
  )
}
