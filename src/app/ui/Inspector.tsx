import { useMemo, useState, type ReactNode } from 'react'
import { tr } from '../../core/i18n.ts'
import { parse, type Json, type JsonObject } from '../../core/json.ts'
import type { Arrange } from '../../core/ui/arrange.ts'
import type { El } from '../../core/ui/build.ts'
import { BINDING_RECIPES } from '../../core/ui/data/recipes.ts'
import { ANCHORS, BINDINGS, propertiesFor, propertyOf, TYPES, type Property } from '../../core/ui/data/schema.ts'
import { renameEl, setProps, sourceOf, targetOf } from '../../core/ui/edit.ts'
import { addTab, insideOf, setInside, tabsOf, type Inside } from '../../core/ui/inside.ts'
import { parseExpr } from '../../core/ui/expr.ts'
import { isObject, splitKey } from '../../core/ui/library.ts'
import type { Screen } from '../../core/ui/screen.ts'
import { parseLength } from '../../core/ui/size.ts'
import { Button, Choice, Icon, Picker, Pop, Switcher, Text, Tool, useVoice } from '../kit.tsx'
import { ws } from '../workspace.ts'
import type { Stage } from './stage.ts'
import { theStage } from '../wiki/lessons.ts'
import { Animations } from './Animations.tsx'
import { SoundField } from '../files/Sounds.tsx'
import { RichText, ShowCodes } from './RichText.tsx'
import { freeButton } from '../../core/ui/free.ts'
import { groupsOf, isWindow } from '../../core/ui/group.ts'
import { autoOf, isAuto, setAuto, type Auto } from '../../core/ui/auto.ts'
import { CardFields } from './CardFields.tsx'
import { sentTo, type Sent } from './sent.ts'
import { expand, fieldsOf } from '../../core/templates/flow.ts'
import { layoutOf, progressOf, withoutProgress, withProgress } from '../../core/templates/menus.ts'
import { Slots } from './Slots.tsx'
import { Conditions, Opens, Rules, Values } from './Rules.tsx'
import { TexturePicker, Thumb } from './TexturePicker.tsx'

const ALWAYS: Record<string, string[]> = {
  label: ['text', 'color', 'text_alignment', 'font_scale_factor', 'shadow'],
  image: ['texture', 'color', 'keep_ratio'],
  stack_panel: ['orientation'],
  grid: ['grid_dimensions', 'grid_item_template', 'collection_name'],
  button: ['sound_name'],
  toggle: ['toggle_default_state', 'sound_name'],
}
const BASIC = ['size', 'offset', 'anchor_from', 'anchor_to', 'layer', 'visible', 'alpha']
const GROUPS: Property['group'][] = ['Text', 'Picture', 'Look', 'Layout', 'List', 'Behavior', 'Input', 'Advanced']

export function Inspector({ stage, screen, version, onArrange, steps }: { stage: Stage | null; screen: Screen | null; version: number; onArrange: (how: Arrange) => void; steps: ReactNode }) {
  const { attempt } = useVoice(), els = stage?.chosen ?? [], el = els.at(-1)
  void version
  if (!screen || !el || !stage) return <Nothing screen={screen} steps={steps} />
  const change = (props: Record<string, Json | undefined>, label = tr('Change {0}', Object.keys(props).map(nameOf).join(', ')), join = false) =>
    void attempt(() => {
      const edits = new Map<string, string>()
      for (const e of els) if (e.type === el.type || Object.keys(props).every((k) => !propertyOf.get(k)?.on)) setProps(ws.pack!, ws.library, e, props, edits)
      ws.apply(label, edits, join)
    })
  return <Panel key={el.id} el={el} count={els.length} stage={stage} change={change} onArrange={onArrange} />
}

function Nothing({ screen, steps }: { screen: Screen | null; steps: ReactNode }) {
  if (!screen || screen.root) return screen && steps
  return (
    <div className="empty">
      <p>{tr('This screen has nothing to show yet.')}</p>
    </div>
  )
}

export const ARRANGE: [Arrange, string, string][] = [
  ['x-start', 'align-start-vertical', tr('Align left')], ['x-middle', 'align-center-vertical', tr('Align horizontal centers')], ['x-end', 'align-end-vertical', tr('Align right')],
  ['y-start', 'align-start-horizontal', tr('Align top')], ['y-middle', 'align-center-horizontal', tr('Align vertical centers')], ['y-end', 'align-end-horizontal', tr('Align bottom')],
  ['x-spread', 'align-horizontal-space-between', tr('Distribute horizontally')], ['y-spread', 'align-vertical-space-between', tr('Distribute vertically')],
  ['x-same', 'arrows-horizontal', tr('Same width')], ['y-same', 'arrows-vertical', tr('Same height')],
]

type Change = (props: Record<string, Json | undefined>, label?: string, join?: boolean) => void

