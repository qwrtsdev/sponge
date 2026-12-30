import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { tr, within } from '../../core/i18n.ts'
import { rename, set, type Json, type JsonObject } from '../../core/json.ts'
import type { El } from '../../core/ui/build.ts'
import { around, arrange, type Arrange } from '../../core/ui/arrange.ts'
import { addChild, addPixels, duplicateEl, freeName, listTarget, nodeValue, ownValue, removeEl, renameEl, setProps, targetOf } from '../../core/ui/edit.ts'
import { relayer, type Way } from '../../core/ui/layers.ts'
import { keyOf, zoomBy } from '../../core/keys.ts'
import { putComponent, takeComponent, type Component } from '../../core/ui/components.ts'
import { freeButton, isFreeBody } from '../../core/ui/free.ts'
import { isObject } from '../../core/ui/library.ts'
import { autoLayout, swapEntries } from '../../core/ui/auto.ts'
import { aroundOf, isControl, isGroup, isWindow, roomIn } from '../../core/ui/group.ts'
import { copyExample, deleteExample, SHARED } from './addMenu.ts'
import { unwrap, wrapThem, type Around } from '../../core/ui/wrap.ts'
import { rowOf, swapRows } from './sent.ts'
import { expand } from '../../core/templates/flow.ts'
import { stackAxis } from '../../core/ui/layout.ts'
import { keepComponent } from '../../storage/components.ts'
import { safeOf, type Safe } from '../../core/ui/safe.ts'
import { drawnOn, guiSize, type Screen } from '../../core/ui/screen.ts'
import { Choice, Edge, Floating, Button, Icon, MenuList, middle, Pop, Tool, useNarrow, useVoice, type MenuItem } from '../kit.tsx'
import { canBeQr } from '../../core/templates/pause.ts'
import { fillPictures, HUD, LOADING, NPC, PAUSE, TOAST, type PlainId } from '../start/kits.ts'
import { copied, copyElement, type CopiedElement } from '../copied.ts'
import { theStage } from '../wiki/lessons.ts'
import { flipbook } from '../pixel/flipbook.ts'
import { layoutOf } from '../../core/templates/menus.ts'
import { bring, broughtText, fromComputer } from '../files/bring.ts'
import { chooseFiles, PICTURES } from '../files/choose.ts'
import { encodePng, pngSize } from '../../core/pixel/png.ts'
import { Flow } from './Flow.tsx'
import { MenuLibrary } from './MenuLibrary.tsx'
import { Conditions } from './Rules.tsx'
import { drawnByGame, freeSceneName, isSent, newScene, nextScene, sampleOf, type Scene } from './scenes.ts'
import { useWorkspace, ws } from '../workspace.ts'
import { ARRANGE, Inspector } from './Inspector.tsx'
import { ScenePanel } from './Scenes.tsx'
import type { Chosen } from '../files/Code.tsx'
import { download } from '../App.tsx'
import { general, viewing, type Mode } from '../prefs.ts'
import { playSound } from '../files/Sounds.tsx'
import { Screens } from './Screens.tsx'
import { putHudPiece, type HudPiece } from '../../core/templates/hud.ts'
import { openingOf, setOpening } from '../../core/templates/opening.ts'
import { putPart, type GamePart } from '../../core/templates/parts.ts'
import { skinOf } from '../../core/templates/art.ts'
import { AddLibrary, needOf } from './AddLibrary.tsx'
import { OwnPicture } from './OwnPicture.tsx'
import { ServerCode } from './ServerCode.tsx'
import { Stage, type View } from './stage.ts'
import { iconOf, note, Tree } from './Tree.tsx'

const Code = lazy(() => import('../files/Code.tsx'))

/** Name, size of the display, whether it is a computer, and by how much the game enlarges there if that is not the most it could. */
export const DEVICES = [
  ['pc', tr('Computer, 1920 x 1080'), 1920, 1080, true, 0], ['laptop', tr('Laptop, 1366 x 768'), 1366, 768, true, 0], ['tv', tr('TV, 3840 x 2160'), 3840, 2160, true, 0], ['small', tr('Smallest computer window'), 376, 250, true, 0],
  ['phone', tr('Phone, 2400 x 1080'), 2400, 1080, false, 0], ['tablet', tr('Tablet, 2360 x 1640'), 2360, 1640, false, 4], ['tiny', tr('Smallest phone'), 320, 210, false, 0],
] as const

export const BACKDROPS = [['world', tr('Landscape')], ['dark', tr('Dark')], ['light', tr('Light')], ['none', tr('Checkered')]] as const

type Device = (typeof DEVICES)[number]
/** What the game would show on a device. A tablet has the menus of a computer, seen on an iPad. */
export function screenFor(device: Device, scene: Scene, path: string): Pick<View, 'width' | 'height' | 'sample' | 'root'> & { safe: Safe | null } {
  const { w: width, h: height } = guiSize(device[2], device[3], device[4], device[5]), { sample, root } = sampleOf(scene, device[4] ? {} : device[0] === 'tablet' ? { $touch: true } : { $touch: true, $desktop_screen: false, $pocket_screen: true }, ws.scenes)
  // one element alone: the chosen one, or the first of this file
  const own = root || [...ws.library.defs.values()].find((d) => d.parts.at(-1)?.file === path && d.parts.at(-1)?.body.anim_type === undefined)?.id || ''
  // a computer covers nothing while playing, and an element alone is no screen
  const playing = scene.kind === 'hud' || scene.kind === 'toast', safe = scene.kind === 'element' || (playing && device[4] && device[0] !== 'tv') ? null : safeOf(device[0] === 'tv' ? 'tv' : device[4] ? 'computer' : 'touch', width, height, playing)
  return { width, height, sample, root: own, safe }
}

const NEW: Record<string, { icon: string; label: string; body: JsonObject }> = {
  panel: { icon: 'panel', label: tr('Panel'), body: { type: 'panel' } },
  label: { icon: 'label', label: tr('Text'), body: { type: 'label', text: 'Text', layer: 1 } },
  image: { icon: 'image', label: tr('Picture'), body: { type: 'image', texture: '', layer: 1 } },
  stack: { icon: 'rows', label: tr('Stack'), body: { type: 'stack_panel', orientation: 'vertical' } },
  button: { icon: 'button', label: tr('Button'), body: {} },
}

const MODES = [['design', 'image', tr('Preview')], ['split', 'columns', tr('Code beside the preview')], ['below', 'rows', tr('Code below the preview')], ['code', 'code', tr('Code')]] as const
const BASICS = Object.entries(NEW).map(([kind, n]) => ({ kind, icon: n.icon, label: n.label, key: ({ panel: 'R', label: 'T', image: 'I', stack: 'S', button: 'B' } as Record<string, string>)[kind]! }))

const buttonsIn = (el: El): El[] => (freeButton(el) === el ? [el] : el.children.flatMap(buttonsIn))
/** Buttons without a number get new ones, behind those that are there. */
const unnumbered = (v: Json): Json => (Array.isArray(v) ? v.map(unnumbered) : isObject(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'collection_index' ? -1 : unnumbered(x)])) : v)

