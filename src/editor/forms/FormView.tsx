import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as Press, type ReactNode, type RefObject } from 'react'
import { tr } from '../../i18n/tr.ts'
import { holds, isInput, said, type DataForm, type FormButton, type FormRow, type State } from '../../core/forms/form.ts'
import { fillIn } from '../../core/templates/flow.ts'
import { TEN_GAP, tenLetter } from '../../core/ui/font.ts'
import { FORM_CODES } from '../../core/ui/text.ts'
import { Thumb } from '../ui/TexturePicker.tsx'
import { ws } from '../workspace.ts'

/**
 * A data-driven form as the game draws it. The game has its own fixed look for them, which no pack can change. Sizes and colors were
 * measured in pictures of game 26.10 to 26.71; one --u is one pixel of the game's menus.
 */
/** A row in the hand: where it was taken, where all rows were then, and the place it would get now. */
interface Drag { row: number; el: HTMLElement; y: number; now: number; places: { top: number; h: number }[] | null; scroll: number; most: number; top: number; to: number }

/** Only a picture of a form: nothing in it can be pressed, and it may stand inside of a button. */
const Still = createContext(false)
const useTag = (tag: 'button' | 'label'): 'button' => (useContext(Still) ? 'span' : tag) as 'button'

export function FormView({ form, state, onState, play, chosen, onChoose, onOrder, onPress, onClose, scale, still = false }: {
  still?: boolean
  form: DataForm
  state: State
  onState: (s: State) => void
  play: boolean
  /** A row, -1 for the form itself. */
  chosen: number
  onChoose: (row: number) => void
  onOrder: (from: number, to: number) => void
  onPress: (b: Partial<FormButton>) => void
  onClose: () => void
  scale: number
}) {
  const rows = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null), landing = useRef<{ row: number; from: number } | null>(null), [lift, setLift] = useState<{ row: number; to: number; h: number } | null>(null)
  const known = said(form, state), put = (t: string | undefined): string => fillIn(t ?? '', known)
  // while editing everything is there. What a player would not see is faint
  const shown = (r: FormRow): boolean => holds(r.shown, state, true), message = form.kind === 'message'

  const take = (e: Press<HTMLElement>, row: number): void => {
    if (play || e.button) return
    onChoose(row)
    if (row < 0) return
    e.stopPropagation()
    drag.current = { row, el: e.currentTarget, y: e.clientY, now: e.clientY, places: null, scroll: 0, most: 0, top: 0, to: row }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  /** The row is where the pointer is, and the others make room for it. */
  const follow = (d: Drag): void => {
    const box = rows.current!, all = d.places!, { top, h } = all[d.row]!, last = all.at(-1)!, end = last.top + last.h - h, want = top + d.now - d.y + box.scrollTop - d.scroll
    // it resists beyond the first and the last place
    d.top = want < 0 ? want / 4 : want > end ? end + (want - end) / 4 : want
    d.el.style.translate = `0 ${d.top - top}px`
    let to = d.row
    while (to > 0 && d.top < all[to - 1]!.top + all[to - 1]!.h / 2) to--
    if (to === d.row) while (to < all.length - 1 && d.top + h > all[to + 1]!.top + all[to + 1]!.h / 2) to++
    if (to !== d.to || !lift) setLift({ row: d.row, to: (d.to = to), h })
  }
  const move = (e: Press): void => {
    const d = drag.current, box = rows.current!
    if (!d) return
    d.now = e.clientY
    if (!d.places) {
      if (Math.abs(d.now - d.y) < 5) return
      const from = box.getBoundingClientRect().y - box.scrollTop
      d.places = [...box.querySelectorAll('[data-row]')].map((c) => { const b = c.getBoundingClientRect(); return { top: b.y - from, h: b.height } })
      d.scroll = box.scrollTop
      d.most = box.scrollHeight - box.clientHeight
      // near an edge the form scrolls along
      const tick = (): void => {
        if (drag.current !== d) return
        const b = box.getBoundingClientRect(), over = d.now < b.y + 28 ? d.now - b.y - 28 : d.now > b.bottom - 28 ? d.now - b.bottom + 28 : 0, at = Math.max(0, Math.min(d.most, box.scrollTop + Math.max(-10, Math.min(10, over / 3))))
        if (over && at !== box.scrollTop) (box.scrollTop = at), follow(d)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }
    follow(d)
  }
  const drop = (keep: boolean): void => {
    const d = drag.current
    drag.current = null
    if (!d?.places) return
    const to = keep ? d.to : d.row, at = d.places[to]!, slot = to > d.row ? at.top + at.h - d.places[d.row]!.h : at.top
    d.el.style.translate = ''
    landing.current = { row: to, from: d.top - slot }
    setLift(null)
    if (to !== d.row) onOrder(d.row, to > d.row ? to + 1 : to)
  }
  // from the pointer into its place
  useLayoutEffect(() => {
    const l = landing.current
    if (!l || lift) return
    landing.current = null
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) rows.current?.querySelector(`[data-row="${l.row}"]`)?.animate([{ translate: `0 ${l.from}px`, zIndex: 5 }, { translate: '0 0', zIndex: 5 }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  })
  const room = (i: number): number => (!lift || i === lift.row ? 0 : i > lift.row && i <= lift.to ? -lift.h : i < lift.row && i >= lift.to ? lift.h : 0)

  const row = (r: FormRow, i: number): ReactNode => {
    if (play && !shown(r)) return null
    return (
      <div key={i} data-row={i} className="dd-row" aria-selected={!play && chosen === i} data-faint={(!play && !shown(r)) || undefined} data-lifted={lift?.row === i || undefined} style={room(i) ? { translate: `0 ${room(i)}px` } : undefined} onPointerDown={(e) => take(e, i)} onPointerMove={move} onPointerUp={() => drop(true)} onPointerCancel={() => drop(false)}>
        <div inert={!play}><Row r={r} put={put} state={state} onState={onState} onPress={onPress} off={r.locked !== undefined && r.locked !== '' && holds(r.locked, state, false)} /></div>
      </div>
    )
  }
  const X = still ? 'span' : 'button'
  return (
    <Still value={still}><div className="dd-form" style={{ '--u': `${scale}px`, borderImageSource: `url(${panel()})` } as CSSProperties} role="group" aria-label={put(form.title).replace(/§./g, '') || tr('Data-driven form')} onPointerDown={(e) => take(e, -1)} aria-selected={!play && chosen === -1}>
      <div className="dd-title"><Colored text={put(form.title)} heading /></div>
      {!message && <X className="dd-x" {...(still ? {} : { type: 'button', 'aria-label': tr('Close'), tabIndex: play ? 0 : -1 })} onClick={() => play && onClose()}>x</X>}
      <div className="dd-scroll"><div className="dd-rows" ref={rows} data-sorting={lift !== null || undefined}>
        {message ? <div className="dd-label"><Colored text={put(form.text)} /></div> : form.rows.map(row)}
        {!message && !form.rows.length && <p className="dd-none">{tr('Add the first row above')}</p>}
      </div>{!still && <ScrollBar of={rows} play={play} />}</div>
      {message ? (
        <div className="dd-answers">
          <div className="dd-divider" />
          <div className={form.side ? 'dd-flat' : undefined}>{form.answers.map((a, i) => (
            <div key={i} style={{ display: 'contents' }}>
              {i > 0 && !form.side && <div className="dd-divider" />}
              <div className="dd-row" aria-selected={!play && chosen === i} onPointerDown={(e) => { if (!play) e.stopPropagation(), onChoose(i) }}><div inert={!play}><Pressable b={a} put={put} onPress={onPress} /></div></div>
            </div>
          ))}</div>
        </div>
      ) : form.close && <div className="dd-bottom"><div inert={!play}><Pressable b={{ text: 'Close', to: 'close' }} put={put} onPress={onPress} /></div></div>}
    </div></Still>
  )
}

function Row({ r, put, state, onState, onPress, off }: { r: FormRow; put: (t: string | undefined) => string; state: State; onState: (s: State) => void; onPress: (b: Partial<FormButton>) => void; off: boolean }) {
  const Press = useTag('button'), Label = useTag('label'), value = r.name ? (state[r.name] ?? '') : '', set = (v: string): void => { if (r.name) onState({ ...state, [r.name]: v }) }, tip = put(r.tooltip) || undefined
  const words = <><span className="dd-word">{put(r.text)}</span>{r.description && <span className="dd-more">{put(r.description)}</span>}</>
  if (isInput(r)) {
    if (r.kind === 'toggle') return <Press type="button" role="switch" aria-checked={value === 'true'} disabled={off} title={tip} className="dd-control dd-toggle" onClick={() => set(String(value !== 'true'))}><span>{words}</span><i /></Press>
    if (r.kind === 'textField') return <label className="dd-control" title={tip}><span className="dd-word">{put(r.text)}</span><input className="dd-field" value={value} disabled={off} spellCheck={false} onChange={(e) => set(e.target.value)} />{r.description && <span className="dd-more">{put(r.description)}</span>}</label>
    if (r.kind === 'dropdown') return <Dropdown r={r} words={words} value={value} set={set} off={off} tip={tip} />
    return (
      <Label className="dd-control dd-slider" title={tip}>
        <span className="dd-word"><span>{put(r.text)}</span><span>{Number(value)}</span></span>
        {r.description && <span className="dd-more">{put(r.description)}</span>}
        <Track r={r} value={Number(value)} name={put(r.text)} set={set} off={off} />
      </Label>
    )
  }
  switch (r.kind) {
    case 'header': return <div className="dd-header"><Colored text={put(r.text)} heading /></div>
    case 'label': return <div className="dd-label"><Colored text={put(r.text)} /></div>
    case 'spacer': return <div className="dd-spacer" />
    case 'divider': return <div className="dd-divider" />
    case 'button': return <Pressable b={r} put={put} onPress={onPress} off={off} />
    case 'buttons': return <div className="dd-many">{(r.buttons ?? []).map((b, i) => <Pressable key={i} b={b} put={put} onPress={onPress} />)}</div>
    default: return <Picture r={r} tip={tip} onPress={onPress} />
  }
}

/** The knob goes with the pointer, and the value is the nearest step. Letting go puts the knob on it. */
function Track({ r, value, name, set, off }: { r: FormRow; value: number; name: string; set: (v: string) => void; off: boolean }) {
  const still = useContext(Still), ref = useRef<HTMLSpanElement>(null), grip = useRef(0), [held, setHeld] = useState<number | null>(null)
  const from = r.min ?? 0, to = r.max ?? 100, step = r.step && r.step > 0 ? r.step : 1, within = (n: number): number => Math.max(0, Math.min(1, n)), part = to > from ? within((value - from) / (to - from)) : 0
  // the knob is 16 wide on a track of 152, and its middle goes from 7 to 143
  const at = (e: Press): number => { const b = ref.current!.getBoundingClientRect(); return ((e.clientX - b.x) / b.width * 152 - 7) / 136 }
  const go = (p: number): void => {
    setHeld(within(p))
    const n = from + Math.min(Math.floor((to - from) / step + 1e-9), Math.round((within(p) * (to - from)) / step)) * step
    set(String(Number(n.toFixed(6))))
  }
  if (still || off) return <span className="dd-track" style={{ '--part': part } as CSSProperties}><i />{!still && <input type="range" min={from} max={to} step={step} value={value} disabled aria-label={name} readOnly />}</span>
  return (
    <span ref={ref} className="dd-track" data-held={held !== null || undefined} style={{ '--part': held ?? part } as CSSProperties}
      onPointerDown={(e) => {
        if (e.button || to <= from) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const p = at(e)
        // taken at its edge, the knob does not jump to the pointer
        grip.current = Math.abs(p - part) * 136 <= 8 ? p - part : 0
        go(p - grip.current)
      }}
      onPointerMove={(e) => held !== null && go(at(e) - grip.current)} onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}>
      <i /><input type="range" min={from} max={to} step={step} value={value} aria-label={name} onChange={(e) => set(e.target.value)} />
    </span>
  )
}

/** The bar of the game: it floats over the rows, which keep their width. */
function ScrollBar({ of, play }: { of: RefObject<HTMLDivElement | null>; play: boolean }) {
  const rail = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), from = useRef<number | null>(null)
  const place = (): void => {
    const box = of.current, r = rail.current, k = knob.current
    if (!box || !r || !k) return
    const more = box.scrollHeight - box.clientHeight, h = Math.max(24, (r.clientHeight * box.clientHeight) / box.scrollHeight)
    r.style.visibility = more > 1 ? '' : 'hidden'
    k.style.height = `${h}px`
    k.style.translate = `0 ${more > 1 ? ((r.clientHeight - h) * box.scrollTop) / more : 0}px`
  }
  useLayoutEffect(place)
  useEffect(() => {
    const box = of.current!, watch = new ResizeObserver(place)
    watch.observe(box)
    box.addEventListener('scroll', place, { passive: true })
    return () => (watch.disconnect(), box.removeEventListener('scroll', place))
  }, [])
  const move = (e: Press): void => {
    if (from.current === null) return
    const box = of.current!, free = rail.current!.clientHeight - knob.current!.offsetHeight
    if (free > 0) box.scrollTop += ((e.clientY - from.current) * (box.scrollHeight - box.clientHeight)) / free
    from.current = e.clientY
  }
  return <div className="dd-bar" ref={rail} data-play={play || undefined} aria-hidden><div ref={knob} onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); from.current = e.clientY }} onPointerMove={move} onPointerUp={() => (from.current = null)} onPointerCancel={() => (from.current = null)} /></div>
}