function Panel({ el, count, stage, change, onArrange }: { el: El; count: number; stage: Stage; change: Change; onArrange: (how: Arrange) => void }) {
  const { attempt } = useVoice(), target = targetOf(ws.pack!, el), box = stage.boxOf(el), window = groupsOf(el).find(isWindow)
  const own = useMemo(() => (target ? (ownBody(target.file, target.path) ?? {}) : {}), [ws.version, el])
  const names = useMemo(() => {
    const set = new Set([...BASIC, ...(ALWAYS[el.type] ?? [])])
    for (const k of Object.keys(el.props)) if (propertyOf.has(k)) set.add(k)
    for (const k of Object.keys(own)) if (propertyOf.has(k)) set.add(k)
    if (el.props.renderer === 'gradient_renderer') for (const k of ['color1', 'color2', 'gradient_direction']) set.add(k)
    for (const k of ['bindings', 'variables', 'modifications']) set.delete(k)
    return set
  }, [el, own])
  const key = target ? String(target.path.at(-1)) : el.name, { base } = splitKey(key), template = useMemo(() => settingsOf(el), [el])
  const rename = (name: string, to: string | null) =>
    void attempt(() => {
      const r = renameEl(ws.pack!, el, name, to)
      ws.apply('Rename', r.edits)
      ws.select([el.id.replace(/[^/]*$/, (last) => name + last.slice(el.name.length))])
    })
  return (
    <div className="scroll" style={{ height: '100%' }}>
      {/* with several it would only be the words of the last one */}
      {count < 2 && <FromServer el={el} stage={stage} />}
      <Conditions scene={ws.currentScene} />
      {count < 2 && <Face el={el} change={change} />}
      <div className="section">
        <Part name={tr('In your pack')} about={tr('Place, size and look. Players download them with the pack.')} />
        <div className="title">
          <span className="grow">{count > 1 ? tr('{0} elements', count) : window === el ? tr('Window') : freeButton(el) === el ? tr('Button') : tr(TYPES[el.type] ?? el.type)}</span>
          {target && <Tool tiny icon="code" label={tr('Show code')} onClick={() => ws.show(target.file, target.path)} />}
        </div>
        {(count > 1 || (target && el.parent && !stage.inStack(el))) && (
          <div className="arrange" role="group" aria-label={count > 1 ? tr('Align') : tr('Place in what is around it')}>
            {ARRANGE.filter(([how]) => count > (how.endsWith('spread') ? 2 : how.endsWith('same') ? 1 : 0)).map(([how, icon, label]) => <Tool key={how} icon={icon} label={label} onClick={() => onArrange(how)} />)}
          </div>
        )}
        {count < 2 && target && !target.borrowed && <div className="props">
          <Row name="name" label={tr('Name')} value={el.name}>
            <Text label={tr('Name')} mono value={el.name} check={(v) => /^[\w$-]+$/.test(v)} onChange={(v) => rename(v, base)} />
          </Row>
        </div>}
        <details className="names"><summary className="muted small">{tr('Type')}</summary><div className="props">
          <Row name="base" label={tr('Based on')} value={base ?? ''}>
            <Text label={tr('Based on')} mono placeholder={tr('nothing')} value={base ?? ''} onChange={(v) => rename(el.name, v.trim().replace(/^@/, '') || null)} />
          </Row>
          {!base && (
            <Row name="type" label={tr('Type')}>
              <Choice label={tr('Type')} value={el.type} options={Object.keys(TYPES)} onChange={(v) => change({ type: v }, 'Change type')} />
            </Row>
          )}
        </div></details>
        {el.props.renderer === 'inventory_item_renderer' && isObject(own.property_bag) && (
          <div className="props" style={{ marginTop: 6 }}>
            <Row name="item" label={tr('Item')}>
              <Text label={tr('Item')} mono value={asText(own.property_bag['#item_name']).replace(/^minecraft:/, '')} check={(v) => /^([a-z\d_.-]+:)?[a-z\d_.-]+$/.test(v)} onChange={(v) => change({ property_bag: { ...(own.property_bag as JsonObject), '#item_name': v.includes(':') ? v : `minecraft:${v}` } }, tr('Change {0}', tr('Item')))} />
            </Row>
          </div>
        )}
        {window && <div className="note small" style={{ marginTop: 10 }}><p>{window === el ? tr('Background, bar and close button are the same in all your menus.') : el.type === 'label' ? tr('The words are of this menu. Place and look are the same in all your menus.') : tr('This belongs to the window that all your menus share. A change shows in every one.')}</p><div className="row"><Button icon="colors-swatch" onClick={() => document.dispatchEvent(new Event('sponge:theme'))}>{tr('Menu theme')}</Button></div></div>}
        {!target && <p className="note small" style={{ marginTop: 10 }}>{tr('Made by the game, cannot be changed here.')}</p>}
        {target?.borrowed && <p className="note small" style={{ marginTop: 10 }}>{tr('From the game. Your changes go into {0}.', target.file)}{/(server_form|popup_dialog)\.json$/.test(target.file) && ` ${tr('They count for every form without a design.')}`}</p>}
        {!el.where && el.chain.length > 0 && !target?.borrowed && <p className="note small" style={{ marginTop: 10 }}>{tr('Repeated by the game. Changes show on every copy.')}</p>}
        {el.parent?.type === 'stack_panel' && el.parent.props.use_child_anchors !== true && <p className="muted small" style={{ marginTop: 8 }}>{tr('Placed by the stack. Drag to sort.')}</p>}
        {box && (
          <p className="muted small num" style={{ marginTop: 8 }}>
            {tr('At {0}, {1}, size {2} x {3}, layer {4}', round(box.x), round(box.y), round(box.w), round(box.h), box.layer)}
          </p>
        )}
      </div>

      <Spacing el={el} />
      <Contents el={el} />

      {([[tr('Settings of {0}', base ?? tr('the template')), template.filter((v) => !isWired(v, own[v] ?? el.scope.get(v))), true], [tr('Connections'), template.filter((v) => isWired(v, own[v] ?? el.scope.get(v))), false]] as const).map(([title, some, open]) => some.length > 0 && (
        <details key={title} className="section" open={open && !target?.borrowed}>
          <summary>{title}</summary>
          {!open && <p className="muted small">{tr('Where the words come from and what a press reports. Leave them as they are, or the element stays empty.')}</p>}
          <div className="props">
            {some.map((v) => (
              <PropRow key={v} name={v} label={v.slice(1).replaceAll('_', ' ')} own={own[v]} value={el.scope.get(v)} from={null} onChange={(x) => change({ [v]: x }, 'Change setting')}>
                <Free name={v} value={(own[v] ?? el.scope.get(v)) as Json} onChange={(x) => change({ [v]: x }, 'Change setting')} />
              </PropRow>
            ))}
          </div>
        </details>
      ))}

      {GROUPS.map((g) => {
        const some = propertiesFor(el.type).filter((p) => p.group === g && names.has(p.name))
        return some.length ? (
          <details key={g} className="section" open={g !== 'Input' && g !== 'Advanced'}>
            <summary>{tr(g)}</summary>
            <div className="props">
              {some.map((p) => {
                // a text that is a variable is the one that its button gives it
                const raw = own[p.name], v = p.name === 'text' && typeof raw === 'string' && raw.startsWith('$') ? el.props.text : raw ?? el.props[p.name], set = (x: Json | undefined, join = false) => change({ [p.name]: x }, tr('Change {0}', nameOf(p.name)), join)
                return (
                  <PropRow key={p.name} name={p.name} label={nameOf(p.name)} help={`${p.name}: ${tr(p.help)}`} own={own[p.name]} value={v} from={own[p.name] === undefined ? sourceOf(el, p.name)?.id ?? null : null} onChange={set} tall={p.editor.kind === 'json' || p.editor.kind === 'anchor' || p.editor.kind === 'text'}>
                    <Field p={p} v={v} el={el} set={set} />
                  </PropRow>
                )
              })}
            </div>
          </details>
        ) : null
      })}

      <Bindings el={el} own={own} change={change} />
      <Animations el={el} stage={stage} />

      <div className="section">
        <Pop width={290} button={(b) => <Button icon="plus" {...b}>{tr('Add property')}</Button>}>
          {(close) => (
            <Picker
              placeholder={tr('Find property')}
              options={propertiesFor(el.type).filter((p) => !names.has(p.name) && p.name !== 'bindings').map((p) => ({ id: p.name, label: nameOf(p.name), note: tr(p.help) }))}
              empty={(typed) => <Button onClick={() => (close(), change({ [typed.trim()]: '' }, tr('Add property')))}>{tr('Add “{0}” anyway', typed)}</Button>}
              onPick={(id) => {
                close()
                change({ [id]: startValue(propertyOf.get(id)!, el) }, tr('Add property'))
              }}
            />
          )}
        </Pop>
      </div>
    </div>
  )
}