export function UiEditor({ path, onExport, onTrial }: { path: string; onExport: () => void; onTrial: () => void }) {
  const w = useWorkspace(), { attempt, tell, ask } = useVoice()
  const o = viewing.use(), option = viewing.set, narrow = useNarrow()
  const [play, setPlay] = useState(false), [hand, setHand] = useState(false), [state, setState] = useState<View['state']>('default'), [tick, setTick] = useState(0)
  const [menu, setMenu] = useState<{ el: El; x: number; y: number } | null>(null), [drawing, setDrawing] = useState<string | null>(null), [coding, setCoding] = useState(false), [screens, setScreens] = useState(false), [flow, setFlow] = useState(false), [library, setLibrary] = useState<PlainId | 'new' | null>(null), [find, setFind] = useState('')
  const host = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), [slot, setSlot] = useState<HTMLElement | null>(null)
  // the panel on the left can be closed and opened at any time
  useLayoutEffect(() => setSlot(document.getElementById('side-slot')))

  /** Opens a picture in the pixel editor. One that the pack does not have can be made, which is how packs replace pictures of the game. */
  const [missing, setMissing] = useState<string | null>(null)
  const drawOn = (name: string) => {
    const own = ws.pack!.texturePath(name)
    own ? ws.open(own) : setMissing(name)
  }
  const renaming = useRef<(el: El) => unknown>(() => undefined)
  const draw_ = useRef(drawOn)
  draw_.current = drawOn

  const scene = w.currentScene, device = DEVICES.find((d) => d[0] === o.device) ?? DEVICES[0]
  const view = useMemo((): View => {
    const all = screenFor(device, scene, path)
    return { ...all, inset: all.safe?.inset, safe: o.safe ? all.safe : null, play, state, outlines: o.outlines, backdrop: o.backdrop }
  }, [scene, device, play, state, o.outlines, o.safe, o.backdrop, path])

  useEffect(() => {
    if (o.mode === 'code' || !host.current) return
    const s = new Stage(host.current, view)
    stage.current = theStage.now = s
    if (import.meta.env.DEV) Object.assign(window, { stage: s }) // lets tests look inside
    s.onChange = () => setTick((t) => t + 1)
    s.onPlay = (text) => tell(text)
    s.onSound = playSound
    s.onPress = (nth) => {
      // some may be hidden, and others are there more than once
      const button = expand(ws.currentScene)[nth]?.from ?? nth, next = nextScene(ws.scenes, ws.scene, way.current, button)
      if (next === null) {
        if (ws.scenes[ws.scene]!.buttons[button]?.to !== '<') return false
        tell(tr('This leads back to the menu before. You began with this one'))
        return true
      }
      way.current = ws.scenes[ws.scene]!.buttons[button]!.to === '<' ? way.current.slice(0, -1) : [...way.current, ws.scene]
      ws.setScenes(ws.scenes, next)
      return true
    }
    s.onPicture = (name) => draw_.current(name)
    s.onText = (el) => {
      ws.select([el.id])
      writing()
    }
    s.onMenu = (el, x, y) => setMenu({ el, x, y })
    return () => {
      s.destroy()
      stage.current = theStage.now = null
    }
  }, [o.mode === 'code'])
  useEffect(() => stage.current?.set(view), [view, o.mode])
  useEffect(() => stage.current?.refresh(), [w.version])

  useEffect(() => stage.current?.setHand(hand), [hand, o.mode])
  // buttons are to be pressed there
  useEffect(() => void (play && setHand(false)), [play])

  // the examples that were gone through in "Try it". Afterwards the first one is there again
  const way = useRef<number[]>([])
  useEffect(() => {
    if (!play) return
    way.current = []
    return () => void (way.current.length && ws.setScenes(ws.scenes, way.current[0]!))
  }, [play])

  const screen: Screen | null = stage.current?.screen ?? null
  // where the selected element is written. Kept while only the code is open, which has no preview to ask
  const place = useRef<Chosen | null>(null)
  if (!w.selected.length) place.current = null
  else if (screen) {
    const el = stage.current!.chosen.at(-1), t = el && ws.pack ? targetOf(ws.pack, el) : null
    if (el) place.current = t && ws.pack!.has(t.file) ? { file: t.file, path: t.path, name: el.name } : null
  }
  const draw = useCallback((kind: string) => {
    const s = stage.current
    if (!s) return
    setHand(false)
    setDrawing(kind)
    s.drawing = (box, parent) => {
      setDrawing(null)
      void attempt(() => create(s, kind, parent, box))
      // a text is written at once, as in other programs
      if (kind === 'label' && stage.current) return void writing()
      // nobody sees a picture before it is chosen. The panel shows the field for it a moment later
      if (kind !== 'image') return
      viewing.set({ dock: true })
      setTimeout(() => document.querySelector<HTMLElement>('.right .choose-picture')?.click(), 80)
    }
  }, [attempt])

  /** Files from the computer: into the pack, and the pictures into the menu too. */
  const putFiles = async (files: File[], at: MouseEvent | null): Promise<void> => {
    const got = await bring(files)
    got.pictures.forEach((texture, i) => putPicture(stage.current, texture, at, i * 8))
    tell(broughtText(got))
  }
  /** By a key it happens without anybody meaning it, and undo is only for the pack. */
  const marked = (what: 'locked' | 'hidden'): void => {
    const some = ws.selected, on = !ws[what].has(some[0]!)
    ws.toggleMark(what, some)
    if (on) tell(what === 'locked' ? tr('Locked') : tr('Hidden here, players still see it'), false, { label: tr('Undo'), run: () => ws.toggleMark(what, some) })
  }
  const actNow = useRef<ReturnType<typeof actions> | null>(null)
  // one from the list of files, which was dragged here. With frames it plays
  useEffect(() => {
    const put = (e: Event) => void attempt(async () => {
      const { texture, at } = (e as CustomEvent<{ texture: string; at: PointerEvent | null }>).detail, path = ws.pack!.texturePath(texture), doc = path ? await ws.doc(path) : null
      if (!path || doc?.cells?.kind !== 'frames' || doc.cellCount < 2) return putPicture(stage.current, texture, at)
      if (stage.current?.view.play) return
      const base = flipbook(path, doc), name = base.split('.').pop()!
      actNow.current!.component({ name, key: `${name}@${base}`, body: { layer: 1 }, parts: {}, files: [] }, at ?? undefined)
    })
    document.addEventListener('sponge:picture', put)
    return () => document.removeEventListener('sponge:picture', put)
  }, [attempt])
  const act = useMemo(() => actions(() => stage.current, attempt, tell, ask), [attempt, tell, ask])
  actNow.current = act
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = stage.current, t = e.target as HTMLElement, key = keyOf(e)
      if (!s || t.closest('input:not([type=checkbox]):not([type=radio]), textarea, select, .cm-editor, dialog, .pop')) return
      // over the menu lies the flow, so nobody sees what a key would change in it
      if (flow) return void (key === 'Escape' && !e.defaultPrevented && setFlow(false))
      s.key(e, true)
      const mod = e.ctrlKey || e.metaKey, far = e.shiftKey ? 10 : 1
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far] }
      if (key === 'Escape') {
        if (drawing) s.cancel(), setDrawing(null)
        else if (hand) setHand(false)
        else if (play) setPlay(false)
        else act.parent()
      } else if (play && !(key === 'p' || key === ' ' || zoomBy(e) || (mod && (key === '0' || key === '1')))) return
      else if (key === 'Enter' && !t.closest('button, summary, a')) {
        const el = s.chosen.at(-1), name = el && s.pictureIn(el)
        if (!name) return
        draw_.current(name)
      } else if (key === 'Delete' || key === 'Backspace') act.remove()
      else if (key === 'F2') { const el = s.find(ws.selected.at(-1) ?? ''); if (el) void renaming.current(el) }
      else if (mod && key === 'd') act.duplicate()
      else if (mod && key.toLowerCase() === 'g') e.shiftKey ? act.ungroup() : act.wrap('group')
      else if (!e.altKey && (key === ']' || key === '[')) act.layer(key === ']' ? (mod ? 'forward' : 'front') : mod ? 'backward' : 'back')
      else if (mod && key === 'c') act.copy()
      // without a copied element it may be a picture from another program, see below
      else if (mod && key === 'v' && copied.element) act.paste()
      else if (mod && key === 'x' && !s.chosen.some(isWindow)) act.copy(), act.remove()
      else if (mod && (key === '0' || key === '1')) key === '0' ? s.fit() : s.setZoom(1)
      else if (zoomBy(e)) s.setZoom(s.zoom * zoomBy(e)!)
      else if (arrows[key] && ws.selected.length && !t.closest('[role=tree]')) void attempt(() => s.nudge(...arrows[key]!))
      else if (!mod && !e.altKey && key === 'p') setPlay((p) => !p)
      else if (!mod && !e.altKey && (key === 'l' || key === 'H') && ws.selected.length) marked(key === 'l' ? 'locked' : 'hidden')
      else if (!mod && !e.altKey && key === 'A') act.auto()
      else if (!mod && !e.altKey && key === 'X') act.swap()
      else if (!mod && !e.altKey && key === 'h') setHand((h) => !h)
      else if (!mod && !e.altKey && key === 'v') setHand(false)
      else if (!mod && { r: 'panel', t: 'label', i: 'image', s: 'stack', b: 'button' }[key]) draw({ r: 'panel', t: 'label', i: 'image', s: 'stack', b: 'button' }[key]!)
      else if (key === ' ') void 0
      else return
      e.preventDefault()
    }
    const up = (e: KeyboardEvent) => stage.current?.key(e, false)
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'))
      if (!files.length && copied.pixels) files.push(new File([encodePng(copied.pixels)], 'pasted.png', { type: 'image/png' }))
      if (files.length && !flow && !play && !(e.target as Element).closest?.('input, textarea, .cm-editor, dialog')) void attempt(() => putFiles(files, null))
    }
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('paste', paste)
    return () => (removeEventListener('keydown', down), removeEventListener('keyup', up), removeEventListener('paste', paste))
  }, [act, attempt, draw, drawing, flow, hand, play])

  const renameIt = (el: El) => attempt(async () => {
    const t = targetOf(ws.pack!, el)
    if (!t || t.borrowed) throw new Error(tr('Elements of the game cannot be renamed'))
    const name = await ask({ title: tr('Rename'), text: tr('Bindings and other elements that use this name change with it.'), yes: tr('Rename'), field: { label: tr('Name'), value: el.name, check: (v) => (/^[\w$-]+$/.test(v.trim()) ? null : tr('A name may only have letters, numbers and _')) } })
    if (name === null || name.trim() === el.name) return
    ws.apply('Rename', renameEl(ws.pack!, el, name.trim(), String(t.path.at(-1)).split('@')[1] ?? null).edits)
    ws.select([el.id.replace(/[^/]*$/, (last) => name.trim() + last.slice(el.name.length))])
  })
  renaming.current = renameIt
  const saveComponent = (el: El) => attempt(async () => {
    const name = await ask({ title: tr('Save as component'), text: tr('With its parts and pictures, for any pack.'), yes: tr('Save'), field: { label: tr('Name'), value: el.name, check: (v) => (v.trim() ? null : tr('Write a name')) } })
    if (name === null) return
    const c = takeComponent(ws.pack!, ws.library, el, name.trim())
    if (!c) throw new Error(tr('This one belongs to the game and cannot be saved'))
    await keepComponent(c)
    tell(tr('Saved in “My components”'))
  })
  const boxing = (off: boolean, empty: boolean): MenuItem => ({ label: tr('Wrap in'), icon: 'frame', off, items: [
    { label: tr('Panel'), icon: 'frame', run: () => act.wrap('panel') },
    { label: tr('Scroll area'), icon: 'scroll-vertical', run: () => act.wrap('scroll') },
    { label: tr('Button'), icon: 'button', run: () => act.wrap('button') },
    null,
    { label: tr('Unwrap'), icon: 'arrow-up', off: empty, run: act.unwrap },
  ] })
  const grouping = (off: boolean, no: boolean): MenuItem[] => [
    { label: tr('Group'), icon: 'group', keys: 'Ctrl G', off, run: () => act.wrap('group') },
    { label: tr('Ungroup'), icon: 'ungroup', keys: 'Ctrl Shift G', off: no, run: act.ungroup },
  ]
  const ordering = (off: boolean): MenuItem => ({ label: tr('Order'), icon: 'layers', off, items: [
    { label: tr('Bring to front'), icon: 'arrow-bar-up', keys: ']', run: () => act.layer('front') },
    { label: tr('Bring forward'), icon: 'arrow-up', keys: 'Ctrl ]', run: () => act.layer('forward') },
    { label: tr('Send backward'), icon: 'arrow-down', keys: 'Ctrl [', run: () => act.layer('backward') },
    { label: tr('Send to back'), icon: 'arrow-bar-down', keys: '[', run: () => act.layer('back') },
  ] })
  /** A click takes a button as a whole. This is the way to what is in it, for everybody who does not know Ctrl and click. */
  const parts = (el: El): MenuItem[] => {
    const all = stage.current?.partsIn(el).slice(0, 12) ?? []
    return all.length ? [{ label: tr('Select inside'), icon: 'arrow-down', items: all.map((p) => ({ label: middle(note(p, stage.current!.screen).trim() || p.name, 28), icon: iconOf(p), run: () => ws.select([p.id]) })) }] : []
  }
  const items = (el: El): (MenuItem | null)[] => [
    { label: tr('Select parent'), icon: 'arrow-up', keys: 'Esc', off: !el.parent, run: act.parent },
    ...parts(el),
    { label: tr('Show code'), icon: 'code', run: act.code },
    { label: tr('Edit picture'), icon: 'brush', keys: 'Enter', off: !stage.current?.pictureIn(el), run: () => drawOn(stage.current!.pictureIn(el)!) },
    null,
    { label: tr('Copy'), icon: 'copy', keys: 'Ctrl C', run: act.copy },
    { label: tr('Paste'), icon: 'clipboard', keys: 'Ctrl V', off: !copied.element, run: act.paste },
    { label: tr('Rename'), icon: 'text-cursor-input', keys: 'F2', run: () => void renameIt(el) },
    { label: tr('Duplicate'), icon: 'images', keys: 'Ctrl D', run: act.duplicate },
    { label: tr('Auto layout'), icon: 'layout', keys: 'Shift A', run: act.auto },
    ...(ws.selected.length === 2 ? [{ label: tr('Swap positions'), icon: 'repeat', keys: 'Shift X', run: act.swap }] : []),
    // a button is no group, so there is nothing to take apart
    ...grouping(false, !isGroup(el)).slice(0, isControl(el) ? 1 : 2),
    boxing(false, !el.children.length),
    { label: tr('Reuse'), icon: 'repeat', items: [
      { label: tr('Make reusable'), icon: 'repeat', run: act.extract },
      { label: tr('Save as component…'), icon: 'blocks', run: () => void saveComponent(el) },
    ] },
    ordering(false),
    null,
    { label: ws.locked.has(el.id) ? tr('Unlock') : tr('Lock'), icon: ws.locked.has(el.id) ? 'unlock' : 'lock', keys: 'L', run: () => ws.toggleMark('locked', ws.selected) },
    { label: ws.hidden.has(el.id) ? tr('Show') : tr('Hide'), icon: ws.hidden.has(el.id) ? 'eye' : 'eye-off', keys: 'Shift H', run: () => ws.toggleMark('hidden', ws.selected) },
    null,
    { label: tr('Delete'), icon: 'trash', keys: 'Del', bad: true, run: act.remove },
  ]

  // always there, so that everybody sees what is possible. What needs a selection waits for one
  const some = w.selected.length, none = !some, align = (how: Arrange, icon: string, label: string): MenuItem => ({ label, icon, run: () => act.arrange(how) })
  const arranging: (MenuItem | null)[] = [
    { label: tr('Auto layout'), icon: 'layout', keys: 'Shift A', off: none, run: act.auto },
    { label: tr('Swap positions'), icon: 'repeat', keys: 'Shift X', off: some !== 2, run: act.swap },
    null,
    { label: tr('Align'), icon: 'align-start-vertical', off: none, items: ARRANGE.filter(([how]) => /start|middle|end$/.test(how)).map((a) => align(...a)) },
    { label: tr('Same size'), icon: 'scale', off: some < 2, items: ARRANGE.filter(([how]) => how.endsWith('same')).map((a) => align(...a)) },
    { label: tr('Distribute'), icon: 'align-horizontal-space-between', off: some < 3, items: ARRANGE.filter(([how]) => how.endsWith('spread')).map((a) => align(...a)) },
    ordering(none),
    ...grouping(none, none),
    boxing(none, none),
    null,
    { label: tr('Lock'), icon: 'lock', keys: 'L', off: none, run: () => ws.toggleMark('locked', ws.selected) },
    { label: tr('Hide'), icon: 'eye-off', keys: 'Shift H', off: none, run: () => ws.toggleMark('hidden', ws.selected) },
  ]

  // as big as on the chosen device
  const shot = (only: boolean, copy = false) => attempt(async () => {
    const picture = stage.current!.picture(guiSize(device[2], device[3], device[4], device[5]).scale, only)
    if (copy) return void (await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]), tell(tr('Picture copied')))
    const where = await download(`${scene.name.replace(/§./g, '').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'menu'}.png`, await picture)
    if (where) tell(where)
  })
  const gameForm = drawnByGame(ws.pack!, scene)
  const show = (mode: Mode) => option({ mode, ...(mode === 'split' || mode === 'below' ? { code: mode } : {}) }), both = o.mode === 'split' || o.mode === 'below'
  const more: (MenuItem | null)[] = [
    ...(narrow && scene.kind !== 'element' ? [{ label: tr('Code for the server'), icon: 'server', run: () => setCoding(true) }] : []),
    ...(narrow ? [{ label: tr('Flow'), icon: 'git-branch', run: () => setFlow(true) }, null] : []),
    { label: tr('Opening transition'), icon: 'sparkles', items: ([['game', tr('Slide (game default)')], ['fade', tr('Fade only')], ['none', tr('No transition')]] as const).map(([how, label]) => ({ label, on: openingOf(ws.pack!) === how, run: () => {
      setOpening(ws.pack!, how)
      tell(tr('Counts for all forms. See it in the game'))
    } })) },
    { label: tr('Reference picture…'), icon: 'layers', run: () => void attempt(async () => { const [f] = await chooseFiles(PICTURES); if (f) await ws.setReference(f) }) },
    null,
    { label: tr('Save as picture'), icon: 'image', items: [
      { label: tr('Whole screen'), icon: 'computer', run: () => void shot(false) },
      { label: tr('Menu only'), icon: 'crop', run: () => void shot(true) },
    ] },
    { label: tr('Copy picture'), icon: 'copy', run: () => void shot(false, true) },
  ]

  return (
    <div className="work" data-dock={o.dock} style={o.mode === 'code' ? { gridTemplateColumns: '1fr' } : undefined}>
      {slot && o.mode !== 'code' && createPortal(<Tree screen={screen} onMenu={(el, x, y) => setMenu({ el, x, y })} onRename={(el) => void renameIt(el)} onLayer={act.layer} />, slot)}
      <div className="center">
        <div className="bar roomy">
          <div className="group">
            {o.mode !== 'code' && (
              <Pop width={384} button={(b) => <Button data-tour="add" icon="plus" disabled={play} {...b}>{tr('Add')}</Button>}>
                {(close) => <AddLibrary basics={BASICS} close={close} onPut={act.component} onScreen={act.screen} onPart={act.part} onMenus={(typed) => (setFind(typed), setLibrary('new'))} onAim={(e, need) => stage.current?.aim(e, need) ?? false} onDraw={(kind, e) => {
                  const spot = e && stage.current?.spotAt(e, { w: 0, h: 0, press: kind === 'button' })
                  spot ? void attempt(() => create(stage.current!, kind, spot.into, { x: spot.x, y: spot.y, w: 0, h: 0 }, spot.free ? { anchor_from: 'top_left', anchor_to: 'top_left', offset: [spot.x - spot.box.x, spot.y - spot.box.y] } : {})) : draw(kind)
                }} />}
              </Pop>
            )}
          </div>
          {o.mode !== 'code' && (
            <>
              {!play && <div className="group hide-phone" role="group" aria-label={tr('Draw an element')}>
                {BASICS.map((k) => <Tool key={k.kind} icon={k.icon} label={k.label} keys={k.key} on={drawing === k.kind} onClick={() => (drawing === k.kind ? (stage.current?.cancel(), setDrawing(null)) : draw(k.kind))} />)}
              </div>}
              <span className="sep hide-phone" />
              <Pop menu button={(b) => <Button plain data-tour="arrange" className="word less" icon="layout" {...b} disabled={play}>{tr('Arrange')}</Button>}>{(close) => <MenuList close={close} items={arranging} />}</Pop>
              <Tool icon="hand" label={tr('Hand tool')} keys="H" on={hand} onClick={() => setHand(!hand)} />
              <span className="sep hide-phone" />
            </>
          )}
          <Pop width={350} button={(b) => <button type="button" className="btn plain example" data-tour="example" {...b}><span className="cut" style={{ maxWidth: 150 }}>{scene.name}</span><Icon name="chevron-down" size={12} /></button>}>
            {(close) => (
              <>
                <div className="row" style={{ padding: '4px 8px 8px', alignItems: 'end' }}>
                  <label className="label grow"><span>{tr('Menu')}</span><Choice label={tr('Example')} value={String(w.scene)} options={w.scenes.map((s, i) => [String(i), s.name] as const)} onChange={(i) => ws.setScenes(ws.scenes, Number(i))} /></label>
                  <Tool icon="plus" label={tr('Add menu')} onClick={() => (close(), setLibrary('new'))} />
                </div>
                <ScenePanel scene={scene} />
              </>
            )}
          </Pop>
          {o.mode !== 'code' && (
            <>
              <Pop menu button={(b) => <Button plain data-tour="view" className="word less" icon="eye" {...b}>{tr('View')}</Button>}>
                {(close) => <MenuList close={close} items={[
                  ...(narrow ? [{ label: tr('Show'), icon: 'columns', items: MODES.map(([m, icon, label]) => ({ label, icon, on: o.mode === m, run: () => show(m) })) }] : []),
                  { label: tr('Screen size'), icon: 'computer', items: [...DEVICES.map((d) => ({ label: d[1], on: o.device === d[0], run: () => option({ device: d[0] }) })), null, { label: tr('All screen sizes'), run: () => setScreens(true) }] },
                  { label: tr('Button state'), icon: 'button', items: ([['default', tr('Normal')], ['hover', tr('Hovered')], ['pressed', tr('Pressed')]] as const).map(([id, label]) => ({ label, on: state === id, run: () => setState(id) })) },
                  { label: tr('Background'), icon: 'sun', items: BACKDROPS.map(([id, label]) => ({ label, on: o.backdrop === id, run: () => option({ backdrop: id }) })) },
                  { label: tr('Outlines'), icon: 'grid-3x3', on: o.outlines, run: () => option({ outlines: !o.outlines }) },
                  { label: tr('Safe areas'), icon: 'crop', on: o.safe, run: () => option({ safe: !o.safe }) },
                ]} />}
              </Pop>
              {screen?.all.some((e) => e.motions.length > 0 && isThere(e)) && <Tool data-tour="play" icon="sparkles" label={tr('Play animations')} disabled={play} onClick={() => stage.current?.playAnimations()} />}
              <Pop menu button={(b) => <Button plain className="word less" icon="more-vertical" {...b}>{tr('More')}</Button>}>{(close) => <MenuList close={close} items={more} />}</Pop>
              <Button plain data-tour="flow" className="word hide-phone" icon="git-branch" disabled={play} onClick={() => setFlow(true)}>{tr('Flow')}</Button>
              <Button data-tour="try" className="word go" icon={play ? 'pause' : 'play'} title={`${play ? tr('Back to editing') : tr('Try it')} (P)`} aria-pressed={play} onClick={() => setPlay(!play)}>{play ? tr('Back to editing') : tr('Try it')}</Button>
            </>
          )}
          <span className="grow" />
          {isSent(scene.kind) && <Tool data-tour="code" icon="server" className={o.mode === 'code' ? '' : 'hide-phone'} label={tr('Code for the server')} onClick={() => setCoding(true)} />}
          <div className={`group ${o.mode === 'code' ? '' : 'hide-phone'}`} data-tour="modes" role="group" aria-label={tr('View')}>
            {MODES.map(([m, icon, label]) => <Tool key={m} icon={icon} label={label} on={o.mode === m} onClick={() => show(m)} />)}
          </div>
        </div>
        <div className={both ? `split ${o.mode}` : ''} style={both ? undefined : { display: 'flex', flex: 1, minHeight: 0 }}>
          {o.mode !== 'code' && (
            <div className="view"><div ref={host} className="stage" style={{ flex: 1 }} tabIndex={0} role="application" aria-label={tr('Preview')} onDrop={(e) => {
              const files = [...e.dataTransfer.files], at = e.nativeEvent
              if (!fromComputer(e)) return
              e.preventDefault()
              void attempt(() => putFiles(files, at))
            }}>
              {stage.current && !screen?.root && <div className="empty" style={{ position: 'absolute', inset: 0 }}><p>{ws.game.state === 'on' || scene.kind === 'element' ? tr('There is no element "{0}".', view.root) : tr('This needs the game’s files. Turn them on in Settings.')}</p></div>}
            </div>{ws.reference && !play && <ReferenceBar />}</div>
          )}
          {both && <Edge of="script" />}
          {o.mode !== 'design' && <Suspense fallback={<div className="code" />}><Code path={path} chosen={place.current} /></Suspense>}
        </div>
      </div>
      {o.mode !== 'code' && <Edge of="dock" open={o.dock} onOpen={(dock) => option({ dock })} />}
      {o.mode !== 'code' && <div className="right"><Inspector stage={stage.current} screen={screen} version={tick + w.version} onArrange={act.arrange} steps={<div className="scroll" style={{ height: '100%' }}><Conditions scene={scene} />{gameForm && <div className="game-form"><p>{tr('Minecraft draws this form. Players need no pack for it.')}</p><Button icon="layout" onClick={() => setLibrary(scene.kind as PlainId)}>{tr('Choose a design')}</Button></div>}<Steps game={gameForm} hud={scene.kind === 'hud' || scene.kind === 'toast'} blank={scene.kind === 'form' && !scene.buttons.length && layoutOf(scene.title) === 'free'} onFlow={/^(form|input|confirm)$/.test(scene.kind) ? () => setFlow(true) : null} onTry={() => setPlay(true)} onExport={onExport} onTrial={onTrial} onMenu={scene.kind === 'element' ? () => setLibrary('new') : null} onCode={isSent(scene.kind) ? () => setCoding(true) : null} /></div>} /></div>}
      {flow && <Flow onClose={() => setFlow(false)} onOpen={(i) => (ws.setScenes(ws.scenes, i), setFlow(false))} onTry={(i) => (ws.setScenes(ws.scenes, i), setFlow(false), setPlay(true))} onAdd={() => setLibrary('new')} />}
      {library && <MenuLibrary {...(library === 'new' ? { flow, find } : { dress: library })} onClose={() => (setLibrary(null), setFind(''))} />}
      {screens && <Screens path={path} scene={scene} onClose={() => setScreens(false)} />}
      {missing && <OwnPicture name={missing} onClose={() => setMissing(null)} />}
      {coding && <ServerCode scene={scene} onClose={() => setCoding(false)} />}
      {menu && <Floating menu at={() => menu} onClose={() => setMenu(null)}><MenuList items={items(menu.el)} close={() => setMenu(null)} /></Floating>}
    </div>
  )
}