function Pressable({ b, put, onPress, off = false }: { b: Partial<FormButton>; put: (t: string | undefined) => string; onPress: (b: Partial<FormButton>) => void; off?: boolean }) {
  const Press = useTag('button')
  // the game shows color codes on buttons as they are written
  return <Press type="button" className="dd-button" disabled={off} title={put(b.tooltip) || undefined} onClick={() => onPress(b)}>{b.picture && <span className="dd-icon"><Thumb name={b.picture} size={24} /></span>}<span>{put(b.text)}</span></Press>
}

function Dropdown({ r, words, value, set, off, tip }: { r: FormRow; words: ReactNode; value: string; set: (v: string) => void; off: boolean; tip: string | undefined }) {
  const Press = useTag('button'), [open, setOpen] = useState(false), items = r.items ?? []
  return (
    <div className="dd-control" title={tip}>
      {words}
      <div className="dd-list">
        <Press type="button" className="dd-button" disabled={off} aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen(!open)} onBlur={(e) => !e.currentTarget.parentElement!.contains(e.relatedTarget) && setOpen(false)}><span>{items[Number(value)] ?? ''}</span></Press>
        {open && <div role="listbox">{items.map((t, i) => <button key={i} type="button" role="option" aria-selected={i === Number(value)} onPointerDown={(e) => (e.preventDefault(), set(String(i)), setOpen(false))} onClick={() => (set(String(i)), setOpen(false))}>{t}</button>)}</div>}
      </div>
    </div>
  )
}