/** The name of a property or of one of its values for people. In English these are the words of the file. */
const nameOf = (name: string): string => tr(name).replaceAll('_', ' ')
const round = (n: number) => Math.round(n * 10) / 10

function ownBody(file: string, path: readonly (string | number)[]): JsonObject | null {
  let v: Json | undefined = ws.pack!.json(file)
  for (const s of path) v = Array.isArray(v) ? v[s as number] : isObject(v) ? v[s] : undefined
  return isObject(v) ? v : null
}

/** Variables that the elements it is based on offer for changing. */
function settingsOf(el: El): string[] {
  const set = new Set<string>(), own = el.where ? el.chain.at(-1) : undefined
  for (const p of el.chain) for (const k in p.body) if (k.startsWith('$')) if (k.endsWith('|default') || p === own) set.add(k.replace(/\|default$/, ''))
  // those three have fields of their own, see Spacing
  if (isAuto(el)) for (const k of ['$gap', '$padding', '$align']) set.delete(k)
  return [...set].filter((v) => !/tts|focus|_binding|sound|precedence/.test(v)).slice(0, 40)
}

function startValue(p: Property, el: El): Json {
  if (p.name === 'min_size' || p.name === 'max_size') return ['default', 'default']
  if (p.standard !== undefined && p.standard !== '') return typeof p.standard === 'boolean' ? !p.standard : p.standard
  switch (p.editor.kind) {
    case 'choice':
      return p.editor.of[0]!
    case 'pair':
      return [1, 1]
    case 'number':
      return p.editor.min ?? 0
    case 'slices':
      return 4
    case 'child':
      return el.children[0]?.name ?? ''
    case 'json':
      return p.name === 'factory' ? { name: 'buttons', control_ids: { button: '' } } : p.name === 'property_bag' || p.name === 'control_ids' ? {} : []
    default:
      return ''
  }
}

/** Settings that are no design: names of values that the server fills in, and of what a press reports. */
const isWired = (name: string, value: Json | undefined): boolean => (typeof value === 'string' && value.startsWith('#')) || /button_name|button_id|collection|binding/.test(name)

/** Whether a value would be cut off in the narrow field beside its name. */
const isLong = (v: Json | undefined, name = ''): boolean => (typeof v === 'string' ? v.length > (/texture|sound/.test(name) ? 8 : 14) : Array.isArray(v) && v.length === 2 && v.some((x) => typeof x === 'string' && x.length > 7))