/** The way to a menu that works in the game, for as long as nothing is selected. */
function Steps({ game, hud, blank, onFlow, onTry, onExport, onTrial, onMenu, onCode }: { game: boolean; hud: boolean; blank: boolean; onFlow: (() => void) | null; onTry: () => void; onExport: () => void; onTrial: () => void; onMenu: (() => void) | null; onCode: (() => void) | null }) {
  const touch = matchMedia('(pointer: coarse)').matches
  return (
    <ol className="way">
      <li><strong>{tr('Edit the menu')}</strong><p>{blank ? tr('Press Add for a button, a text or a picture. Click it to change it in this panel.') : game ? tr('Choose a text. Its words are then in this panel.') : touch ? tr('Tap a text or picture. Its words are then in this panel. Drag to move.') : tr('Click a text or picture. Its words are then in this panel. Drag to move.')}</p></li>
      {onFlow && <li><strong>{tr('Add more pages')}</strong><p>{tr('Each menu is a page. In Flow you add menus and connect a button to the menu it opens.')}</p><Button icon="git-branch" onClick={onFlow}>{tr('Open Flow')}</Button></li>}
      {!hud && <li><strong>{tr('Try it')}</strong><p>{tr('Press the buttons like a player.')}</p><Button icon="play" onClick={onTry}>{tr('Start')}</Button></li>}
      {onCode && <li><strong>{tr('Test in Minecraft')}</strong><p>{tr('In a world of your own, without a server.')}</p><Button icon="gamepad" onClick={onTrial}>{tr('Show how')}</Button></li>}
      {onMenu ? <li><strong>{tr('Use it in a menu')}</strong><p>{tr('Minecraft shows an element only where another one uses it. For a menu that your server opens, begin with a blank menu.')}</p><Button icon="plus" onClick={onMenu}>{tr('Add menu')}</Button></li> : <li>
        <strong>{game ? tr('Open it from your server') : tr('Put it on your server')}</strong>
        <p>{game ? tr('This code shows it, with the words of your example.') : onCode ? tr('The pack is the look. The code opens it, with the words of your example.') : tr('Everybody who has the pack sees it. It needs no code.')}</p>
        <div className="row">
          {!game && <Button icon="download" onClick={onExport}>{tr('Export .mcpack')}</Button>}
          {onCode && <Button icon="server" onClick={onCode}>{tr('Show the code')}</Button>}
        </div>
      </li>}
    </ol>
  )
}

