import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { tr } from '../../core/i18n.ts'
import { keyOf } from '../../core/keys.ts'
import { kindOf } from '../../core/pack/pack.ts'
import { bytesOf, contentRect, cut, type Bitmap } from '../../core/pixel/image.ts'
import { GAME_GLYPHS, gameSheet } from '../../core/ui/data/gameGlyphs.ts'
import { PLAIN, readCodes, restyle, retype, writeCodes, type Look } from '../../core/ui/codes.ts'
import { Library } from '../../core/ui/library.ts'
import { drawList, Painter } from '../../core/ui/paint.ts'
import { builtinLibrary, openScreen } from '../../core/ui/screen.ts'
import { CODES } from '../../core/ui/text.ts'
import { Button, Dialog, Text, Tool } from '../kit.tsx'
import { TagMaker } from '../pixel/TagMaker.tsx'
import { useWorkspace, ws } from '../workspace.ts'

/** A text field for something players read. The preview follows every letter. The sign beside it opens an editor with colors, formats and icons. */
export function RichText({ value, onChange, label, area, placeholder }: { value: string; onChange: (v: string, more?: boolean) => void; label: string; area?: boolean; placeholder?: string }) {
  const [open, setOpen] = useState(false)
  // a field of one line shows line breaks as \n
  const shown = area ? value : value.replaceAll('\n', '\\n')
  return (
    <div className="row" style={{ gap: 4, alignItems: 'start' }}>
      <div className="grow"><Text live label={label} value={shown} {...(area ? { area } : {})} {...(placeholder ? { placeholder } : {})} onChange={(t, more) => onChange(area ? t : t.replaceAll('\\n', '\n'), more)} /></div>
      <Tool tiny icon="colors-swatch" label={tr('Colors and icons: {0}', label)} style={{ marginTop: 5 }} onClick={() => setOpen(true)} />
      {open && <Editor value={value} label={label} onClose={() => setOpen(false)} onDone={(v) => (setOpen(false), v !== value && onChange(v))} />}
    </div>
  )
}

const ORDER = [...'0123456789abcdefghijmnpqstuvw'].filter((c) => CODES[c])