function Row({ label, children, value }: { name: string; label: string; children: ReactNode; value?: string }) {
  return (
    <div className={`prop ${isLong(value) ? 'wide' : ''}`} data-own="true">
      <span className="key">{label}</span>
      {children}
    </div>
  )
}

/** Direction, gap, padding and alignment of a stack of the pack. */
function Spacing({ el }: { el: El }) {
  const { attempt } = useVoice(), stack = el.type === 'stack_panel' ? el : isAuto(el.parent) ? el.parent! : null, t = stack && targetOf(ws.pack!, stack)
  if (!stack || !t || t.borrowed) return null
  const now = autoOf(ownBody(t.file, t.path) ?? undefined), set = (change: Partial<Auto>, join = false) => void attempt(() => ws.apply(tr('Auto layout'), setAuto(ws.pack!, stack, change), join))
  if (!now) return <div className="section"><Button icon="layout" onClick={() => set({})}>{tr('Set gap and padding')}</Button></div>
  const px = (label: string, key: 'gap' | 'padding') => <div className="prop" data-own="true"><span className="key">{label}</span><Text label={label} value={String(now[key])} check={(v) => /^\d{1,3}$/.test(v)} onChange={(v) => set({ [key]: Number(v) }, true)} /></div>
  return (
    <details className="section" open>
      <summary>{tr('Auto layout')}</summary>
      <div className="props">
        <div className="prop" data-own="true"><span className="key">{tr('Direction')}</span><Switcher label={tr('Direction')} value={now.direction} options={[['vertical', tr('Down')], ['horizontal', tr('Across')]]} onChange={(direction) => set({ direction })} /></div>
        <div className="prop wide" data-own="true"><span className="key">{tr('Alignment')}</span><Switcher label={tr('Alignment')} value={now.align} options={now.direction === 'vertical' ? [['start', tr('Left')], ['middle', tr('Middle')], ['end', tr('Right')]] : [['start', tr('Top')], ['middle', tr('Middle')], ['end', tr('Bottom')]]} onChange={(align) => set({ align })} /></div>
        {px(tr('Gap'), 'gap')}
        {px(tr('Padding'), 'padding')}
      </div>
      <p className="muted small">{tr('Drag an element in it to another place, and the others make room.')}</p>
    </details>
  )
}

const FACES = [['tile_face', tr('Icon on top')], ['line_face', tr('Icon on the left')], ['art_face', tr('Full background')], ['plain_face', tr('Text only')]] as const
const CARD_FACES = [['card_face', tr('Icon on top')], ['card_row_face', tr('Icon on the left')], ['card_banner_face', tr('Full background')], ['card_main_face', tr('Main button')], ['card_tab_face', tr('Tab')], ['card_point_face', tr('Icon only')]] as const
/** How a button of a free menu shows its picture and text. */
function Face({ el, change }: { el: El; change: Change }) {
  if (freeButton(el) !== el) return null
  const [, look = '', now = ''] = /^(.*\.(?:mc_)?)(\w+)$/.exec(String(el.scope.get('$face') ?? '')) ?? []
  return <div className="section"><div className="label"><span>{tr('Button layout')}</span><Choice label={tr('Button layout')} value={now} options={now.startsWith('card_') ? CARD_FACES : FACES} onChange={(v) => change({ $face: look + v }, tr('Button layout'))} /></div></div>
}

/** The panel has two halves, because one is sent by a server every time and the other is kept in the pack. */
const Part = ({ name, about }: { name: string; about: string }) => <div className="part"><h3>{name}</h3><p className="muted small">{about}</p></div>
const SENT = tr('Words and pictures. Your server sends them, so they can change at any time. These are examples.')

/** How far a quest is, which is hidden in front of the text of its button. */
function barOf(stage: Stage, el: El): ReactNode {
  const s = ws.currentScene
  if (layoutOf(s.title) !== 'quests') return null
  let index: number | undefined
  for (let at: El | null = el; at && index === undefined; at = at.parent) index = stage.screen?.builder.indexOf(at, 'form_buttons')
  const from = index === undefined ? undefined : expand(s)[index]?.from, value = from === undefined ? undefined : progressOf(s.buttons[from]!.text)
  if (from === undefined || value === undefined) return null
  return <div className="label"><span>{tr('Progress')}</span><div className="row small nowrap"><input type="range" className="grow" min={0} max={100} aria-label={tr('Progress')} value={value} onChange={(e) => ws.changeScene((x) => ({ ...x, buttons: x.buttons.map((b, i) => (i === from ? { ...b, text: withProgress(b.text, Number(e.target.value)) } : b)) }), 'soon')} /><span className="muted num" style={{ width: 26 }}>{value}</span></div></div>
}

