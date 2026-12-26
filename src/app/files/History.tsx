import { useReducer } from 'react'
import { tr } from '../../core/i18n.ts'
import type { PastStep } from '../../core/pack/pack.ts'
import { Icon, middle, Pop, Tool } from '../kit.tsx'
import { useWorkspace, ws } from '../workspace.ts'

const clock = (at: number): string => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** Every step that undo and redo know, the newest on top. A click goes there. */
export function History() {
  useWorkspace()
  return (
    <Pop width={300} button={(b) => <Tool icon="clock" className="hide-small" label={tr('History')} {...b} />}>
      {() => <Steps />}
    </Pop>
  )
}

function Steps() {
  const [, again] = useReducer((n: number) => n + 1, 0), doc = ws.drawing
  const { steps, done, savedAtStart } = doc ? { ...doc.history, savedAtStart: false } : ws.pack!.history
  const line = (s: PastStep | null, count: number) => (
    <button key={count} type="button" className={`item step ${count > done ? 'undone' : ''}`} aria-current={count === done ? 'step' : undefined} onClick={() => (ws.stepTo(count), again())}>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="cut" style={{ display: 'block' }}>{s ? tr(s.label) : tr('How it was opened')}</span>
        {!!s?.paths?.length && <span className="cut muted small" style={{ display: 'block' }}>{middle(s.paths[0]!, 30)}{s.paths.length > 1 && ` +${s.paths.length - 1}`}</span>}
      </span>
      {(s ? s.saved : savedAtStart) && <span className="muted" title={tr('Saved')}><Icon name="save" size={12} /></span>}
      {s?.at && <span className="muted small num">{clock(s.at)}</span>}
    </button>
  )
  return (
    <div className="steps scroll" role="group" aria-label={tr('History')}>
      {steps.map((s, i) => line(s, i + 1)).reverse()}
      {line(null, 0)}
    </div>
  )
}