function Editor({ value, label, onClose, onDone }: { value: string; label: string; onClose: () => void; onDone: (v: string) => void }) {
  const [now, setNow] = useState(() => readCodes(value)), [next, setNext] = useState<Look | null>(null), field = useRef<HTMLTextAreaElement>(null), back = useRef<HTMLDivElement>(null)
  const [mark, setMark] = useState({ from: now.text.length, to: now.text.length }), raw = writeCodes(now)
  /** How the next typed letter looks: what was chosen last, or like the letter before. */
  const as = next ?? now.looks[mark.from - 1] ?? now.looks[0] ?? PLAIN, some = mark.to > mark.from, at = some ? now.looks[mark.from]! : as
  const look = (change: Partial<Look>) => {
    if (some) setNow(restyle(now, mark.from, mark.to, change))
    else setNext({ ...as, ...change })
    field.current!.focus()
  }
  const put = (text: string, caret: number, how = as) => {
    // codes can still be typed by hand
    const typed = /§([0-9a-z])/i.exec(text)
    if (typed) {
      const { looks } = readCodes(`${writeCodes({ text: 'x', looks: [how] }).slice(0, -1)}§${typed[1]}x`)
      setNext(looks[0]!)
      text = text.replace(/§[0-9a-z]/i, '')
      caret -= 2
    }
    setNow(retype(now, text, how))
    setMark({ from: caret, to: caret })
    requestAnimationFrame(() => field.current?.setSelectionRange(caret, caret))
  }
  const insert = (char: string) => {
    put(now.text.slice(0, mark.from) + char + now.text.slice(mark.to), mark.from + char.length)
    field.current!.focus()
  }
  // keeps the letters selected while a button is pressed
  const hold = { onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() }
  return (
    // the window that this one was opened from must not hear its keys
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={label} className="rich" onClose={onClose}>
        <Sample raw={raw} />
        <div className="row" style={{ gap: 2, flexWrap: 'wrap' }} {...hold}>
          <Tool icon="bold" label={tr('Bold')} keys="Ctrl B" on={at.bold} onClick={() => look({ bold: !at.bold })} />
          <Tool icon="italic" label={tr('Italic')} keys="Ctrl I" on={at.italic} onClick={() => look({ italic: !at.italic })} />
          <Tool icon="shuffle" label={tr('Obfuscated')} on={at.magic} onClick={() => look({ magic: !at.magic })} />
          <Tool icon="eraser" label={tr('Clear formatting')} onClick={() => look(PLAIN)} />
        </div>
        <div className="swatches" role="group" aria-label={tr('Color')} {...hold}>
          <button type="button" className="swatch" style={{ '--c': 'linear-gradient(135deg, #fff 44%, #c33 44% 56%, #fff 56%)' } as CSSProperties} aria-pressed={at.color === null} aria-label={tr('Default color')} title={tr('Default color')} onClick={() => look({ color: null })} />
          {ORDER.map((c) => <button key={c} type="button" className="swatch" style={{ '--c': CODES[c] } as CSSProperties} aria-pressed={at.color === c} aria-label={`§${c}`} title={`§${c}`} onClick={() => look({ color: c })} />)}
        </div>
        <div className="colored">
          <div ref={back} aria-hidden>
            {pieces(now.text, now.looks).map((p, i) => <span key={i} style={{ color: p.look.color ? CODES[p.look.color] : undefined, fontWeight: p.look.bold ? 700 : undefined, fontStyle: p.look.italic ? 'italic' : undefined }}>{p.text}</span>)}{'\n'}
          </div>
          <textarea
            ref={field}
            aria-label={label}
            data-first
            value={now.text}
            spellCheck={false}
            rows={4}
            onChange={(e) => put(e.target.value, e.target.selectionStart)}
            onScroll={(e) => (back.current!.scrollTop = e.currentTarget.scrollTop)}
            onSelect={(e) => {
              const { selectionStart: from, selectionEnd: to } = e.currentTarget
              if (from === mark.from && to === mark.to) return
              setMark({ from, to })
              setNext(null)
            }}
            onKeyDown={(e) => {
              const key = keyOf(e)
              if (!(e.ctrlKey || e.metaKey) || (key !== 'b' && key !== 'i' && key !== 'Enter')) return
              e.preventDefault()
              if (key === 'Enter') onDone(raw)
              else look(key === 'b' ? { bold: !at.bold } : { italic: !at.italic })
            }}
          />
        </div>
        <Glyphs onPick={insert} hold={hold} />
        <div className="ends">
          <span className="grow cut mono small muted" title={raw}>{raw.replaceAll('\n', '\\n')}</span>
          <Button onClick={onClose}>{tr('Cancel')}</Button>
          <Button main onClick={() => onDone(raw)}>{tr('Apply')}</Button>
        </div>
      </Dialog>
    </div>
  )
}

/** Neighbors that look the same, together. */
function pieces(text: string, looks: Look[]): { text: string; look: Look }[] {
  const out: { text: string; look: Look }[] = []
  for (let i = 0; i < text.length; i++) out.at(-1)?.look === looks[i] ? (out.at(-1)!.text += text[i]) : out.push({ text: text[i]!, look: looks[i]! })
  return out
}