/** What the server fills in, right where it is seen. It changes the example, because the pack does not hold these words. */
function FromServer({ el, stage }: { el: El; stage: Stage }) {
  const slot = ws.currentScene.kind === 'chest' ? stage.screen?.builder.indexOf(el, 'container_items') : undefined
  if (slot !== undefined) return <div className="section sent"><Part name={tr('From your server')} about={SENT} /><Slots key={slot} scene={ws.currentScene} start={slot} /></div>
  return <Sentences el={el} stage={stage} />
}
function Sentences({ el, stage }: { el: El; stage: Stage }) {
  const { scenes, scene } = ws, { root, width, height, sample } = stage.view
  // the element stays the same while its text is typed, and so do the fields
  const found = useMemo(() => sentTo(el, scenes[scene]!, scenes, ws.pack!, ws.library, { root, width, height, vars: sample.vars }), [ws.version, el, scenes, scene])
  const bar = barOf(stage, el)
  if (!found.length) return bar && <div className="section sent"><Part name={tr('From your server')} about={SENT} />{bar}</div>
  // everything of one button
  const of = new Set(found.map((f) => f.button)), one = of.size === 1 && found[0]!.button !== undefined && !scenes[scene]!.buttons[found[0]!.button]!.kind ? found[0]!.button : undefined
  const put = (f: Sent, v: string, more = false) => ws.changeScene((s) => f.put(s, v), more)
  /** A button with only a text has no place for a picture, so it gets one: beside the text in a wide button, above it in others. */
  const pictureOn = (n: number, picture: string): void => ws.pack!.together(tr('Choose picture'), () => {
    ws.changeScene((s) => ({ ...s, buttons: s.buttons.map((x, i) => (i === n ? { ...x, picture } : x)) }))
    const b = freeButton(el), face = b && String(b.scope.get('$face') ?? ''), box = b && stage.boxOf(b)
    if (!picture || !box || !face?.endsWith('plain_face')) return
    const edits = new Map<string, string>()
    setProps(ws.pack!, ws.library, b, { $face: face.replace('plain_face', box.w > box.h * 2 || box.h < 40 ? 'line_face' : 'tile_face') }, edits)
    ws.apply(tr('Button layout'), edits)
  })
  const field = (f: Sent): ReactNode => (
        <div key={f.id} className="label">
          <span>{f.label}</span>
          {f.kind === 'text' ? <RichText area stays={f.button !== undefined} label={tr('Example: {0}', f.label)} value={f.value} onChange={(v, more) => put(f, v, more)} /> : <TexturePicker value={f.value} onChange={(v) => (f.button === undefined ? put(f, v) : pictureOn(f.button, v))} />}
          {f === found.find((x) => x.kind === 'text') && <ShowCodes />}
          {f.kind === 'text' && <Values texts={[f.value]} own={f.button === undefined ? [] : fieldsOf(scenes[scene]!.buttons[f.button]!, scenes[scene]!)} {...(found.length < 4 ? { onAdd: (sign: string) => put(f, `${f.value} ${sign}`) } : {})} />}
        </div>
  )
  // of many buttons only the names, because nobody finds the right one among forty fields
  const many = of.size > 1 && [...of].filter((n) => n !== undefined).length > 1, alone = found.filter((f) => (many ? f.button === undefined : one === undefined || !f.id.startsWith('card')))
  return (
    <div className="section sent">
      <Part name={tr('From your server')} about={SENT} />
      {alone.map(field)}
      {many && [...of].map((n) => n !== undefined && <OneButton key={n} name={scenes[scene]!.buttons[n]!.text} picture={scenes[scene]!.buttons[n]!.picture}>{() => found.filter((f) => f.button === n).map(field)}</OneButton>)}
      {bar}
      {one !== undefined && scenes[scene]!.kind === 'form' && !found.some((f) => f.kind === 'picture') && <div className="label"><span>{tr('Picture')}</span><TexturePicker value={scenes[scene]!.buttons[one]!.picture} onChange={(picture) => pictureOn(one, picture)} /></div>}
      {one !== undefined && scenes[scene]!.buttons[one]!.card && <CardFields of={tr('button {0}', one)} name={scenes[scene]!.buttons[one]!.text} card={scenes[scene]!.buttons[one]!.card!} set={(card, more) => ws.changeScene((s) => ({ ...s, buttons: s.buttons.map((x, n) => (n === one ? { ...x, card } : x)) }), more)} />}
      {one !== undefined && <><div className="label"><span>{tr('On press')}</span><Opens scene={scenes[scene]!} index={one} label={tr('On press')} /></div>{scenes[scene]!.kind !== 'confirm' && <Rules scene={scenes[scene]!} index={one} />}</>}
    </div>
  )
}

/** A button among others: its picture and first line, and all of it when it is opened. */
function OneButton({ name, picture, children }: { name: string; picture: string; children: () => ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="one" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{picture && <Thumb name={picture} size={18} />}<span className="cut">{withoutProgress(name).replace(/§./g, '').split('\n')[0]!.trim() || tr('Button')}</span></summary>
      {open && children()}
    </details>
  )
}

const LOOKS: Record<string, string> = { default: tr('Normal'), hover: tr('Hovered'), pressed: tr('Pressed') }
/** Three fields that are all called "texture" say nothing, so each has the name of its look or element. */
function partName(g: Inside, all: readonly Inside[]): string {
  if (all.filter((x) => x.kind === g.kind).length < 2) return nameOf(g.kind)
  const { el } = g.places[0]!
  for (let at: El | null = el; at && at.type !== 'button'; at = at.parent) if (LOOKS[at.name] && at.parent?.type === 'button') return LOOKS[at.name]!
  return el.name.replaceAll('_', ' ')
}

