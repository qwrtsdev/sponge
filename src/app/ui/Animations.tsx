import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { nodeAt, parse, set, type Json, type JsonObject } from '../../core/json.ts'
import type { El } from '../../core/ui/build.ts'
import type { Step } from '../../core/ui/animate.ts'
import { ANIMATIONS, EASINGS } from '../../core/ui/data/schema.ts'
import { addPixels, freeName, ownValue, setProps, targetOf } from '../../core/ui/edit.ts'
import { Button, Choice, MenuList, Pop, Text, Tool, useVoice } from '../kit.tsx'
import { ws } from '../workspace.ts'
import type { Stage } from './stage.ts'

interface Recipe {
  name: string
  note: string
  prop: 'alpha' | 'offset' | 'size'
  /** The animations, one after the other. {@link now} is the value of the element at rest. */
  make: (now: Json) => { body: JsonObject; again?: boolean }[]
}
const pair = (v: Json): [Json, Json] => (Array.isArray(v) ? [v[0] ?? 0, v[1] ?? 0] : [0, 0])
const slide = (dx: number, dy: number) => (now: Json) => {
  const [x, y] = pair(now)
  return [{ body: { anim_type: 'offset', from: [addPixels(x, dx), addPixels(y, dy)], to: [x, y], duration: 0.25, easing: 'out_cubic' } }]
}
const RECIPES: Recipe[] = [
  { name: tr('Fade in'), note: tr('When the menu opens'), prop: 'alpha', make: (now) => [{ body: { anim_type: 'alpha', from: 0, to: now, duration: 0.2, easing: 'out_quad' } }] },
  { name: tr('Slide up'), note: tr('Comes from below'), prop: 'offset', make: slide(0, 12) },
  { name: tr('Slide in from the left'), note: tr('Comes from the side'), prop: 'offset', make: slide(-16, 0) },
  { name: tr('Grow'), note: tr('Opens to its full size'), prop: 'size', make: (now) => [{ body: { anim_type: 'size', from: [0, pair(now)[1]], to: now, duration: 0.25, easing: 'out_cubic' } }] },
  { name: tr('Blink softly'), note: tr('Draws attention, never ends'), prop: 'alpha', make: (now) => [{ body: { anim_type: 'alpha', from: now, to: 0.45, duration: 0.8, easing: 'in_out_sine' } }, { body: { anim_type: 'alpha', from: 0.45, to: now, duration: 0.8, easing: 'in_out_sine' }, again: true }] },
  { name: tr('Float'), note: tr('Moves up and down, never ends'), prop: 'offset', make: (now) => {
    const [x, y] = pair(now), up = addPixels(y, -3)
    return [{ body: { anim_type: 'offset', from: [x, y], to: [x, up], duration: 1, easing: 'in_out_sine' } }, { body: { anim_type: 'offset', from: [x, up], to: [x, y], duration: 1, easing: 'in_out_sine' }, again: true }]
  } },
]

