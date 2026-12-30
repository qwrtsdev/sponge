import { openNew } from './addMenu.ts'
import { tr } from '../../core/i18n.ts'
import { fieldsOf, valuesIn, type FlowButton } from '../../core/templates/flow.ts'
import { Button, Choice, Icon, Sign, Text, Tool, useVoice } from '../kit.tsx'
import type { Scene } from './scenes.ts'
import { ws } from '../workspace.ts'

const NAME = /^[a-z]\w*$/i
/** A name that code can use, made of what somebody typed. */
const named = (typed: string): string => typed.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '')

/** What stands for the values in these texts in the preview, and a way to put in another one. */
export function Values({ texts, own = [], onAdd }: { texts: string[]; own?: string[]; onAdd?: (sign: string) => void }) {
  const { ask } = useVoice(), scene = ws.currentScene, names = valuesIn(...texts).filter((n) => !own.includes(n))
  const add = async () => {
    const typed = await ask({ title: tr('Add live value'), text: tr('Such as votes or coins. Your server puts the real one in.'), yes: tr('Add'), field: { label: tr('Name'), value: 'votes', check: (v) => (named(v) ? null : tr('Use letters from a to z')) } })
    if (typed === null || typed === undefined) return
    const name = named(String(typed))
    if (scene.values?.[name] === undefined) ws.changeScene((s) => ({ ...s, values: { ...s.values, [name]: '12' } }))
    onAdd?.(`{${name}}`)
  }
  return (
    <>
      {names.map((n) => (
        <label key={n} className="row small"><span className="mono muted cut" style={{ minWidth: 70 }}>{`{${n}}`}</span>
          <Text live label={tr('Example for {0}', n)} value={scene.values?.[n] ?? ''} placeholder={tr('Example')} onChange={(v, more) => ws.changeScene((s) => ({ ...s, values: { ...s.values, [n]: v } }), more)} /></label>
      ))}
      {onAdd && <div className="row" style={{ gap: 0 }}><Button plain onClick={() => void add()}><Icon name="plus" size={12} />{tr('Live value')}</Button><Sign text={tr('A number or name that your server fills in, such as how many people play. Here you type an example.')} /></div>}
    </>
  )
}

const NEW_PAGE = '+'
/** Which menu a button opens. */
export function Opens({ scene, index, label }: { scene: Scene; index: number; label: string }) {
  return <Choice label={label} value={scene.buttons[index]?.to ?? ''} options={[['', tr('No action')], ['<', tr('Previous menu')], ...ws.scenes.filter((s) => s !== scene && /^(form|confirm|input)$/.test(s.kind)).map((s) => [s.name, tr('Opens {0}', s.name)] as const), [NEW_PAGE, tr('New blank menu')]]} onChange={(to) => to === NEW_PAGE ? void openNew(ws.scenes.indexOf(scene), index) : ws.changeScene((s) => ({ ...s, buttons: s.buttons.map((x, n) => (n === index ? { ...x, to } : x)) }))} />
}

/** When a button is there, and how often. */
export function Rules({ scene, index }: { scene: Scene; index: number }) {
  const b = scene.buttons[index]
  if (!b) return null
  const change = (more: Partial<FlowButton>, also: Partial<Scene> = {}, join = false) => ws.changeScene((s) => ({ ...s, ...also, buttons: s.buttons.map((x, n) => (n === index ? tidy({ ...x, ...more }) : x)) }), join)
  const rows = (b.each && scene.lists?.[b.each]) || [], fields = fieldsOf(b, scene), put = (list: Record<string, string>[], join?: boolean) => ws.changeScene((s) => ({ ...s, lists: { ...s.lists, [b.each!]: list } }), join)
  return (
    <div className="rules">
      <div className="row small">
        <label className="row"><input type="checkbox" className="check" checked={!!b.when} onChange={(e) => change({ when: e.target.checked ? 'is_member' : '' })} />{tr('Conditional visibility')}</label><Sign text={tr('Only some players see this button, such as members of your team. Your server decides.')} /><span className="grow" />
        {b.when && <div className="name"><Text mono label={tr('Condition name')} value={b.when} check={(v) => NAME.test(v.trim())} onChange={(v) => change({ when: v.trim() }, { flags: { ...scene.flags, [v.trim()]: scene.flags?.[b.when!] !== false } })} /></div>}
      </div>
      <div className="row small">
        <label className="row"><input type="checkbox" className="check" checked={!!b.each} onChange={(e) => (e.target.checked ? change({ each: 'friends', text: valuesIn(b.text).length ? b.text : '{name}' }, { lists: { ...scene.lists, friends: scene.lists?.friends ?? ['Alex', 'Sam', 'Robin'].map((name) => ({ name })) } }) : change({ each: '' }))} />{tr('Repeat per item')}</label><Sign text={tr('One button becomes many: one for every friend, map or item in a list of your server.')} /><span className="grow" />
        {b.each && <div className="name"><Text mono label={tr('List name')} value={b.each} check={(v) => NAME.test(v.trim())} onChange={(v) => change({ each: v.trim() }, { lists: { ...scene.lists, [v.trim()]: rows } })} /></div>}
      </div>
      {b.each && (
        <div style={{ display: 'grid', gap: 5, paddingInlineStart: 24 }}>
          {!fields.length && <p className="muted small">{tr('Write {name} into the text, and every entry gets its own.')}</p>}
          {rows.map((r, i) => (
            <div key={i} className="row" style={{ gap: 4 }}>
              {fields.map((f) => <Text key={f} live label={tr('{0} of entry {1}', f, i + 1)} placeholder={f} value={r[f] ?? ''} onChange={(v, more) => put(rows.map((x, n) => (n === i ? { ...x, [f]: v } : x)), more)} />)}
              {!fields.length && <span className="grow muted small num">{i + 1}</span>}
              <Tool tiny icon="close" label={tr('Remove entry {0}', i + 1)} onClick={() => put(rows.filter((_, n) => n !== i))} />
            </div>
          ))}
          <Button plain style={{ justifySelf: 'start' }} onClick={() => put([...rows, Object.fromEntries(fields.map((f) => [f, `${f} ${rows.length + 1}`]))])}><Icon name="plus" size={12} />{tr('Entry')}</Button>
        </div>
      )}
    </div>
  )
}

/** All conditions of the example that is open. A button that is hidden cannot be clicked to bring it back. */
export function Conditions({ scene }: { scene: Scene }) {
  const names = [...new Set(scene.buttons.flatMap((b) => b.when ?? []))]
  if (!names.length || !/^(form|element)$/.test(scene.kind)) return null
  return (
    <div className="section sent">
      <div className="title">{tr('Condition in the preview')}</div>
      <div className="rules">{names.map((n) => <label key={n} className="row small"><input type="checkbox" className="check" checked={scene.flags?.[n] !== false} onChange={(e) => ws.changeScene((s) => ({ ...s, flags: { ...s.flags, [n]: e.target.checked } }))} /><span className="mono">{n}</span></label>)}</div>
    </div>
  )
}
const tidy = (b: FlowButton): FlowButton => { const { when, each, ...rest } = b; return { ...rest, ...(when ? { when } : {}), ...(each ? { each } : {}) } }