/** Texts and pictures of everything in the element, so that nobody has to look for them in the tree. */
function Contents({ el }: { el: El }) {
  const { attempt } = useVoice(), found = useMemo(() => insideOf(ws.pack!, el), [ws.version, el]), tabs = useMemo(() => tabsOf(ws.pack!, el), [ws.version, el])
  if (!found.length && !tabs) return null
  const set = (g: Inside, v: string | number, join = false) => v !== '' && void attempt(() => ws.apply(tr('Change {0}', nameOf(g.kind)), setInside(ws.pack!, ws.library, g, v), join))
  return (
    <details className="section" open>
      <summary>{tr('Contents')}</summary>
      <div className="props">
        {found.map((g, i) => (
          <div key={`${g.kind}${i}`} className={`prop ${isLong(g.value, g.kind) ? 'wide' : ''}`} data-own="true">
            <span className="key">{typeof g.value === 'number' ? tr('Fill level') : partName(g, found)}</span>
            {typeof g.value === 'number' ? <input type="range" aria-label={tr('Fill level')} title={`${Math.round((1 - g.value) * 100)} %`} min={0} max={1} step={0.01} value={1 - g.value} onChange={(e) => set(g, Math.round((1 - Number(e.target.value)) * 100) / 100, true)} />
              : g.kind === 'text' ? <Text label={tr('Text: {0}', g.value)} value={g.value} onChange={(v) => set(g, v)} /> : <TexturePicker value={g.value} onChange={(v) => set(g, v)} />}
          </div>
        ))}
      </div>
      {tabs && <Button icon="plus" style={{ marginTop: 8 }} onClick={() => void attempt(() => addTab(ws.pack!, ws.library, tabs, tr('Tab {0}', tabs.tabs.length + 1)))}>{tr('Add a tab')}</Button>}
    </details>
  )
}

function PropRow({ name, label, help, own, value, from, onChange, children, tall }: { name: string; label: string; help?: string; own: Json | undefined; value: Json | undefined; from: string | null; onChange: (v: Json | undefined) => void; children: ReactNode; tall?: boolean }) {
  return (
    <div className={`prop ${isLong(value, name) ? 'wide' : tall ? 'tall' : ''}`} data-own={own !== undefined}>
      <span className="key" title={[help, own === undefined && from ? tr('Comes from {0}', from) : own === undefined && value === undefined ? tr('The game’s standard') : ''].filter(Boolean).join('\n')}>
        {label}
      </span>
      {children}
      {own !== undefined ? <Tool tiny icon="undo" label={tr('Take {0} away', label)} onClick={() => onChange(undefined)} /> : <span />}
    </div>
  )
}

const asText = (v: Json | undefined): string => (typeof v === 'string' ? v : v === undefined ? '' : JSON.stringify(v))
/** Numbers become numbers, everything else stays text. */
const fromText = (t: string): Json => (/^\s*-?\d+(\.\d+)?\s*$/.test(t) ? Number(t) : t)

function Field({ p, v, el, set }: { p: Property; v: Json | undefined; el: El; set: (v: Json | undefined, join?: boolean) => void }) {
  const e = p.editor, now = v ?? p.standard, label = tr(p.name)
  if (typeof now === 'string' && (now.startsWith('$') || now.startsWith('(') || now.startsWith('@')) && e.kind !== 'text') return <Text label={label} mono value={now} check={readable} onChange={(t) => set(fromText(t))} />
  switch (e.kind) {
    case 'flag':
      return typeof now === 'string' ? <Text label={label} mono value={now} onChange={(t) => set(t === 'true' ? true : t === 'false' ? false : t)} /> : <input type="checkbox" className="check" aria-label={label} checked={now === true} onChange={(x) => set(x.target.checked)} />
    case 'number':
      return (
        <div className="row">
          {e.max === 1 && <input type="range" aria-label={label} min={e.min} max={e.max} step={e.step} value={Number(now ?? 0)} onChange={(x) => set(Number(x.target.value), true)} />}
          <div style={{ width: e.max === 1 ? 58 : '100%', flex: 'none' }}>
            <Text label={label} value={asText(now)} check={(t) => t.trim() !== '' && (!Number.isNaN(Number(t)) || t.startsWith('$') || t.startsWith('('))} onChange={(t) => set(fromText(t))} />
          </div>
        </div>
      )
    case 'choice':
      return <Choice label={label} value={asText(now)} options={[...(now === undefined ? [['', tr('not set')] as const] : []), ...(e.of.includes(asText(now)) || now === undefined ? [] : [asText(now)]), ...e.of.map((v) => [v, nameOf(v)] as const)]} onChange={(t) => set(t === 'true' ? true : t || undefined)} />
    case 'size':
    case 'offset':
      return <Pair label={label} v={now} names={e.kind === 'size' ? [tr('Width'), tr('Height')] : [tr('Right'), tr('Down')]} set={set} check={(t) => t.includes('$') || t.startsWith('(') || (parseLength(fromText(t)) !== null && !parseLength(fromText(t))!.loose)} />
    case 'pair':
      return <Pair label={label} v={now} names={[tr('First'), tr('Second')]} set={set} check={(t) => !Number.isNaN(Number(t)) || t.startsWith('$')} />
    case 'anchor':
      return (
        <div className="anchor" role="group" aria-label={label}>
          {ANCHORS.map((a) => (
            <button key={a} type="button" title={nameOf(a)} aria-label={nameOf(a)} aria-pressed={now === a} onClick={() => set(a)} />
          ))}
        </div>
      )
    case 'color':
      return <Color v={now} set={set} label={label} />
    case 'texture':
      return <TexturePicker value={asText(now)} bound={el.bag.get('#texture')} onChange={set} />
    case 'child':
      return <Choice label={label} value={asText(now)} options={[['', 'none'], ...new Set([...(now ? [asText(now)] : []), ...el.children.map((c) => c.name)])]} onChange={(t) => set(t)} />
    case 'text':
      if (p.name === 'sound_name') return <SoundField value={asText(now)} onChange={(t) => set(t || undefined)} />
      return p.name === 'text' ? <Words v={asText(now)} shown={theStage.now?.boxOf(el)?.text} set={set} /> : <Text label={label} mono value={asText(now)} onChange={(t) => set(t)} />
    case 'slices':
      return <Text label={label} value={asText(now)} check={(t) => t === '' || isSlices(t)} onChange={(t) => set(t === '' ? undefined : (JSON.parse(t) as Json))} placeholder={tr('4 or [4,4,4,6]')} />
    default:
      return <Free name={label} value={now} onChange={set} />
  }
}

