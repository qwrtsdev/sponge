import { Fragment, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode, type RefObject, type UIEvent } from 'react'
import { onDesktop } from '../storage/desktop.ts'
import { createPortal } from 'react-dom'
import { tr } from '../core/i18n.ts'
import { ICONS } from './icons.ts'

/** The icons are drawn on a grid of 12, so 12 and 24 are the sizes at which they are sharp. */
export function Icon({ name, size = 24 }: { name: string; size?: 12 | 24 }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }} />
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement>

export function Button({ icon, main, plain, bad, className = '', children, ...rest }: ButtonProps & { icon?: string; main?: boolean; plain?: boolean; bad?: boolean }) {
  return (
    <button type="button" className={`btn ${main ? 'main' : ''} ${plain ? 'plain' : ''} ${bad ? 'bad' : ''} ${className}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}

/** A button that is only an icon. The label is its name for everyone who cannot see it, and its note while hovered. */
export function Tool({ icon, label, keys, on, tiny, className = '', ...rest }: ButtonProps & { icon: string; label: string; keys?: string; on?: boolean; tiny?: boolean }) {
  return (
    <button type="button" className={`tool ${tiny ? 'tiny' : ''} ${className}`} aria-label={label} title={keys ? `${label} (${keys})` : label} {...(on === undefined ? {} : { 'aria-pressed': on })} {...rest}>
      <Icon name={icon} size={tiny ? 12 : 24} />
    </button>
  )
}

/** A small sign beside something. What it means stands beside it, while a mouse is on it. It is a button only for fingers and the keyboard, and does not look like one. */
export function Sign({ icon = 'question', text }: { icon?: string; text: string }) {
  const [open, setOpen] = useState(false), sign = useRef<HTMLButtonElement>(null), note = useRef<HTMLDivElement>(null), id = useId()
  useLayoutEffect(() => {
    if (!open) return
    note.current!.showPopover()
    // to the left it would lie on the name that it is about
    const at = sign.current!.getBoundingClientRect()
    place(note.current!, at, innerWidth - at.right >= note.current!.offsetWidth + 8)
    const away = (e: Event): void => { if (!(e instanceof KeyboardEvent) || e.key === 'Escape') setOpen(false) }
    for (const k of ['pointerdown', 'scroll', 'keydown']) addEventListener(k, away, true)
    return () => { for (const k of ['pointerdown', 'scroll', 'keydown']) removeEventListener(k, away, true) }
  }, [open])
  return (
    <>
      <button ref={sign} type="button" className={`tool tiny sign ${icon === 'question' ? 'why' : ''}`} aria-label={text} aria-describedby={open ? id : undefined} onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)} onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}>
        <Icon name={icon} size={12} />
      </button>
      {open && createPortal(<div ref={note} id={id} className="pop note-of" popover="manual" role="tooltip">{text}</div>, document.body)}
    </>
  )
}

/** The rows of a long list that can be seen. All others are only counted, so thousands of them cost nothing. {@link row} is the height of one. */
export function useRows(count: number, row: number): { box: RefObject<HTMLDivElement | null>; first: number; last: number; onScroll: (e: UIEvent<HTMLDivElement>) => void } {
  const box = useRef<HTMLDivElement>(null), [scroll, setScroll] = useState(0), [height, setHeight] = useState(400)
  useLayoutEffect(() => {
    const b = box.current!, watch = new ResizeObserver(() => setHeight(b.clientHeight))
    watch.observe(b)
    return () => watch.disconnect()
  }, [])
  const first = Math.max(0, Math.min(Math.floor(scroll / row), count) - 4)
  return { box, first, last: Math.min(count, first + Math.ceil(height / row) + 8), onScroll: (e) => setScroll(e.currentTarget.scrollTop) }
}
/** The height of a row in the lists at the left, the same as .node in the style sheet. */
export const ROW = matchMedia('(pointer: coarse)').matches ? 40 : 26

/** On a phone, where toolbars have room for less. The same width as .hide-phone in the style sheet. */
export function useNarrow(): boolean {
  const [m] = useState(() => matchMedia('(max-width: 640px)'))
  return useSyncExternalStore((on) => (m.addEventListener('change', on), () => m.removeEventListener('change', on)), () => m.matches)
}

// ---- things that open ----

/** Puts a surface next to what opened it, on the side with more room, and lets it grow from there. */
function place(pop: HTMLElement, at: DOMRect | { x: number; y: number }, side = false): void {
  const box = 'width' in at ? at : new DOMRect(at.x, at.y, 0, 0), gap = 5, w = pop.offsetWidth, h = pop.offsetHeight
  const below = innerHeight - box.bottom - gap >= h || innerHeight - box.bottom > box.top
  if (side && (innerWidth - box.right >= w + 8 || box.left >= w + 8)) {
    const right = innerWidth - box.right >= w + 8, top = Math.max(8, Math.min(innerHeight - h - 8, box.top - 5))
    pop.style.left = `${right ? box.right + 3 : box.left - w - 3}px`
    pop.style.top = `${top}px`
    pop.style.transformOrigin = `${right ? 'left' : 'right'} ${box.top + box.height / 2 - top}px`
    return
  }
  const x = Math.max(8, Math.min(innerWidth - w - 8, box.left)), y = below ? Math.min(box.bottom + gap, innerHeight - h - 8) : Math.max(8, box.top - gap - h)
  pop.style.left = `${x}px`
  pop.style.top = `${y}px`
  pop.style.transformOrigin = `${box.left + box.width / 2 - x}px ${below ? 'top' : 'bottom'}`
}

/** Opens next to the button. {@link children} gets a function that closes it. */
export function Pop({ button, children, width, menu = false }: { button: (p: { ref: RefObject<HTMLButtonElement | null>; onClick: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'menu' | 'dialog' }) => ReactNode; children: (close: () => void) => ReactNode; width?: number; menu?: boolean }) {
  const [open, setOpen] = useState(false), trigger = useRef<HTMLButtonElement>(null)
  return (
    <>
      {button({ ref: trigger, onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': menu ? 'menu' : 'dialog' })}
      {open && (
        <Floating at={() => trigger.current!.getBoundingClientRect()} onClose={() => setOpen(false)} ignore={trigger} {...(width ? { width } : {})} menu={menu}>
          {children(() => setOpen(false))}
        </Floating>
      )}
    </>
  )
}

export function Floating({ at, onClose, children, width, ignore, into, menu = false, side = false }: { at: () => DOMRect | { x: number; y: number }; /** The window that it belongs to. Nothing outside of an open one can be used. */ into?: Element | null; onClose: () => void; children: ReactNode; width?: number; ignore?: RefObject<HTMLElement | null>; menu?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), closing = useRef(onClose), before = useRef<Element | null>(null)
  closing.current = onClose
  useLayoutEffect(() => {
    const pop = ref.current!
    before.current = document.activeElement
    pop.showPopover()
    place(pop, at(), side)
    pop.querySelector<HTMLElement>('[autofocus], [role=menuitem]:not(:disabled), input, button')?.focus({ preventScroll: true })
    const outside = (e: PointerEvent) => {
      const t = e.target as Node
      if (pop.contains(t) || ignore?.current?.contains(t) || (t as Element).closest?.('.pop')) return
      // a field reports what was typed when it is left, and it would be gone before that
      if (pop.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
      closing.current()
    }
    addEventListener('pointerdown', outside, true)
    return () => {
      removeEventListener('pointerdown', outside, true)
      if (pop.contains(document.activeElement)) (before.current as HTMLElement | null)?.focus?.({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <div
      ref={ref}
      className="pop"
      popover="manual"
      role={menu ? 'menu' : 'dialog'}
      style={width ? { width } : undefined}
      onKeyDown={(e) => {
        // the window below stays open
        if (e.key === 'Escape' || (side && e.key === 'ArrowLeft')) e.preventDefault(), closing.current()
        else if (menu && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          const all = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')], i = all.indexOf(document.activeElement as HTMLElement)
          all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
          e.preventDefault()
        } else return
        e.stopPropagation()
      }}
    >
      {children}
    </div>,
    into ?? document.body,
  )
}

export interface MenuItem {
  label: string
  icon?: string
  keys?: string
  bad?: boolean
  off?: boolean
  on?: boolean
  run?: () => void
  /** More entries, which open beside this one. */
  items?: (MenuItem | null)[]
}

export function MenuList({ items, close }: { items: (MenuItem | null)[]; close: () => void }) {
  const [open, setOpen] = useState(-1), group = useRef<HTMLButtonElement>(null), later = useRef(0), aimed = useRef(0), was = useRef({ x: 0, y: 0 })
  /** The way to an open submenu often crosses other entries. They wait for a moment, as long as the mouse goes sideways. */
  const over = (e: { clientX: number; clientY: number; currentTarget: HTMLElement }, i: number, moves = false): void => {
    // not "movementX", which is 0 when something is entered
    const dx = e.clientX - was.current.x, dy = e.clientY - was.current.y
    was.current = { x: e.clientX, y: e.clientY }
    const el = e.currentTarget, sub = open >= 0 && open !== i ? document.querySelectorAll('.pop[role=menu]') : null, to = sub?.[sub.length - 1]?.getBoundingClientRect()
    const aims = to && Math.abs(dx) * 3 > Math.abs(dy) && Math.sign(dx) === Math.sign(to.x + to.width / 2 - e.clientX)
    if (aims) aimed.current = performance.now()
    if (moves) return
    clearTimeout(later.current)
    if (!aims) return setOpen(i)
    // as long as it is on its way, also a slow one
    const look = (): void => {
      if (performance.now() - aimed.current < 200) later.current = window.setTimeout(look, 100)
      else if (el.matches(':hover')) setOpen(i)
    }
    later.current = window.setTimeout(look, 300)
  }
  useEffect(() => () => clearTimeout(later.current), [])
  return (
    <>
      {items.map((m, i) =>
        m ? (
          <button
            key={m.label}
            type="button"
            role="menuitem"
            className={`item ${m.bad ? 'bad' : ''}`}
            disabled={m.off}
            aria-checked={m.on}
            {...(m.items && { 'aria-haspopup': 'menu' as const, 'aria-expanded': open === i, onKeyDown: (e: { key: string }) => e.key === 'ArrowRight' && setOpen(i) })}
            ref={open === i ? group : undefined}
            onPointerEnter={(e) => e.pointerType === 'mouse' && over(e, m.items ? i : -1)}
            onPointerMove={(e) => e.pointerType === 'mouse' && over(e, i, true)}
            onClick={() => {
              if (m.items) return setOpen(i)
              close()
              m.run?.()
            }}
          >
            {m.icon && <Icon name={m.icon} />}
            {m.label}
            {m.keys && <kbd>{m.keys}</kbd>}
            {m.items && <span className="more"><Icon name="chevron-right" size={12} /></span>}
          </button>
        ) : (
          <hr key={i} />
        ),
      )}
      {items[open]?.items && (
        <Floating key={open} side menu at={() => group.current!.getBoundingClientRect()} ignore={group} onClose={() => setOpen(-1)}>
          <MenuList items={items[open].items} close={close} />
        </Floating>
      )}
    </>
  )
}

export function Dialog({ title, onClose, children, className = '' }: { title: ReactNode; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  // closes before it is taken out of the page, so that the focus goes back to where it was
  useLayoutEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>('[data-first]')?.focus()
    const on = document.activeElement
    // not on a link in the text, but on what the window is for
    if (on instanceof HTMLAnchorElement && d.contains(on)) (d.querySelector<HTMLElement>('.ends .main') ?? d.querySelector<HTMLElement>('.ends button'))?.focus()
    // what is in a field is there to be written over. Of a path, that is the name
    if (on instanceof HTMLInputElement && on.type === 'text' && d.contains(on)) {
      const from = on.value.lastIndexOf('/') + 1, dot = on.value.lastIndexOf('.')
      on.setSelectionRange(from, from && dot > from ? dot : on.value.length)
    }
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onPointerDown={(e) => e.target === ref.current && isOutside(e.nativeEvent, ref.current) && onClose()}
    >
      <div className="stack">
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
function isOutside(e: PointerEvent, el: Element): boolean {
  const r = el.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}

// ---- asking and telling, from anywhere ----

interface Ask {
  title: string
  text?: string
  /** What the button does, such as "Delete file". */
  yes: string
  bad?: boolean
  /** Another way, which gives "other". It takes something away, so it is red. */
  other?: string
  /** Asks for a text too. */
  field?: { label: string; value: string; check?: (v: string) => string | null }
}
interface Voice {
  /** With {@link more} it has a button, and stays longer. */
  tell: (text: string, bad?: boolean, more?: { label: string; run: () => void }) => void
  /** The text, "" for a plain yes, or null. */
  ask: (a: Ask) => Promise<string | null>
  /** Runs something and shows its error, if there is one. */
  attempt: <T>(work: () => T | Promise<T>) => Promise<T | undefined>
}
const VoiceContext = createContext<Voice | null>(null)
export const useVoice = (): Voice => useContext(VoiceContext)!

export function Voices({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; bad: boolean; n: number; more?: { label: string; run: () => void } | undefined } | null>(null)
  const [asking, setAsking] = useState<(Ask & { done: (v: string | null) => void }) | null>(null)
  const tell = useCallback<Voice['tell']>((text, bad = false, more) => setToast((t) => ({ text, bad, more, n: (t?.n ?? 0) + 1 })), [])
  const ask = useCallback((a: Ask) => new Promise<string | null>((done) => setAsking({ ...a, done })), [])
  const attempt = useCallback(
    async <T,>(work: () => T | Promise<T>): Promise<T | undefined> => {
      try {
        return await work()
      } catch (e) {
        tell(e instanceof Error ? e.message : String(e), true)
        return undefined
      }
    },
    [tell],
  )
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.bad || toast.more ? 7_000 : 3_000)
    return () => clearTimeout(t)
  }, [toast])
  const voice = useRef<Voice>({ tell, ask, attempt })
  return (
    <VoiceContext value={voice.current}>
      {children}
      {asking && <Question {...asking} onDone={(v) => (asking.done(v), setAsking(null))} />}
      <div role="status" aria-live="polite">
        {toast && (
          <div key={toast.n} popover="manual" ref={(el) => { el?.showPopover?.() }} className={`toast ${toast.bad ? 'bad' : ''}`}>
            {toast.text}
            {toast.more && <button type="button" onClick={() => (toast.more!.run(), setToast(null))}>{toast.more.label}</button>}
          </div>
        )}
      </div>
    </VoiceContext>
  )
}

function Question({ title, text, yes, bad, other, field, onDone }: Ask & { onDone: (v: string | null) => void }) {
  const [value, setValue] = useState(field?.value ?? ''), wrong = field?.check?.(value) ?? null
  return (
    <Dialog title={title} onClose={() => onDone(null)}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!wrong) onDone(value)
        }}
      >
        {text && <p>{text}</p>}
        {field && (
          <label className="label">
            <span>{field.label}</span>
            <input className="field" autoFocus value={value} aria-invalid={!!wrong && value !== field.value} onChange={(e) => setValue(e.target.value)} spellCheck={false} />
            {wrong && value !== field.value && <span className="bad small">{wrong}</span>}
          </label>
        )}
        <div className="ends">
          <Button onClick={() => onDone(null)}>{tr('Cancel')}</Button>
          {other && <Button bad onClick={() => onDone('other')}>{other}</Button>}
          <Button type="submit" main={!bad} bad={!!bad} disabled={!!wrong}>
            {yes}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

// ---- fields ----

/**
 * A field that only reports finished values: on Enter, on leaving, and for each step of the arrow keys. With {@link live} it reports
 * every letter, and says with "more" that it is still the same change.
 */
export function Text({ value, onChange, placeholder, mono, label, check, area, live }: { value: string; onChange: (v: string, more?: boolean) => void; placeholder?: string; mono?: boolean; label: string; check?: (v: string) => boolean; area?: boolean; live?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null), shown = draft ?? value, bad = draft !== null && check ? !check(draft) : false
  const began = useRef(false)
  const type = (v: string) => {
    setDraft(v)
    if (!live || (check && !check(v))) return
    onChange(v, began.current)
    began.current = true
  }
  const done = () => {
    if (draft !== null && draft !== value && !bad) onChange(draft, began.current)
    setDraft(null)
    began.current = false
  }
  const common = { 'aria-label': label, 'aria-invalid': bad, className: `field ${mono ? 'mono' : ''}`, placeholder, value: shown, spellCheck: false, onBlur: done }
  if (area) return <textarea {...common} rows={Math.min(8, Math.max(2, shown.split('\n').length))} onChange={(e) => type(e.target.value)} onKeyDown={(e) => (e.key === 'Escape' ? setDraft(null) : e.key === 'Enter' && (e.ctrlKey || e.metaKey) ? done() : undefined)} />
  return (
    <input
      {...common}
      // the end of a path says which picture it is
      ref={(el) => { if (el && el !== document.activeElement && /^textures\/./.test(shown)) el.scrollLeft = el.scrollWidth }}
      onChange={(e) => type(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done()
        else if (e.key === 'Escape') setDraft(null)
        else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          // changes the last number, so that "100% - 4px" can be tuned too
          const next = shown.replace(/(-?\d+(?:\.\d+)?)(?!.*\d)/, (n) => String(Math.round((Number(n) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)) * 100) / 100))
          if (next === shown || (check && !check(next))) return
          e.preventDefault()
          setDraft(null)
          onChange(next)
        }
      }}
    />
  )
}

type Panel = 'side' | 'dock' | 'script'
/** Part of the window that a panel may take. The styles have the same numbers, for windows that get smaller later. */
const MOST: Record<Panel, number> = { side: 0.42, dock: 0.42, script: 0.75 }
/** Pulled smaller than this, a panel is put away. */
const AWAY = 110
const setSize = (name: string, px: number): void => (px ? document.documentElement.style.setProperty(`--${name}`, `${px}px`) : void document.documentElement.style.removeProperty(`--${name}`))
for (const p of ['side', 'dock', 'dock-h', 'script', 'script-h']) setSize(p, Number(localStorage.getItem(`sponge:${p}`)) || 0)

/**
 * The edge of a panel: "side" on the left, "dock" on the right or at the bottom of a small screen, "script" for the code beside or below the preview.
 * Pulls it bigger or smaller. The size is a CSS variable, so nothing is built again while it moves; without one the panel has its
 * normal size. With {@link onOpen} the panel can be put away: by a tap on the grip, or by pulling it together.
 */
export function Edge({ of, open = true, onOpen }: { of: Panel; open?: boolean; onOpen?: (open: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null), pull = useRef<{ x: number; y: number; moved: boolean; grip: boolean; open: boolean; size: number } | null>(null)
  const tap = useRef(0)
  const lying = () => ref.current!.offsetWidth > ref.current!.offsetHeight
  // stands right before its panel
  const now = () => { const r = ref.current!.nextElementSibling!.getBoundingClientRect(); return lying() ? r.height : r.width }
  const to = (size: number): void => {
    const flat = lying(), all = ref.current!.parentElement!.getBoundingClientRect(), name = flat ? `${of}-h` : of
    const next = size && Math.round(Math.max(flat ? 120 : of === 'side' ? 200 : 240, Math.min((flat ? all.height * 0.8 : innerWidth * MOST[of]), size)))
    setSize(name, next)
    localStorage.setItem(`sponge:${name}`, String(next))
  }
  return (
    <div
      ref={ref}
      className={`edge ${of}`}
      data-open={open}
      role="separator"
      aria-label={tr('Size of the panel')}
      tabIndex={0}
      title={tr('Drag to resize, double click to reset')}
      // otherwise a double click marks text, and the next pull drags that text
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        pull.current = { x: e.clientX, y: e.clientY, moved: false, grip: !!(e.target as Element).closest('.grip'), open, size: open ? now() : 0 }
      }}
      onPointerMove={(e) => {
        const p = pull.current
        if (!p || (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5)) return
        p.moved = true
        const r = e.currentTarget.parentElement!.getBoundingClientRect(), size = lying() ? r.bottom - e.clientY : of === 'side' ? e.clientX - r.left : r.right - e.clientX
        const wanted = !onOpen || size > AWAY
        if (wanted !== p.open) onOpen!((p.open = wanted))
        // one that is put away comes back as big as it was
        if (wanted || p.size) to(wanted ? size : p.size)
      }}
      onPointerUp={(e) => {
        const p = pull.current
        pull.current = null
        if (!p || p.moved || !p.grip) return
        // a mouse may click twice, which means the normal size as everywhere on the edge. So the first click waits a moment
        const twice = tap.current
        clearTimeout(tap.current)
        tap.current = 0
        if (twice) to(0)
        else if (e.pointerType === 'mouse' && open) tap.current = window.setTimeout(() => ((tap.current = 0), onOpen?.(false)), 220)
        else onOpen?.(!open)
      }}
      onPointerCancel={() => (pull.current = null)}
      onDoubleClick={(e) => (e.target as Element).closest('.grip') || to(0)}
      onKeyDown={(e) => {
        const by = { ArrowLeft: -20, ArrowRight: 20, ArrowUp: 20, ArrowDown: -20 }[e.key]
        if (!by || !open) return
        e.stopPropagation()
        e.preventDefault()
        to(now() + (of === 'side' || lying() ? by : -by))
      }}
    >
      {onOpen && <button type="button" className="grip" aria-expanded={open} aria-label={open ? tr('Hide the panel') : tr('Show the panel')} title={open ? tr('Hide the panel') : tr('Show the panel')} onClick={(e) => e.detail === 0 && onOpen(!open)}><Icon name="chevron-right" size={12} /></button>}
    </div>
  )
}

/** A few choices side by side, one of them is on. */
export function Switcher<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="switcher" role="group" aria-label={label}>
      {options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}
    </div>
  )
}

/** In the program for Linux the list of a select has the look of the desktop, in other colors and letters. There Sponge draws its own. */
const OWN_LIST = onDesktop && /Linux/.test(navigator.userAgent)
interface ChoiceOf<T extends string> { value: T | ''; options: readonly (T | readonly [T, string])[]; onChange: (v: T) => void; label: string }

function OwnChoice<T extends string>({ value, options, onChange, label }: ChoiceOf<T>) {
  const all = options.map((o) => (typeof o === 'string' ? ([o, o] as const) : o)), chosen = Math.max(0, all.findIndex(([v]) => v === value)), id = useId()
  const [open, setOpen] = useState(false), [at, setAt] = useState(chosen), button = useRef<HTMLButtonElement>(null), list = useRef<HTMLDivElement>(null), typed = useRef({ text: '', at: 0 })
  useEffect(() => { if (open) list.current!.focus() }, [open])
  useEffect(() => { if (open) void list.current!.children[at]?.scrollIntoView({ block: 'nearest' }) }, [open, at])
  const show = () => (setAt(chosen), setOpen(true)), take = (i: number) => { setOpen(false); if (all[i] && all[i][0] !== value) onChange(all[i][0]) }
  return (
    <>
      <button ref={button} type="button" className="field choice" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? setOpen(false) : show())} onKeyDown={(e) => { if (/^Arrow(Up|Down)$/.test(e.key)) e.preventDefault(), show() }}><span className="cut">{all.find(([v]) => v === value)?.[1]}</span></button>
      {open && (
        <Floating at={() => button.current!.getBoundingClientRect()} ignore={button} into={button.current!.closest('dialog')} width={Math.max(140, button.current!.offsetWidth)} onClose={() => setOpen(false)}>
          <div ref={list} className="choices" role="listbox" tabIndex={-1} aria-label={label} aria-activedescendant={`${id}${at}`} onKeyDown={(e) => {
            const last = all.length - 1, to = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: last }[e.key]
            if (to !== undefined) setAt(to)
            else if (e.key === 'Enter' || (e.key === ' ' && Date.now() - typed.current.at > 700)) take(at)
            else if (e.key === 'Tab') return setOpen(false)
            else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
              // letters one after the other are the beginning of a name
              const text = (Date.now() - typed.current.at > 700 ? '' : typed.current.text) + e.key.toLowerCase(), from = text.length > 1 ? at : at + 1
              typed.current = { text, at: Date.now() }
              const hit = [...all.keys()].map((i) => (from + i) % all.length).find((i) => all[i]![1].toLowerCase().startsWith(text))
              if (hit !== undefined) setAt(hit)
            } else return
            e.preventDefault()
            e.stopPropagation()
          }}>
            {all.map(([v, name], i) => <div key={v} id={`${id}${i}`} role="option" aria-selected={v === value} data-at={i === at || undefined} onPointerMove={() => setAt(i)} onClick={() => take(i)}>{name}</div>)}
          </div>
        </Floating>
      )}
    </>
  )
}

export function Choice<T extends string>(props: ChoiceOf<T>) {
  if (OWN_LIST) return <OwnChoice {...props} />
  const { value, options, onChange, label } = props
  return (
    <select className="field" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map((o) => {
        const [v, name] = typeof o === 'string' ? [o, o] : o
        return (
          <option key={v} value={v}>
            {name}
          </option>
        )
      })}
    </select>
  )
}

/** A long list that can be searched while typing. */
export function Picker({ options, onPick, placeholder, empty }: { options: { id: string; label?: string; note?: string | undefined; words?: string; picture?: ReactNode }[]; onPick: (id: string) => void; placeholder: string; empty?: (typed: string) => ReactNode }) {
  const [typed, setTyped] = useState(''), [at, setAt] = useState(0), list = useRef<HTMLDivElement>(null)
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean)
  const found = options.filter((o) => words.every((w) => o.id.toLowerCase().includes(w) || o.label?.toLowerCase().includes(w) || o.note?.toLowerCase().includes(w) || o.words?.toLowerCase().includes(w))).slice(0, 200)
  useEffect(() => void list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }), [at, typed])
  return (
    <>
      <input
        className="field"
        role="combobox"
        aria-expanded
        aria-label={placeholder}
        autoFocus
        placeholder={placeholder}
        value={typed}
        spellCheck={false}
        onChange={(e) => (setTyped(e.target.value), setAt(0))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            setAt((i) => Math.max(0, Math.min(found.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))))
            e.preventDefault()
          } else if (e.key === 'Enter' && found[at]) {
            e.preventDefault()
            onPick(found[at].id)
          }
        }}
      />
      <div ref={list} className="list scroll" role="listbox" style={{ maxHeight: 340, marginTop: 5 }}>
        {found.map((o, i) => (
          <button key={o.id} type="button" role="option" aria-selected={i === at} className="item" onClick={() => onPick(o.id)} onPointerMove={() => i !== at && setAt(i)}>
            {o.picture}
            <span className="grow">
              <span className="cut" style={{ display: 'block' }}>
                {o.label ?? o.id}
              </span>
              {o.note && (
                <span className="cut muted small" style={{ display: 'block' }}>
                  {o.note}
                </span>
              )}
            </span>
          </button>
        ))}
        {!found.length && <div className="muted small" style={{ padding: 10 }}>{empty?.(typed) ?? tr('Nothing found')}</div>}
      </div>
    </>
  )
}

/** Keeps the start and the end of a path, because the end says most. */
/** A text with elements in it: {0} is the first of {@link parts}. */
export const mix = (text: string, ...parts: ReactNode[]): ReactNode => tr(text).split(/(\{\d\})/).map((s, i) => <Fragment key={i}>{/^\{\d\}$/.test(s) ? parts[Number(s[1])] : s}</Fragment>)

export function middle(text: string, most = 34): string {
  if (text.length <= most) return text
  const end = Math.ceil((most - 1) * 0.62)
  return `${text.slice(0, most - 1 - end)}…${text.slice(-end)}`
}