/** As wide as it says, and as high as the picture makes it. */
function Picture({ r, tip, onPress }: { r: FormRow; tip: string | undefined; onPress: (b: Partial<FormButton>) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), t = r.picture ? ws.pictures.texture(r.picture) : null
  useLayoutEffect(() => {
    const c = ref.current
    if (!c || !t) return
    c.width = t.width
    c.height = t.height
    c.getContext('2d')!.drawImage(t.image, 0, 0)
  })
  if (!t) return <div className="dd-none">{tr('Choose a picture')}</div>
  const canvas = <canvas ref={ref} className="pixels" style={{ width: `calc(152 * var(--u) * ${r.width && r.width > 0 && r.width <= 1 ? r.width : 1})` }} />
  return <div className="dd-image" title={tip}>{r.to !== undefined ? <button type="button" aria-label={r.picture} onClick={() => onPress(r)}>{canvas}</button> : canvas}</div>
}

/** § codes only give colors here. Bold and slanted letters do not exist in these forms. */
function Colored({ text, heading = false }: { text: string; heading?: boolean }) {
  let color: string | undefined, blank = true
  return text.split(/(§.|\n)/).map((part, i) => {
    if (part === '\n') {
      const was = blank
      blank = true
      return <span key={i} className="dd-break" data-blank={was || undefined} />
    }
    const code = /^§(.)$/.exec(part)?.[1]
    if (code) return void (color = code === 'r' ? undefined : (FORM_CODES[code] ?? color))
    if (part) blank = false
    return part && <span key={i} style={{ color }}>{heading ? part.split(/(\s+)/).map((word, k) => (word.trim() ? <Heading key={k} word={word} /> : word)) : part}</span>
  })
}