const isSlices = (t: string): boolean => {
  try {
    const v = JSON.parse(t) as Json
    return typeof v === 'number' || (Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === 'number'))
  } catch {
    return false
  }
}
const readable = (t: string): boolean => {
  if (!t.trim().startsWith('(')) return true
  try {
    parseExpr(t.replace(/\$[\w.]+/g, '1'))
    return true
  } catch {
    return false
  }
}

function Pair({ v, names, set, label, check }: { v: Json | undefined; names: [string, string]; set: (v: Json) => void; label: string; check: (t: string) => boolean }) {
  const a = Array.isArray(v) ? v : [undefined, undefined]
  if (v !== undefined && !Array.isArray(v)) return <Text label={label} mono value={asText(v)} onChange={(t) => set(fromText(t))} />
  return (
    <div className="pair">
      {[0, 1].map((i) => (
        <Text
          key={i}
          label={`${label} ${names[i]}`}
          value={asText(a[i])}
          check={check}
          onChange={(t) => {
            const next: Json[] = [a[0] ?? 'default', a[1] ?? 'default']
            next[i] = fromText(t.trim())
            set(next)
          }}
        />
      ))}
    </div>
  )
}

const hex = (c: Json | undefined): string => (Array.isArray(c) ? '#' + c.slice(0, 3).map((n) => Math.round(Math.max(0, Math.min(1, Number(n) || 0)) * 255).toString(16).padStart(2, '0')).join('') : c === 'black' ? '#000000' : '#ffffff')

function Color({ v, set, label }: { v: Json | undefined; set: (v: Json, join?: boolean) => void; label: string }) {
  const solid = Array.isArray(v) && typeof v[3] === 'number' ? v[3] : null, rgb = (h: string) => [1, 3, 5].map((i) => Math.round((parseInt(h.slice(i, i + 2), 16) / 255) * 1000) / 1000)
  const parts = (h: string) => (solid === null ? rgb(h) : [...rgb(h), solid])
  return (
    <div className="row" style={{ gap: 6 }}>
      <input type="color" aria-label={label} value={hex(v)} onChange={(e) => set(parts(e.target.value), true)} />
      <Text label={tr('{0} as hex', label)} mono value={Array.isArray(v) ? hex(v) : asText(v)} check={(t) => /^#?[0-9a-f]{6}$/i.test(t) || /^[a-z$@][\w.]*$/i.test(t)} onChange={(t) => set(/^#?[0-9a-f]{6}$/i.test(t) ? parts(t.startsWith('#') ? t : `#${t}`) : t)} />
      {solid !== null && Array.isArray(v) && <input type="range" aria-label={tr('How solid {0} is', label)} title={`${Math.round(solid * 100)} %`} style={{ width: 54 }} min={0} max={1} step={0.05} value={solid} onChange={(e) => set([...v.slice(0, 3), Number(e.target.value)], true)} />}
    </div>
  )
}

function Words({ v, shown, set }: { v: string; shown: string | undefined; set: (v: string, join?: boolean) => void }) {
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      {/^#\w+$/.test(v) ? <><span className="small" title={v}>{tr('Your server sends this')}</span><Button onClick={() => set(shown || tr('Text'))}>{tr('Write my own')}</Button></>
        : <RichText label={tr('Text')} area value={v} onChange={set} />}
      <div className="row" style={{ gap: '2px 8px', flexWrap: 'wrap' }}>
        <Pop width={300} button={(b) => <Button plain {...b}><Icon name="server" size={12} />{tr('From your server')}</Button>}>
          {(close) => <Picker placeholder={tr('Find value')} options={Object.entries(BINDINGS).map(([id, note]) => ({ id, note: tr(note) }))} onPick={(id) => (close(), set(id))} />}
        </Pop>
      </div>
    </div>
  )
}

