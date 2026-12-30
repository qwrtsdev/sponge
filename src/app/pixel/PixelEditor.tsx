import { FacePick } from './FacePick.tsx'
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { tr } from '../../core/i18n.ts'
import { keyOf, zoomBy } from '../../core/keys.ts'
import { parse, set, stringify, type JsonObject } from '../../core/json.ts'
import { kindOf } from '../../core/pack/pack.ts'
import type { PixelDoc } from '../../core/pixel/doc.ts'
import { alpha, blue, bytesOf, cloneBitmap, contentRect, createBitmap, cut, fromHsv, green, parseHex, paste, red, rgba, toHex, toHsv, type Bitmap } from '../../core/pixel/image.ts'
import { colorsOf, PALETTES, readPalette, shades, writeHex, type Palette } from '../../core/pixel/palette.ts'
import { decodePng, encodePng } from '../../core/pixel/png.ts'
import { adjust, dropShadow, flipX, flipY, grayscale, invert, outline, replaceColor, rotate, rotate90, scale2x, scaleTo, toPalette, wrap } from '../../core/pixel/transform.ts'
import { isObject } from '../../core/ui/library.ts'
import { LINE_HEIGHT, letterTop } from '../../core/ui/font.ts'
import { sliceOf } from '../../core/ui/paint.ts'
import { inSheet, isAlphabet, pageOf, usedFields } from '../../core/pixel/glyphs.ts'
import { download } from '../App.tsx'
import { copied, copyPixels } from '../copied.ts'
import { FLIPBOOKS, flipbook } from './flipbook.ts'
import { theStage } from '../wiki/lessons.ts'
import { tagTop, type Plate } from '../../core/pixel/tags.ts'
import { NewGlyphs } from './Glyphs.tsx'
import { TagMaker } from './TagMaker.tsx'
import { Button, Choice, Dialog, Edge, Icon, MenuList, Pop, Sign, Text, Tool, useVoice, type MenuItem } from '../kit.tsx'
import { drawing, viewing } from '../prefs.ts'
import { useWorkspace, ws } from '../workspace.ts'
import { chooseFiles, PICTURES } from '../files/choose.ts'
import { hasPattern, inkIn, lettering, PixelStage, readPicture, stamp, type PixelOptions, type ToolName } from './stage.ts'

/** How many pixels a brush or the bucket leaves out. */
const PATTERNS = [[1, tr('Off')], [0.75, tr('Dither 75%')], [0.5, tr('Dither 50%')], [0.25, tr('Dither 25%')]] as const

const TOOLS: [ToolName, string, string, string][] = [
  ['pencil', 'pencil', tr('Pencil'), 'B'], ['eraser', 'eraser', tr('Eraser'), 'E'], ['fill', 'bucket', tr('Fill'), 'G'], ['pick', 'pick', tr('Pick color'), 'I'],
  ['line', 'line', tr('Line'), 'L'], ['rect', 'square', tr('Rectangle'), 'U'], ['ellipse', 'circle', tr('Ellipse'), 'O'], ['shade', 'shade', tr('Shading (right button darkens)'), 'D'], ['text', 'label', tr('Text'), 'T'],
  ['select', 'marquee', tr('Select'), 'M'], ['lasso', 'lasso', tr('Lasso'), 'Q'], ['wand', 'wand', tr('Magic wand'), 'W'], ['hand', 'hand', tr('Hand tool'), 'H'], ['move', 'move', tr('Move'), 'V'],
]

export default function PixelEditor({ path }: { path: string }) {
  const [doc, setDoc] = useState<PixelDoc | null | undefined>(undefined)
  useEffect(() => void ws.doc(path).then(setDoc), [path])
  if (doc === undefined) return <div />
  if (!doc) return <div className="empty"><p>{tr('This picture is damaged or of an unknown kind.')}</p></div>
  return <Editor doc={doc} path={path} />
}