export function Animations({ el, stage }: { el: El; stage: Stage }) {
  const { attempt } = useVoice(), target = targetOf(ws.pack!, el)

  const add = (r: Recipe) => attempt(() => {
    if (!target || target.borrowed) throw new Error(tr('Animations can only be added to elements of your pack'))
    const ns = ws.library.namespaces.get(target.file)!, used = new Set(Object.keys((ws.pack!.json(target.file) ?? {}) as JsonObject).map((k) => k.split('@')[0]!))
    const now = (r.prop === 'alpha' ? (typeof el.props.alpha === 'number' ? el.props.alpha : 1) : (el.props[r.prop] ?? (r.prop === 'size' ? ['100%', '100%'] : [0, 0]))) as Json
    const steps = r.make(now), names = steps.map((_, i) => {
      const n = freeName(used, `${el.name}_${r.name.split(' ')[0]!.toLowerCase()}${i ? '_back' : ''}`)
      used.add(n)
      return n
    })
    let text = setProps(ws.pack!, ws.library, el, { [r.prop]: `@${ns}.${names[0]!}`, ...(r.prop === 'alpha' && el.children.length ? { propagate_alpha: true } : {}) }).get(target.file)!
    steps.forEach((s, i) => {
      const next = names[i + 1] ?? (s.again ? names[0] : undefined)
      text = set(text, [names[i]!], next ? { ...s.body, next: `@${ns}.${next}` } : s.body)
    })
    ws.apply('Add animation', new Map([[target.file, text]]))
    setTimeout(() => stage.playAnimations(), 120)
  })

  const takeAway = (prop: string, rest: Json | undefined, refs: string[]) => attempt(() => {
    const anims = ownValue(ws.pack!, el, 'anims')
    const inList = Array.isArray(anims) && typeof ownValue(ws.pack!, el, prop) !== 'string'
    // the element stays as it looked at rest
    ws.apply('Remove animation', setProps(ws.pack!, ws.library, el, inList ? { anims: anims.length > 1 ? anims.filter((a) => !refs.includes(String(a).replace(/^@/, ''))) : undefined } : { [prop]: rest === 1 && prop === 'alpha' ? undefined : rest }))
  })

  return (
    <details className="section" open={el.motions.length > 0}>
      <summary><span className="grow">{tr('Animation')}</span>{el.motions.length > 0 && <Tool tiny icon="play" label={tr('Play')} onClick={(e) => (e.preventDefault(), stage.playAnimations())} />}</summary>
      <div className="stack" style={{ gap: 10 }}>
        {el.motions.map((m) => (
          <div key={m.prop + m.steps[0]!.id} className="props" style={{ paddingInlineStart: 8, borderInlineStart: '1px solid var(--line)' }}>
            <div className="row">
              <strong className="grow small">{tr(m.loop >= 0 ? tr('{0}, again and again') : tr('{0}'), tr(ANIMATIONS[m.steps.find((s) => s.type !== 'wait')?.type ?? 'wait'] ?? m.prop))}</strong>
              <Tool tiny icon="trash" label={tr('Remove animation')} onClick={() => void takeAway(m.prop, el.props[m.prop], [m.steps[0]!.id])} />
            </div>
            {m.steps.map((s, i) => <StepFields key={s.id + i} step={s} stage={stage} />)}
          </div>
        ))}
        <Pop menu button={(b) => <Button icon="plus" {...b} disabled={!target || target.borrowed}>{tr('Add animation')}</Button>}>
          {(close) => <MenuList close={close} items={RECIPES.filter((r) => !el.motions.some((m) => m.prop === r.prop)).map((r) => ({ label: `${r.name}: ${r.note.toLowerCase()}`, icon: 'sparkles', run: () => void add(r) }))} />}
        </Pop>
      </div>
    </details>
  )
}

/** The numbers of one animation. They are written where the animation is, so every element that uses it changes. */
function StepFields({ step, stage }: { step: Step; stage: Stage }) {
  const { attempt } = useVoice(), [open, setOpen] = useState(false), mine = !!nodeAt(parse(ws.pack!.text(step.file) ?? '').root, step.path)
  const put = (k: string, v: Json) => attempt(() => {
    if (!mine) throw new Error(tr('This animation belongs to the game'))
    ws.apply('Change animation', new Map([[step.file, set(ws.pack!.text(step.file)!, [...step.path, k], v)]]))
    setTimeout(() => stage.playAnimations(), 120)
  })
  const show = (v: Json | undefined) => (typeof v === 'string' ? v : JSON.stringify(v ?? '')), read = (t: string): Json => {
    const p = parse(t)
    return p.problems.length || p.value === undefined ? t : p.value
  }
  const row = (label: string, field: React.ReactNode) => <div style={{ display: 'grid', gridTemplateColumns: '64px minmax(0,1fr)', alignItems: 'center', gap: 6 }}><span className="muted small">{label}</span>{field}</div>
  if (step.type.endsWith('flip_book')) return row('Speed', <Text label={tr('Frames per second')} value={show(step.body.fps)} check={(t) => Number(t) > 0} onChange={(t) => void put('fps', Number(t))} />)
  return (
    <>
      {row('Seconds', <Text label={tr('Seconds')} value={show(step.duration)} check={(t) => Number(t) > 0} onChange={(t) => void put('duration', Number(t))} />)}
      {step.type !== 'wait' && row('Course', <Choice label={tr('Course')} value={step.easing} options={EASINGS.map((e) => [e, e.replaceAll('_', ' ')] as const)} onChange={(v) => void put('easing', v)} />)}
      {step.type !== 'wait' && open && row('From', <Text label={tr('From')} mono value={show(step.body.from)} onChange={(t) => void put('from', read(t))} />)}
      {step.type !== 'wait' && open && row('To', <Text label={tr('To')} mono value={show(step.body.to)} onChange={(t) => void put('to', read(t))} />)}
      {step.type !== 'wait' && !open && <button type="button" className="item small muted" style={{ minHeight: 24 }} onClick={() => setOpen(true)}>{tr('Start and end')}</button>}
    </>
  )
}
