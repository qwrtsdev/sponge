import { useMemo, useState, type CSSProperties } from 'react'
import { complain, planAnswer } from '../core/assistant/answer.ts'
import { buildPrompt, tokensOf } from '../core/assistant/prompt.ts'
import { formName, isFormFile } from '../core/forms/form.ts'
import { language, tr, type Language } from '../core/i18n.ts'
import type { JsonObject } from '../core/json.ts'
import { manifestOf } from '../core/pack/pack.ts'
import { download } from './App.tsx'
import { factsOf } from './facts.ts'
import { Button, Choice, Dialog, Switcher, useVoice } from './kit.tsx'
import { SITE } from './site.ts'
import { useWorkspace, ws } from './workspace.ts'

const CHATS = [['ChatGPT', 'chatgpt', 'https://chatgpt.com/'], ['Gemini', 'gemini', 'https://gemini.google.com/app'], ['Claude', 'claude', 'https://claude.ai/new']] as const

/** Explains the pack to an AI assistant, and takes its answer back. Nothing is sent from here: the person copies and pastes. */
export default function Assistant({ onClose }: { onClose: () => void }) {
  const [answering, setAnswering] = useState(false)
  return answering ? <Answer onClose={onClose} onBack={() => setAnswering(false)} /> : <Ask onClose={onClose} onAnswer={() => setAnswering(true)} />
}

function Ask({ onClose, onAnswer }: { onClose: () => void; onAnswer: () => void }) {
  const { pack, active, version } = useWorkspace(), { tell, attempt } = useVoice(), [request, setRequest] = useState(''), [code, setCode] = useState(false), [tongue, setTongue] = useState<Language>(language)
  const form = active && isFormFile(active) ? formName(active) : null, scene = form || !active?.startsWith('ui/') ? null : ws.currentScene, single = form !== null || scene !== null, [whole, setWhole] = useState(true)
  const facts = useMemo(() => factsOf(pack!, ws.library, ws.scenes, whole ? null : { scenes: scene ? [scene] : [], form }, code ? { findings: ws.findings } : null), [pack, version, whole, form, scene, code])
  const text = useMemo(() => {
    const m = manifestOf(pack!), header = (pack!.json('manifest.json') as JsonObject | undefined)?.header as JsonObject | undefined
    return buildPrompt({ language: tongue, request, pack: { name: m?.name ?? '', description: m?.description ?? '', version: m?.version ?? '', id: String(header?.uuid ?? '') }, ...facts })
  }, [facts, request, tongue, pack, version])
  const copy = (): void => void attempt(async () => (await navigator.clipboard.writeText(text), tell(tr('Copied. Paste it into the chat'))))
  return (
    <Dialog className="assistant" onClose={onClose} title={<>{tr('Explain your pack to')} <span className="chats">{CHATS.map(([name, file, url]) => <a key={file} href={url} target="_blank" rel="noreferrer" title={tr('Copy and open {0}', name)} onClick={copy}><span role="img" aria-label={name} data-of={file} style={{ '--logo': `url(${SITE}logos/${file}.svg)` } as CSSProperties} /></a>)}</span></>}>
      <div className="tongue"><Switcher label={tr('Language of the prompt')} value={tongue} options={[['en', 'EN'], ['th', 'TH']]} onChange={setTongue} /></div>
      <p className="muted lead">{tr('It connects your menus with the code of your server. Paste it into a chat, or into a coding tool that can open your files.')}</p>
      <label className="label"><span>{tr('Your request')}</span><textarea className="field" rows={3} data-first aria-label={tr('Your request')} placeholder={tr('Such as: the button Shop takes 10 coins and gives wool')} value={request} onChange={(e) => setRequest(e.target.value)} /></label>
      {single && <label className="label"><span>{tr('About')}</span><Choice label={tr('About')} value={whole ? 'all' : 'one'} options={[['all', tr('The whole pack')], ['one', form ?? scene!.name]]} onChange={(v) => setWhole(v === 'all')} /></label>}
      <label className="row"><input type="checkbox" className="check" checked={code} onChange={(e) => (setCode(e.target.checked), e.target.checked && setWhole(!single))} />{tr('With the code, so that it can change the design')}</label>
      <Button main className="copy-all" icon="copy" onClick={copy}>{tr('Copy prompt')}</Button>
      <details><summary className="muted small">{tr('Show the prompt, about {0} tokens', tokensOf(text).toLocaleString('en'))}</summary><pre className="log scroll">{text}</pre></details>
      <div className="ends">
        <Button onClick={onClose}>{tr('Close')}</Button>
        <Button icon="download" onClick={() => (download('prompt.md', new TextEncoder().encode(text)), tell(tr('{0} is in your downloads', 'prompt.md')))}>{tr('Save as file')}</Button>
        <Button icon="clipboard" onClick={onAnswer}>{tr('Paste answer')}</Button>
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