function Editor({ doc, path }: { doc: PixelDoc; path: string }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0), { attempt, tell } = useVoice(), w = useWorkspace()
  const o = drawing.use(), option = drawing.set, stage = useRef<PixelStage | null>(null), host = useRef<HTMLDivElement>(null), [fps, setFps] = useState<number | null>(null), [dialog, setDialog] = useState<'adjust' | 'size' | 'replace' | null>(null)
  const side = `${path.replace(/\.\w+$/, '')}.json`, sideText = w.pack!.text(side), sidecar = useMemo((): JsonObject | null => {
    const v = sideText ? parse(sideText).value : null
    return isObject(v ?? undefined) ? (v as JsonObject) : null
  }, [sideText])
  const slices = sidecar ? sliceOf(sidecar.nineslice_size) : null

  useEffect(() => {
    const s = new PixelStage(host.current!, doc, o, ws.looks.get(path))
    s.onLook = (look) => ws.setLook(path, look)
    s.cell = ws.cells.get(path) ?? 0
    stage.current = s
    s.onColor = (c, second) => option(second ? { second: c } : { color: c })
    s.onChange = redraw
    s.onText = (t) => tell(t)
    s.onUse = (c) => void (alpha(c) && (useColor(c), redraw()))
    s.onSlices = (v, done) => done && setSlices(v)
    const stop = doc.subscribe(redraw)
    return () => (stop(), s.destroy(), ws.flush(path))
  }, [doc, path])
  useEffect(() => {
    const s = stage.current
    if (!s) return
    const refit = s.options.tiled !== o.tiled
    s.options = o
    refit ? s.fit() : s.ask()
  }, [o])
  useEffect(() => {
    if (!stage.current) return
    stage.current.slices = slices ? [...slices] : null
    stage.current.ask()
  }, [slices?.join()])
  useEffect(() => stage.current?.play(fps), [fps])

  const setSlices = (v: readonly number[] | null) => {
    const text = w.pack!.text(side)
    if (!v) return void (text && w.pack!.editText(side, 'No borders', null))
    const value = v.every((n) => n === v[0]) ? v[0]! : [...v]
    w.pack!.editText(side, 'Borders', text ? set(text, ['nineslice_size'], value) : `${stringify({ nineslice_size: value, base_size: [doc.width, doc.height] })}\n`)
  }

  const inArea = (label: string, change: (b: Bitmap) => Bitmap) => {
    // changes the selection, the shown frame, or the whole layer
    const a = doc.selectionRect() ?? stage.current!.area, before = cut(doc.layer.bitmap, a), after = change(before)
    if (after.width === before.width && after.height === before.height) doc.edit(label, a, (b) => paste(b, after, a.x, a.y))
    else {
      const x = a.x + Math.floor((a.w - after.width) / 2), y = a.y + Math.floor((a.h - after.height) / 2)
      doc.edit(label, doc.bounds, (b) => {
        paste(b, createBitmap(a.w, a.h), a.x, a.y)
        stamp(b, after, x, y, stage.current!.area)
      })
    }
  }
  const copy = () => {
    const { bitmap } = doc.copySelection()
    copyPixels(bitmap)
    void navigator.clipboard?.write?.([new ClipboardItem({ 'image/png': new Blob([encodePng(bitmap)], { type: 'image/png' }) })]).catch(() => {})
  }
  const pasteIn = (b: Bitmap) => {
    const a = stage.current!.area
    if (b.width > doc.width || b.height > doc.height) tell(tr('The picture was too big and got cut'))
    const layer = createBitmap(doc.width, doc.height), x = a.x + Math.max(0, Math.floor((a.w - b.width) / 2)), y = a.y + Math.max(0, Math.floor((a.h - b.height) / 2))
    paste(layer, b, x, y)
    // it moves as a whole, and not only what lies in the old selection
    doc.setSelection(null)
    doc.addLayer('Pasted', layer)
    option({ tool: 'move' })
  }

  // ---- keys ----
  const act = useRef({ o, doc, option, copy, pasteIn, inArea })
  act.current = { o, doc, option, copy, pasteIn, inArea }
  useEffect(() => {
    const typing = (e: Event) => (e.target as Element).closest?.('input:not([type=range]):not([type=checkbox]), textarea, select, dialog, .pop')
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return
      const { o, doc, option, copy, inArea } = act.current, mod = e.ctrlKey || e.metaKey, key = keyOf(e).toLowerCase(), s = stage.current!
      s.key(e, true)
      const tool = TOOLS.find((t) => t[3].toLowerCase() === key)
      if (!mod && !e.altKey && tool) option({ tool: tool[0] })
      else if (!mod && key === 'x') option({ color: o.second, second: o.color })
      else if (!mod && (key === '[' || key === ']')) option({ size: Math.max(1, Math.min(32, o.size + (key === ']' ? 1 : -1))) })
      else if (!mod && (key === ',' || key === '.') && doc.cells) (s.cell = (s.cell + (key === '.' ? 1 : -1) + doc.cellCount) % doc.cellCount), s.ask(), redraw()
      else if (key === 'delete' || key === 'backspace') inArea('Clear', (b) => createBitmap(b.width, b.height))
      else if (key === 'escape') doc.setSelection(null)
      else if (mod && key === 'a') doc.setSelection(new Uint8Array(doc.width * doc.height).fill(1))
      else if (mod && key === 'd') doc.setSelection(null)
      else if (mod && key === 'c') copy()
      else if (mod && key === 'x') copy(), inArea('Cut', (b) => createBitmap(b.width, b.height))
      else if (mod && key === '0') s.fit()
      else if (zoomBy(e)) s.step(s.zoom * zoomBy(e)!)
      else if (/^arrow/.test(key)) {
        const n = e.shiftKey ? 8 : 1, [dx, dy] = ({ arrowleft: [-n, 0], arrowright: [n, 0], arrowup: [0, -n], arrowdown: [0, n] } as Record<string, [number, number]>)[key]!
        inArea('Move', (b) => wrap(b, dx, dy))
      } else if (key === ' ') void 0
      else return
      e.preventDefault()
    }
    const up = (e: KeyboardEvent) => stage.current?.key(e, false)
    const onPaste = (e: ClipboardEvent) => {
      if (typing(e)) return
      const file = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'))?.getAsFile()
      if (file) void attempt(async () => act.current.pasteIn(await readPicture(file, decodePng)))
      else {
        // a picture that was copied in a menu
        const body = copied.element?.body, texture = isObject(body) && typeof body.texture === 'string' ? ws.pack!.texturePath(body.texture) : null, b = copied.pixels ?? (texture && ws.pack!.bitmap(texture))
        if (b) act.current.pasteIn(b)
      }
    }
    // a change to the whole file, such as recoloring a folder, belongs to the pack
    const ofPack = (i: number) => ws.pack!.history.steps[ws.pack!.history.done + i]?.paths!.includes(path)
    const undo = (e: Event) => (doc.canUndo || !ofPack(-1)) && (e.preventDefault(), doc.undo()), redo = (e: Event) => (doc.canRedo || !ofPack(0)) && (e.preventDefault(), doc.redo())
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('paste', onPaste)
    document.addEventListener('sponge:undo', undo)
    document.addEventListener('sponge:redo', redo)
    return () => {
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
      removeEventListener('paste', onPaste)
      document.removeEventListener('sponge:undo', undo)
      document.removeEventListener('sponge:redo', redo)
    }
  }, [doc, attempt])

  const { dock } = viewing.use()
  const s = stage.current, frames = doc.cells?.kind === 'frames'
  const edits: (MenuItem | null)[] = [
    { label: tr('Rotate and flip'), icon: 'rotate', items: [
      { label: tr('Flip horizontal'), icon: 'flip-horizontal-2', run: () => inArea('Mirror', flipX) },
      { label: tr('Flip vertical'), icon: 'flip-vertical-2', run: () => inArea('Mirror', flipY) },
      { label: tr('Rotate 90°'), icon: 'rotate', run: () => (doc.selection || doc.cells || doc.width !== doc.height ? inArea('Turn', rotate90) : doc.transformAll('Turn', rotate90)) },
      { label: tr('Rotate 45°'), icon: 'rotate', run: () => inArea('Turn', (b) => rotate(b, 45)) },
    ] },
    { label: tr('Size'), icon: 'scale', items: [
      { label: tr('Size…'), icon: 'scale', run: () => setDialog('size') },
      { label: tr('Crop to content'), icon: 'crop', run: () => {
        const r = contentRect(doc.flatten())
        if (r) doc.transformAll('Crop', (b) => cut(b, r))
      } },
      { label: tr('Scale 2x'), icon: 'zoom-in', run: () => doc.transformAll('Double', scale2x) },
    ] },
    { label: tr('Color'), icon: 'colors-swatch', items: [
      { label: tr('Colors…'), icon: 'sliders', run: () => setDialog('adjust') },
      { label: tr('Replace color…'), icon: 'colors-swatch', run: () => setDialog('replace') },
      { label: tr('Gray'), icon: 'moon', run: () => inArea('Gray', grayscale) },
      { label: tr('Invert'), icon: 'shade', run: () => inArea('Invert', invert) },
    ] },
    { label: tr('Effects'), icon: 'layers', items: [
      { label: tr('Outline'), icon: 'square', run: () => inArea('Outline', (b) => outline(b, o.color, false)) },
      { label: tr('Shadow'), icon: 'layers', run: () => inArea('Shadow', (b) => dropShadow(b, rgba(0, 0, 0, 110))) },
    ] },
    null,
    { label: tr('Add picture…'), icon: 'image-new', run: () => void attempt(async () => { const [f] = await chooseFiles(PICTURES); if (f) pasteIn(await readPicture(f, decodePng)) }) },
    { label: tr('Save PNG'), icon: 'download', run: () => void attempt(() => download(path.split('/').pop()!.replace(/\.\w+$/, '.png'), encodePng(doc.flatten()))) },
  ]
  const brushy = ['pencil', 'eraser', 'line', 'rect', 'ellipse', 'shade'].includes(o.tool)

  return (
    <div className="paint" data-dock={dock}>
      <div className="tools" role="toolbar" aria-label={tr('Tools')}>
        {TOOLS.map(([id, icon, label, key]) => <Tool key={id} icon={icon} label={label} keys={key} on={o.tool === id} onClick={() => option({ tool: id })} />)}
      </div>
      <div className="center" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
        <div className="bar">
          {brushy && (
            <label className="row small" style={{ gap: 6 }}>
              {tr('Size')}{' '}<input type="range" min={1} max={16} value={Math.min(16, o.size)} style={{ width: 84 }} onChange={(e) => option({ size: Number(e.target.value) })} /> <span className="num" style={{ width: 16 }}>{o.size}</span>
            </label>
          )}
          {brushy && o.size > 2 && <Tool icon="circle" label={tr('Round brush')} on={o.round} onClick={() => option({ round: !o.round })} />}
          {o.tool === 'text' && (
            <>
              <input className="field" style={{ width: 170 }} aria-label={tr('Text to write')} placeholder={tr('Text to write')} title={tr('\\n begins a new line, §c colors what follows')} value={o.text} spellCheck={false} onChange={(e) => option({ text: e.target.value })} />
              <FacePick value={o.face} onChange={(face) => option({ face })} />
              <Tool icon="bold" label={tr('Bold')} on={o.bold} onClick={() => option({ bold: !o.bold })} />
              <Tool icon="layers" label={tr('With a shadow')} on={o.shadow} onClick={() => option({ shadow: !o.shadow })} />
              <div style={{ width: 66, flex: 'none' }}><Choice label={tr('Size of the letters')} value={String(o.letters)} options={['1', '2', '3', '4'].map((n) => [n, `${n}x`] as const)} onChange={(n) => option({ letters: Number(n) })} /></div>
            </>
          )}
          {(o.tool === 'rect' || o.tool === 'ellipse') && <Tool icon="bucket" label={tr('Filled')} on={o.filled} onClick={() => option({ filled: !o.filled })} />}
          {o.tool === 'pencil' && <Tool icon="sparkles" label={tr('Pixel-perfect')} on={o.perfect} onClick={() => option({ perfect: !o.perfect })} />}
          {(o.tool === 'fill' || o.tool === 'wand') && (
            <>
              <label className="row small" style={{ gap: 6 }}>{tr('Tolerance')}{' '}<input type="range" min={0} max={128} value={o.tolerance} style={{ width: 84 }} onChange={(e) => option({ tolerance: Number(e.target.value) })} /></label>
              <Tool icon="link" label={tr('Contiguous')} on={o.connected} onClick={() => option({ connected: !o.connected })} />
            </>
          )}
          {o.tool !== 'pick' && !['select', 'lasso', 'wand', 'move', 'text'].includes(o.tool) && (
            <>
              {hasPattern(o) && (
                // while it leaves pixels out it says so in words. A sign alone looks like a bucket that is broken
                <Pop menu button={(b) => (o.dither < 1 ? <Button icon="dither" {...b} aria-label={tr('Dithering')} aria-pressed>{PATTERNS.find(([v]) => v === o.dither)?.[1]}</Button> : <Tool icon="dither" label={tr('Dithering')} {...b} />)}>
                  {(close) => <MenuList close={close} items={PATTERNS.map(([v, label]) => ({ label, on: o.dither === v, run: () => option({ dither: v }) }))} />}
                </Pop>
              )}
              <span className="sep" />
              <Tool icon="flip-horizontal-2" label={tr('Horizontal symmetry')} on={o.mirrorX} onClick={() => option({ mirrorX: !o.mirrorX })} />
              <Tool icon="flip-vertical-2" label={tr('Vertical symmetry')} on={o.mirrorY} onClick={() => option({ mirrorY: !o.mirrorY })} />
            </>
          )}
          <span className="grow" />
          <Tool icon="grid-3x3" label={tr('Grid')} on={o.grid} onClick={() => option({ grid: !o.grid })} />
          {doc.cells?.kind === 'glyphs' && <Tool icon="label" label={tr('Reference letters')} on={o.reference} onClick={() => (option({ reference: !o.reference }), s?.alone && queueMicrotask(() => s.fit()))} />}
          <Tool icon="repeat" label={tr('Tile preview')} on={o.tiled} onClick={() => option({ tiled: !o.tiled })} />
          <Pop menu button={(b) => <button type="button" className="btn plain" {...b}><Icon name="wand" />{tr('Edit')}</button>}>{(close) => <MenuList items={edits} close={close} />}</Pop>
        </div>
        <div ref={host} className="stage" tabIndex={0} role="application" aria-label={tr('Canvas')} style={{ cursor: 'crosshair' }} onDrop={(e) => {
          const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'))
          if (!f) return
          e.preventDefault()
          void attempt(async () => pasteIn(await readPicture(f, decodePng)))
        }} />
        {frames && <Frames doc={doc} stage={s} fps={fps} setFps={setFps} onion={o.onion} setOnion={(onion) => option({ onion })} path={path} />}
        <div className="bottom num" style={{ borderTop: '1px solid var(--line)' }}>
          <span>{doc.width} x {doc.height}</span>
          {s?.at && <span>{s.at.x - (frames ? s.area.x : 0)}, {s.at.y - (frames ? s.area.y : 0)}</span>}
          {doc.cells?.kind === 'glyphs' && s && <Glyph sheet={path} cell={s.cell} stage={s} redraw={redraw} />}
          <span className="grow" />
          <button type="button" onClick={() => s?.fit()} title={tr('Fit (Ctrl 0)')}>{Math.round((s?.zoom ?? 1) * 100)}%</button>
        </div>
      </div>
      <Edge of="dock" open={dock} onOpen={(dock) => viewing.set({ dock })} />
      <div className="right scroll">
        <Colors o={o} option={option} doc={doc} />
        <Layers doc={doc} />
        {doc.cells?.kind === 'glyphs' ? s && <InGame doc={doc} cell={s.cell} path={path} onCell={(cell) => { s.cell = cell; s.ask(); redraw() }} /> : <Borders doc={doc} slices={slices} set={setSlices} />}
        {!frames && doc.cells?.kind !== 'glyphs' && (
          <div className="section">
            <div className="title">{tr('Animation')}</div>
            <p className="muted small" style={{ marginBottom: 8 }}>{tr('Frames go below each other in the file.')}</p>
            <Button icon="play" onClick={() => {
              const h = doc.height % doc.width === 0 && doc.height > doc.width ? doc.width : doc.height
              doc.setCells({ kind: 'frames', w: doc.width, h })
              stage.current!.fit()
            }}>{tr('Add frames')}</Button>
          </div>
        )}
      </div>
      {dialog === 'adjust' && <Adjust doc={doc} area={() => doc.selectionRect() ?? stage.current!.area} palette={activePalette()} onClose={() => setDialog(null)} />}
      {dialog === 'replace' && <Replace o={o} onClose={() => setDialog(null)} run={(a, b) => inArea('Replace color', (x) => replaceColor(x, a, b))} colors={colorsOf(doc.flatten(), 64)} />}
      {dialog === 'size' && <Size doc={doc} onClose={() => setDialog(null)} done={() => stage.current!.fit()} />}
    </div>
  )
}

