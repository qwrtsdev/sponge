import { useMemo, useReducer, useState, type CSSProperties } from 'react'
import { complain, planAnswer } from '../../core/assistant/answer.ts'
import { buildPrompt, requestIn, withRequest } from '../../core/assistant/prompt.ts'
import { formName, isFormFile } from '../../core/forms/form.ts'
import { language, tr, type Language } from '../../core/i18n.ts'
import type { JsonObject } from '../../core/json.ts'
import { manifestOf } from '../../core/pack/pack.ts'
import { download } from '../App.tsx'
import { factsOf } from './facts.ts'
import { Button, Choice, Dialog, Switcher, useVoice } from '../kit.tsx'
import { SITE } from '../site.ts'
import { useWorkspace, ws } from '../workspace.ts'

const CHATS = [['ChatGPT', 'chatgpt', 'https://chatgpt.com/'], ['Gemini', 'gemini', 'https://gemini.google.com/app'], ['Claude', 'claude', 'https://claude.ai/new']] as const

/** What somebody wrote stays when the popup is closed. An edited prompt belongs to the one that Sponge wrote, so it is gone when the pack is another one. */
const kept = { request: '', edits: new Map<string, string>() }

/** Explains the pack to an AI assistant, and takes its answer back. Nothing is sent from here: the person copies and pastes. */
export default function Assistant({ onClose }: { onClose: () => void }) {
  const [answering, setAnswering] = useState(false)
  return answering ? <Answer onClose={onClose} onBack={() => setAnswering(false)} /> : <Ask onClose={onClose} onAnswer={() => setAnswering(true)} />
}

function Ask({ onClose, onAnswer }: { onClose: () => void; onAnswer: () => void }) {
  const { pack, active, version } = useWorkspace(), { tell, attempt } = useVoice(), [code, setCode] = useState<'none' | 'one' | 'all'>('none'), [tongue, setTongue] = useState<Language>(language), [, redraw] = useReducer((n: number) => n + 1, 0)
  const form = active && isFormFile(active) ? formName(active) : null, scene = form || !active?.startsWith('ui/') ? null : ws.currentScene, open = form ?? scene?.name
  const written = useMemo(() => {
    const m = manifestOf(pack!), header = (pack!.json('manifest.json') as JsonObject | undefined)?.header as JsonObject | undefined
    return buildPrompt({ language: tongue, request: '', pack: { name: m?.name ?? '', description: m?.description ?? '', version: m?.version ?? '', id: String(header?.uuid ?? '') }, ...factsOf(pack!, ws.library, ws.scenes, code === 'none' ? null : { findings: ws.findings, open: code === 'one' ? { scenes: scene ? [scene] : [], form } : null }) })
  }, [pack, version, form, scene, code, tongue])
  const edited = kept.edits.get(written), text = edited ?? withRequest(written, kept.request)
  const ask = (request: string): void => { for (const [k, t] of kept.edits) kept.edits.set(k, withRequest(t, request)); kept.request = request; redraw() }
  const edit = (t: string): void => { const request = requestIn(t); if (request !== kept.request.trim()) ask(request); kept.edits.set(written, t); redraw() }
  const copy = (): void => void attempt(async () => (await navigator.clipboard.writeText(text), tell(tr('Copied. Paste it into the chat'))))
  return (
    <Dialog className="assistant ask" onClose={onClose} title={<>{tr('Connect your pack with')} <span className="chats">{CHATS.map(([name, file, url]) => <a key={file} href={url} target="_blank" rel="noreferrer" title={tr('Copy and open {0}', name)} onClick={copy}><span role="img" aria-label={name} data-of={file} style={{ '--logo': `url(${SITE}logos/${file}.svg)` } as CSSProperties} /></a>)}</span></>}>
      <p className="muted lead">{tr('The prompt explains your whole project. Paste it into a chat, or into a coding tool that can open your files.')}</p>
      <div className="wants">
        <label className="label"><span>{tr('Your request')}</span><textarea className="field" data-first aria-label={tr('Your request')} placeholder={tr('Such as: the button Shop takes 10 coins and gives wool')} value={kept.request} onChange={(e) => ask(e.target.value)} /></label>
        <label className="label"><span>{tr('What the AI may change')}</span><Choice label={tr('What the AI may change')} value={code} options={[['none', tr('Only the server')], ...(open ? [['one', tr('Also the design of {0}', open)] as const] : []), ['all', tr('Also the design of the whole pack')]]} onChange={setCode} /></label>
      </div>
      <div className="prompt">
        <div className="head"><span className="muted">{tr('Prompt')}</span>{edited !== undefined && <Button onClick={() => (kept.edits.delete(written), redraw())}>{tr('Undo edits')}</Button>}<Switcher label={tr('Language of the prompt')} value={tongue} options={[['en', 'EN'], ['th', 'TH']]} onChange={setTongue} /></div>
        <textarea className="field" aria-label={tr('Prompt')} spellCheck={false} value={text} onChange={(e) => edit(e.target.value)} />
      </div>
      <div className="ends">
        <Button icon="clipboard" onClick={onAnswer}>{tr('Paste answer')}</Button>
        <Button onClick={onClose}>{tr('Close')}</Button>
        <Button icon="download" onClick={() => void attempt(async () => { const where = await download('prompt.md', new TextEncoder().encode(text)); if (where) tell(where) })}>{tr('Save as file')}</Button>
        <Button main icon="copy" onClick={copy}>{tr('Copy prompt')}</Button>
      </div>
    </Dialog>
  )
}

function Answer({ onClose, onBack }: { onClose: () => void; onBack: () => void }) {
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
    <Dialog title={tr('Paste answer')} className="wide assistant" onClose={onClose}>
      <label className="label"><span>{tr('The whole answer')}</span><textarea className="field mono" rows={8} data-first aria-label={tr('The whole answer')} placeholder={'```json\n// ui/menus.json\n{ … }\n```'} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} /></label>
      {plan.changes.length > 0 && <ul className="plan" aria-label={tr('Changes')}>{plan.changes.map((c) => (
        <li key={c.path}><code>{c.path}</code>{c.isNew && <span className="muted"> {tr('new file')}</span>}
          {([[tr('Changed'), c.changed], [tr('Added'), c.added], [tr('Removed'), c.removed]] as const).map(([word, names]) => names.length > 0 && <div key={word} className="small"><span className="muted">{word}</span> {names.join(', ')}</div>)}
        </li>))}</ul>}
      {wrong.length > 0 && <div className="wrong" role="alert"><p>{tr('Not right yet. Copy this for the AI, and paste its next answer here.')}</p><ul>{wrong.slice(0, 12).map((w) => <li key={w}>{w}</li>)}</ul></div>}
      {text.trim() !== '' && !wrong.length && !plan.changes.length && <p className="muted">{tr('The pack is like this already')}</p>}
      <div className="ends">
        <Button onClick={onBack}>{tr('Back')}</Button>
        {wrong.length > 0 && <Button icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(complain(wrong)), tell(tr('Copied. Paste it into the chat'))))}>{tr('Copy mistakes')}</Button>}
        <Button main={!wrong.length} disabled={!plan.edits.size} onClick={apply}>{wrong.length ? tr('Apply anyway') : tr('Apply')}</Button>
      </div>
    </Dialog>
  )
}
