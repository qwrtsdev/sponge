import { useEffect, useMemo, useReducer, useState, type PointerEvent as Press } from 'react'
import { tr, within } from '../../core/i18n.ts'
import { createPack } from '../../core/pack/create.ts'
import { HUD_PIECES, type HudPiece } from '../../core/templates/hud.ts'
import { GAME_PARTS, type GamePart } from '../../core/templates/parts.ts'
import { freeNumber, GROUPS, PIECES } from '../../core/templates/pieces.ts'
import { filesFor, skinOf, themeFiles, themeKey } from '../../core/templates/art.ts'
import { putComponent, type Component } from '../../core/ui/components.ts'
import { Library } from '../../core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../../core/ui/screen.ts'
import { dropComponent, listComponents } from '../../storage/components.ts'
import { Button, Icon, Switcher, Tool, useVoice } from '../kit.tsx'
import { LookSwitch } from '../start/LookSwitch.tsx'
import { FrameMaker } from './FrameMaker.tsx'
import { general, viewing } from '../prefs.ts'
import { menuPainter } from './preview.ts'
import { newScene } from './scenes.ts'
import { useWorkspace, ws } from '../workspace.ts'
import type { Need } from './stage.ts'

export interface Basic {
  kind: string
  icon: string
  label: string
  key: string
}
interface Entry {
  id: string
  group: string
  name: string
  help: string
  words: string
  icon?: string
  make?: () => Component
  /** Another component for its picture. */
  shot?: () => Component
  /** For the screen while playing, where it has its own place. */
  hud?: HudPiece
  /** Something that the game has already and that gets another look. */
  part?: GamePart
}

/** The scoreboard, the pause menu and the like are screens that the game has already. They are of no use in a menu. */
const sideOf = (e: Entry): 'menu' | 'hud' => (e.hud || e.part ? 'hud' : 'menu')

/** How much room a component wants, and whether it is something to press. */
export const needOf = (c: Component): Need => {
  const [w = 0, h = 0] = Array.isArray(c.body.size) ? c.body.size.map((v) => (typeof v === 'number' ? v : 0)) : []
  return { w, h, press: /common\.(button|close_button|scrolling_panel)|"type":"(button|toggle)"/.test(JSON.stringify([c.key, c.body, c.parts])) }
}

/** Draws a component by itself, as it will look in the menu. Without "done" some pictures of the game are still on their way. */
function pictureOf(c: Component, time?: number): { src: string; done: boolean } {
  const pack = createPack('x', '', () => '')
  pack.editTexts('x', themeFiles(ws.pack!))
  const need = needOf(c), w = Math.max(48, need.w + 8), h = Math.max(30, need.h + 8)
  pack.editTexts('x', [['ui/own.json', `{ "namespace": "own", "root": { "type": "panel", "size": [${w}, ${h}], "controls": [] } }`], ['ui/_ui_defs.json', '{ "ui_defs": ["ui/own.json"] }']])
  const library = new Library(packSources(pack), builtinLibrary()), root = openScreen(library, 'own.root', { width: w, height: h, sample: { values: {}, collections: {} } }).root!
  putComponent(pack, library, root, c)
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!
  ;[canvas.width, canvas.height] = [w * 2, h * 2]
  pen.scale(2, 2)
  pen.imageSmoothingEnabled = false
  let done = true
  menuPainter(pack, (name) => {
    if (ws.game.state !== 'on') return null
    const t = ws.pictures.texture(name)
    if (t === undefined) done = false
    return t
  })(pen, newScene({ kind: 'element', element: 'own.root' }), w, h, time === undefined ? {} : { time })
  return { src: canvas.toDataURL(), done }
}
const drawn = new Map<string, string>()

