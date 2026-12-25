import { useEffect, useMemo, useRef, useState, type PointerEvent as Press } from 'react'
import { tr } from '../../core/i18n.ts'
import { withoutProgress } from '../../core/templates/menus.ts'
import { Button, Floating, Icon, MenuList, Pop, Tool, type MenuItem } from '../kit.tsx'
import { LAYOUT_GROUPS, LAYOUT_NAMES } from '../kits.ts'
import { onPinch } from '../pinch.ts'
import { menuPainter } from '../preview.ts'
import type { Scene } from '../scenes.ts'
import { useWorkspace, ws } from '../workspace.ts'
import { drawWorld } from './world.ts'
import type { LayoutId } from '../../core/templates/menus.ts'

const W = 230, HEAD = 34, SHOT = (W * 9) / 16, ROW = 28, GAP = 70, MOST = 14
type Spot = [number, number]
const isMenu = (s: Scene): boolean => s.kind === 'form' || s.kind === 'confirm' || s.kind === 'input'
/** The buttons that can lead somewhere, with their place in the example. */
const waysOf = (s: Scene): { at: number; text: string; to: string }[] => (s.kind === 'input' ? [] : s.buttons.flatMap((b, at) => (b.kind || (!b.text && !b.picture) ? [] : [{ at, text: withoutProgress(b.text).replace(/§./g, '').split('\n')[0]! || b.picture.split('/').pop()!, to: b.to ?? '' }])).slice(0, s.kind === 'confirm' ? 2 : MOST))
const heightOf = (s: Scene): number => HEAD + SHOT + waysOf(s).length * ROW + 8

/** Where every menu lies: where somebody put it, or in columns, one for every press it is away from the first. */
export function spotsOf(scenes: readonly Scene[]): Map<number, Spot> {
  const menus = scenes.flatMap((s, i) => (isMenu(s) ? [i] : [])), aimed = new Set(menus.flatMap((i) => waysOf(scenes[i]!).map((w) => w.to))), depth = new Map<number, number>()
  const walk = (from: number[]): void => {
    for (const i of from) if (!depth.has(i)) depth.set(i, 0)
    const todo = [...from]
    for (const i of todo) for (const w of waysOf(scenes[i]!)) {
      const to = menus.find((n) => scenes[n]!.name === w.to)
      if (to !== undefined && !depth.has(to)) depth.set(to, depth.get(i)! + 1), todo.push(to)
    }
  }
  walk(menus.filter((i) => !aimed.has(scenes[i]!.name)))
  // what only leads in circles
  for (const i of menus) if (!depth.has(i)) walk([i])
  const down: number[] = [], out = new Map<number, Spot>(), alone = menus.filter((i) => !aimed.has(scenes[i]!.name) && waysOf(scenes[i]!).every((w) => !menus.some((n) => scenes[n]!.name === w.to)))
  for (const i of menus) {
    if (alone.includes(i)) continue
    const d = depth.get(i)!
    out.set(i, scenes[i]!.spot ?? [d * (W + GAP), down[d] ?? 0])
    if (!scenes[i]!.spot) down[d] = (down[d] ?? 0) + heightOf(scenes[i]!) + 36
  }
  // those without any arrow stand side by side below the others
  let y = Math.max(0, ...menus.filter((i) => !alone.includes(i)).map((i) => out.get(i)![1] + heightOf(scenes[i]!) + 60))
  for (let from = 0; from < alone.length; from += 4) {
    const row = alone.slice(from, from + 4)
    row.forEach((i, n) => out.set(i, scenes[i]!.spot ?? [n * (W + GAP), y]))
    y += Math.max(...row.map((i) => heightOf(scenes[i]!))) + 36
  }
  return out
}

