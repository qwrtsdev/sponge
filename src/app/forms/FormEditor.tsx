import { useEffect, useMemo, useRef, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { keyOf } from '../../core/keys.ts'
import { canLock, formName, formsOf, FORMS, fromServer, isInput, newRow, readForm, renameInput, startOf, troubleOf, writeForm, type DataForm, type FormButton, type FormRow, type RowKind, type State } from '../../core/forms/form.ts'
import { dataFormCode } from '../../core/forms/code.ts'
import type { JsonObject } from '../../core/json.ts'
import { ENGINES } from '../../core/templates/servers.ts'
import { Button, Choice, Dialog, Edge, MenuList, Pop, Switcher, Text, Tool, useVoice, type MenuItem } from '../kit.tsx'
import { general, viewing } from '../prefs.ts'
import { TexturePicker } from '../ui/TexturePicker.tsx'
import { useWorkspace, ws } from '../workspace.ts'
import { FormFlow } from './FormFlow.tsx'
import { FormView } from './FormView.tsx'

const KINDS: Record<RowKind, [string, string]> = {
  header: [tr('Header'), 'bold'], label: [tr('Text'), 'label'], divider: [tr('Divider'), 'minus'], spacer: [tr('Spacer'), 'align-vertical-space-between'], image: [tr('Picture'), 'image'],
  button: [tr('Button'), 'button'], buttons: [tr('Button row'), 'columns'], toggle: [tr('Toggle'), 'switch'], slider: [tr('Slider'), 'sliders'], dropdown: [tr('Dropdown'), 'chevron-down'], textField: [tr('Text field'), 'text-cursor-input'],
}
const GROUPS: [string, RowKind[]][] = [[tr('Buttons'), ['button', 'buttons']], [tr('Inputs'), ['toggle', 'slider', 'dropdown', 'textField']], [tr('Content'), ['header', 'label', 'image', 'divider', 'spacer']]]

/** Builds a data-driven form: rows that the game draws in its own look. The file is the plan, the code is what a server needs. */
export default function FormEditor({ path }: { path: string }) {
  const w = useWorkspace(), pack = w.pack!, text = pack.text(path), form = useMemo(() => readForm(text), [text]), { tell } = useVoice(), o = viewing.use()
  const [picked, setChosen] = useState(-1), [play, setPlay] = useState(false), [state, setState] = useState<State>({}), [coding, setCoding] = useState(false), [flow, setFlow] = useState(false), [closed, setClosed] = useState(false), stage = useRef<HTMLDivElement>(null), [scale, setScale] = useState(2)
  const forms = formsOf(pack), others = forms.map((f) => f.name).filter((n) => n !== formName(path)), message = form.kind === 'message', rows = message ? form.answers.length : form.rows.length
  // another form may have fewer rows
  const chosen = picked < rows ? picked : -1
  const trouble = troubleOf(form, pack, forms.map((f) => f.name)), row = chosen >= 0 && !message ? form.rows[chosen] : undefined
  const put = (next: Partial<DataForm>, label = tr('Change form'), join = false): void => pack.editText(path, label, writeForm({ ...form, ...next }), null, join)
  const change = (more: Partial<FormRow>, join = false): void => row && isInput(row) && more.name ? put(renameInput(form, chosen, more.name), tr('Change row')) : put({ rows: form.rows.map((r, i) => (i === chosen ? { ...r, ...more } : r)) }, tr('Change row'), join)
  const now: State = play ? { ...startOf(form), ...state } : startOf(form)

  // as big as whole pixels allow
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => { const { width, height } = e!.contentRect; setScale(Math.max(1, Math.min(4, Math.floor(Math.min(width / 190, height / 150))))) })
    watch.observe(stage.current!)
    return () => watch.disconnect()
  }, [])
  const begin = (on: boolean): void => {
    setPlay(on)
    setClosed(false)
    setState({})
    setChosen(-1)
  }
  const add = (kind: RowKind): void => {
    const at = chosen >= 0 ? chosen + 1 : form.rows.length
    put({ rows: [...form.rows.slice(0, at), newRow(kind, form), ...form.rows.slice(at)] }, tr('Add row'))
    setChosen(at)
  }
  const order = (from: number, to: number): void => {
    if (to === from || to === from + 1) return
    const all = [...form.rows], [r] = all.splice(from, 1), at = to > from ? to - 1 : to
    all.splice(at, 0, r!)
    put({ rows: all }, tr('Sort rows'))
    setChosen(at)
  }
  const drop = (): void => {
    if (!row) return
    put({ rows: form.rows.filter((_, i) => i !== chosen) }, tr('Delete row'))
    setChosen(Math.min(chosen, form.rows.length - 2))
  }
  const copy = (): void => {
    if (!row) return
    const twin = { ...structuredClone(row), ...(isInput(row) ? { name: newRow(row.kind, form).name! } : {}) }
    put({ rows: [...form.rows.slice(0, chosen + 1), twin, ...form.rows.slice(chosen + 1)] }, tr('Duplicate'))
    setChosen(chosen + 1)
  }
  const press = (b: Partial<FormButton>): void => {
    if (b.to && b.to !== 'close') {
      if (!others.includes(b.to) && b.to !== formName(path)) return tell(tr('There is no form "{0}"', b.to), true)
      ws.open(`${FORMS}${b.to}.json`)
      return
    }
    if (b.to === 'close' || message) return setClosed(true)
    tell(tr('The server hears “{0}”. The form stays open', b.text || tr('Picture')))
  }
  // another form is there: it begins from its start, and trying goes on
  useEffect(() => { setChosen(-1); setState({}); setClosed(false) }, [path])

  const key = (e: React.KeyboardEvent): void => {
    if ((e.target as HTMLElement).closest('input, textarea')) return
    const mod = e.ctrlKey || e.metaKey, pressed = keyOf(e)
    if (!mod && pressed === 'p') begin(!play)
    else if (play) return
    else if (e.key === 'Delete' || e.key === 'Backspace') drop()
    else if (mod && pressed === 'd') copy()
    else if (e.key === 'Escape') setChosen(-1)
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const by = e.key === 'ArrowUp' ? -1 : 1, to = Math.max(0, Math.min(rows - 1, chosen + by))
      if (e.altKey && row) order(chosen, by < 0 ? chosen - 1 : chosen + 2)
      else setChosen(to)
    } else return
    e.preventDefault()
  }
  const adding: (MenuItem | null)[] = GROUPS.flatMap(([, kinds], i) => [...(i ? [null] : []), ...kinds.map((k): MenuItem => ({ label: KINDS[k][0], icon: KINDS[k][1], run: () => add(k) }))])

  return (
    <div className="work" data-dock={o.dock}>
      <div className="center">
        <div className="bar roomy">
          {message ? <Button icon="plus" disabled={form.answers.length > 2 || play} onClick={() => put({ answers: [...form.answers, { text: 'Later' }] }, tr('Add button'))}>{tr('Add button')}</Button>
            : <Pop menu button={(b) => <Button icon="plus" disabled={play} {...b}>{tr('Add')}</Button>}>{(close) => <MenuList close={close} items={adding} />}</Pop>}
          <Tool icon="copy" label={tr('Duplicate')} keys="Ctrl D" disabled={!row || play} onClick={copy} />
          <Tool icon="trash" label={tr('Delete')} keys="Del" disabled={!row || play} onClick={drop} />
          <span className="grow" />
          <Button plain data-tour="flow" className="word" icon="git-branch" title={tr('Flow')} disabled={play} onClick={() => setFlow(true)}>{tr('Flow')}</Button>
          <Button className="word go" icon={play ? 'pause' : 'play'} aria-pressed={play} title={`${play ? tr('Back to editing') : tr('Try it')} (P)`} onClick={() => begin(!play)}>{play ? tr('Editing') : tr('Try it')}</Button>
          <Tool icon="server" label={tr('Code for the server')} onClick={() => setCoding(true)} />
        </div>
        <div ref={stage} className="dd-stage" tabIndex={0} role="application" aria-label={tr('Preview')} onKeyDown={key} onPointerDown={(e) => { if (e.target === e.currentTarget) setChosen(-1); stage.current!.focus({ preventScroll: true }) }}>
          {closed ? <div className="empty" style={{ color: '#fff' }}><p>{tr('The form is closed.')}</p><Button onClick={() => { setClosed(false); setState({}) }}>{tr('Open again')}</Button></div>
            : <FormView form={form} state={now} onState={setState} play={play} chosen={chosen} onChoose={setChosen} onOrder={order} onPress={press} onClose={() => setClosed(true)} scale={scale} />}
        </div>
      </div>
      <Edge of="dock" open={o.dock} onOpen={(dock) => viewing.set({ dock })} />
      <div className="right scroll">
        {message && chosen >= 0 ? <Section title={tr('Button {0}', chosen + 1)}><ButtonFields b={form.answers[chosen]!} others={others} plain onChange={(m, join) => put({ answers: form.answers.map((a, i) => (i === chosen ? { ...a, ...m } : a)) }, tr('Change row'), join)} />
          {form.answers.length > 2 && <Button icon="trash" onClick={() => (put({ answers: form.answers.filter((_, i) => i !== chosen) }, tr('Delete row')), setChosen(-1))}>{tr('Delete')}</Button>}</Section>
          : row ? <RowFields row={row} form={form} others={others} onChange={change} />
            : <FormFields form={form} onChange={put} />}
        <Troubles all={trouble.filter((t) => chosen < 0 || t.row === chosen)} onGo={setChosen} />
        {chosen < 0 && <Section title={tr('How it works')}>
          <p className="muted small">{tr('The game draws these forms itself, so a pack cannot change their look. They stay open while the player presses buttons, and texts can change live.')}</p>
          <p className="muted small">{tr('Write {name} in a text to show the value of an input, or something that your server puts in.')}</p>
          <Button icon="server" onClick={() => setCoding(true)}>{tr('Show the code')}</Button>
        </Section>}
      </div>
      {flow && <FormFlow from={formName(path)} onClose={() => setFlow(false)} onOpen={(p) => (ws.open(p), setFlow(false))} onTry={(p) => (ws.open(p), setFlow(false), begin(true))} />}
      {coding && <Code form={form} name={formName(path)} onClose={() => setCoding(false)} />}
    </div>
  )
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="section"><div className="title">{title}</div><div className="stack" style={{ gap: 9 }}>{children}</div></section>
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="label"><span>{label}</span>{children}</label>
const Check = ({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) => <label className="row"><input type="checkbox" className="check" checked={on} onChange={(e) => set(e.target.checked)} />{label}</label>

function FormFields({ form, onChange }: { form: DataForm; onChange: (m: Partial<DataForm>, label?: string, join?: boolean) => void }) {
  const asked = fromServer(form)
  return (
    <>
      <Section title={tr('Form')}>
        <Switcher label={tr('Type')} value={form.kind} options={[['custom', tr('Form')], ['message', tr('Message box')]]} onChange={(kind) => onChange({ kind })} />
        <Field label={tr('Title')}><Text live label={tr('Title')} value={form.title} onChange={(title, join) => onChange({ title }, undefined, join)} /></Field>
        {form.kind === 'message' ? (
          <>
            <Field label={tr('Text')}><Text live area label={tr('Text')} value={form.text} onChange={(text, join) => onChange({ text }, undefined, join)} /></Field>
            <Check label={tr('Buttons side by side')} on={form.side} set={(side) => onChange({ side })} />
          </>
        ) : <Check label={tr('Close button at the bottom')} on={form.close} set={(close) => onChange({ close })} />}
      </Section>
      {asked.length > 0 && <Section title={tr('From the server')}>
        <p className="muted small">{tr('Examples for the preview. Your server puts the real ones in.')}</p>
        {asked.map((n) => <Field key={n} label={`{${n}}`}><Text live label={`{${n}}`} value={form.values[n] ?? ''} onChange={(v, join) => onChange({ values: { ...form.values, [n]: v } }, undefined, join)} /></Field>)}
      </Section>}
    </>
  )
}

function RowFields({ row, form, others, onChange }: { row: FormRow; form: DataForm; others: string[]; onChange: (m: Partial<FormRow>, join?: boolean) => void }) {
  const number = (key: 'min' | 'max' | 'step', label: string, d: number) => <Field label={label}><Text label={label} value={String(row[key] ?? d)} check={(t) => t.trim() !== '' && Number.isFinite(Number(t))} onChange={(t) => onChange({ [key]: Number(t) })} /></Field>
  const toggles = form.rows.filter((r) => r.kind === 'toggle' && r !== row && r.name), when = (label: string, key: 'shown' | 'locked', none: string) => (
    <Field label={label}><Choice label={label} value={row[key] ?? ''} options={[['', none], ...(key === 'locked' ? [['always', tr('Always')] as const] : []), ...toggles.flatMap((t) => [[t.name!, tr('{0} is on', t.text || t.name!)] as const, [`!${t.name!}`, tr('{0} is off', t.text || t.name!)] as const])]} onChange={(v) => onChange({ [key]: v || undefined })} /></Field>
  )
  const input = isInput(row), items = row.items ?? []
  return (
    <>
      <Section title={KINDS[row.kind][0]}>
        {row.kind === 'button' ? <ButtonFields b={row} others={others} onChange={onChange} />
          : row.kind === 'image' ? (
            <>
              <TexturePicker value={row.picture ?? ''} onChange={(picture) => onChange({ picture })} />
              <Field label={tr('Width, 1 is the whole form')}><Text label={tr('Width, 1 is the whole form')} value={String(row.width ?? 1)} check={(t) => Number(t) > 0 && Number(t) <= 1} onChange={(t) => onChange({ width: Number(t) })} /></Field>
              <Opens value={row.to} others={others} none={tr('Cannot be pressed')} onChange={(to) => onChange({ to })} />
              {row.to !== undefined && <Handler b={row} onChange={onChange} />}
            </>
          ) : row.kind === 'buttons' ? null
            : !['spacer', 'divider'].includes(row.kind) && <Field label={input ? tr('Label') : tr('Text')}><Text live area={!input} label={input ? tr('Label') : tr('Text')} value={row.text ?? ''} onChange={(text, join) => onChange({ text }, join)} /></Field>}
        {input && (
          <>
            <Field label={tr('Description')}><Text live label={tr('Description')} value={row.description ?? ''} onChange={(t, join) => onChange({ description: t || undefined! }, join)} /></Field>
            <Field label={tr('Name in the code')}><Text mono label={tr('Name in the code')} value={row.name ?? ''} check={(t) => /^[a-z]\w*$/i.test(t)} onChange={(name) => onChange({ name })} /></Field>
            <Field label={tr('Tooltip')}><Text live label={tr('Tooltip')} value={row.tooltip ?? ''} onChange={(t, join) => onChange({ tooltip: t || undefined! }, join)} /></Field>
          </>
        )}
      </Section>
      {row.kind === 'buttons' && row.buttons!.map((b, i) => <Section key={i} title={tr('Button {0}', i + 1)}>
        <ButtonFields b={b} others={others} onChange={(m, join) => onChange({ buttons: row.buttons!.map((x, n) => (n === i ? { ...x, ...m } : x)) }, join)} />
        {row.buttons!.length > 1 && <Button icon="trash" onClick={() => onChange({ buttons: row.buttons!.filter((_, n) => n !== i) })}>{tr('Delete')}</Button>}
      </Section>)}
      {row.kind === 'buttons' && row.buttons!.length < 3 && <Section title={tr('Button row')}><Button icon="plus" onClick={() => onChange({ buttons: [...row.buttons!, { text: 'Button', to: '' }] })}>{tr('Add button')}</Button></Section>}
      {input && <Section title={tr('Value')}>
        {row.kind === 'toggle' && <Check label={tr('On at the start')} on={row.value === 'true'} set={(on) => onChange({ value: String(on) })} />}
        {row.kind === 'textField' && <Field label={tr('At the start')}><Text live label={tr('At the start')} value={row.value ?? ''} onChange={(value, join) => onChange({ value }, join)} /></Field>}
        {row.kind === 'slider' && <>
          <Field label={tr('At the start')}><Text label={tr('At the start')} value={row.value ?? '0'} check={(t) => Number.isFinite(Number(t))} onChange={(value) => onChange({ value })} /></Field>
          {number('min', tr('From'), 0)}{number('max', tr('To'), 100)}{number('step', tr('Step'), 1)}
        </>}
        {row.kind === 'dropdown' && <>
          <Field label={tr('Entries, one per line')}><Text live area label={tr('Entries, one per line')} value={items.join('\n')} onChange={(t, join) => onChange({ items: t.split('\n') }, join)} /></Field>
          <Field label={tr('At the start')}><Choice label={tr('At the start')} value={row.value ?? '0'} options={items.map((t, i) => [String(i), t] as const)} onChange={(value) => onChange({ value })} /></Field>
        </>}
      </Section>}
      <Section title={tr('Conditions')}>
        {!toggles.length && <p className="muted small">{tr('Add a toggle, and this row can depend on it.')}</p>}
        {when(tr('Visible when'), 'shown', tr('Always'))}
        {canLock(row) && when(tr('Disabled when'), 'locked', tr('Never'))}
      </Section>
    </>
  )
}

/** Where a press leads. */
const Opens = ({ value, others, none, onChange }: { value: string | undefined; others: string[]; none?: string; onChange: (to: string | undefined) => void }) => (
  <Field label={tr('On press')}><Choice label={tr('On press')} value={value ?? (none ? '-' : '')} options={[...(none ? [['-', none] as const] : []), ['', tr('Stays open')], ['close', tr('Closes the form')], ...others.map((n) => [n, tr('Opens {0}', n)] as const)]} onChange={(v) => onChange(v === '-' ? undefined : v)} /></Field>
)
/** "Bed Wars" could be called "bedWars". */
const nameFrom = (text: string): string => text.replace(/§./g, '').split(/[^a-z0-9]+/i).filter(Boolean).map((w, i) => (i ? w.charAt(0).toUpperCase() + w.slice(1) : w.toLowerCase())).join('').replace(/^\d+/, '')
/** The name of a button, which the game does not know: it becomes the function that the press calls. */
const Handler = ({ b, onChange }: { b: Partial<FormButton>; onChange: (m: Partial<FormButton>, join?: boolean) => void }) => (
  <>
    <Field label={tr('Name in the code')}><Text mono label={tr('Name in the code')} placeholder={nameFrom(b.text ?? '')} value={b.name ?? ''} check={(t) => t === '' || /^[a-z]\w*$/i.test(t)} onChange={(name) => onChange({ name: name || undefined! })} /></Field>
    {b.name && <p className="muted small">{tr('A press calls {0} in the code', `on${b.name.charAt(0).toUpperCase()}${b.name.slice(1)}`)}</p>}
  </>
)
function ButtonFields({ b, others, plain, onChange }: { b: Partial<FormButton>; others: string[]; plain?: boolean; onChange: (m: Partial<FormButton>, join?: boolean) => void }) {
  return (
    <>
      <Field label={tr('Text')}><Text live label={tr('Text')} value={b.text ?? ''} onChange={(text, join) => onChange({ text }, join)} /></Field>
      <div className="label"><span>{tr('Picture')}</span><TexturePicker value={b.picture ?? ''} onChange={(p) => onChange({ picture: p || undefined! })} /></div>
      <Field label={tr('Tooltip')}><Text live label={tr('Tooltip')} value={b.tooltip ?? ''} onChange={(t, join) => onChange({ tooltip: t || undefined! }, join)} /></Field>
      <Opens value={plain && !b.to ? 'close' : b.to} others={others} onChange={(to) => onChange({ to: to ?? '' })} />
      <Handler b={b} onChange={onChange} />
    </>
  )
}

function Troubles({ all, onGo }: { all: { row: number; text: string }[]; onGo: (row: number) => void }) {
  if (!all.length) return null
  return <Section title={tr('Mistakes')}>{all.map((t, i) => <button key={i} type="button" className="item small" onClick={() => onGo(t.row)}>{t.text}</button>)}</Section>
}

function Code({ form, name, onClose }: { form: DataForm; name: string; onClose: () => void }) {
  const { language } = general.use(), { tell, attempt } = useVoice(), header = (ws.pack!.json('manifest.json') as JsonObject | undefined)?.header as JsonObject | undefined
  const code = dataFormCode(formsOf(ws.pack!), { name, form }, language, String(header?.uuid ?? ''))
  return (
    <Dialog title={tr('Code for the server')} className="wide" onClose={onClose}>
      <p>{tr('Opens “{0}” as in the preview.', name)}</p>
      <Choice label={tr('Server software')} value={language} options={ENGINES} onChange={(l) => general.set({ language: l })} />
      <pre className="log scroll">{code}</pre>
      <div className="ends"><Button onClick={onClose}>{tr('Close')}</Button><Button main icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(code), tell(tr('Code copied'))))}>{tr('Copy code')}</Button></div>
    </Dialog>
  )
}