/** Any value as JSON, for everything that has no field of its own. */
function Free({ name, value, onChange }: { name: string; value?: Json | undefined; onChange: (v: Json | undefined) => void }) {
  if (typeof value === 'boolean') return <input type="checkbox" className="check" aria-label={name} checked={value} onChange={(e) => onChange(e.target.checked)} />
  if (/color|tint|normal|over|down/.test(name) && Array.isArray(value) && value.length >= 3 && value.every((n) => typeof n === 'number' && n <= 1)) return <Color label={name} v={value} set={onChange} />
  const simple = typeof value !== 'object' || value === null, text = simple ? asText(value ?? undefined) : JSON.stringify(value, null, JSON.stringify(value).length > 40 ? 1 : 0)
  return (
    <Text
      label={name}
      mono
      area={!simple && text.includes('\n')}
      value={text}
      check={(t) => simple || (!parse(t).problems.length && parse(t).value !== undefined)}
      onChange={(t) => onChange(t.trim() === '' ? undefined : /^\s*[[{]/.test(t) ? parse(t).value : t === 'true' ? true : t === 'false' ? false : fromText(t))}
    />
  )
}

// ---- bindings ----

const KINDS = [['global', tr('Server or game')], ['collection', tr('Entry of a list')], ['view', tr('Another element')], ['collection_details', tr('Which entry this is')]] as const

function Bindings({ el, own, change }: { el: El; own: JsonObject; change: Change }) {
  const list = (Array.isArray(own.bindings) ? own.bindings : Array.isArray(el.props.bindings) ? el.props.bindings : []).filter(isObject), mine = own.bindings !== undefined
  const put = (i: number, b: JsonObject | null) => change({ bindings: b ? list.map((x, n) => (n === i ? b : x)) : list.filter((_, n) => n !== i) }, 'Change binding')
  const add = (b: JsonObject) => change({ bindings: [...list, b] }, tr('Add binding'))
  return (
    <details className="section" open={list.length > 0}>
      <summary>
        <span className="grow">{tr('Values from outside')}</span>
        {list.length > 0 && <span className="muted small num">{list.length}</span>}
      </summary>
      <div className="stack" style={{ gap: 10 }}>
        {!mine && list.length > 0 && <p className="muted small">{tr('Inherited. Copied here when you change them.')}</p>}
        {list.map((b, i) => {
          const kind = typeof b.binding_type === 'string' ? b.binding_type : 'global', set = (k: string, v: string) => put(i, without({ ...b, [k]: v }, k, v))
          return (
            <div key={i} className="props" style={{ paddingInlineStart: 8, borderInlineStart: '1px solid var(--line)' }}>
              <div className="row">
                <Choice label={tr('Where the value comes from')} value={kind as 'global'} options={KINDS.some(([k]) => k === kind) ? KINDS : [...KINDS, [kind, kind]]} onChange={(v) => put(i, v === 'global' ? without(b, 'binding_type', '') : { ...b, binding_type: v })} />
                <Tool tiny icon="trash" label={tr('Remove binding')} onClick={() => put(i, null)} />
              </div>
              {kind === 'view' ? (
                <>
                  <Named label={tr('Element')}>
                    <Text label={tr('Element')} mono placeholder={tr('this one')} value={asText(b.source_control_name)} onChange={(v) => set('source_control_name', v)} />
                  </Named>
                  <Named label={tr('Its value')}>
                    <Text label={tr('Value')} mono value={asText(b.source_property_name)} check={readable} onChange={(v) => set('source_property_name', v)} />
                  </Named>
                  <Named label={tr('Goes to')}>
                    <Text label={tr('Goes to')} mono value={asText(b.target_property_name)} onChange={(v) => set('target_property_name', v)} />
                  </Named>
                </>
              ) : (
                <>
                  {kind !== 'global' && (
                    <Named label={tr('List')}>
                      <Text label={tr('List')} mono placeholder="form_buttons" value={asText(b.binding_collection_name)} onChange={(v) => set('binding_collection_name', v)} />
                    </Named>
                  )}
                  {kind !== 'collection_details' && (
                    <>
                      <Named label={tr('Value')}>
                        <Text label={tr('Value')} mono placeholder="#title_text" value={asText(b.binding_name)} check={readable} onChange={(v) => set('binding_name', v)} />
                      </Named>
                      <Named label={tr('Goes to')}>
                        <Text label={tr('Goes to')} mono placeholder={tr('same name')} value={asText(b.binding_name_override)} onChange={(v) => set('binding_name_override', v)} />
                      </Named>
                    </>
                  )}
                </>
              )}
              <p className="muted small mono cut">= {String(el.bag.get(String(b.target_property_name ?? b.binding_name_override ?? b.binding_name)) ?? tr('nothing'))}</p>
            </div>
          )
        })}
        <div className="row" style={{ flexWrap: 'wrap', gap: 4 }}>
          <Button icon="plus" onClick={() => add({ binding_name: '#title_text' })}>{tr('Value')}</Button>
          <Pop button={(b) => <Button plain {...b}>{tr('Ready-made')}</Button>} width={310}>
            {(close) => (
              <Picker
                placeholder={tr('What should happen?')}
                options={BINDING_RECIPES.map((r) => ({ id: r.name, note: r.note }))}
                onPick={(id) => {
                  close()
                  change({ bindings: [...list, ...BINDING_RECIPES.find((r) => r.name === id)!.bindings] }, tr('Add binding'))
                }}
              />
            )}
          </Pop>
        </div>
      </div>
    </details>
  )
}

function Named({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '64px minmax(0,1fr)', alignItems: 'center', gap: 6 }}>
      <span className="muted small">{label}</span>
      {children}
    </div>
  )
}
const without = (b: JsonObject, k: string, v: string): JsonObject => (v ? b : (Object.fromEntries(Object.entries(b).filter(([n]) => n !== k)) as JsonObject))