/** Shows a bitmap, always sharp. */
function Show({ bitmap, version, style }: { bitmap: Bitmap; version: number; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    c.width = bitmap.width
    c.height = bitmap.height
    c.getContext('2d')!.putImageData(new ImageData(bytesOf(bitmap), bitmap.width, bitmap.height), 0, 0)
  }, [bitmap, version])
  return <canvas ref={ref} className="checker pixels" style={style} />
}

// ---- colors ----

const own = (): Palette[] => {
  try {
    return JSON.parse(localStorage.getItem('sponge:palettes') ?? '[]') as Palette[]
  } catch {
    return []
  }
}
const recent = (): number[] => {
  try {
    return (JSON.parse(localStorage.getItem('sponge:recent') ?? '[]') as unknown[]).filter((c) => typeof c === 'number')
  } catch {
    return []
  }
}
/** The last colors that somebody drew with, the newest first. */
const useColor = (c: number): void => localStorage.setItem('sponge:recent', JSON.stringify([c, ...recent().filter((x) => x !== c)].slice(0, 14)))
const activePalette = (): Palette => [...PALETTES, ...own()].find((p) => p.name === localStorage.getItem('sponge:palette')) ?? PALETTES[0]!

function Colors({ o, option, doc }: { o: PixelOptions; option: (m: Partial<PixelOptions>) => void; doc: PixelDoc }) {
  const { attempt, ask, tell } = useVoice(), [, again] = useReducer((n: number) => n + 1, 0), palette = activePalette(), mine = own()
  const [hsv, setHsv] = useState(() => toHsv(o.color)), a = alpha(o.color)
  // hue and saturation must not get lost while the color is black or gray
  const now = fromHsv(...hsv, a) === o.color ? hsv : toHsv(o.color)
  const put = (h: number, s: number, v: number, al = a || 255) => (setHsv([h, s, v]), option({ color: fromHsv(h, s, v, al) }))
  const keep = (p: Palette) => {
    localStorage.setItem('sponge:palettes', JSON.stringify([...mine.filter((m) => m.name !== p.name), p]))
    localStorage.setItem('sponge:palette', p.name)
    again()
  }
  const editable = mine.some((m) => m.name === palette.name)
  const load = () => void attempt(async () => { const [f] = await chooseFiles('.hex,.gpl,.pal,.txt'); if (f) keep(readPalette(f.name, await f.text())) })
  const css = (c: number) => (alpha(c) ? `rgb(${red(c)} ${green(c)} ${blue(c)} / ${alpha(c) / 255})` : 'repeating-conic-gradient(#888 0 25%, #bbb 0 50%) 0 0 / 8px 8px')
  const swatch = (c: number, key = c) => <button key={key} type="button" className="swatch" style={{ '--c': css(c) } as CSSProperties} aria-pressed={c === o.color} aria-label={toHex(c)} title={toHex(c)} onClick={() => option({ color: c })} onContextMenu={(e) => (e.preventDefault(), option({ second: c }))} />
  return (
    <>
      <div className="section">
        <div className="title">{tr('Color')}</div>
        <div className="colors" style={{ marginBottom: 10 }}>
          <button type="button" className="swatch big" style={{ '--c': css(o.color) } as CSSProperties} title={tr('Primary color')} aria-label={tr('Primary color')} />
          <button type="button" className="swatch" style={{ '--c': css(o.second), width: 26 } as CSSProperties} title={tr('Right mouse button. X swaps')} aria-label={tr('Swap colors')} onClick={() => option({ color: o.second, second: o.color })} />
          <div className="grow"><Text label={tr('Hex color')} mono value={toHex(o.color)} check={(t) => parseHex(t) !== null} onChange={(t) => option({ color: parseHex(t)! })} /></div>
        </div>
        <Slide label={tr('Hue')} max={360} value={now[0]} track="linear-gradient(to right, red, #ff0, lime, cyan, blue, #f0f, red)" onChange={(v) => put(v, now[1], now[2])} />
        <Slide label={tr('Saturation')} max={1} value={now[1]} track={`linear-gradient(to right, ${toHex(fromHsv(now[0], 0, now[2]))}, ${toHex(fromHsv(now[0], 1, Math.max(0.3, now[2])))})`} onChange={(v) => put(now[0], v, now[2])} />
        <Slide label={tr('Brightness')} max={1} value={now[2]} track={`linear-gradient(to right, #000, ${toHex(fromHsv(now[0], now[1], 1))})`} onChange={(v) => put(now[0], now[1], v)} />
        <Slide label={tr('Solid')} max={255} value={a} track={`linear-gradient(to right, transparent, ${toHex(o.color | (255 << 24)).slice(0, 7)})`} onChange={(v) => put(...now, Math.round(v))} />
        <div className="swatches ramp" role="group" aria-label={tr('Shades')}>{shades(o.color).map((c, i) => swatch(c, i))}</div>
        <div className="muted small" style={{ margin: '10px 0 4px' }}>{tr('Recent colors')}</div>
        <div className="swatches one" role="group" aria-label={tr('Recent colors')}>{recent().map((c) => swatch(c))}</div>
      </div>
      <div className="section">
        <div className="title" style={{ gap: 2 }}>
          <span className="grow">{tr('Palette')}</span>
          {editable && <Tool tiny icon="plus" label={tr('Add primary color')} onClick={() => keep({ ...palette, colors: [...new Set([...palette.colors, o.color])] })} />}
          <Pop menu button={(b) => <Tool tiny icon="more-vertical" label={tr('More')} {...b} />}>
            {(close) => <MenuList close={close} items={[
              { label: tr('From picture'), icon: 'image', run: () => keep({ name: tr('From picture'), colors: colorsOf(doc.flatten(), 128) }) },
              { label: tr('Load…'), icon: 'upload', run: load },
              { label: tr('Save .hex'), icon: 'download', run: () => void attempt(() => download(`${palette.name}.hex`, new Blob([writeHex(palette)]))) },
              { label: tr('Duplicate'), icon: 'copy', run: () => void ask({ title: tr('Name of the palette'), yes: tr('Create'), field: { label: tr('Name'), value: tr('My {0}', palette.name), check: (v) => (v.trim() ? null : tr('Write a name')) } }).then((name) => name && keep({ name, colors: palette.colors })) },
              { label: tr('Recolor layer'), icon: 'colors-swatch', run: () => (doc.edit('Recolor', doc.bounds, (b) => paste(b, toPalette(cloneBitmap(b), palette.colors), 0, 0)), tell(tr('All pixels use the palette now'))) },
              ...(editable ? [null, { label: tr('Delete palette'), icon: 'trash', bad: true, run: () => (localStorage.setItem('sponge:palettes', JSON.stringify(mine.filter((m) => m.name !== palette.name))), again()) }] : []),
            ]} />}
          </Pop>
        </div>
        <div style={{ marginBottom: 8 }}><Choice label={tr('Palette')} value={palette.name} options={[...PALETTES.map((p) => [p.name, tr(p.name)] as const), ...mine.map((p) => p.name)]} onChange={(n) => (localStorage.setItem('sponge:palette', n), again())} /></div>
        <div className="swatches">
          {palette.colors.map((c) => swatch(c))}
        </div>
      </div>
    </>
  )
}

