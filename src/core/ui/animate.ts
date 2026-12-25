import type { Json, JsonObject, Path } from '../json.ts'
import { isObject, type Library } from './library.ts'
import { parseLength } from './size.ts'

/** One animation as it is written, with its variables filled in. */
export interface Step {
  id: string
  file: string
  path: Path
  type: string
  duration: number
  easing: string
  from: Json | undefined
  to: Json | undefined
  /** Waits for a button or an event, so it does not play by itself. */
  waits: boolean
  body: JsonObject
}

export interface Motion {
  /** The property it drives. */
  prop: string
  steps: Step[]
  /** After the last step it goes on here; -1: it stops. */
  loop: number
  /** What the element says itself, seen while a wait comes first. */
  written?: Json | undefined
}

const DRIVES: Record<string, string> = { alpha: 'alpha', offset: 'offset', size: 'size', color: 'color', uv: 'uv', flip_book: 'uv', aseprite_flip_book: 'uv', clip: 'clip_ratio' }

/** Follows "next" from one animation to the other. Null: there is no such animation. */
export function motionOf(library: Library, reference: string, namespace: string, fill: (v: Json) => Json | undefined): Motion | null {
  const steps: Step[] = []
  let at: string | null = reference.replace(/^@/, ''), loop = -1, prop = ''
  while (at) {
    const def = library.find(at, namespace)
    if (!def) return steps.length ? { prop: prop || 'alpha', steps, loop } : null
    const again = steps.findIndex((s) => s.id === def.id)
    if (again >= 0) {
      loop = again
      break
    }
    const part = def.parts.at(-1)!, body: JsonObject = Object.assign({}, ...def.parts.map((p) => p.body)) as JsonObject, get = (k: string) => (body[k] === undefined ? undefined : fill(body[k]))
    const type = String(get('anim_type') ?? '')
    prop ||= DRIVES[type] ?? ''
    steps.push({ id: def.id, file: part.file, path: part.path, type, duration: Math.max(0.01, Number(get('duration') ?? 1) || 0.01), easing: String(get('easing') ?? 'linear'), from: get('from'), to: get('to'), waits: body.play_event !== undefined, body })
    // an animation that removes its element at the end does not go on
    const next: Json | undefined = body.destroy_at_end === undefined ? get('next') : undefined
    namespace = def.namespace
    at = typeof next === 'string' && next ? next.replace(/^@/, '') : null
    if (type === 'flip_book' && body.looping !== false) break
  }
  return steps.length ? { prop: prop || 'alpha', steps, loop } : null
}

/** What the element looks like when nothing moves: after coming in, before going out. */
export function atRest(m: Motion): Json | undefined {
  const holds = (s: Step): boolean => s.type !== 'wait' && JSON.stringify(s.from) === JSON.stringify(s.to) && !s.type.endsWith('flip_book')
  // one that goes round begins with what it holds. Otherwise holding is only the wait before it comes in
  const first = m.steps.find((s) => s.type !== 'wait' && (m.loop === 0 || !holds(s))) ?? m.steps.find((s) => s.type !== 'wait')
  if (!first) return undefined
  if (first.type.endsWith('flip_book')) return frame(first, 0)
  // what goes round and round is at its place when it begins
  if (m.loop === 0) return first.from
  // what waits first or goes away at the end has nothing to come in with
  return first.waits || m.steps[0]!.type === 'wait' || first.body.destroy_at_end !== undefined ? first.from : first.to
}

export function valueAt(m: Motion, seconds: number): Json | undefined {
  let t = seconds, i = 0, last: Json | undefined
  if (m.steps[0]!.waits) return atRest(m)
  for (let guard = 0; guard < 10_000; guard++) {
    const s = m.steps[i]!
    if (s.type.endsWith('flip_book')) return frame(s, t)
    if (t < s.duration) return s.type === 'wait' ? (last ?? m.written ?? upcoming(m, i)) : mix(s.from, s.to, ease(s.easing, t / s.duration))
    t -= s.duration
    if (s.type !== 'wait') last = s.to
    i++
    if (i >= m.steps.length) {
      if (m.loop < 0) return last
      i = m.loop
    }
    if (m.steps[i]!.waits) return last
  }
  return last
}

/** Waiting at the start already shows the first value of what follows. */
const upcoming = (m: Motion, i: number): Json | undefined => m.steps.slice(i).find((s) => s.type !== 'wait')?.from

/** Longest time until everything has played once, for the slider. */
export const lengthOf = (m: Motion): number => m.steps.reduce((n, s) => n + (s.type.endsWith('flip_book') ? Number(s.body.frame_count ?? 1) / Number(s.body.fps ?? 1) : s.duration), 0)