/** A word in the heading letters of the game. What these do not have, such as Thai, stays text. */
function Heading({ word }: { word: string }) {
  const parts: { from: string; letters: { x: number; path: string }[] | null; w: number }[] = []
  for (const c of word) {
    const l = tenLetter(c), last = parts.at(-1), at = last && !last.letters === !l ? last : (parts.push({ from: '', letters: l && [], w: 0 }), parts.at(-1)!)
    at.from += c
    if (!l) continue
    // a letter does not begin right at the edge of its place
    at.letters!.push({ x: at.w + 0.58, path: l.path })
    at.w += l.width + TEN_GAP
  }
  return (
    <span className="dd-heading">{parts.map((p, i) => (p.letters ? (
      <span key={i} className="dd-word-ten"><span className="sr">{p.from}</span><svg aria-hidden viewBox={`0 0 ${p.w} 10`} preserveAspectRatio="none" style={{ '--w': p.w } as CSSProperties}>{p.letters.map((l, k) => <path key={k} d={l.path} transform={`translate(${l.x})`} />)}</svg></span>
    ) : p.from))}</span>
  )
}

/** The frame with its corners, as one small picture that is stretched between them. */
let drawn = ''
function panel(): string {
  if (drawn) return drawn
  const colors: Record<string, string> = { o: '#1e1e1f', i: '#5a5b5c', f: '#48494a', d: '#313233' }
  // the left half, the right one is its mirror image
  const c = document.createElement('canvas'), pen = c.getContext('2d')!, half = ['...oo', '..oii', '.oiff', 'oifff', 'oifff', 'oifff', 'odiff', 'oddii', '.oddd', '..odd', '...oo']
  c.width = 9
  c.height = half.length
  half.forEach((line, y) => [...line].forEach((ch, x) => { if (ch === '.') return; pen.fillStyle = colors[ch]!; pen.fillRect(x, y, 1, 1); pen.fillRect(8 - x, y, 1, 1) }))
  return (drawn = c.toDataURL())
}