/** Everything that can be added, to click or to drag onto the preview. */
export function AddLibrary({ basics, close, onDraw, onPut, onScreen, onPart, onAim, onMenus }: {
  basics: Basic[]
  close: () => void
  onDraw: (kind: string, at?: PointerEvent) => void
  onPut: (c: Component, at?: PointerEvent) => void
  onScreen: (piece: HudPiece) => void
  onPart: (part: GamePart) => void
  /** A whole menu is no component, but this is where people look for one. */
  onMenus: (typed: string) => void
  /** While something is dragged: shows where it would go. Tells whether it can go there. */
  onAim: (at: PointerEvent | null, need: Need) => boolean
}) {
  const { style } = general.use(), { version } = useWorkspace(), skin = useMemo(() => skinOf(ws.pack!, style), [version, style]), { attempt } = useVoice(), [typed, setTyped] = useState(''), [framing, setFraming] = useState(false), [side, setSide] = useState<'menu' | 'hud'>(/^(hud|toast)$/.test(ws.currentScene.kind) ? 'hud' : 'menu'), [own, setOwn] = useState<Component[]>([]), look = () => attempt(async () => setOwn(await listComponents()))
  useEffect(() => void look(), [])
  const all = useMemo((): Entry[] => [
    ...basics.map((b) => ({ id: b.kind, group: tr('Basic'), name: b.label, help: b.key, words: b.kind, icon: b.icon })),
    ...own.map((c) => ({ id: `own:${c.name}`, group: tr('My components'), name: c.name, help: '', words: '', make: () => c })),
    ...PIECES.map((p) => ({ id: p.id, group: tr(GROUPS[p.group]), name: tr(p.name), help: tr(p.help), words: `${p.name} ${p.words ?? ''}`, make: () => p.make(freeNumber(ws.pack!), skin), ...(p.shot ? { shot: () => ({ name: p.id, key: p.id, body: p.shot!(skin), parts: {}, files: filesFor(p.shot!(skin)) }) } : {}) })),
    ...HUD_PIECES.map((p) => ({ id: `hud:${p.id}`, group: tr('HUD elements'), name: tr(p.name), help: tr(p.help), words: `${p.name} ${p.words} hud`, hud: p, make: () => ({ name: p.id, key: p.id, body: p.shot(skin), parts: {}, files: filesFor(p.shot(skin)) }) })),
    ...GAME_PARTS.map((p) => ({ id: `part:${p.id}`, group: tr('Vanilla HUD styles'), name: tr(p.name), help: tr(p.help), words: `${p.name} ${p.words} hud`, part: p, make: () => ({ name: p.id, key: p.id, body: p.shot(skin), parts: {}, files: filesFor(p.shot(skin)) }) })),
  ], [basics, own, skin])
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean), found = all.filter((e) => (words.length ? words.every((w) => `${e.name} ${e.group} ${e.help} ${e.words}`.toLowerCase().includes(w)) : sideOf(e) === side))
  const { used } = viewing.use(), last = words.length ? [] : used.flatMap((id) => found.filter((e) => e.id === id && e.make)).slice(0, 4)
  const add = (e: Entry, at?: PointerEvent): void => {
    if (e.make) viewing.set({ used: [e.id, ...used.filter((u) => u !== e.id)].slice(0, 8) })
    close()
    if (e.hud) onScreen(e.hud)
    else if (e.part) onPart(e.part)
    else e.make ? onPut(e.make(), at) : onDraw(e.id, at)
  }
  /** Follows the mouse with the picture. A press that does not move is a click. */
  const carry = (e: Entry, press: Press<HTMLButtonElement>): void => {
    if (press.pointerType !== 'mouse' || press.button !== 0 || e.hud) return
    const from = press.currentTarget, x = press.clientX, y = press.clientY, need = e.make ? needOf(e.make()) : { w: 0, h: 0, press: e.id === 'button' }
    let ghost: HTMLElement | null = null
    const move = (m: PointerEvent): void => {
      if (!ghost) {
        if (Math.hypot(m.clientX - x, m.clientY - y) < 6) return
        ghost = from.querySelector('.shot')!.cloneNode(true) as HTMLElement
        ghost.classList.add('carried')
        document.body.append(ghost)
        document.body.classList.add('carrying')
      }
      ghost.style.translate = `${m.clientX}px ${m.clientY}px`
      ghost.classList.toggle('off', !onAim(m, need))
    }
    const end = (m: PointerEvent | KeyboardEvent): void => {
      if (m instanceof KeyboardEvent && m.key !== 'Escape') return
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', end)
      removeEventListener('pointercancel', end)
      removeEventListener('keydown', end, true)
      if (!ghost) return
      ghost.remove()
      document.body.classList.remove('carrying')
      const fits = m instanceof PointerEvent && m.type === 'pointerup' && onAim(m, need)
      onAim(null, need)
      if (fits) add(e, m)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
    addEventListener('keydown', end, true)
  }
  const tile = (e: Entry) => (
    <div key={`${e.id} ${style}`} className="tile">
      <button type="button" title={e.icon ? `${e.name} (${e.help})` : e.help || e.name} aria-label={tr('Add {0}', within(e.name))} onPointerDown={(p) => carry(e, p)} onClick={() => add(e)}>
        <span className="shot">{e.icon ? <Icon name={e.icon} /> : <Shot entry={e} id={`${style} ${e.id}`} />}</span>
        <span className="cut">{e.name}</span>
      </button>
      {e.id.startsWith('own:') && <Tool tiny icon="trash" label={tr('Forget {0}', e.name)} onClick={() => void dropComponent(e.name).then(look)} />}
    </div>
  )
  const groups = [...new Set(found.map((e) => e.group))]
  return (
    <div className="library">
      <input className="field" type="search" autoFocus placeholder={tr('Search components')} aria-label={tr('Search components')} value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && found[0] && add(found[0])} />
      <Switcher label={tr('Where it belongs')} value={words.length ? ('' as 'menu') : side} options={[['menu', tr('For menus')], ['hud', tr('Screens of the game')]]} onChange={(v) => (setSide(v), setTyped(''))} />
      <div className="row small look"><span className="muted">{tr('Look')}</span><LookSwitch /></div>
      <div className="row makers"><Button plain icon="frame" onClick={() => setFraming(true)}>{tr('Draw a frame')}</Button><Button plain icon="colors-swatch" onClick={() => (close(), document.dispatchEvent(new Event('sponge:theme')))}>{tr('Menu theme')}</Button></div>
      {framing && <FrameMaker onClose={() => setFraming(false)} onDone={(c) => (setFraming(false), close(), onPut(c))} />}
      <div className="scroll">
        {last.length > 0 && <section><h4>{tr('Recently used')}</h4><div className="tiles">{last.map(tile)}</div></section>}
        {groups.map((g) => <section key={g}><h4>{g}</h4><div className="tiles">{found.filter((e) => e.group === g).map(tile)}</div></section>)}
        {!found.length && <p className="empty">{tr('Nothing found')}</p>}
        {words.length > 0 && <Button plain icon="search" onClick={() => (close(), onMenus(typed.trim()))}>{tr('Look for whole menus')}</Button>}
      </div>
    </div>
  )
}

/** Drawn when it is seen for the first time, and then kept. */
function Shot({ entry, id }: { entry: Entry; id: string }) {
  const { version, game } = useWorkspace(), own = entry.id.startsWith('own:'), key = `${id} ${game.state} ${themeKey(ws.pack!)}`, [shot, setShot] = useState<{ key: string; src: string; done: boolean } | null>(null), [arrived, again] = useReducer((n: number) => n + 1, 0)
  // pictures of the game come one after the other
  useEffect(() => {
    ws.onPicture.add(again)
    return () => void ws.onPicture.delete(again)
  }, [])
  const src = (own ? null : drawn.get(key)) ?? (shot?.key === key ? shot.src : null)
  useEffect(() => {
    if (drawn.has(key) || (shot?.key === key && shot.done)) return
    const wait = setTimeout(() => {
      try {
        const now = pictureOf((entry.shot ?? entry.make)!(), entry.group === tr(GROUPS.move) ? 0.6 : undefined)
        if (!own && now.done) drawn.set(key, now.src)
        setShot({ key, ...now })
      } catch {
        // a component that cannot be drawn alone still has its name
      }
    })
    return () => clearTimeout(wait)
  }, [key, version, arrived])
  return src ? <img src={src} alt="" draggable={false} /> : null
}
