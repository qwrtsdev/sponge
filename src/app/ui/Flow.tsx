import { useEffect, useMemo, useRef, useState, type PointerEvent as Press, type ReactNode } from 'react'
import { tr } from '../../core/i18n.ts'
import { keyOf, zoomBy } from '../../core/keys.ts'
import { withoutProgress } from '../../core/templates/menus.ts'
import { Button, Floating, Icon, MenuList, Pop, Tool, useVoice, type MenuItem } from '../kit.tsx'
import { onPinch } from '../pinch.ts'
import { copyExample, deleteExample, openNew, renameExample, SHARED } from './addMenu.ts'
import { menuPainter } from './preview.ts'
import type { Scene } from './scenes.ts'
import { useWorkspace, ws } from '../workspace.ts'
import { drawWorld } from './background.ts'

const W = 230, HEAD = 34, SHOT = (W * 9) / 16, ROW = 28, GAP = 70, MOST = 14
type Spot = [number, number]
type Spots = Map<number, Spot>
/** A button that can lead somewhere. */
interface Way { at: number; text: string; to: string; note?: string | undefined }
/** A menu or a form on the table. {@link special} is what a press can do besides opening another one. */
export interface Node { id: number; name: string; ways: Way[]; spot?: Spot | undefined; special: { label: string; to: string }[]; shot: ReactNode }
const heightOf = (n: Node): number => HEAD + SHOT + shown(n).length * ROW + 8, shown = (n: Node): Way[] => n.ways.slice(0, MOST)

/** Where every menu lies: where somebody put it, or in columns, one for every press it is away from the first. */
function spotsOf(nodes: readonly Node[]): Spots {
  const named = new Map(nodes.map((n) => [n.name, n])), aimed = new Set(nodes.flatMap((n) => shown(n).map((w) => w.to))), depth = new Map<Node, number>()
  const walk = (from: Node[]): void => {
    for (const n of from) if (!depth.has(n)) depth.set(n, 0)
    const todo = [...from]
    for (const n of todo) for (const w of shown(n)) {
      const to = named.get(w.to)
      if (to && !depth.has(to)) depth.set(to, depth.get(n)! + 1), todo.push(to)
    }
  }
  walk(nodes.filter((n) => !aimed.has(n.name)))
  // what only leads in circles
  for (const n of nodes) if (!depth.has(n)) walk([n])
  const down: number[] = [], out: Spots = new Map(), alone = nodes.filter((n) => !aimed.has(n.name) && shown(n).every((w) => !named.has(w.to)))
  // one without a place goes below those that somebody has put there
  const fixed = nodes.filter((n) => n.spot), clear = (n: Node, x: number, y: number): Spot => {
    const hit = fixed.find((f) => Math.abs(f.spot![0] - x) < W + 12 && f.spot![1] < y + heightOf(n) + 12 && y < f.spot![1] + heightOf(f) + 12)
    return hit ? clear(n, x, hit.spot![1] + heightOf(hit) + 36) : [x, y]
  }
  for (const n of nodes) {
    if (alone.includes(n)) continue
    const d = depth.get(n)!
    out.set(n.id, n.spot ?? clear(n, d * (W + GAP), down[d] ?? 0))
    if (!n.spot) down[d] = out.get(n.id)![1] + heightOf(n) + 36
  }
  // those without any arrow stand side by side below the others
  let y = Math.max(0, ...nodes.filter((n) => !alone.includes(n)).map((n) => out.get(n.id)![1] + heightOf(n) + 60))
  for (let from = 0; from < alone.length; from += 4) {
    const row = alone.slice(from, from + 4)
    row.forEach((n, i) => out.set(n.id, n.spot ?? clear(n, i * (W + GAP), y)))
    y += Math.max(...row.map(heightOf)) + 36
  }
  return out
}

interface BoardProps {
  nodes: Node[]
  hint: string
  add: ReactNode
  /** The places of all come along: they stay where they are, or a change of one would push the others. */
  onLead: (id: number, at: number, to: string, spots: Spots) => void
  /** Without places everything is put in order again. */
  onPlace: (spots: Spots | null) => void
  /** A new one for a button to open. */
  onNew?: (id: number, at: number) => void
  onOpen: (id: number) => void
  onTry: (id: number) => void
  /** What else can be done with one. */
  more?: (id: number) => (MenuItem | null)[]
  onClose: () => void
}

