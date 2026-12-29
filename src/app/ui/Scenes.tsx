import { useMemo, useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { readForms } from '../../core/templates/read.ts'
import { layoutOf, placesOf, progressOf, takesCards, withoutProgress, withProgress } from '../../core/templates/menus.ts'
import { fieldsOf, wordsOf } from '../../core/templates/flow.ts'
import type { Between, Input } from '../../core/templates/servers.ts'
import { Button, Choice, Dialog, Icon, MenuList, Picker, Pop, Text, Tool } from '../kit.tsx'
import { BOSS_COLORS, freeSceneName, newScene, titleMarks, type Scene } from './scenes.ts'
import { ws } from '../workspace.ts'
import { RichText } from './RichText.tsx'
import { TexturePicker } from './TexturePicker.tsx'
import { CardFields } from './CardFields.tsx'
import { Slots } from './Slots.tsx'
import { formOf, LAYOUT_NAMES } from '../start/kits.ts'
import { Opens, Rules, Values } from './Rules.tsx'

const KINDS = [['form', tr('Form: {0}', tr('Buttons'))], ['input', tr('Form: {0}', tr('Fields'))], ['confirm', tr('Form: {0}', tr('Two buttons'))], ['chest', tr('Chest with real items')], ['hud', tr('Screen texts and scoreboard')], ['toast', tr('Toast')], ['npc', tr('NPC dialog')], ['loading', tr('Loading screen')], ['pause', tr('Pause menu')], ['element', tr('One element or screen')]] as const

/** A design is made of one of the forms. Those of other packs may be for any. */
const fits = (mark: string, kind: Scene['kind']): boolean => { const id = layoutOf(mark); return !id || formOf(id) === kind }

/** Lets the user decide what the server "sends", so that menus can be tried without a server. */
export function ScenePanel({ scene }: { scene: Scene }) {
  const put = (more: Partial<Scene>, join: boolean | 'soon' = false) => ws.changeScene((s) => ({ ...s, ...more }), join)
  const marks = titleMarks(ws.pack!), [reading, setReading] = useState(false)
  const mark = marks.find((m) => scene.title.includes(m)) ?? '', layout = layoutOf(scene.title), add = (b: Scene['buttons'][number]) => put({ buttons: [...scene.buttons, b] }), addButton = () => add({ text: `Button ${scene.buttons.filter((b) => !b.kind).length + 1}`, picture: '', ...(takesCards(ws.pack!, scene.title) ? { card: {} } : {}) })
  const asks = scene.kind === 'confirm', places = placesOf(scene.title, scene.buttons.length), free = layout === 'free', last = scene.buttons.findLastIndex((b) => b.text || b.picture), used = places ? Math.max(scene.buttons.filter((b) => b.text || b.picture).length, last >= places ? last + 1 : 0) : scene.buttons.filter((b) => !b.kind).length
  // servers count only the buttons
  let count = 0
  return (
    <div className="stack scroll" style={{ gap: 12, padding: '4px 8px 8px', maxHeight: '62dvh' }}>
      <div className="row">
        <Text label={tr('Name of this example')} value={scene.name} onChange={(typed) => ((name) => ws.changeScenes(ws.scenes.map((s, i) => ({ ...s, ...(i === ws.scene ? { name } : {}), buttons: s.buttons.map((b) => (b.to === scene.name ? { ...b, to: name } : b)) }))))(freeSceneName(ws.scenes.filter((x) => x !== scene), typed))} />
        <Tool icon="copy" label={tr('Copy this example')} onClick={() => ws.changeScenes([...ws.scenes, { ...structuredClone(scene), name: freeSceneName(ws.scenes, `${scene.name} copy`) }], { at: ws.scenes.length })} />
        <Tool icon="trash" label={tr('Delete this example')} disabled={ws.scenes.length < 2} onClick={() => ws.changeScenes(ws.scenes.filter((_, i) => i !== ws.scene), { at: 0, label: tr('Delete this example') })} />
      </div>
      <label className="label">
        <span>{tr('Example type')}</span>
        <Choice label={tr('Example type')} value={scene.kind} options={KINDS} onChange={(kind) => put({ kind, ...(kind === 'confirm' ? { buttons: [...scene.buttons, ...['Yes', 'No'].slice(scene.buttons.filter((b) => !b.kind).length).map((text) => ({ text, picture: '' }))] } : {}), ...(kind === 'input' && !scene.inputs ? { inputs: [rowOf('input'), rowOf('toggle')] } : {}) })} />
      </label>
      {scene.kind === 'element' && (
        <div className="label">
          <span>{tr('Element')}</span>
          <Pop width={340} button={(b) => <Button {...b}><span className="cut mono">{scene.element || tr('Choose element')}</span></Button>}>
            {(close) => <Picker placeholder={tr('Find element')} options={[...ws.library.defs.values()].map((d) => ({ id: d.id, note: d.parts.at(-1)!.origin === 'pack' ? d.parts.at(-1)!.file : tr('The game') }))} onPick={(element) => (close(), put({ element }))} />}
          </Pop>
        </div>
      )}
      <div className="label">
        <span>{tr('Title')}</span>
        <RichText label={tr('Title')} value={scene.title} onChange={(title, more) => put({ title }, more)} />
      </div>
      {marks.length > 0 && /^(form|confirm|input|chest)$/.test(scene.kind) && (
        <label className="label">
          <span>{tr('Design')}</span>
          <Choice label={tr('Design')} value={mark} options={[['', tr('None, Minecraft draws it')], ...marks.filter((m) => m === mark || fits(m, scene.kind)).map((m) => { const id = layoutOf(m); return [m, id ? `${LAYOUT_NAMES[id]} (${m})` : m] as const })]} onChange={(m) => put({ title: m + scene.title.replace(mark, '') })} />
        </label>
      )}
      {scene.kind === 'chest' && <Slots scene={scene} />}
      {scene.kind !== 'input' && scene.kind !== 'hud' && scene.kind !== 'chest' && scene.kind !== 'pause' && (
        <div className="label">
          <span>{tr('Text')}</span>
          <RichText label={tr('Text')} area value={layout === 'pass' ? withoutProgress(scene.text) : scene.text} onChange={(text, more) => put({ text: layout === 'pass' ? withProgress(text, progressOf(scene.text) ?? 0) : text }, more)} />
          {layout === 'pass' && <div className="row small nowrap"><span className="muted">{tr('Bar')}</span><input type="range" className="grow" min={0} max={100} aria-label={tr('Progress')} value={progressOf(scene.text) ?? 0} onChange={(e) => put({ text: withProgress(scene.text, Number(e.target.value)) }, 'soon')} /><span className="muted num" style={{ width: 26 }}>{progressOf(scene.text) ?? 0}</span></div>}
        </div>
      )}
      {scene.kind === 'hud' && (
        <>
          <div className="label"><span>{tr('Subtitle')}</span><RichText label={tr('Subtitle')} value={scene.subtitle} onChange={(subtitle, more) => put({ subtitle }, more)} /></div>
          <div className="label"><span>{tr('Action bar')}</span><RichText label={tr('Action bar')} value={scene.actionbar} onChange={(actionbar, more) => put({ actionbar }, more)} /></div>
          <div className="label"><span>{tr('Scoreboard title')}</span><RichText label={tr('Scoreboard title')} value={scene.sidebar.title} onChange={(title, more) => put({ sidebar: { ...scene.sidebar, title } }, more)} /></div>
          <div className="label"><span>{tr('Scoreboard lines')}</span><RichText label={tr('Scoreboard lines')} area value={scene.sidebar.lines.join('\n')} onChange={(t, more) => put({ sidebar: { ...scene.sidebar, lines: t.split('\n') } }, more)} /></div>
          <div className="label">
            <span>{tr('Boss bar')}</span>
            <RichText label={tr('Boss bar')} value={scene.boss.text} placeholder={tr('no text')} onChange={(text, more) => put({ boss: { ...scene.boss, text } }, more)} />
            {scene.boss.text && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 116px', gap: 10, alignItems: 'center' }}>
                <input type="range" min={0} max={100} aria-label={tr('How full the boss bar is')} value={scene.boss.fill} onChange={(e) => put({ boss: { ...scene.boss, fill: Number(e.target.value) } }, 'soon')} />
                <Choice label={tr('Color of the boss bar')} value={scene.boss.color} options={BOSS_COLORS} onChange={(color) => put({ boss: { ...scene.boss, color } })} />
              </div>
            )}
          </div>
          <div className="label"><span>{tr('Chat')}</span><RichText label={tr('Chat')} area value={scene.chat.join('\n')} onChange={(t, more) => put({ chat: t ? t.split('\n') : [] }, more)} /></div>
        </>
      )}
      <Values texts={[scene.title, scene.text, scene.subtitle, scene.actionbar, scene.sidebar.title, ...scene.sidebar.lines, scene.boss.text]} />
      {scene.kind === 'input' && <Rows rows={scene.inputs ?? []} set={(inputs, more) => put({ inputs }, more)} />}
      {/^(form|confirm|element)$/.test(scene.kind) && (
        <div>
          <div className="row" style={{ marginBottom: 4 }}>
            <h3 className="grow">{tr('Buttons')}</h3>
            {!asks && !free && <span className={`small num ${places && used > places ? 'bad' : 'muted'}`}>{places ? tr('{0} of {1} places', used, places) : used}</span>}
            {asks || free ? null : scene.kind === 'element' || places ? <Tool tiny icon="plus" label={tr('Add button')} onClick={addButton} /> : (
              <Pop menu button={(b) => <Tool tiny icon="plus" label={tr('Add button or heading')} {...b} />}>{(close) => <MenuList close={close} items={[{ label: tr('Button'), run: addButton }, ...BETWEEN.map((kind) => ({ label: ROW_KINDS[kind], run: () => add({ text: kind === 'divider' ? '' : ROW_KINDS[kind], picture: '', kind }) }))]} />}</Pop>
            )}
          </div>
          {free && <p className="small muted" style={{ marginBottom: 8 }}>{tr('Draw, copy or delete buttons in the menu. They are counted for you.')}</p>}
          {layout && !asks && !free && <p className={`small ${places && used > places ? 'bad' : 'muted'}`} style={{ marginBottom: 8 }}>{!places ? tr('As many as you like. The list scrolls.') : used > places ? tr('Only the first {0} are shown. This menu has no room for more.', places) : tr('This menu has {0} fixed places. Leave out what you do not need, and nothing is shown there.', places)}</p>}
          <div style={{ display: 'grid', gap: 6 }}>
            {scene.buttons.map((b, at) => {
              const progress = progressOf(b.text), set = (change: Partial<typeof b>, more?: boolean | 'soon') => put({ buttons: scene.buttons.map((x, n) => (n === at ? { ...x, ...change } : x)) }, more), i = b.kind ? -1 : count++
              const remove = () => put({ buttons: scene.buttons.filter((_, n) => n !== at) }), up = <Tool tiny icon="arrow-up" label={tr('Move row {0} up', at)} disabled={at === 0} onClick={() => put({ buttons: scene.buttons.map((x, n) => (n === at - 1 ? b : n === at ? scene.buttons[at - 1]! : x)) })} />
              // the question has two buttons without pictures. The other ones stay for when it becomes a menu again
              if (asks && (b.kind || i > 1)) return null
              if (b.kind) return (
                <div key={at} className="row" style={{ gap: 5, alignItems: 'start' }}>
                  <span style={{ width: 14 }} />
                  <div className="grow">{b.kind === 'divider' ? <div className="muted small" style={{ paddingTop: 5 }}>{ROW_KINDS.divider}</div> : <RichText label={`${ROW_KINDS[b.kind]} ${at}`} value={b.text} placeholder={ROW_KINDS[b.kind]} onChange={(text, more) => set({ text }, more)} />}</div>
                  <div className="nowrap"><Tool tiny icon="close" label={tr('Remove row {0}', at)} onClick={remove} />{up}</div>
                </div>
              )
              return (
                <div key={at} className="row" style={{ gap: 5, alignItems: 'start' }}>
                  <span className="muted small num" style={{ width: 14, paddingTop: 5 }}>{i}</span>
                  <div className="grow" style={{ display: 'grid', gap: 4 }}>
                    <RichText label={tr('Text of button {0}', i)} value={withoutProgress(b.text)} placeholder={tr('no text')} onChange={(text, more) => set({ text: progress === undefined ? text : withProgress(text, progress) }, more)} />
                    {(layout === 'chest' || layout === 'large_chest') && b.text && (
                      <label className="row small nowrap"><span className="muted">{tr('How many')}</span><input type="number" className="field num" style={{ width: 64 }} min={0} max={64} aria-label={tr('How many of button {0}', i)} value={progress ?? ''} onChange={(e) => set({ text: e.target.value ? withProgress(b.text, Math.min(64, Number(e.target.value))) : withoutProgress(b.text) })} /></label>
                    )}
                    {layout === 'quests' && (
                      <div className="row small nowrap">
                        <label className="row"><input type="checkbox" className="check" checked={progress !== undefined} onChange={(e) => set({ text: e.target.checked ? withProgress(b.text, 50) : withoutProgress(b.text) })} />
                        {tr('Bar')}</label>
                        {progress !== undefined && <><input type="range" className="grow" min={0} max={100} aria-label={tr('Progress of button {0}', i)} value={progress} onChange={(e) => set({ text: withProgress(b.text, Number(e.target.value)) }, 'soon')} /><span className="muted num" style={{ width: 26 }}>{progress}</span></>}
                      </div>
                    )}
                    {b.card && <details><summary className="small muted">{tr('Card')}</summary><CardFields of={tr('button {0}', i)} name={b.text} card={b.card} set={(card, more) => set({ card }, more)} /></details>}
                    {!asks && <TexturePicker value={b.picture} onChange={(picture) => set({ picture })} />}
                    <Values texts={wordsOf(b)} own={fieldsOf(b, scene)} />
                    {ws.scenes.length > 1 && <Opens scene={scene} index={at} label={tr('Button {0} opens', i)} />}
                    {!asks && <details><summary className="small muted">{tr('Rules')}{(b.when || b.each) && <span className="mono"> {[b.when, b.each].filter(Boolean).join(', ')}</span>}</summary><Rules scene={scene} index={at} /></details>}
                  </div>
                  {!asks && <div className="nowrap">{!free && <Tool tiny icon="close" label={tr('Remove button {0}', i)} onClick={remove} />}{up}</div>}
                </div>
              )
            })}
          </div>
        </div>
      )}
      <details>
        <summary className="small muted" style={{ cursor: 'pointer' }}>{tr('Further values')}</summary>
        <Text label={tr('Further values')} area mono placeholder={'#my_value = 5'} value={Object.entries(scene.extra).map(([k, v]) => `${k} = ${v}`).join('\n')} onChange={(t) => put({ extra: Object.fromEntries(t.split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) })} />
      </details>
      <hr />
      <Button plain onClick={() => setReading(true)}><Icon name="code" size={12} />{tr('From server code…')}</Button>
      {reading && <ReadCode onClose={() => setReading(false)} />}
      <Button plain onClick={() => ws.changeScenes([...ws.scenes, newScene({ name: `Example ${ws.scenes.length + 1}` })], { at: ws.scenes.length })}><Icon name="plus" size={12} />{tr('New example')}</Button>
    </div>
  )
}