function frame(s: Step, t: number): Json {
  const count = Math.max(1, Number(s.body.frame_count) || 1), fps = Number(s.body.fps) || 1, step = Number(s.body.frame_step) || 0
  let i = Math.floor(t * fps)
  if (s.body.reversible === true && count > 1) {
    const round = count * 2 - 2
    i %= round
    if (i >= count) i = round - i
  } else i = s.body.looping === false ? Math.min(i, count - 1) : i % count
  const start = Array.isArray(s.body.initial_uv) ? s.body.initial_uv.map(Number) : [0, 0]
  return s.body.orientation === 'vertical' ? [start[0]!, start[1]! + i * step] : [start[0]! + i * step, start[1]!]
}

function mix(a: Json | undefined, b: Json | undefined, k: number): Json | undefined {
  if (a === undefined || b === undefined) return b ?? a
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => mix(v, b[i], k) ?? v)
  const x = parseLength(a), y = parseLength(b)
  if (!x || !y || x.special || y.special) return k < 0.5 ? a : b
  const units = { parent: '%', children: '%c', biggestChild: '%cm', sibling: '%sm', width: '%x', height: '%y' } as const, n = (v: number) => Math.round(v * 1e4) / 1e4
  const parts = Object.entries(units).map(([key, unit]) => [((x[key as 'parent'] * (1 - k) + y[key as 'parent'] * k) * 100), unit] as const).filter(([v]) => v !== 0)
  return [...parts.map(([v, unit]) => `${v < 0 ? '-' : '+'} ${Math.abs(n(v))}${unit}`), `${x.px * (1 - k) + y.px * k < 0 ? '-' : '+'} ${Math.abs(n(x.px * (1 - k) + y.px * k))}px`].join(' ').replace(/^\+ /, '')
}

// ---- easing: the well-known formulas of Robert Penner ----

const POWER: Record<string, number> = { quad: 2, cubic: 3, quart: 4, quint: 5 }
function easeIn(kind: string, t: number): number {
  const p = POWER[kind]
  if (p) return t ** p
  switch (kind) {
    case 'sine':
      return 1 - Math.cos((t * Math.PI) / 2)
    case 'expo':
      return t <= 0 ? 0 : 2 ** (10 * (t - 1))
    case 'circ':
      return 1 - Math.sqrt(1 - t * t)
    case 'back':
      return t * t * (2.70158 * t - 1.70158)
    case 'elastic':
      return t <= 0 || t >= 1 ? t : -(2 ** (10 * (t - 1))) * Math.sin(((t - 1 - 0.075) * 2 * Math.PI) / 0.3)
    case 'bounce':
      return 1 - bounce(1 - t)
    default:
      return t
  }
}
function bounce(t: number): number {
  if (t < 1 / 2.75) return 7.5625 * t * t
  if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75
  if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375
  return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375
}
export function ease(name: string, t: number): number {
  t = Math.max(0, Math.min(1, t))
  if (name === 'spring') return (Math.sin(t * Math.PI * (0.2 + 2.5 * t ** 3)) * (1 - t) ** 2.2 + t) * (1 + 1.2 * (1 - t))
  const m = /^(in_out|in|out)_(\w+)$/.exec(name)
  if (!m) return t
  const kind = m[2]!
  if (m[1] === 'in') return easeIn(kind, t)
  if (m[1] === 'out') return 1 - easeIn(kind, 1 - t)
  return t < 0.5 ? easeIn(kind, t * 2) / 2 : 1 - easeIn(kind, 2 - t * 2) / 2
}

/** Animated properties of an element: written in the property itself, or in "anims". */
export function motionsIn(library: Library, props: JsonObject, namespace: string, fill: (v: Json) => Json | undefined): Motion[] {
  const out: Motion[] = []
  for (const k of ['alpha', 'offset', 'size', 'color', 'uv', 'clip_ratio']) {
    const v = props[k]
    if (typeof v !== 'string' || !v.startsWith('@')) continue
    const m = motionOf(library, v, namespace, fill)
    if (m) out.push({ ...m, prop: k })
  }
  if (Array.isArray(props.anims)) for (const a of props.anims) {
    const m = typeof a === 'string' ? motionOf(library, a, namespace, fill) : null
    if (m) out.push({ ...m, written: props[m.prop] })
  }
  return out
}
export const isAnimation = (v: Json | undefined): boolean => isObject(v) && v.anim_type !== undefined