/** All menus or forms on one table. An arrow says which one a button opens, in "Try it" and in the code for the server. */
export function Board({ nodes, hint, add, onLead, onNew, onPlace, onOpen, onTry, more, onClose }: BoardProps) {
  const host = useRef<HTMLDivElement>(null), [view, setView] = useState({ x: 40, y: 60, k: 1 })
  const [carried, setCarried] = useState<{ i: number; at: Spot } | null>(null), [pulled, setPulled] = useState<{ i: number; at: number; to: Spot; over: number } | null>(null), [pick, setPick] = useState<{ i: number; at: number; x: number; y: number } | null>(null), [line_, setLine] = useState<{ i: number; at: number } | null>(null)
  const spots = useMemo(() => spotsOf(nodes), [nodes]), node = (i: number): Node => nodes.find((n) => n.id === i)!
  const spot = (i: number): Spot => (carried?.i === i ? carried.at : spots.get(i)!), now = useRef(view)
  now.current = view

  const fit = () => {
    const r = host.current!.getBoundingClientRect(), all = [...spots].map(([i, [x, y]]) => [x, y, x + W, y + heightOf(node(i))] as const)
    if (!all.length) return
    const x = Math.min(...all.map((b) => b[0])), y = Math.min(...all.map((b) => b[1])), w = Math.max(...all.map((b) => b[2])) - x, h = Math.max(...all.map((b) => b[3])) - y
    const k = Math.max(0.25, Math.min(1, (r.width - 60) / w, (r.height - 100) / h))
    setView({ k, x: (r.width - w * k) / 2 - x * k, y: Math.max(56, (r.height - h * k) / 2) - y * k })
  }
  const zoom = (by: number, at?: { x: number; y: number }) => setView((v) => {
    const r = host.current!.getBoundingClientRect(), k = Math.max(0.2, Math.min(2, v.k * by)), px = (at?.x ?? r.left + r.width / 2) - r.left, py = (at?.y ?? r.top + r.height / 2) - r.top
    return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }
  })
  // a new one may lie outside of what is seen
  const many = useRef(nodes.length)
  useEffect(() => {
    if (nodes.length > many.current) fit()
    many.current = nodes.length
  }, [nodes.length])
  useEffect(() => {
    fit()
    const el = host.current!, wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * 0.004), { x: e.clientX, y: e.clientY })
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }))
    }
    // before the preview, which lies below and has the same keys
    const down = (e: KeyboardEvent) => {
      const by = zoomBy(e), all = (e.ctrlKey || e.metaKey) && keyOf(e) === '0'
      if (!(by || all) || (e.target as Element).closest('input, dialog')) return
      e.preventDefault()
      e.stopImmediatePropagation()
      by ? zoom(by) : fit()
    }
    addEventListener('keydown', down, true)
    el.addEventListener('wheel', wheel, { passive: false })
    const off = onPinch(el, () => (setCarried(null), setPulled(null)), (factor, at, dx, dy) => (zoom(factor, at as unknown as { x: number; y: number }), setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))))
    return () => (removeEventListener('keydown', down, true), el.removeEventListener('wheel', wheel), off())
  }, [])

  const inside = (e: { clientX: number; clientY: number }): Spot => { const r = host.current!.getBoundingClientRect(), v = now.current; return [(e.clientX - r.left - v.x) / v.k, (e.clientY - r.top - v.y) / v.k] }
  /** Follows the pointer until it is let go. Says whether it moved at all. */
  const follow = (e: Press, move: (e: PointerEvent) => void, end: (e: PointerEvent, moved: boolean) => void) => {
    if (e.button) return
    e.stopPropagation()
    let moved = false
    const go = (x: PointerEvent) => {
      if (!moved && Math.hypot(x.clientX - e.clientX, x.clientY - e.clientY) < 4) return
      moved = true
      move(x)
    }
    const stop = (x: PointerEvent) => (removeEventListener('pointermove', go), removeEventListener('pointerup', stop), removeEventListener('pointercancel', stop), end(x, moved && x.type !== 'pointercancel'))
    addEventListener('pointermove', go)
    addEventListener('pointerup', stop)
    addEventListener('pointercancel', stop)
  }
  const lead = (i: number, at: number, to: string) => onLead(i, at, to, spots)
  useEffect(() => {
    if (!line_) return
    const down = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input, dialog, .pop')) return
      if (keyOf(e) === 'Delete' || keyOf(e) === 'Backspace') lead(line_.i, line_.at, '')
      else if (keyOf(e) !== 'Escape') return
      e.preventDefault()
      setLine(null)
    }
    // before the editor below, which leaves the flow with Escape
    addEventListener('keydown', down, true)
    return () => removeEventListener('keydown', down, true)
  }, [line_, spots])
  const under = (e: PointerEvent): number => Number(document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-menu]')?.dataset.menu ?? -1)

  const line = ([x, y]: Spot, [a, b]: Spot): string => { const bend = Math.max(36, Math.abs(a - x) / 2); return `M${x} ${y} C${x + bend} ${y} ${a - bend} ${b} ${a} ${b}` }
  const portOf = (i: number, row: number): Spot => { const [x, y] = spot(i); return [x + W, y + HEAD + SHOT + row * ROW + ROW / 2 + 2] }
  const arrows = nodes.flatMap((n) => shown(n).flatMap((w, row) => {
    const to = nodes.find((x) => x.name === w.to)
    return to ? [{ i: n.id, at: w.at, key: `${n.id} ${w.at}`, d: line(portOf(n.id, row), [spot(to.id)[0], spot(to.id)[1] + HEAD / 2]) }] : []
  }))
  const picked = pick && nodes.find((n) => n.id === pick.i), leads = picked?.ways.find((w) => w.at === pick!.at)?.to ?? ''

  return (
    <div className="flow" role="region" aria-label={tr('Flow')}>
      <div className="bar">
        {add}
        <span className="muted small cut grow hide-phone">{hint}</span>
        <span className="grow" />
        <Tool icon="layout" label={tr('Tidy up')} onClick={() => onPlace(null)} />
        <Tool icon="zoom-out" className="hide-phone" label={tr('Smaller')} onClick={() => zoom(0.8)} />
        <Tool icon="zoom-in" className="hide-phone" label={tr('Bigger')} onClick={() => zoom(1.25)} />
        <Tool icon="scale" label={tr('Zoom to fit')} onClick={fit} />
        <Button onClick={onClose}>{tr('Back to editing')}</Button>
      </div>
      <div ref={host} className="table" onPointerDown={(e) => { setLine(null); const from = { ...now.current }; follow(e, (x) => setView({ ...from, x: from.x + x.clientX - e.clientX, y: from.y + x.clientY - e.clientY }), () => {}) }}>
        <div className="sheet-of" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <svg aria-hidden width="1" height="1">
            <defs><marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8Z" /></marker></defs>
            {arrows.map((a) => <path key={a.key} d={a.d} data-on={line_?.i === a.i && line_.at === a.at} markerEnd="url(#tip)" />)}
            <g>{arrows.map((a) => <path key={a.key} d={a.d} onPointerDown={(e) => (e.stopPropagation(), setLine({ i: a.i, at: a.at }))}><title>{tr('Del removes this arrow')}</title></path>)}</g>
            {pulled && <path className="pulled" d={line(portOf(pulled.i, shown(node(pulled.i)).findIndex((w) => w.at === pulled.at)), pulled.to)} />}
          </svg>
          {nodes.map((s) => {
            const i = s.id, [x, y] = spot(i)
            return (
              <article key={i} data-menu={i} data-over={pulled?.over === i} aria-label={s.name} style={{ left: x, top: y, width: W }}>
                <header onPointerDown={(e) => {
                  const [ax, ay] = inside(e), from = spots.get(i)!
                  follow(e, (m) => { const [mx, my] = inside(m); setCarried({ i, at: [Math.round(from[0] + mx - ax), Math.round(from[1] + my - ay)] }) }, (m, moved) => {
                    const [mx, my] = inside(m)
                    setCarried(null)
                    if (moved) onPlace(new Map(spots).set(i, [Math.round(from[0] + mx - ax), Math.round(from[1] + my - ay)]))
                  })
                }}>
                  <strong className="cut grow">{s.name}</strong>
                  <Tool tiny icon="play" label={tr('Try from {0}', s.name)} onPointerDown={(e) => e.stopPropagation()} onClick={() => onTry(i)} />
                  {more && <span onPointerDown={(e) => e.stopPropagation()}><Pop menu button={(b) => <Tool tiny icon="more-vertical" label={tr('More for {0}', s.name)} {...b} />}>{(close) => <MenuList close={close} items={more(i)} />}</Pop></span>}
                </header>
                <button type="button" className="shot-of" aria-label={tr('Edit {0}', s.name)} onPointerDown={(e) => e.stopPropagation()} onClick={() => onOpen(i)}>{s.shot}</button>
                {shown(s).map((w) => (
                  <div key={w.at} className="way-out">
                    <span className="cut grow small">{w.text}</span>
                    {w.note && <span className="muted small">{w.note}</span>}
                    <button type="button" className="port" data-on={!!w.to} aria-label={tr('{0} opens', w.text)} onPointerDown={(e) => follow(e, (m) => setPulled({ i, at: w.at, to: inside(m), over: under(m) }), (m, moved) => {
                      setPulled(null)
                      const to = under(m)
                      if (!moved) setPick({ i, at: w.at, x: m.clientX, y: m.clientY })
                      else if (to >= 0 && to !== i) lead(i, w.at, node(to).name)
                      else if (to < 0 && w.to) lead(i, w.at, '')
                      else if (to < 0) setPick({ i, at: w.at, x: m.clientX, y: m.clientY })
                    })} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); setPick({ i, at: w.at, x: r.right, y: r.bottom }) } }}><Icon name="chevron-right" size={12} /></button>
                  </div>
                ))}
              </article>
            )
          })}
        </div>
      </div>
      {pick && picked && (
        <Floating menu at={() => pick} onClose={() => setPick(null)}>
          <MenuList close={() => setPick(null)} items={[
            ...picked.special.map((x) => ({ label: x.label, on: leads === x.to, run: () => lead(picked.id, pick.at, x.to) })),
            ...(onNew ? [{ label: tr('New blank menu'), run: () => onNew(picked.id, pick.at) }] : []),
            null,
            ...nodes.filter((n) => n !== picked).map((n) => ({ label: n.name, on: leads === n.name, run: () => lead(picked.id, pick.at, n.name) })),
          ]} />
        </Floating>
      )}
    </div>
  )
}

