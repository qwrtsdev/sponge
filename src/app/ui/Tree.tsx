import { freeButton } from '../../core/ui/free.ts'
import { isWindow } from '../../core/ui/group.ts'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as Down } from 'react'
import { tr } from '../../core/i18n.ts'
import type { El } from '../../core/ui/build.ts'
import { moveEl, targetOf } from '../../core/ui/edit.ts'
import { frontFirst, isPlaced, type Way } from '../../core/ui/layers.ts'
import { layerOf } from '../../core/ui/layout.ts'
import type { Screen } from '../../core/ui/screen.ts'
import { Icon, ROW, Tool, useRows, useVoice } from '../kit.tsx'
import { viewing } from '../prefs.ts'
import { useWorkspace, ws } from '../workspace.ts'
import { CONTAINERS } from './stage.ts'

/** Where the name of a row begins, and how far its text goes. */
const startOf = (depth: number): number => 8 + depth * 11
const pen = document.createElement('canvas').getContext('2d')!
/** Room for lock and eye behind the name. */
const MARKS = 44
/** Where a dragged row would go: a line above or below another one, or into it. */
interface Drop { id: string; how: 'before' | 'after' | 'into' }
const endOf = (depth: number, name: string): number => startOf(depth) + 40 + Math.ceil(pen.measureText(name).width) + 14 + MARKS

export const TYPE_ICONS: Record<string, string> = { panel: 'panel', image: 'image', label: 'label', button: 'button', grid: 'grid-3x3', factory: 'server', scroll_view: 'arrows-vertical', custom: 'user', toggle: 'switch', edit_box: 'text-cursor', input_panel: 'mouse', slider: 'sliders', dropdown: 'chevron-down', screen: 'tablet' }
export const iconOf = (el: El): string => (el.type === 'stack_panel' ? (el.props.orientation === 'horizontal' ? 'columns' : 'rows') : (TYPE_ICONS[el.type] ?? 'panel'))