const ROW_KINDS: Record<Input['kind'], string> = { label: tr('Text'), header: tr('Heading'), divider: tr('Line'), input: tr('Text field'), toggle: tr('Switch'), slider: tr('Slider'), step_slider: tr('Slider with steps'), dropdown: tr('List') }
const BETWEEN: Between[] = ['header', 'label', 'divider']
const isList = (kind: Input['kind']): boolean => kind === 'dropdown' || kind === 'step_slider'
/** A new row, or one that becomes another kind and keeps what fits. */
/** What a new row says. Players read it, so it is English whatever language the editor has. */
const ROW_WORDS: Record<Input['kind'], string> = { label: 'Text', header: 'Heading', divider: '', input: 'Text field', toggle: 'Switch', slider: 'Slider', step_slider: 'Steps', dropdown: 'List' }
function rowOf(kind: Input['kind'], was?: Input): Input {
  const text = was?.text || ROW_WORDS[kind]
  if (isList(kind)) return was && isList(was.kind) ? { ...was, kind } : { kind, text, value: 'A', options: ['A', 'B', 'C'] }
  return kind === 'slider' ? { kind, text, value: '5', options: ['1', '10'] } : { kind, text: kind === 'divider' ? '' : text, value: '' }
}

/** The rows of a form with fields. */
function Rows({ rows, set }: { rows: Input[]; set: (rows: Input[], more?: boolean) => void }) {
  const whole = (t: string) => /^\s*-?\d+\s*$/.test(t), kinds = Object.entries(ROW_KINDS) as [Input['kind'], string][]
  return (
    <div>
      <div className="row" style={{ marginBottom: 4 }}>
        <h3 className="grow">{tr('Rows')}</h3>
        <span className="muted small num">{rows.length}</span>
        <Pop menu button={(b) => <Tool tiny icon="plus" label={tr('Add row')} {...b} />}>{(close) => <MenuList close={close} items={kinds.map(([kind, label]) => ({ label, run: () => set([...rows, rowOf(kind)]) }))} />}</Pop>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {rows.map((r, i) => {
          const put = (change: Partial<Input>, more?: boolean) => set(rows.map((x, n) => (n === i ? { ...x, ...change } : x)), more), [from = '', to = ''] = r.options ?? []
          return (
            <div key={i} className="row" style={{ gap: 5, alignItems: 'start' }}>
              <span className="muted small num" style={{ width: 14, paddingTop: 5 }}>{i}</span>
              <div className="grow" style={{ display: 'grid', gap: 4 }}>
                <Choice label={tr('Kind of row {0}', i)} value={r.kind} options={kinds} onChange={(kind) => set(rows.map((x, n) => (n === i ? rowOf(kind, x) : x)))} />
                {r.kind !== 'divider' && <RichText label={tr('Text of row {0}', i)} value={r.text} placeholder={tr('no text')} onChange={(text, more) => put({ text }, more)} />}
                {r.kind === 'input' && <Text label={tr('Example text of row {0}', i)} placeholder={tr('Example text')} value={r.value ?? ''} onChange={(value) => put({ value })} />}
                {r.kind === 'toggle' && <label className="row small nowrap"><input type="checkbox" className="check" checked={r.value === 'true'} onChange={(e) => put({ value: String(e.target.checked) })} />{tr('On at the start')}</label>}
                {r.kind === 'slider' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4 }}>
                    <label className="label"><span>{tr('From')}</span><Text label={tr('Row {0} from', i)} value={from} check={(t) => whole(t) && Number(t) < Number(to)} onChange={(t) => put({ options: [t.trim(), to] })} /></label>
                    <label className="label"><span>{tr('To')}</span><Text label={tr('Row {0} to', i)} value={to} check={(t) => whole(t) && Number(t) > Number(from)} onChange={(t) => put({ options: [from, t.trim()] })} /></label>
                    <label className="label"><span>{tr('At the start')}</span><Text label={tr('Row {0} at the start', i)} value={r.value ?? ''} check={(t) => whole(t) && Number(t) >= Number(from) && Number(t) <= Number(to)} onChange={(t) => put({ value: t.trim() })} /></label>
                  </div>
                )}
                {isList(r.kind) && (
                  <>
                    <Text area label={tr('Options of row {0}, one per line', i)} value={(r.options ?? []).join('\n')} check={(t) => t.trim() !== ''} onChange={(t) => {
                      const options = [...new Set(t.split('\n').map((o) => o.trim()).filter(Boolean))]
                      put({ options, value: options.includes(r.value ?? '') ? r.value! : options[0]! })
                    }} />
                    <Choice label={tr('Chosen at the start in row {0}', i)} value={r.value ?? ''} options={r.options ?? []} onChange={(value) => put({ value })} />
                  </>
                )}
              </div>
              <div className="nowrap">
                <Tool tiny icon="close" label={tr('Remove row {0}', i)} onClick={() => set(rows.filter((_, n) => n !== i))} />
                <Tool tiny icon="arrow-up" label={tr('Move row {0} up', i)} disabled={i === 0} onClick={() => set(rows.map((x, n) => (n === i - 1 ? r : n === i ? rows[i - 1]! : x)))} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Paste the code that sends a form, and the preview shows what it sends. */
function ReadCode({ onClose }: { onClose: () => void }) {
  const [code, setCode] = useState(''), forms = useMemo(() => readForms(code), [code]), used = new Set(ws.scenes.map((s) => s.name))
  const nameOf = (title: string, i: number): string => {
    const plain = title.replace(/^ui:\w+:|§./g, '').trim() || `Form ${i + 1}`
    let name = plain
    for (let n = 2; used.has(name); n++) name = `${plain} ${n}`
    used.add(name)
    return name
  }
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={tr('Examples from server code')} className="wide" onClose={onClose}>
        <p>{tr('Paste code that sends a form: Java, JavaScript, PHP, Python or Go. It is only read, never run.')}</p>
        <textarea className="field mono" data-first rows={12} spellCheck={false} aria-label={tr('Server code')} value={code} onChange={(e) => setCode(e.target.value)} />
        {code.trim() && <p className={forms.length ? '' : 'muted'}>{forms.length ? tr(forms.length === 1 ? tr('{0} form found: {1}') : tr('{0} forms found: {1}'), forms.length, forms.map((f) => `${f.title.replace(/§./g, '') || '…'} (${f.buttons.length})`).join(', ')) : tr('No form found in it.')}</p>}
        <div className="ends">
          <Button onClick={onClose}>{tr('Cancel')}</Button>
          <Button main disabled={!forms.length} onClick={() => {
            const at = ws.scenes.length
            ws.changeScenes([...ws.scenes, ...forms.map((f, i) => newScene({ ...f, name: nameOf(f.title, i) }))], { at })
            onClose()
          }}>{tr('Add as examples')}</Button>
        </div>
      </Dialog>
    </div>
  )
}