const isMenu = (s: Scene): boolean => s.kind === 'form' || s.kind === 'confirm' || s.kind === 'input'

/** The menus of a pack, with the example of each. */
export function Flow({ onOpen, onTry, onAdd, onClose }: { onOpen: (i: number) => void; onTry: (i: number) => void; onAdd: () => void; onClose: () => void }) {
  const { scenes, version } = useWorkspace(), painter = useMemo(() => menuPainter(ws.pack!, (n) => ws.pictures.texture(n)), [version])
  const nodes = useMemo(() => scenes.flatMap((s, id): Node[] => (!isMenu(s) ? [] : [{
    id, name: s.name, spot: s.spot, shot: <Shot scene={s} painter={painter} />, special: [{ label: tr('No action'), to: '' }, { label: tr('Previous menu'), to: '<' }],
    ways: s.kind === 'input' ? [] : s.buttons.flatMap((b, at) => (b.kind || (!b.text && !b.picture) ? [] : [{ at, text: withoutProgress(b.text).replace(/§./g, '').split('\n')[0]! || b.picture.split('/').pop()!, to: b.to ?? '', note: b.to === '<' ? tr('back') : undefined }])),
  }])), [scenes, painter])
  const { ask, attempt, tell } = useVoice()
  const more = (i: number): (MenuItem | null)[] => [
    { label: tr('Edit'), icon: 'pencil', run: () => onOpen(i) },
    { label: tr('Rename'), icon: 'label', run: () => void ask({ title: tr('Rename menu'), yes: tr('Rename'), field: { label: tr('Name'), value: scenes[i]!.name, check: (v) => (v.trim() ? null : tr('Write a name')) } }).then((name) => name && renameExample(i, name)) },
    { label: tr('Duplicate'), icon: 'copy', run: () => void (copyExample(i) || tell(SHARED)) },
    null,
    { label: tr('Delete'), icon: 'trash', bad: true, off: scenes.length < 2, run: () => deleteExample(i) },
  ]
  const held = (spots: Spots): Scene[] => ws.scenes.map((s, n) => (spots.has(n) ? { ...s, spot: spots.get(n)! } : s))
  return (
    <Board nodes={nodes} hint={tr('Drag from a button to the menu that it opens.')} onOpen={onOpen} onTry={onTry} more={more} onClose={onClose}
      add={<Button icon="plus" onClick={onAdd}>{tr('Add menu')}</Button>}
      onLead={(i, at, to, spots) => ws.changeScenes(held(spots).map((s, n) => (n === i ? { ...s, buttons: s.buttons.map((b, m) => (m === at ? { ...b, to } : b)) } : s)), { label: tr('Connect menus') })}
      onNew={(i, at) => void attempt(() => openNew(i, at))}
      onPlace={(spots) => (spots ? ws.changeScenes(held(spots), { label: tr('Move a menu') }) : ws.changeScenes(ws.scenes.map(({ spot: _, ...s }) => s), { label: tr('Tidy up') }))} />
  )
}

function Shot({ scene, painter }: { scene: Scene; painter: ReturnType<typeof menuPainter> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const draw = () => {
      const pen = ref.current?.getContext('2d')
      if (!pen) return
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.imageSmoothingEnabled = false
      pen.drawImage(drawWorld(400, 225), 0, 0)
      painter(pen, scene, 400, 225)
    }
    draw()
    ws.onPicture.add(draw)
    return () => void ws.onPicture.delete(draw)
  }, [scene, painter])
  return <canvas ref={ref} width={400} height={225} aria-hidden />
}