function Slide({ label, value, max, min = 0, track, onChange }: { label: string; value: number; max: number; min?: number; track?: string; onChange: (v: number) => void }) {
  return (
    <label className="row small" style={{ gap: 8 }}>
      <span className="muted" style={{ width: 70 }}>{label}</span>
      <input type="range" min={min} max={max} step={(max - min) / 200} value={value} style={{ '--track': track } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

// ---- layers ----

function Layers({ doc }: { doc: PixelDoc }) {
  const active = doc.layer, [opacity, setOpacity] = useState<number | null>(null), [naming, setNaming] = useState<number | null>(null)
  return (
    <div className="section">
      <div className="title" style={{ gap: 2 }}>
        <span className="grow">{tr('Layers')}</span>
        <Tool tiny icon="plus" label={tr('New layer')} onClick={() => doc.addLayer()} />
        <Tool tiny icon="copy" label={tr('Copy layer')} onClick={() => doc.duplicateLayer()} />
        <Tool tiny icon="arrow-up" label={tr('Move up')} onClick={() => doc.moveLayer(active.id, Math.min(doc.layers.length - 1, doc.layers.indexOf(active) + 1))} />
        <Tool tiny icon="arrow-down" label={tr('Move down')} onClick={() => doc.moveLayer(active.id, Math.max(0, doc.layers.indexOf(active) - 1))} />
        <Tool tiny icon="download" label={tr('Merge down')} disabled={doc.layers[0] === active} onClick={() => doc.mergeDown(active.id)} />
        <Tool tiny icon="trash" label={tr('Delete layer')} disabled={doc.layers.length < 2} onClick={() => doc.removeLayer(active.id)} />
      </div>
      <div role="listbox" aria-label={tr('Layers')}>
        {[...doc.layers].reverse().map((l) => (
          <div key={l.id} role="option" aria-selected={l.id === active.id} className="layer" onClick={() => doc.select(l.id)} onDoubleClick={() => setNaming(l.id)}>
            <Show bitmap={l.bitmap} version={doc.version} />
            {naming === l.id ? <input className="field" autoFocus defaultValue={l.name} aria-label={tr('Name')} onBlur={(e) => (doc.setLayer(l.id, { name: e.target.value || l.name }), setNaming(null))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /> : <span className="cut">{l.name}</span>}
            <span className="row" style={{ gap: 0 }}>
              <Tool tiny icon={l.locked ? 'lock' : 'unlock'} label={l.locked ? tr('Unlock') : tr('Lock')} onClick={(e) => (e.stopPropagation(), doc.setLayer(l.id, { locked: !l.locked }))} />
              <Tool tiny icon={l.visible ? 'eye' : 'eye-off'} label={l.visible ? tr('Hide') : tr('Show')} onClick={(e) => (e.stopPropagation(), doc.setLayer(l.id, { visible: !l.visible }))} />
            </span>
          </div>
        ))}
      </div>
      <label className="row small" style={{ gap: 8, marginTop: 6 }}>
        <span className="muted" style={{ width: 70 }}>{tr('Solid')}</span>
        <input type="range" min={0} max={1} step={0.05} value={opacity ?? active.opacity} onChange={(e) => setOpacity(Number(e.target.value))} onPointerUp={() => (opacity !== null && doc.setLayer(active.id, { opacity }), setOpacity(null))} onKeyUp={() => (opacity !== null && doc.setLayer(active.id, { opacity }), setOpacity(null))} />
      </label>
    </div>
  )
}

// ---- borders of stretchable pictures ----

function Borders({ doc, slices, set }: { doc: PixelDoc; slices: readonly [number, number, number, number] | null; set: (v: readonly number[] | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c || !slices) return
    const pen = c.getContext('2d')!, b = doc.flatten(), image = new OffscreenCanvas(b.width, b.height), k = 2, W = c.width / k, H = c.height / k, [l, t, r, m] = slices
    image.getContext('2d')!.putImageData(new ImageData(bytesOf(b), b.width, b.height), 0, 0)
    pen.setTransform(k, 0, 0, k, 0, 0)
    pen.clearRect(0, 0, W, H)
    pen.imageSmoothingEnabled = false
    const xs = [0, l, b.width - r, b.width], ys = [0, t, b.height - m, b.height], dx = [0, l, W - r, W], dy = [0, t, H - m, H]
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (xs[x + 1]! > xs[x]! && ys[y + 1]! > ys[y]!) pen.drawImage(image, xs[x]!, ys[y]!, xs[x + 1]! - xs[x]!, ys[y + 1]! - ys[y]!, dx[x]!, dy[y]!, dx[x + 1]! - dx[x]!, dy[y + 1]! - dy[y]!)
  })
  const n = Math.max(1, Math.round(Math.min(doc.width, doc.height) / 4))
  return (
    <div className="section">
      <div className="title">
        <label htmlFor="nine">{tr('Nine-slice borders')}</label>
        <Sign text={tr('The corners keep their size, only the middle stretches. So one small picture fits windows of every size.')} />
        <span className="grow" />
        <input id="nine" type="checkbox" className="check" checked={!!slices} onChange={(e) => set(e.target.checked ? [n, n, n, n] : null)} />
      </div>
      {slices ? (
        <div className="stack" style={{ gap: 8 }}>
          <canvas ref={ref} width={248} height={110} className="checker pixels" style={{ width: '100%', borderRadius: 3 }} aria-label={tr('Stretched')} />
          <div className="pair" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {[tr('Left'), tr('Top'), tr('Right'), tr('Bottom')].map((name, i) => (
              <label key={name} className="label small"><span>{name}</span><Text label={name} value={String(slices[i])} check={(t) => /^\d+$/.test(t)} onChange={(t) => set(slices.map((v, j) => (i === j ? Number(t) : v)))} /></label>
            ))}
          </div>
          <p className="muted small">{tr('Or drag the blue lines.')}</p>
        </div>
      ) : (
        <p className="muted small">{tr('For panels and buttons of any size.')}</p>
      )}
    </div>
  )
}

// ---- frames and glyphs ----

function Frames({ doc, stage, fps, setFps, onion, setOnion, path }: { doc: PixelDoc; stage: PixelStage | null; fps: number | null; setFps: (f: number | null) => void; onion: boolean; setOnion: (o: boolean) => void; path: string }) {
  const speed = doc.cells?.fps ?? 8, { attempt, tell } = useVoice(), at = stage?.cell ?? 0, flat = doc.flatten()
  const go = (i: number) => {
    if (!stage) return
    stage.cell = Math.max(0, Math.min(doc.cellCount - 1, i))
    stage.ask()
    stage.onChange()
  }
  const useInUi = () => attempt(() => {
    flipbook(path, doc)
    // the menu that somebody works on, or the first
    const menu = ws.tabs.findLast((t) => kindOf(t) === 'ui' && t !== FLIPBOOKS) ?? ws.pack!.paths().find((p) => kindOf(p) === 'ui' && !/\/_/.test(p) && p !== FLIPBOOKS)
    if (!menu) return tell(tr('Ready. Add a menu, then drag the picture into it'))
    ws.open(menu)
    // the preview has to be there first
    const wait = (n: number): unknown => theStage.now?.screen?.root ? document.dispatchEvent(new CustomEvent('sponge:picture', { detail: { texture: path.replace(/\.\w+$/, ''), at: null } })) : n && setTimeout(wait, 60, n - 1)
    setTimeout(wait, 60, 50)
    tell(tr('The animation is in the menu. It moves in Try it'))
  })
  return (
    <div className="frames">
      <Tool icon={fps ? 'pause' : 'play'} label={fps ? tr('Stop') : tr('Play')} on={!!fps} onClick={() => setFps(fps ? null : speed)} />
      <label className="row small" style={{ gap: 6, flex: 'none' }}><input type="range" min={1} max={30} value={speed} style={{ width: 70 }} aria-label={tr('Speed')} onChange={(e) => (doc.setSpeed(Number(e.target.value)), fps && setFps(Number(e.target.value)))} /><span className="num" style={{ width: 52 }}>{speed} / s</span></label>
      {Array.from({ length: doc.cellCount }, (_, i) => (
        <button key={i} type="button" className="frame num" aria-pressed={i === at} onClick={() => go(i)}>
          <Show bitmap={cut(flat, doc.cellRect(i))} version={doc.version} />
          {i + 1}
        </button>
      ))}
      <Tool icon="plus" label={tr('New frame')} onClick={() => (doc.addFrame(at, false), go(at + 1))} />
      <Tool icon="copy" label={tr('Copy frame')} onClick={() => (doc.addFrame(at, true), go(at + 1))} />
      <Tool icon="arrow-left" label={tr('Move frame left')} disabled={at === 0} onClick={() => (doc.moveFrame(at, at - 1), go(at - 1))} />
      <Tool icon="arrow-right" label={tr('Move frame right')} disabled={at >= doc.cellCount - 1} onClick={() => (doc.moveFrame(at, at + 1), go(at + 1))} />
      <Tool icon="trash" label={tr('Delete frame')} disabled={doc.cellCount < 2} onClick={() => (doc.removeFrame(at), go(at))} />
      <span className="grow" />
      <Tool icon="layers" label={tr('Onion skin')} on={onion} onClick={() => setOnion(!onion)} />
      <Button onClick={() => void useInUi()}>{tr('Use in a menu')}</Button>
      <Button plain onClick={() => (setFps(null), doc.setCells(null), stage?.fit())}>{tr('One picture')}</Button>
    </div>
  )
}

/** One line as the game writes it: letters, and fields of the sheet by their number. */
function Line({ doc, parts, name }: { doc: PixelDoc; parts: (string | number)[]; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const flat = doc.flatten(), size = doc.cells!.h, high = Math.max(LINE_HEIGHT, size) + 4
    const all = parts.map((p) => {
      // letters and their spaces, which a picture of them does not have at its end
      if (typeof p === 'string') return { w: (p.trim() ? lettering(p).width + (p.length - p.trimEnd().length) * 4 : p.length * 4) + 1, text: p }
      const b = cut(flat, doc.cellRect(p)), ink = inkIn(b)
      return { w: ink.w + 1, b, ink, has: !!contentRect(b) }
    })
    const width = all.reduce((w, p) => w + p.w, 8), view = canvas.current!, pen = view.getContext('2d')!
    // as big as fits, in whole steps so that every pixel stays square
    const k = Math.max(1, Math.min(4, Math.floor(230 / width))) * 2, line = (high - LINE_HEIGHT) / 2
    ;[view.width, view.height] = [width * k, high * k]
    view.style.width = `${(width * k) / 2}px`
    pen.scale(k, k)
    pen.imageSmoothingEnabled = false
    pen.strokeStyle = 'rgb(255 255 255 / 0.35)'
    let x = 4
    for (const p of all) {
      if (p.text !== undefined) p.text.trim() && pen.drawImage(lettering(p.text), x, line)
      else if (p.has) {
        const picture = new OffscreenCanvas(size, size)
        picture.getContext('2d')!.putImageData(new ImageData(bytesOf(p.b!), size, size), 0, 0)
        pen.drawImage(picture, p.ink!.x, 0, p.ink!.w, size, x + 1, line - letterTop(size), p.ink!.w, size)
      } else pen.strokeRect(x + 0.5, line - letterTop(size) + 0.5, size - 1, size - 1)
      x += p.w
    }
  })
  return <div className="ingame"><canvas ref={canvas} role="img" aria-label={name} /></div>
}

/** The glyph between letters, how full the sheet is, more pictures, and texts in the sheet's own letters. */
function InGame({ doc, cell, path, onCell }: { doc: PixelDoc; cell: number; path: string; onCell: (cell: number) => void }) {
  const { tell, attempt } = useVoice(), [text, setText] = useState('Hi * gg'), [own, setOwn] = useState('Play'), [more, setMore] = useState(false), [tagging, setTagging] = useState(false), [version, again] = useReducer((n: number) => n + 1, 0)
  useEffect(() => doc.subscribe(again), [doc])
  const used = useMemo(() => usedFields(doc.flatten()), [doc, version]), page = pageOf(path), size = doc.cells!.h, copy = (t: string) => void navigator.clipboard.writeText(t).then(() => tell(tr('Copied')))
  /** Puts pictures into the next free fields, made smaller if they are too big. */
  const add = (): void => void attempt(async () => {
    const pictures = await Promise.all((await chooseFiles(PICTURES, true)).map((f) => readPicture(f, decodePng))), free = used.flatMap((u, n) => (u ? [] : [n]))
    if (!pictures.length) return
    doc.edit('Add pictures', doc.bounds, (b) => pictures.slice(0, free.length).forEach((p, n) => {
      const k = Math.min(1, size / Math.max(p.width, p.height)), w = Math.max(1, Math.round(p.width * k)), h = Math.max(1, Math.round(p.height * k)), at = doc.cellRect(free[n]!)
      paste(b, k < 1 ? scaleTo(p, w, h) : p, at.x + Math.floor((size - w) / 2), at.y + Math.floor((size - h) / 2))
    }))
    if (pictures.length > free.length) tell(tr('The sheet is full. {0} did not fit', pictures.length - free.length))
  })
  /** Into the selected field if nothing is in it, otherwise into the next free one. */
  useEffect(() => { if (ws.tagNext) (ws.tagNext = false), setTagging(true) }, [])
  const plate = (tag: Plate): string | null => {
    const n = used[cell] ? used.indexOf(false) : cell, top = tagTop(tag, size)
    if (n < 0 || top === null) return null
    const at = doc.cellRect(n)
    doc.edit('Add tag', at, (b) => paste(b, tag, at.x, at.y + top))
    onCell(n)
    return String.fromCharCode((page << 8) | n)
  }
  return (
    <>
      <div className="section">
        <div className="title">{tr('In the game')}</div>
        <Line doc={doc} name={tr('In the game')} parts={text.split('*').flatMap((t, i) => [...(i ? [Math.min(cell, doc.cellCount - 1)] : []), ...(t ? [t] : [])])} />
        <input className="field" aria-label={tr('Text around it')} value={text} onChange={(e) => setText(e.target.value.slice(0, 40))} />
        <p className="muted small" style={{ marginTop: 6 }}>{tr('* is the glyph')}</p>
      </div>
      {isAlphabet(used) && (
        <div className="section">
          <div className="title">{tr('Write with this sheet')}</div>
          <Line doc={doc} name={tr('Write with this sheet')} parts={[...own].map((c) => (c > ' ' && c < '\x7f' && used[c.charCodeAt(0)] ? c.charCodeAt(0) : c))} />
          <div className="row"><div className="grow"><input className="field" aria-label={tr('Write with this sheet')} value={own} onChange={(e) => setOwn(e.target.value.slice(0, 60))} /></div><Tool icon="copy" label={tr('Copy it for your server')} onClick={() => copy(inSheet(own, page, used))} /></div>
        </div>
      )}
      <div className="section">
        <div className="title"><span className="grow">{tr('Sheet')} {page.toString(16).toUpperCase()}</span><span className="muted small num">{tr('{0} of 256 used', used.filter(Boolean).length)}</span></div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <Button icon="image-new" onClick={add}>{tr('Add pictures…')}</Button>
          <Button icon="badge" onClick={() => setTagging(true)}>{tr('Rank tag')}</Button>
          <Button icon="plus" onClick={() => setMore(true)}>{tr('More characters')}</Button>
        </div>
      </div>
      {more && <NewGlyphs onClose={() => setMore(false)} />}
      {tagging && <TagMaker into={plate} onClose={() => setTagging(false)} />}
    </>
  )
}

function Glyph({ sheet, cell, stage, redraw }: { sheet: string; cell: number; stage: PixelStage; redraw: () => void }) {
  const { tell } = useVoice(), page = pageOf(sheet), char = String.fromCharCode((page << 8) | cell), code = ((page << 8) | cell).toString(16).toUpperCase().padStart(4, '0')
  return (
    <>
      <button type="button" title={tr('Copy this character for texts')} onClick={() => void navigator.clipboard.writeText(char).then(() => tell(tr('Copied. In code it is {0}', `\\u${code}`)))}><Icon name="copy" size={12} />{tr('Character {0}', `\\u${code}`)}</button>
      <button type="button" aria-pressed={stage.alone} onClick={() => ((stage.alone = !stage.alone), stage.fit(), redraw())}><Icon name={stage.alone ? 'grid-3x3' : 'zoom-in'} size={12} />{stage.alone ? tr('Whole sheet') : tr('Only this one')}</button>
    </>
  )
}

// ---- dialogs ----

function Adjust({ doc, area, palette, onClose }: { doc: PixelDoc; area: () => { x: number; y: number; w: number; h: number }; palette: Palette; onClose: () => void }) {
  const [v, setV] = useState({ hue: 0, saturation: 0, brightness: 0, palette: false }), a = useMemo(area, []), before = useMemo(() => cut(doc.layer.bitmap, a), [])
  const after = useMemo(() => {
    const b = adjust(before, v.hue, v.saturation, v.brightness)
    return v.palette ? toPalette(b, palette.colors) : b
  }, [v])
  return (
    <Dialog title={tr('Adjust colors')} onClose={onClose}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {[before, after].map((b, i) => <Show key={i} bitmap={b} version={i ? Object.values(v).length + v.hue + v.saturation + v.brightness : 0} style={{ width: '100%', aspectRatio: '1', objectFit: 'contain', borderRadius: 3 }} />)}
      </div>
      <Slide label={tr('Hue')} min={-180} max={180} value={v.hue} onChange={(hue) => setV({ ...v, hue })} />
      <Slide label={tr('Saturation')} min={-1} max={1} value={v.saturation} onChange={(saturation) => setV({ ...v, saturation })} />
      <Slide label={tr('Brightness')} min={-1} max={1} value={v.brightness} onChange={(brightness) => setV({ ...v, brightness })} />
      <label className="row"><input type="checkbox" className="check" checked={v.palette} onChange={(e) => setV({ ...v, palette: e.target.checked })} />{tr('Only colors of “{0}”', palette.name)}</label>
      <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main onClick={() => (doc.edit('Colors', a, (b) => paste(b, after, a.x, a.y)), onClose())}>{tr('Apply colors')}</Button></div>
    </Dialog>
  )
}

function Replace({ o, colors, run, onClose }: { o: PixelOptions; colors: number[]; run: (a: number, b: number) => void; onClose: () => void }) {
  const [from, setFrom] = useState(colors[0] ?? 0), [to, setTo] = useState(o.color)
  const row = (c: number, on: () => void, pressed: boolean): ReactNode => <button key={c} type="button" className="swatch" style={{ '--c': toHex(c) } as CSSProperties} aria-pressed={pressed} aria-label={toHex(c)} onClick={on} />
  return (
    <Dialog title={tr('Replace a color')} onClose={onClose}>
      <p>{tr('Pick the old color, then the new one.')}</p>
      <div className="swatches">{colors.map((c) => row(c, () => setFrom(c), c === from))}</div>
      <div className="row mono"><span className="swatch" style={{ '--c': toHex(from), width: 32 } as CSSProperties} />{toHex(from)}<Icon name="arrow-right" /><input type="color" aria-label={tr('New color')} value={toHex(to).slice(0, 7)} onChange={(e) => setTo(parseHex(e.target.value)!)} />{toHex(to)}</div>
      <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main disabled={!colors.length} onClick={() => (run(from, to), onClose())}>{tr('Replace color')}</Button></div>
    </Dialog>
  )
}

function Size({ doc, onClose, done }: { doc: PixelDoc; onClose: () => void; done: () => void }) {
  const [w, setW] = useState(doc.width), [h, setH] = useState(doc.height), [scale, setScale] = useState(false), ok = [w, h].every((n) => Number.isInteger(n) && n > 0 && n <= 4096)
  return (
    <Dialog title={tr('Size')} onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault()
        if (scale) doc.transformAll('Scale', (b) => scaleTo(b, w, h))
        else doc.resizeCanvas(w, h, Math.floor((w - doc.width) / 2), Math.floor((h - doc.height) / 2))
        onClose()
        done()
      }}>
        <div className="pair">
          <label className="label"><span>{tr('Width')}</span><input className="field num" type="number" min={1} max={4096} value={w} onChange={(e) => setW(Number(e.target.value))} /></label>
          <label className="label"><span>{tr('Height')}</span><input className="field num" type="number" min={1} max={4096} value={h} onChange={(e) => setH(Number(e.target.value))} /></label>
        </div>
        <div className="row">{[16, 32, 64, 128, 256].map((n) => <Button key={n} onClick={() => (setW(n), setH(n))}>{n}</Button>)}</div>
        <label className="row"><input type="checkbox" className="check" checked={scale} onChange={(e) => setScale(e.target.checked)} />{tr('Scale contents')}</label>
        <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main type="submit" disabled={!ok}>{tr('Change size')}</Button></div>
      </form>
    </Dialog>
  )
}