/** All menus on one table. An arrow says which menu a button opens, in "Try it" and in the code for the server. */
export function Flow({ onOpen, onTry, onAdd, onClose }: { onOpen: (i: number) => void; onTry: (i: number) => void; onAdd: (id: LayoutId) => void; onClose: () => void }) {
  const { scenes, version } = useWorkspace(), host = useRef<HTMLDivElement>(null), [view, setView] = useState({ x: 40, y: 60, k: 1 })
  const [carried, setCarried] = useState<{ i: number; at: Spot } | null>(null), [pulled, setPulled] = useState<{ i: number; at: number; to: Spot; over: number } | null>(null), [pick, setPick] = useState<{ i: number; at: number; x: number; y: number } | null>(null)
  const spots = useMemo(() => spotsOf(scenes), [scenes]), painter = useMemo(() => menuPainter(ws.pack!, (n) => ws.pictures.texture(n)), [version])
  const spot = (i: number): Spot => (carried?.i === i ? carried.at : spots.get(i)!), now = useRef(view)
  now.current = view

  const fit = () => {
    const r = host.current!.getBoundingClientRect(), all = [...spots].map(([i, [x, y]]) => [x, y, x + W, y + heightOf(scenes[i]!)] as const)
    if (!all.length) return
    const x = Math.min(...all.map((b) => b[0])), y = Math.min(...all.map((b) => b[1])), w = Math.max(...all.map((b) => b[2])) - x, h = Math.max(...all.map((b) => b[3])) - y
    const k = Math.max(0.25, Math.min(1, (r.width - 60) / w, (r.height - 100) / h))
    setView({ k, x: (r.width - w * k) / 2 - x * k, y: Math.max(56, (r.height - h * k) / 2) - y * k })
  }
  const zoom = (by: number, at?: { x: number; y: number }) => setView((v) => {
    const r = host.current!.getBoundingClientRect(), k = Math.max(0.2, Math.min(2, v.k * by)), px = (at?.x ?? r.left + r.width / 2) - r.left, py = (at?.y ?? r.top + r.height / 2) - r.top
    return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }
  })
  useEffect(() => {
    fit()
    const el = host.current!, wheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * 0.004), { x: e.clientX, y: e.clientY })
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    const off = onPinch(el, () => (setCarried(null), setPulled(null)), (factor, at, dx, dy) => (zoom(factor, at as unknown as { x: number; y: number }), setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))))
    return () => (el.removeEventListener('wheel', wheel), off())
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
  /** All of them stay where they are now, or a change of one would push the others. */
  const held = (): Scene[] => ws.scenes.map((s, n) => (spots.has(n) ? { ...s, spot: spots.get(n)! } : s))
  const lead = (i: number, at: number, to: string) => ws.changeScenes(held().map((s, n) => (n === i ? { ...s, buttons: s.buttons.map((b, m) => (m === at ? { ...b, to } : b)) } : s)), { label: tr('Connect menus') })
  const under = (e: PointerEvent): number => Number(document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-menu]')?.dataset.menu ?? -1)

  const line = ([x, y]: Spot, [a, b]: Spot): string => { const bend = Math.max(36, Math.abs(a - x) / 2); return `M${x} ${y} C${x + bend} ${y} ${a - bend} ${b} ${a} ${b}` }
  const portOf = (i: number, row: number): Spot => { const [x, y] = spot(i); return [x + W, y + HEAD + SHOT + row * ROW + ROW / 2 + 2] }
  const arrows = [...spots.keys()].flatMap((i) => waysOf(scenes[i]!).flatMap((w, row) => {
    const to = scenes.findIndex((s) => s.name === w.to)
    return spots.has(to) && to >= 0 ? [{ key: `${i} ${w.at}`, d: line(portOf(i, row), [spot(to)[0], spot(to)[1] + HEAD / 2]) }] : []
  }))
  const picked = pick && scenes[pick.i]

  return (
    <div className="flow" role="region" aria-label={tr('Flow')}>
      <div className="bar">
        <Pop menu button={(b) => <Button icon="plus" {...b}>{tr('Add menu')}</Button>}>{(close) => <MenuList close={close} items={LAYOUT_GROUPS.map(([label, ids]): MenuItem => ({ label, items: ids.map((id) => ({ label: LAYOUT_NAMES[id], run: () => onAdd(id) })) }))} />}</Pop>
        <span className="muted small cut grow">{tr('Drag from a button to the menu that it opens.')}</span>
        <Tool icon="layout" label={tr('Tidy up')} onClick={() => ws.changeScenes(ws.scenes.map(({ spot: _, ...s }) => s), { label: tr('Tidy up') })} />
        <Tool icon="zoom-out" label={tr('Smaller')} onClick={() => zoom(0.8)} />
        <Tool icon="zoom-in" label={tr('Bigger')} onClick={() => zoom(1.25)} />
        <Tool icon="scale" label={tr('Show everything')} onClick={fit} />
        <Button onClick={onClose}>{tr('Back to editing')}</Button>
      </div>
      <div ref={host} className="table" onPointerDown={(e) => { const from = { ...now.current }; follow(e, (x) => setView({ ...from, x: from.x + x.clientX - e.clientX, y: from.y + x.clientY - e.clientY }), () => {}) }}>
        <div className="sheet-of" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <svg aria-hidden width="1" height="1">
            <defs><marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8Z" /></marker></defs>
            {arrows.map((a) => <path key={a.key} d={a.d} markerEnd="url(#tip)" />)}
            {pulled && <path className="pulled" d={line(portOf(pulled.i, waysOf(scenes[pulled.i]!).findIndex((w) => w.at === pulled.at)), pulled.to)} />}
          </svg>
          {[...spots.keys()].map((i) => {
            const s = scenes[i]!, [x, y] = spot(i)
            return (
              <article key={i} data-menu={i} data-over={pulled?.over === i} aria-label={s.name} style={{ left: x, top: y, width: W }}>
                <header onPointerDown={(e) => {
                  const [ax, ay] = inside(e), from = spots.get(i)!
                  follow(e, (m) => { const [mx, my] = inside(m); setCarried({ i, at: [Math.round(from[0] + mx - ax), Math.round(from[1] + my - ay)] }) }, (m, moved) => {
                    const [mx, my] = inside(m)
                    setCarried(null)
                    if (moved) ws.changeScenes(held().map((o, n) => (n === i ? { ...o, spot: [Math.round(from[0] + mx - ax), Math.round(from[1] + my - ay)] } : o)), { label: tr('Move a menu') })
                  })
                }}>
                  <strong className="cut grow">{s.name}</strong>
                  <Tool tiny icon="play" label={tr('Try from {0}', s.name)} onPointerDown={(e) => e.stopPropagation()} onClick={() => onTry(i)} />
                </header>
                <button type="button" className="shot-of" aria-label={tr('Edit {0}', s.name)} onPointerDown={(e) => e.stopPropagation()} onClick={() => onOpen(i)}><Shot scene={s} painter={painter} /></button>
                {waysOf(s).map((w) => (
                  <div key={w.at} className="way-out">
                    <span className="cut grow small">{w.text}</span>
                    {w.to === '<' && <span className="muted small">{tr('back')}</span>}
                    <button type="button" className="port" data-on={!!w.to} aria-label={tr('{0} opens', w.text)} onPointerDown={(e) => follow(e, (m) => setPulled({ i, at: w.at, to: inside(m), over: under(m) }), (m, moved) => {
                      setPulled(null)
                      const to = under(m)
                      if (!moved) setPick({ i, at: w.at, x: m.clientX, y: m.clientY })
                      else if (to >= 0 && to !== i) lead(i, w.at, scenes[to]!.name)
                      else if (to < 0) lead(i, w.at, '')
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
            { label: tr('opens nothing'), on: !picked.buttons[pick.at]!.to, run: () => lead(pick.i, pick.at, '') },
            { label: tr('goes back'), on: picked.buttons[pick.at]!.to === '<', run: () => lead(pick.i, pick.at, '<') },
            null,
            ...[...spots.keys()].filter((n) => n !== pick.i).map((n) => ({ label: scenes[n]!.name, on: picked.buttons[pick.at]!.to === scenes[n]!.name, run: () => lead(pick.i, pick.at, scenes[n]!.name) })),
          ]} />
        </Floating>
      )}
    </div>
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