/** On the preview while there is a reference picture. Beside the canvas and not in it, because that takes every press. */
function ReferenceBar() {
  const { reference: r } = useWorkspace(), { ask, attempt } = useVoice()
  if (!r) return null
  return (
    <div className="reference" role="group" aria-label={tr('Reference picture')}>
      <Tool icon={r.shown ? 'eye' : 'eye-off'} label={r.shown ? tr('Hide the reference picture') : tr('Show the reference picture')} onClick={() => ws.changeReference({ shown: !r.shown })} />
      <input type="range" aria-label={tr('Opacity')} title={tr('Opacity')} min={0} max={100} step={5} value={Math.round(r.opacity * 100)} disabled={!r.shown || r.compare} onChange={(e) => ws.changeReference({ opacity: Number(e.target.value) / 100 })} />
      <Tool icon="shade" label={tr('Difference only')} on={r.compare} disabled={!r.shown} onClick={() => ws.changeReference({ compare: !r.compare })} />
      <Tool icon="close" label={tr('Remove reference')} onClick={() => void attempt(async () => {
        if ((await ask({ title: tr('Remove the reference picture?'), yes: tr('Remove reference image') })) !== null) await ws.setReference(null)
      })} />
    </div>
  )
}

// ---- actions on the selection ----

type Attempt = ReturnType<typeof useVoice>['attempt']