/** The text as the game draws it, on a dark and on a light ground. */
function Sample({ raw }: { raw: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const painter = new Painter(ws.pictures), W = 230, S = 2
    const draw = () => {
      const c = ref.current
      if (!c) return
      const half = (x: number, color: number[]) => ({ type: 'label', text: raw || ' ', color, shadow: true, size: [W / 2 - 14, 'default'], anchor_from: 'left_middle', anchor_to: 'left_middle', offset: [x, 0] })
      const file = JSON.stringify({ namespace: 'sample', all: { type: 'panel', controls: [{ dark: half(7, [1, 1, 1]) }, { light: { ...half(W / 2 + 7, [0.2, 0.2, 0.2]), shadow: false } }] } })
      const open = (height: number) => openScreen(new Library([{ path: 'ui/sample.json', text: file, origin: 'pack' }], builtinLibrary()), 'sample.all', { width: W, height, sample: { values: {}, collections: {}, factories: {} } })
      const tall = Math.max(44, ...[...open(100).layout.boxes].filter(([el]) => el.type === 'label').map(([, b]) => b.h + 14)), screen = open(tall), pen = c.getContext('2d')!
      c.width = W * S
      c.height = tall * S
      pen.scale(S, S)
      pen.fillStyle = '#33312b'
      pen.fillRect(0, 0, W / 2, tall)
      pen.fillStyle = '#c6c6c6'
      pen.fillRect(W / 2, 0, W / 2, tall)
      if (screen.root) painter.paint(pen, drawList(screen.root, screen.layout), screen.builder)
    }
    draw()
    ws.onPicture.add(draw)
    return () => void ws.onPicture.delete(draw)
  }, [raw])
  return <canvas ref={ref} className="pixels" role="img" aria-label={tr('How it looks in the game')} style={{ width: '100%', borderRadius: 3 }} />
}

/** The drawn characters of the glyph sheets in the pack, and those that the game has. */
function Glyphs({ onPick, hold }: { onPick: (char: string) => void; hold: object }) {
  const { version } = useWorkspace(), [making, setMaking] = useState(false), groups = useMemo(() => {
    const cell = (b: Bitmap, i: number): Bitmap => cut(b, { x: (i % 16) * (b.width / 16), y: Math.floor(i / 16) * (b.width / 16), w: b.width / 16, h: b.width / 16 }), pages = new Set<number>()
    const own = ws.pack!.paths().filter((p) => kindOf(p) === 'glyphs').flatMap((path) => {
      const b = ws.pack!.bitmap(path), page = parseInt(/glyph_([0-9a-f]{2})/i.exec(path)![1]!, 16)
      if (!b || b.width % 16) return []
      pages.add(page)
      // a big field shows only what is drawn in it, such as a rank tag
      const seen = (p: Bitmap): Bitmap => { const r = p.width > 32 ? contentRect(p) : null; return r ? cut(p, r) : p }
      return Array.from({ length: 256 }, (_, i) => ({ code: (page << 8) | i, name: '', picture: seen(cell(b, i)) })).filter((g) => g.picture.px.some((c) => c >>> 24))
    })
    // a sheet of the pack takes the place of the game's whole sheet
    const game = GAME_GLYPHS.map(([name, all]) => ({ name, all: all.filter(([code]) => !pages.has(code >> 8)).map(([code, , what]) => ({ code, name: what, picture: cell(gameSheet(code >> 8)!, code & 255) })) }))
    return [{ name: tr('Icons of this pack'), all: own }, ...game].filter((g) => g.all.length)
  }, [version])
  return (
    <div className="glyphs scroll" {...hold}>
      <Button plain icon="plus" onClick={() => setMaking(true)}>{tr('New rank tag')}</Button>
      {making && <TagMaker onClose={() => setMaking(false)} onDone={onPick} />}
      {groups.map((g) => (
        <div key={g.name} role="group" aria-label={g.name}>
          <h4>{g.name}</h4>
          {g.all.map(({ code, name, picture }) => {
            const label = [name, `U+${code.toString(16).toUpperCase()}`].filter(Boolean).join(', ')
            return (
              <button key={code} type="button" className="tool" aria-label={label} title={label} onClick={() => onPick(String.fromCharCode(code))}>
                <canvas className="pixels" width={picture.width} height={picture.height} style={name ? { width: 32, height: 32, margin: -4 } : picture.width === picture.height ? { width: 24, height: 24 } : { maxWidth: '100%' }} ref={(c) => c?.getContext('2d')!.putImageData(new ImageData(bytesOf(picture), picture.width, picture.height), 0, 0)} />
              </button>
            )
          })}
        </div>
      ))}
      {groups[0]?.name !== tr('Icons of this pack') && <p className="muted small">{tr('For your own icons, add a glyph sheet with the plus above the files.')}</p>}
    </div>
  )
}