/** All elements of the shown screen. Only the rows that can be seen exist, so thousands of elements cost nothing. */
export function Tree({ screen, onMenu, onRename, onLayer }: { screen: Screen | null; onMenu: (el: El, x: number, y: number) => void; onRename: (el: El) => void; onLayer: (way: Way, els: El[]) => void }) {
  const { selected } = useWorkspace(), { attempt } = useVoice(), { byLayer } = viewing.use()
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set()), [find, setFind] = useState(''), [all, setAll] = useState(false)
  const [drop, setDrop] = useState<Drop | null>(null), dragged = useRef<El | null>(null)

  const main = selected.at(-1)
  useEffect(() => {
    // the way to the selected element opens by itself
    const el = main && screen?.all.find((e) => e.id === main)
    if (!el) return
    setOpen((o) => {
      const next = new Set(o)
      for (let p = el.parent; p; p = p.parent) next.add(p.id)
      return next.size === o.size ? o : next
    })
  }, [main, screen])

  const rows = useMemo(() => {
    const out: { el: El; depth: number }[] = []
    if (!screen?.root) return out
    const words = find.trim().toLowerCase()
    if (words) return screen.all.filter((e) => (all || shown(e)) && (e.name.toLowerCase().includes(words) || e.type.includes(words) || String(e.props.text ?? '').toLowerCase().includes(words))).slice(0, 2_000).map((el) => ({ el, depth: 0 }))
    const visit = (el: El, depth: number) => {
      if (!all && !(el.visible && !el.offState) && !selected.includes(el.id)) return
      out.push({ el, depth })
      if (open.has(el.id) || depth < 1) for (const c of byLayer ? frontFirst(el) : el.children) visit(c, depth + 1)
    }
    visit(screen.root, 0)
    return out
  }, [screen, open, find, all, selected, byLayer])

  // as wide as its longest name, so that deep elements can be scrolled to instead of being cut
  const wide = useMemo(() => {
    pen.font = `14px ${getComputedStyle(document.body).fontFamily}`
    return rows.reduce((most, { el, depth }) => Math.max(most, endOf(depth, el.name)), 0)
  }, [rows])

  const { box, first, last, onScroll } = useRows(rows.length, ROW), some = rows.slice(first, last)
  const at = rows.findIndex((r) => r.el.id === main)
  useEffect(() => {
    const b = box.current!
    if (at < 0) return
    if (at * ROW < b.scrollTop) b.scrollTop = at * ROW - ROW
    else if ((at + 1) * ROW > b.scrollTop + b.clientHeight) b.scrollTop = (at + 2) * ROW - b.clientHeight
    // sideways only when its name is not in sight
    const { el, depth } = rows[at]!, from = startOf(depth), to = endOf(depth, el.name)
    if (from < b.scrollLeft || to > b.scrollLeft + b.clientWidth) b.scrollLeft = Math.max(0, Math.min(from - 24, to - b.clientWidth + 24, from))
  }, [at, main])

  const toggle = (id: string) =>
    setOpen((o) => {
      const next = new Set(o)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const keys = (e: KeyboardEvent) => {
    const row = rows[at]
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const next = rows[Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]
      if (next) ws.select([next.el.id])
    } else if (e.key === 'ArrowRight' && row) row.el.children.length && !open.has(row.el.id) ? toggle(row.el.id) : row.el.children[0] && ws.select([row.el.children[0].id])
    else if (e.key === 'ArrowLeft' && row) open.has(row.el.id) ? toggle(row.el.id) : row.el.parent && ws.select([row.el.parent.id])
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  /** In the list of layers a row only goes past those beside it, so nothing can leave its box. Null: there is no such place here. */
  const beside = (el: El, row: El, lower: boolean): { target: El; drop: Drop } | null => {
    let target: El | null = row
    while (target && target.parent !== el.parent) target = target.parent
    if (!target || target === el) return null
    if (target === row && !lower) return { target, drop: { id: row.id, how: 'before' } }
    // the line stands below everything that is shown of it
    return { target, drop: { id: rows.findLast((r) => inside(r.el, target))!.el.id, how: 'after' } }
  }
  /** Dragging a row onto another one, or between two. */
  const grab = (e: Down, el: El) => {
    if (e.button || !el.parent || e.pointerType === 'touch') return
    const y0 = e.clientY
    const over = (m: globalThis.PointerEvent) => {
      if (!dragged.current && Math.abs(m.clientY - y0) < 5) return
      dragged.current = el
      const b = box.current!.getBoundingClientRect(), y = m.clientY - b.top + box.current!.scrollTop, row = rows[Math.floor(y / ROW)]
      if (byLayer) {
        const to = !row ? null : beside(el, row.el, (y % ROW) / ROW > 0.5)
        layer = to && { of: to.target, side: to.drop.how === 'before' ? 'front' : 'behind' }
        return setDrop(to?.drop ?? null)
      }
      if (!row || row.el === el || inside(row.el, el)) return setDrop(null)
      const into = CONTAINERS.has(row.el.type) && (y % ROW) / ROW > 0.3
      setDrop({ id: row.el.id, how: into ? 'into' : 'before' })
      last = { el: row.el, how: into ? 'into' : 'before' }
    }
    let last: { el: El; how: 'before' | 'into' } | null = null, layer: Exclude<Way, string> | null = null
    const end = () => {
      removeEventListener('pointermove', over)
      removeEventListener('pointerup', end)
      setDrop(null)
      const from = dragged.current
      dragged.current = null
      if (from && byLayer) {
        if (!layer) return void attempt(() => { throw new Error(tr('By layer, an element only moves past those in the same box. To put it elsewhere, turn off "Sort by layer"')) })
        const { of, side } = layer, list = from.parent!.children
        if (!isPlaced(from.parent!)) return onLayer(layer, [from])
        return void attempt(() => ws.apply('Move', moveEl(ws.pack!, from, from.parent!, list.indexOf(of) + (side === 'behind' ? 1 : 0))))
      }
      if (!from || !last) return
      const { el: to, how } = last
      void attempt(() => (how === 'into' ? ws.apply('Move', moveEl(ws.pack!, from, to, to.children.length)) : to.parent && ws.apply('Move', moveEl(ws.pack!, from, to.parent, to.parent.children.indexOf(to)))))
    }
    addEventListener('pointermove', over)
    addEventListener('pointerup', end)
  }

  return (
    <>
      <div className="head">
        <h3>{tr('Elements')}</h3>
        <span className="small muted num">{screen?.all.length ?? 0}</span>
        <Tool tiny icon="layers" label={tr('Sort by layer')} on={byLayer} onClick={() => viewing.set({ byLayer: !byLayer })} />
        <Tool tiny icon={all ? 'eye-off' : 'eye'} label={all ? tr('Hide invisible elements') : tr('Show invisible elements')} on={all} onClick={() => setAll(!all)} />
      </div>
      <div style={{ padding: '0 8px 6px' }}>
        <input className="field" type="search" placeholder={tr('Find element')} aria-label={tr('Find element')} value={find} onChange={(e) => setFind(e.target.value)} />
      </div>
      <div ref={box} className="tree scroll" role="tree" tabIndex={0} aria-label={tr('Elements')} onKeyDown={keys} onScroll={onScroll}>
        <div style={{ height: rows.length * ROW, width: wide, minWidth: '100%', position: 'relative' }}>
          {some.map(({ el, depth }, i) => (
            <div
              key={el.id}
              role="treeitem"
              aria-selected={selected.includes(el.id)}
              aria-level={depth + 1}
              {...(el.children.length ? { 'aria-expanded': open.has(el.id) } : {})}
              className={`node ${shown(el) && !ws.isMarked('hidden', el) ? '' : 'off'} ${drop?.id === el.id ? drop.how : ''}`}
              style={{ position: 'absolute', top: (first + i) * ROW, left: 4, right: 4, height: ROW, paddingInlineStart: 4 + depth * 11 }}
              title={`${el.name}, ${el.type}`}
              onPointerDown={(e) => {
                if ((e.target as Element).closest('button')) return
                ws.select(e.shiftKey || e.ctrlKey || e.metaKey ? (selected.includes(el.id) ? selected.filter((s) => s !== el.id) : [...selected, el.id]) : [el.id])
                grab(e, el)
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                if (!selected.includes(el.id)) ws.select([el.id])
                onMenu(el, e.clientX, e.clientY)
              }}
              onDoubleClick={(e) => ((e.target as Element).closest('[data-name]') ? onRename(el) : el.children.length && toggle(el.id))}
            >
              {el.children.length ? (
                <button type="button" className="tool tiny" style={{ rotate: open.has(el.id) || depth < 1 ? '90deg' : '0deg', width: 16 }} aria-label={open.has(el.id) ? tr('Close') : tr('Open')} onClick={() => toggle(el.id)}>
                  <Icon name="chevron-right" size={12} />
                </button>
              ) : (
                <span style={{ width: 16, flex: 'none' }} />
              )}
              <Icon name={iconOf(el)} size={12} />
              <span className="cut" data-name style={{ flex: 'none' }}>{el.name}</span>
              <span className="cut grow muted small">{note(el, screen)}</span>
              {byLayer && el.parent && !isPlaced(el.parent) && <span className="small muted num" title={tr('Layer')}>{layerOf(el)}</span>}
              <span className="marks">
                {([['locked', 'unlock', tr('Lock'), 'lock', tr('Unlock')], ['hidden', 'eye', tr('Hide'), 'eye-off', tr('Show')]] as const).map(([mark, icon, label, iconOn, labelOn]) => {
                  const on = ws[mark].has(el.id)
                  return <Tool key={mark} tiny icon={on ? iconOn : icon} label={`${on ? labelOn : label}: ${el.name}`} on={on} onClick={() => ws.toggleMark(mark, selected.includes(el.id) ? selected : [el.id])} />
                })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

export function shown(el: El): boolean {
  for (let at: El | null = el; at; at = at.parent) if (!at.visible || at.offState) return false
  return true
}
const inside = (el: El, of: El): boolean => {
  for (let p: El | null = el; p; p = p.parent) if (p === of) return true
  return false
}

const wordsIn = (el: El, screen: Screen | null): string => (el.visible && !el.offState && (el.type === 'label' ? note(el, screen) : el.children.map((c) => wordsIn(c, screen)).find(Boolean))) || ''
export function note(el: El, screen: Screen | null): string {
  // the words that are seen, and not the name of the value they come from
  if (el.type === 'label') return String(screen?.layout.boxes.get(el)?.text ?? el.props.text ?? '').replace(/§./g, '')
  if (el.type === 'image') return String(el.props.texture ?? el.bag.get('#texture') ?? '').split('/').pop()!
  // a button and a menu by what is written on them
  if (freeButton(el) === el || isWindow(el)) return wordsIn(el, screen)
  const t = ws.pack && targetOf(ws.pack, el)
  return t?.borrowed ? tr('from the game') : ''
}