/** Makes a new element inside {@link parent}. A box without a size is a plain click and gets a usual size. */
function create(s: Stage, kind: string, parent: El, box: { x: number; y: number; w: number; h: number }, more: JsonObject = {}): void {
  while (parent.parent && !listTarget(ws.pack!, parent)) parent = parent.parent
  const pb = s.boxOf(parent)!, used = new Set(parent.children.map((c) => c.name)), stacked = parent.type === 'stack_panel', drawn = box.w > 2 && box.h > 2
  const size = drawn ? [box.w, box.h] : kind === 'label' ? null : kind === 'button' ? [80, 24] : kind === 'image' ? [32, 32] : [100, 60]
  const body: JsonObject = { ...structuredClone(NEW[kind]!.body), ...more }
  if (size) body.size = stacked && !drawn && stackAxis(parent) === 1 ? ['100%', size[1]!] : size
  else if (drawn || kind === 'label') body.size = ['default', 'default']
  if (!stacked && drawn) Object.assign(body, { anchor_from: 'top_left', anchor_to: 'top_left', offset: [Math.round(box.x - pb.x), Math.round(box.y - pb.y)] })
  let key = freeName(used, kind === 'label' ? 'text' : kind)
  // in a free menu it is one that the server knows. It gets its number afterwards, see renumber
  const mark = kind === 'button' && isFreeBody(parent) ? parent.chain.map((p) => JSON.stringify(p.body.controls ?? []).match(/@(menus\.(?:mc_)?(?:card_)?free_button)"/)?.[1]).find(Boolean) ?? (parent.chain.some((p) => String(p.path[0]).startsWith('mc_')) ? 'menus.mc_free_button' : 'menus.free_button') : null
  if (mark) {
    key += `@${mark}`
    body.collection_index = -1
    if (!drawn) body.size = [84, 48]
    // a picture that is chosen later brings its place along, see faceFor
    if (!mark.includes('card_')) body.$face = mark.replace('free_button', 'plain_face')
    if (!body.anchor_from) Object.assign(body, { anchor_from: 'top_left', anchor_to: 'top_left', offset: [Math.max(0, Math.round((pb.w - 84) / 2)), Math.max(0, Math.round((pb.h - 48) / 2))] })
  } else if (kind === 'button') {
    key += '@common.button'
    const face = (color: number[]) => ({ type: 'panel', controls: [{ back: { type: 'image', texture: 'textures/ui/White', color, keep_ratio: false } }, { text: { type: 'label', text: 'Button', layer: 1 } }] })
    Object.assign(body, { $pressed_button_name: 'button.form_button_click', controls: [{ default: face([0.25, 0.25, 0.3]) }, { hover: face([0.4, 0.4, 0.48]) }, { pressed: face([0.18, 0.18, 0.22]) }] })
  }
  const r = addChild(ws.pack!, ws.library, parent, key, body), places = s.copies(parent)
  ws.apply(tr('Add {0}', within(NEW[kind]!.label)), r.edits)
  if (places > 1) s.onPlay(tr('This part is shared. It shows in {0} places', places))
  ws.select([`${parent.id}/${key.split('@')[0]}`])
}

/** A picture of the pack as a new element, where it was dropped or in the middle. As big as it is, or a half, a third … of it, so that pixels stay even. */
function putPicture(s: Stage | null, texture: string, at: MouseEvent | null, shift = 0): void {
  // in "Try it" nothing is changed
  if (!s?.screen?.root || s.view.play) return
  const r = s.host.getBoundingClientRect(), spot = s.spotAt(at ?? ({ clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 } as MouseEvent))
  if (!spot) return
  const path = ws.pack!.texturePath(texture), size = (path?.endsWith('.png') && pngSize(ws.pack!.bytes(path)!)) || { width: 32, height: 32 }, k = 1 / Math.ceil(Math.max(size.width, size.height) / 96), w = Math.max(3, Math.round(size.width * k)), h = Math.max(3, Math.round(size.height * k))
  create(s, 'image', spot.into, { x: spot.x - w / 2 + shift, y: spot.y - h / 2 + shift, w, h }, { texture })
}

/** The text of what is selected is ready to be written over. The panel shows it a moment later. */
function writing(): void {
  viewing.set({ dock: true })
  setTimeout(() => { const f = document.querySelector<HTMLTextAreaElement>('.right textarea'); f?.focus(); f?.select() }, 80)
}

/** Whether it can be seen, and not only one of the other menus in the same file. */
const isThere = (el: El): boolean => { for (let e: El | null = el; e; e = e.parent) if (!e.visible || e.offState) return false; return true }

function actions(get: () => Stage | null, attempt: Attempt, say: ReturnType<typeof useVoice>['tell'], ask: ReturnType<typeof useVoice>['ask']) {
  const main = () => get()?.chosen.at(-1), run = (work: (el: El, s: Stage) => void) => {
    const el = main(), s = get()
    if (el && s) void attempt(() => work(el, s))
  }
  const takeApart = (el: El, s: Stage): void => {
    const r = unwrap(ws.pack!, el, s.boxOf)
    inPlace(s, () => ws.apply(tr('Unwrap'), r.edits))
    ws.select(r.ids)
  }
  /** For a change after which everything should still stand where it was. In a part that is shared, places of another size can shift. */
  const inPlace = (s: Stage, change: () => void): void => {
    const before = drawnOn(s.next())
    change()
    const at = ws.pack!.version, after = drawnOn(s.next())
    if ([...before].some((x) => !after.has(x))) say(tr('Something has moved: the part is used in several places, or the order in a stack is another one now'), false, { label: tr('Undo'), run: () => ws.pack?.version === at && ws.undo() })
  }
  /** A copy that lies exactly on another element cannot be seen, so it goes a little to the side. */
  const aside = (id: string, label: string): void => {
    const s = get()!, now = s.next(), el = now.all.find((e) => e.id === id), boxOf = (e: El) => now.layout.boxes.get(e), b = el && boxOf(el), room = el?.parent && boxOf(el.parent)
    if (!el || !b || !room || s.inStack(el) || b.w >= room.w || !el.parent!.children.some((o) => { const c = o !== el && boxOf(o); return c && c.x === b.x && c.y === b.y })) return
    const o = Array.isArray(el.props.offset) ? el.props.offset : [], edits = setProps(ws.pack!, ws.library, el, { offset: [addPixels(o[0], 6), addPixels(o[1], 6)] })
    ws.apply(label, edits, true)
  }
  return {
    parent: () => run((el) => { const up = aroundOf(el); ws.select(up ? [up.id] : []) }),
    code: () => run((el) => {
      const t = targetOf(ws.pack!, el)
      if (t && ws.pack!.has(t.file)) ws.show(t.file, t.path)
      else throw new Error(tr('From the game: no code in your pack yet'))
    }),
    remove: () => run((_, s) => {
      const edits = new Map<string, string>(), fixed = s.chosen.find((e) => ws.isMarked('locked', e))
      if (fixed) throw new Error(tr('"{0}" is locked', fixed.name))
      // a row that the server sends: the pack has only one for all of them, so it goes from the example
      const rows = s.chosen.map((e) => s.sentRow(e))
      if (rows.every((r) => r !== null)) {
        const gone = new Set(rows.map((r) => r!.index)), left = <T,>(all: readonly T[]): T[] => all.filter((_, i) => !gone.has(i))
        ws.changeScenes(ws.scenes.map((x, i) => (i !== ws.scene ? x : rows[0]!.list === 'buttons' ? { ...x, buttons: left(x.buttons) } : { ...x, inputs: left(x.inputs ?? []) })), { label: tr('Delete') })
        return ws.select([])
      }
      // the window is the menu: without it the example would show the form of the game
      if (s.chosen.some(isWindow)) {
        if (ws.scenes.length < 2) throw new Error(tr('This is the only menu. Add another one first'))
        return deleteExample()
      }
      const places = Math.max(...s.chosen.map((e) => s.copies(e)))
      // the last ones first, so that the places of the others stay right
      for (const e of [...s.chosen].sort((a, b) => s.screen!.all.indexOf(b) - s.screen!.all.indexOf(a))) removeEl(ws.pack!, ws.library, e, edits)
      ws.apply('Delete', edits)
      // nothing, or a second press would take what is around it
      ws.select([])
      const at = ws.pack!.version
      if (places > 1) say(tr('It was in {0} places, which share one part', places), false, { label: tr('Undo'), run: () => ws.pack?.version === at && ws.undo() })
    }),
    duplicate: () => run((el) => {
      if (isWindow(el)) return void (copyExample() || say(SHARED))
      const r = duplicateEl(ws.pack!, el)
      ws.apply('Duplicate', r.edits)
      const id = `${el.parent!.id}/${String(r.path.at(-1)).split('@')[0]}`
      ws.select([id])
      aside(id, 'Duplicate')
    }),
    copy: () => run((el) => {
      if (isWindow(el)) throw new Error(tr('Ctrl D copies a whole menu'))
      const t = targetOf(ws.pack!, el)
      if (!t) return
      const body = el.where ? valueAt(t.file, t.path) : null
      const copy: CopiedElement = { name: el.name, key: String(t.path.at(-1)).split('/').pop()!, body: body ?? {}, sent: buttonsIn(el).map((b) => structuredClone(ws.currentScene.buttons[Number(b.props.collection_index)] ?? { text: '', picture: '' })) }
      copyElement(copy)
      void navigator.clipboard?.writeText(JSON.stringify({ [copy.key]: copy.body }, null, 2)).catch(() => {})
    }),
    paste: () => void attempt(() => {
      const s = get(), sel = s?.chosen.at(-1) ?? s?.middle(), clipboard = copied.element
      if (!clipboard || !s || !sel) return
      const el = roomIn(sel), { sent } = clipboard
      const into = s.inFree(listTarget(ws.pack!, el) && !['label', 'image'].includes(el.type) ? el : el.parent)!, name = freeName(new Set(into.children.map((c) => c.name)), clipboard.name), base = clipboard.key.split('@')[1], places = s.copies(into)
      const r = addChild(ws.pack!, ws.library, into, name + (base ? `@${base}` : ''), (sent.length ? unnumbered(clipboard.body) : clipboard.body) as JsonObject)
      ws.pack!.together(tr('Paste'), () => {
        ws.apply('Paste', r.edits)
        // the new ones come last. An action stays as long as its menu is there
        const first = ws.currentScene.buttons.length - sent.length, names = new Set(ws.scenes.map((x) => x.name))
        if (sent.length && isFreeBody(into)) ws.changeScene((x) => ({ ...x, buttons: x.buttons.map((b, n) => (n < first ? b : { ...structuredClone(sent[n - first]!), to: sent[n - first]!.to === '<' || names.has(sent[n - first]!.to ?? '') ? sent[n - first]!.to : '' })) }))
      })
      ws.select([`${into.id}/${name}`])
      aside(`${into.id}/${name}`, tr('Paste'))
      if (places > 1) say(tr('This part is shared. It shows in {0} places', places))
    }),
    /** Into the selected element, or where it was dropped, or into what is in the middle of the preview. */
    component: (c: Component, at?: PointerEvent) => void attempt(() => {
      const s = get(), sel = s?.chosen.at(-1), el = sel && roomIn(sel), need = needOf(c), spot = at ? s?.spotAt(at, need) : null
      const into = spot?.into ?? (el ? s!.inFree(listTarget(ws.pack!, el) && !['label', 'image'].includes(el.type) ? el : el.parent) : s?.middle(need))
      if (!into) throw new Error(tr('Select where it should go first'))
      const body: JsonObject = { ...c.body }, inside = (v: number, size: number, room: number) => Math.round(Math.max(0, Math.min(room - size, v - size / 2)))
      if (spot?.free) Object.assign(body, { anchor_from: 'top_left', anchor_to: 'top_left', offset: [inside(spot.x - spot.box.x, need.w, spot.box.w), inside(spot.y - spot.box.y, need.h, spot.box.h)] })
      // in front of what is there already
      const front = Math.max(0, ...s!.screen!.all.filter((e) => e.id.startsWith(`${into.id}/`)).map((e) => (s!.boxOf(e)?.layer ?? 0) - (s!.boxOf(into)?.layer ?? 0)))
      if (front) body.layer = Math.max(front + 1, Number(body.layer) || 0)
      let name = ''
      ws.pack!.together('Add component', () => (name = putComponent(ws.pack!, ws.library, into, { ...c, body })))
      ws.select([`${into.id}/${name}`])
      const places = s!.copies(into)
      if (places > 1) say(tr('This part is shared. It shows in {0} places', places))
    }),
    /** A piece for the screen while playing has its own place there. An example shows it at once. */
    screen: (piece: HudPiece) => void attempt(() => {
      const { name, mark, also } = putHudPiece(ws.pack!, piece, skinOf(ws.pack!, general.get().style)), title = tr(piece.name), all = [...ws.scenes], at = all.length
      const show = (name: string, words: string): unknown => all.push(newScene({ name: freeSceneName(all, name), kind: 'hud', title: words }))
      show(title, mark + piece.value)
      also.forEach((m, i) => show(`${title}, ${m.slice(0, -1)}`, m + piece.also![i]![1]))
      ws.open('ui/hud_screen.json')
      ws.setScenes(all, at)
      if (piece.id === 'map') void attempt(() => fillPictures(ws.pack!))
      // it can only be selected when the new example is drawn
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const el = get()?.screen?.all.find((e) => e.name === name)
        if (el) ws.select([el.id])
      }))
      say(mark ? tr('Titles that begin with {0} show it now', mark) : tr('It is always on the screen now'))
    }),
    /** Another look for something the game has. The example that shows it comes up, or a new one. */
    part: (part: GamePart) => void attempt(async () => {
      const q = part.asks, said = q ? await ask({ title: tr(q.title), text: tr(q.text), yes: tr('Add'), field: { label: tr(q.label), value: q.example, check: (v) => (canBeQr(v) ? null : tr('Up to 90 letters')) } }) : ''
      if (said === null) return
      putPart(ws.pack!, part, general.get().style, said || undefined)
      ws.open(part.file)
      const alone = { toast: TOAST, npc: NPC, loading: LOADING, pause: PAUSE }[part.id as 'toast']
      const shows = (s: Scene): boolean => (alone ? s.kind === part.id : s.kind === 'hud' && Boolean({ sidebar: s.sidebar.title, sidebar_logo: s.sidebar.title, actionbar: s.actionbar, boss: s.boss.text, chat: s.chat.length }[part.id as 'chat']))
      if (!ws.scenes.some(shows)) ws.setScenes([...ws.scenes, structuredClone(alone ?? HUD)], ws.scenes.length)
      else if (!shows(ws.currentScene)) ws.setScenes(ws.scenes, ws.scenes.findIndex(shows))
      say(tr('{0} looks like this everywhere now', tr(part.name)))
    }),
    /** What lies in front. Only the numbers for it change, and if that reaches something else, it is said. */
    layer: (way: Way, els?: El[]) => void attempt(() => {
      // a button of a free menu stands alone in its place, so the place is what lies beside the others
      const s = get()?.screen, some = els ?? (get()?.chosen ?? []).map((e) => (e.parent?.children.length === 1 && freeButton(e)) || e), el = some.at(-1)
      if (!s || !el?.parent) return
      const fixed = some.find((e) => ws.isMarked('locked', e))
      if (fixed) throw new Error(tr('"{0}" is locked', fixed.name))
      const { edits, crossed } = relayer(ws.pack!, ws.library, s, some, way)
      if (!edits.size) return say(way === 'front' || way === 'forward' ? tr('In "{0}" nothing lies in front of it', el.parent.name) : way === 'back' || way === 'backward' ? tr('In "{0}" nothing lies behind it', el.parent.name) : tr('It is there already'))
      ws.apply('Change layer', edits)
      const at = ws.pack!.version
      if (crossed) say(tr('"{0}" now covers "{1}", which belongs to something else', crossed.over, crossed.under), false, { label: tr('Undo'), run: () => ws.pack?.version === at && ws.undo() })
    }),
    /** Lines the selected ones up with the outermost of them, or a single one with what is around it. */
    arrange: (how: Arrange) => run((el, s) => {
      // as wide or high as the one that was selected last, whatever way its size is written
      if (how.endsWith('same')) {
        const axis = how[0] === 'x' ? 0 : 1, like = s.boxOf(el), edits = new Map<string, string>()
        for (const e of s.chosen) {
          const b = s.boxOf(e), now = ownValue(ws.pack!, e, 'size') ?? e.props.size, side = axis ? 'h' : 'w'
          if (e === el || !b || !like || ws.isMarked('locked', e) || Math.abs(b[side] - like[side]) < 0.01) continue
          const size = Array.isArray(now) && now.length === 2 ? [...now] : [Math.round(b.w), Math.round(b.h)]
          size[axis] = Math.round(like[side] * 100) / 100
          setProps(ws.pack!, ws.library, e, { size }, edits)
        }
        return ws.apply(tr('Same size'), edits)
      }
      const some = s.chosen.filter((e) => !ws.isMarked('locked', e) && !s.inStack(e) && s.boxOf(e)), to = some.length > 1 ? around(some.map((e) => s.boxOf(e)!)) : s.boxOf(el.parent ?? el), edits = new Map<string, string>()
      if (!some.length || !to) throw new Error(tr('The stack places this one itself'))
      arrange(some.map((e) => s.boxOf(e)!), how, to).forEach((by, i) => {
        const e = some[i]!, now = ownValue(ws.pack!, e, 'offset') ?? e.props.offset, o = Array.isArray(now) ? now : []
        if (by.x || by.y) setProps(ws.pack!, ws.library, e, { offset: [addPixels(o[0], by.x), addPixels(o[1], by.y)] }, edits)
      })
      ws.apply(how.endsWith('spread') ? tr('Distribute') : tr('Align'), edits)
    }),
    /** The selected ones, or what is in the selected panel, into a stack that keeps them apart. */
    auto: () => run((_, s) => {
      const r = autoLayout(ws.pack!, s.chosen, s.boxOf, s.reallyShown.bind(s))
      if (!r) throw new Error(tr('The game places these. Auto layout works on elements that you added'))
      ws.apply(tr('Auto layout'), r.edits)
      ws.select([r.id])
    }),
    /** Two elements take each other's place. */
    swap: () => run((_, s) => {
      const [a, b] = s.chosen, edits = new Map<string, string>()
      if (!a || !b || s.chosen.length !== 2) throw new Error(tr('Select two elements'))
      if (s.inStack(a) && a.parent === b.parent) {
        const [i, j] = [a, b].map((e) => rowOf(s.screen!.builder, e, ws.currentScene))
        if (i && j) return ws.changeScene((x) => swapRows(x, i, j))
        return ws.apply(tr('Swap positions'), swapEntries(ws.pack!, a, b))
      }
      const [p, q] = [s.boxOf(a), s.boxOf(b)]
      if (!p || !q || s.inStack(a) || s.inStack(b)) throw new Error(tr('The stack places this one itself'))
      const dx = Math.round(q.x + q.w / 2 - p.x - p.w / 2), dy = Math.round(q.y + q.h / 2 - p.y - p.h / 2)
      for (const [e, k] of [[a, 1], [b, -1]] as const) { const now = ownValue(ws.pack!, e, 'offset') ?? e.props.offset, o = Array.isArray(now) ? now : []; setProps(ws.pack!, ws.library, e, { offset: [addPixels(o[0], k * dx), addPixels(o[1], k * dy)] }, edits) }
      ws.apply(tr('Swap positions'), edits)
    }),
    /** Puts something around the chosen elements. */
    wrap: (around: Around) => run((_, s) => {
      const r = wrapThem(ws.pack!, ws.library, s.chosen, s.boxOf, around)
      around === 'group' || around === 'panel' ? inPlace(s, () => ws.apply(tr('Wrap'), r.edits)) : ws.apply(tr('Wrap'), r.edits)
      ws.select([r.id])
      if (around === 'scroll') say(tr('Reduce its height now. What does not fit is scrolled'))
    }),
    ungroup: () => run((el, s) => {
      if (isControl(el)) throw new Error(tr('A button is one element and no group. Ctrl and click selects what is in it'))
      takeApart(el, s)
    }),
    unwrap: () => run(takeApart),
    /** Moves the element to the top of the file, so that others can be based on it. */
    extract: () => run((el) => {
      const t = targetOf(ws.pack!, el), ns = t && ws.library.namespaces.get(t.file)
      if (!t || t.borrowed || t.path.length < 3 || !ns) throw new Error(tr('Only works inside your own elements'))
      const root = ws.pack!.json(t.file) as JsonObject, name = freeName(new Set(Object.keys(root).map((k) => k.split('@')[0]!)), el.name), body = valueAt(t.file, t.path) as JsonObject, stay: JsonObject = {}
      for (const k of ['anchor_from', 'anchor_to', 'offset', 'layer']) if (body[k] !== undefined) (stay[k] = body[k]!), delete body[k]
      const base = String(t.path.at(-1)).split('@')[1], text = ws.pack!.text(t.file)!
      const next = renameAndSet(text, t.path, `${el.name}@${ns}.${name}`, stay, name + (base ? `@${base}` : ''), body)
      ws.apply('Make reusable', new Map([[t.file, next]]))
      say(tr('Others can be based on “{0}” now', `${ns}.${name}`))
    }),
  }
}

const valueAt = (file: string, path: readonly (string | number)[]): Json => structuredClone(nodeValue(ws.pack!.text(file) ?? '{}', path))
function renameAndSet(text: string, path: readonly (string | number)[], key: string, stay: JsonObject, name: string, body: JsonObject): string {
  return set(rename(set(text, path, stay), path, key), [name], body)
}
