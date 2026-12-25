import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { nodeAt, parse, set, type Json, type JsonObject } from '../../core/json.ts'
import type { El } from '../../core/ui/build.ts'
import type { Step } from '../../core/ui/animate.ts'
import { ANIMATIONS, EASINGS } from '../../core/ui/data/schema.ts'
import { SPACE } from '../../core/ui/auto.ts'
import { addPixels, freeName, ownValue, setProps, targetOf, type Edits } from '../../core/ui/edit.ts'
import { wrapThem } from '../../core/ui/wrap.ts'
import { Button, Choice, MenuList, Pop, Text, Tool, useVoice } from '../kit.tsx'
import { ws } from '../workspace.ts'
import type { Stage } from './stage.ts'

interface Recipe {
  name: string
  note: string
  prop: 'alpha' | 'offset' | 'size' | 'color' | 'clip_ratio'
  /** The animations, one after the other. {@link now} is the value of the element at rest, {@link nth} its place among several. */
  make: (now: Json, nth: number) => { body: JsonObject; again?: boolean }[]
  /** Colors and bars only change on pictures, the game ignores them elsewhere. */
  picture?: true
  /** What the element needs besides. */
  more?: JsonObject
  /** For everything in the element, one after the other. */
  each?: true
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
  // swings by itself, so it needs only one step
  { name: tr('Shake'), note: tr('Once, when the menu opens'), prop: 'offset', make: (now) => [{ body: { anim_type: 'offset', from: [addPixels(pair(now)[0], -4), pair(now)[1]], to: pair(now), duration: 0.7, easing: 'out_elastic' } }] },
  { name: tr('Change colors'), note: tr('Goes through four colors, never ends'), prop: 'color', picture: true, make: () => {
    const all = [[1, 0.35, 0.35], [1, 0.85, 0.3], [0.35, 0.9, 0.5], [0.4, 0.7, 1]]
    return all.map((from, i): { body: JsonObject; again?: boolean } => ({ body: { anim_type: 'color', from, to: all[(i + 1) % all.length]!, duration: 1.2, easing: 'linear' }, ...(i === all.length - 1 ? { again: true } : {}) }))
  } },
  { name: tr('Fill up'), note: tr('Like a bar, from the left'), prop: 'clip_ratio', picture: true, more: { clip_direction: 'left', clip_pixelperfect: false, keep_ratio: false }, make: (now) => [{ body: { anim_type: 'clip', from: 1, to: now, duration: 1, easing: 'out_cubic' } }] },
  // it holds each one with an animation, not with "wait": the game would show it at once and then take it away again
  { name: tr('One after the other'), note: tr('Everything in it fades in, from the first to the last'), prop: 'alpha', each: true, make: (now, nth) => [...(nth ? [{ body: { anim_type: 'alpha', from: 0, to: 0, duration: Math.round(nth * 8) / 100 } }] : []) as { body: JsonObject }[], { body: { anim_type: 'alpha', from: 0, to: now, duration: 0.25, easing: 'out_quad' } }] },
]
const REST: Record<Recipe['prop'], Json> = { alpha: 1, offset: [0, 0], size: ['100%', '100%'], color: [1, 1, 1], clip_ratio: 0 }

export function Animations({ el, stage }: { el: El; stage: Stage }) {
  const { attempt } = useVoice(), target = targetOf(ws.pack!, el)

  const add = (r: Recipe) => attempt(() => {
    if (!target || target.borrowed) throw new Error(tr('Only for elements of your pack'))
    const all = r.each ? el.children.filter((c) => { const t = targetOf(ws.pack!, c); return t && !t.borrowed && t.file === target.file && !SPACE.test(c.name) }) : [el]
    if (!all.length) throw new Error(tr('There is nothing of your pack in it'))
    const ns = ws.library.namespaces.get(target.file)!, used = new Set(Object.keys((ws.pack!.json(target.file) ?? {}) as JsonObject).map((k) => k.split('@')[0]!)), edits: Edits = new Map(), bodies: [string, JsonObject][] = []
    all.forEach((e, nth) => {
      const own = e.props[r.prop], now = (r.prop === 'alpha' || r.prop === 'clip_ratio' ? (typeof own === 'number' ? own : REST[r.prop]) : (own ?? REST[r.prop])) as Json
      const steps = r.make(now, nth), names = steps.map((_, i) => {
        const n = freeName(used, `${e.name}_${r.name.split(' ')[0]!.toLowerCase()}${i ? '_next' : ''}`)
        used.add(n)
        return n
      })
      setProps(ws.pack!, ws.library, e, { [r.prop]: `@${ns}.${names[0]!}`, ...(r.prop === 'alpha' && e.children.length ? { propagate_alpha: true } : {}), ...r.more }, edits)
      steps.forEach((s, i) => {
        const next = names[i + 1] ?? (s.again ? names[0] : undefined)
        bodies.push([names[i]!, next ? { ...s.body, next: `@${ns}.${next}` } : s.body])
      })
    })
    let text = edits.get(target.file)!
    for (const [name, body] of bodies) text = set(text, [name], body)
    ws.apply('Add animation', edits.set(target.file, text))
    setTimeout(() => stage.playAnimations(), 120)
  })
  const reveal = () => attempt(() => {
    const r = wrapThem(ws.pack!, ws.library, [el], stage.boxOf, 'reveal')
    ws.apply('Add animation', r.edits)
    ws.select([r.id])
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
          {(close) => <MenuList close={close} items={[...RECIPES.filter((r) => (r.each ? el.children.length > 1 : !el.motions.some((m) => m.prop === r.prop)) && (!r.picture || el.type === 'image')).map((r) => ({ label: `${r.name}: ${r.note.toLowerCase()}`, icon: 'sparkles', run: () => void add(r) })), { label: `${tr('Open to the right')}: ${tr('Uncovers it from the left').toLowerCase()}`, icon: 'sparkles', run: () => void reveal() }]} />}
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
