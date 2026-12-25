import { useMemo, useState } from 'react'
import { complain, planAnswer } from '../core/assistant/answer.ts'
import { buildPrompt, tokensOf } from '../core/assistant/prompt.ts'
import { formName, isFormFile } from '../core/forms/form.ts'
import { tr } from '../core/i18n.ts'
import { manifestOf } from '../core/pack/pack.ts'
import { download } from './App.tsx'
import { factsOf } from './facts.ts'
import { Button, Choice, Dialog, Switcher, useVoice } from './kit.tsx'
import { useWorkspace, ws } from './workspace.ts'

/** Explains the pack to an AI assistant, and takes its answer back. Nothing is sent from here: the person copies and pastes. */
export default function Assistant({ onClose }: { onClose: () => void }) {
  const [side, setSide] = useState<'prompt' | 'answer'>('prompt')
  return (
    <Dialog title={tr('Prompt for an AI')} className="wide assistant" onClose={onClose}>
      <Switcher label={tr('Step')} value={side} options={[['prompt', tr('Copy prompt')], ['answer', tr('Paste answer')]]} onChange={setSide} />
      {side === 'prompt' ? <Ask onClose={onClose} onAnswer={() => setSide('answer')} /> : <Answer onClose={onClose} />}
    </Dialog>
  )
}

function Ask({ onClose, onAnswer }: { onClose: () => void; onAnswer: () => void }) {
  const { pack, active, version } = useWorkspace(), { tell, attempt } = useVoice(), [request, setRequest] = useState(''), [code, setCode] = useState(false)
  const form = active && isFormFile(active) ? formName(active) : null, scene = form || !active?.startsWith('ui/') ? null : ws.currentScene, single = form !== null || scene !== null, [whole, setWhole] = useState(true)
  const facts = useMemo(() => factsOf(pack!, ws.library, ws.scenes, whole ? null : { scenes: scene ? [scene] : [], form }, code ? { findings: ws.findings } : null), [pack, version, whole, form, scene, code])
  // always in English: the assistant answers in the language of the request
  const text = useMemo(() => buildPrompt({ request, pack: manifestOf(pack!)?.name ?? '', ...facts }), [facts, request])
  return (
    <>
      <p className="muted">{tr('A short text that tells any AI how your pack works: files, titles, button numbers and what opens what. Copy it into the chat. Nothing is sent from here.')}</p>
      <label className="label"><span>{tr('Your request')}</span><textarea className="field" rows={3} data-first aria-label={tr('Your request')} placeholder={tr('Such as: the button Shop takes 10 coins and gives wool')} value={request} onChange={(e) => setRequest(e.target.value)} /></label>
      {single && <label className="label"><span>{tr('About')}</span><Choice label={tr('About')} value={whole ? 'all' : 'one'} options={[['all', tr('The whole pack')], ['one', form ?? scene!.name]]} onChange={(v) => setWhole(v === 'all')} /></label>}
      <label className="row"><input type="checkbox" className="check" checked={code} onChange={(e) => (setCode(e.target.checked), e.target.checked && setWhole(!single))} />{tr('With the code, so that it can change the design')}</label>
      <details><summary className="muted small">{tr('Show the prompt, about {0} tokens', tokensOf(text).toLocaleString('en'))}</summary><pre className="log scroll">{text}</pre></details>
      <div className="ends">
        <Button onClick={onClose}>{tr('Close')}</Button>
        <Button icon="download" onClick={() => (download('prompt.md', new TextEncoder().encode(text)), tell(tr('{0} is in your downloads', 'prompt.md')))}>{tr('Save as file')}</Button>
        <Button main icon="copy" onClick={() => void attempt(async () => { await navigator.clipboard.writeText(text); tell(tr('Copied. Paste it into the chat')); if (code) onAnswer() })}>{tr('Copy prompt')}</Button>
      </div>
    </>
  )
}

function Answer({ onClose }: { onClose: () => void }) {
  const { pack, version } = useWorkspace(), { tell, attempt } = useVoice(), [text, setText] = useState('')
  const plan = useMemo(() => planAnswer(pack!, text), [pack, version, text]), mistakes = useMemo(() => (plan.edits.size ? ws.mistakesWith(plan.edits) : []), [plan])
  const wrong = [...plan.problems, ...mistakes.map((f) => `${f.file}${f.path.length ? `, ${f.path.join(' / ')}` : ''}: ${f.message}${f.hint ? `. ${f.hint}` : ''}`)]
  const apply = (): void => {
    pack!.editTexts(tr('Apply answer'), [...plan.edits])
    const first = plan.changes[0]!.path
    if (ws.active !== first) ws.open(first)
    tell(tr('Applied. Ctrl Z takes it back'))
    onClose()
  }
  return (
    <>
      <label className="label"><span>{tr('The whole answer')}</span><textarea className="field mono" rows={8} data-first aria-label={tr('The whole answer')} placeholder={'```json\n// ui/menus.json\n{ … }\n```'} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} /></label>
      {plan.changes.length > 0 && <ul className="plan" aria-label={tr('Changes')}>{plan.changes.map((c) => (
        <li key={c.path}><code>{c.path}</code>{c.isNew && <span className="muted"> {tr('new file')}</span>}
          {([[tr('Changed'), c.changed], [tr('Added'), c.added], [tr('Removed'), c.removed]] as const).map(([word, names]) => names.length > 0 && <div key={word} className="small"><span className="muted">{word}</span> {names.join(', ')}</div>)}
        </li>))}</ul>}
      {wrong.length > 0 && <div className="wrong" role="alert"><p>{tr('Not right yet. Copy this for the AI, and paste its next answer here.')}</p><ul>{wrong.slice(0, 12).map((w) => <li key={w}>{w}</li>)}</ul></div>}
      {text.trim() !== '' && !wrong.length && !plan.changes.length && <p className="muted">{tr('The pack is like this already')}</p>}
      <div className="ends">
        <Button onClick={onClose}>{tr('Close')}</Button>
        {wrong.length > 0 && <Button icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(complain(wrong)), tell(tr('Copied. Paste it into the chat'))))}>{tr('Copy mistakes')}</Button>}
        <Button main={!wrong.length} disabled={!plan.edits.size} onClick={apply}>{wrong.length ? tr('Apply anyway') : tr('Apply')}</Button>
      </div>
    </>
  )
}
