import { memo, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { tr } from '../../core/i18n.ts'
import { parse, set, stringify, type Json } from '../../core/json.ts'
import { checkPath, kindOf, manifestOf, type Kind } from '../../core/pack/pack.ts'
import { createBitmap } from '../../core/pixel/image.ts'
import { encodePng } from '../../core/pixel/png.ts'
import { followForm, formName, isFormFile } from '../../core/forms/form.ts'
import { Floating, Icon, MenuList, Pop, ROW, Tool, useRows, useVoice, type MenuItem } from '../kit.tsx'
import { examples } from '../ui/addMenu.ts'
import { MenuLibrary } from '../ui/MenuLibrary.tsx'
import { ALONE } from '../ui/scenes.ts'
import { NewGlyphs } from '../pixel/Glyphs.tsx'
import { bring, broughtText, KNOWN } from './bring.ts'
import { chooseFiles } from './choose.ts'
import { Recolor } from '../pixel/Recolor.tsx'
import { carry } from '../carry.ts'
import { Thumb } from '../ui/TexturePicker.tsx'
import { theStage } from '../wiki/lessons.ts'
import { useWorkspace, ws } from '../workspace.ts'

const KIND_ICONS: Record<Kind, string> = { ui: 'layout', form: 'list-box', texture: 'image', nineslice: 'slices', glyphs: 'grid-3x3', manifest: 'info-box', lang: 'text-align-left', json: 'brackets', text: 'file-text', sound: 'zap', other: 'file' }
export const fileIcon = (path: string): string => KIND_ICONS[kindOf(path, ws.pack?.has)]

interface Line { path: string; name: string; depth: number; folder: boolean; where?: string }
interface Asked { path: string; folder: boolean; x: number; y: number }
/** One line of the list. It is only drawn again when something about it has changed, also what is in the file. */
const FileRow = memo(function FileRow({ path, name, where, depth, folder, kind, active, closed, unsaved, onFold, onMenu }: Line & { kind: Kind | null; active: boolean; closed: boolean; unsaved: boolean; content: Uint8Array | undefined; onFold: Dispatch<SetStateAction<ReadonlySet<string>>>; onMenu: (m: Asked) => void }) {
  return (
    <div
      className="node"
      aria-selected={active}
      style={{ paddingInlineStart: 6 + depth * 12 }}
      title={path}
      // files from the computer that are dropped here go into this folder
      data-folder={/^textures\//.test(path) ? (folder ? path : path.slice(0, path.lastIndexOf('/'))) : undefined}
      onPointerDown={(e) => {
        if (kind !== 'texture' || e.pointerType !== 'mouse' || e.button) return
        const from = e.currentTarget
        carry(e, () => {
          const box = document.createElement('div'), img = box.appendChild(new Image())
          box.className = 'shot'
          img.src = from.querySelector('canvas')!.toDataURL()
          return box
        }, (at) => theStage.now?.aim(at) ?? false, (at) => document.dispatchEvent(new CustomEvent('sponge:picture', { detail: { texture: path.replace(/\.\w+$/, ''), at } })))
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        onMenu({ path, folder, x: e.clientX, y: e.clientY })
      }}
    >
      <button
        type="button"
        className="row grow"
        style={{ height: '100%', padding: 0, border: 0, background: 'none', gap: 7, textAlign: 'start' }}
        {...(folder ? { 'aria-expanded': !closed } : {})}
        onClick={() => {
          if (!folder) return ws.open(path)
          onFold((c) => {
            const next = new Set(c)
            if (!next.delete(path)) next.add(path)
            return next
          })
        }}
      >
        {kind === 'texture' ? <Thumb name={path.replace(/\.\w+$/, '')} size={18} /> : <Icon name={folder ? (closed ? 'chevron-right' : 'chevron-down') : fileIcon(path)} size={12} />}
        <span className={where ? '' : 'cut'}>{name}</span>
        {where && <span className="cut muted small">{where}</span>}
        {unsaved && <span className="dot" title={tr('Not saved')} />}
      </button>
      <Tool tiny className="more" icon="more-vertical" label={tr('More for {0}', name)} onClick={(e) => {
        const b = e.currentTarget.getBoundingClientRect()
        onMenu({ path, folder, x: b.left, y: b.bottom })
      }} />
    </div>
  )
})

export function Files() {
  const w = useWorkspace(), pack = w.pack!, { ask, attempt, tell } = useVoice(), name = (manifestOf(pack)?.name || w.project!.name).replace(/§./g, '')
  const [find, setFind] = useState(''), [closed, setClosed] = useState<ReadonlySet<string>>(new Set()), [menu, setMenu] = useState<Asked | null>(null), [glyphs, setGlyphs] = useState(false), [library, setLibrary] = useState(false), [recolor, setRecolor] = useState<string | null>(null)
  const rows = useMemo(() => {
    const words = find.trim().toLowerCase(), out: Line[] = [], seen = new Set<string>()
    for (const path of pack.paths()) {
      if (words && !path.toLowerCase().includes(words)) continue
      if (words) {
        out.push({ path, name: path.split('/').pop()!, depth: 0, folder: false, where: path.split('/').slice(0, -1).join('/') })
        continue
      }
      const parts = path.split('/')
      let hidden = false
      for (let i = 1; i < parts.length && !hidden; i++) {
        const folder = parts.slice(0, i).join('/')
        if (!seen.has(folder)) {
          seen.add(folder)
          out.push({ path: folder, name: parts[i - 1]!, depth: i - 1, folder: true })
        }
        hidden = closed.has(folder)
      }
      if (!hidden) out.push({ path, name: parts.at(-1)!, depth: parts.length - 1, folder: false })
    }
    return out
  }, [pack.version, find, closed, pack])

  // a short list is there as a whole, so that the browser can find in it
  const { box, first, last, onScroll } = useRows(rows.length, ROW), long = rows.length > 400

  const make = async (kind: 'ui' | 'texture' | 'text') => {
    const guess = { ui: 'ui/my_ui.json', texture: 'textures/ui/icon.png', text: 'texts/en_US.lang' }[kind]
    const path = await ask({ title: { ui: tr('New UI file'), texture: tr('New picture'), text: tr('New file') }[kind], yes: tr('Create'), field: { label: tr('Path'), value: guess, check: (v) => badName(v, kind === 'texture'  ? '.png' : '') } })
    if (path === null) return
    await attempt(() => {
      if (kind === 'texture') pack.write(path, encodePng(createBitmap(16, 16)))
      else if (kind === 'ui') {
        // what an empty pack has as examples is not of the pack
        const first = !examples().length
        newUiFile(path)
        if (first) ws.setScenes([ALONE()], 0)
      }
      else pack.editText(path, 'New file', path.endsWith('.json') ? '{\n}\n' : '')
      ws.open(path)
    })
  }
  const badName = (v: string, end: string): string | null => {
    try {
      checkPath(v)
    } catch (e) {
      return (e as Error).message
    }
    return pack.has(v) ? tr('This file exists already') : end && !v.endsWith(end) ? tr('The name must end with {0}', end) : null
  }
  const folderItems = (folder: string): (MenuItem | null)[] => [
    { label: tr('Recolor pictures…'), icon: 'colors-swatch', off: !pack.paths().some((p) => p.startsWith(`${folder}/`) && ['texture', 'glyphs'].includes(kindOf(p))), run: () => setRecolor(folder) },
  ]
  const items = (path: string): (MenuItem | null)[] => [
    { label: tr('Open'), icon: 'file', run: () => ws.open(path) },
    { label: tr('Rename'), icon: 'pencil', run: () => void ask({ title: tr('Rename file'), yes: tr('Rename'), field: { label: tr('New path'), value: path, check: (v) => (v === path ? tr('This is the old name') : badName(v, '')) } }).then(async (to) => {
      if (to) await attempt(() => (ws.flush(path), pack.rename(path, to), ws.renamed(path, to), followTexture(path, to, tell), isFormFile(path) && isFormFile(to) && pack.editTexts('Rename', followForm(pack, formName(path), formName(to)))))
    }) },
    { label: tr('Duplicate'), icon: 'copy', run: () => void attempt(async () => {
      const dot = path.lastIndexOf('.')
      let to = '', n = 2
      do to = `${path.slice(0, dot)}_${n++}${path.slice(dot)}`
      while (pack.has(to))
      await ws.copyPicture(path, to)
      ws.open(to)
    }) },
    { label: tr('Copy path'), icon: 'link', run: () => void navigator.clipboard.writeText(kindOf(path) === 'texture' ? path.replace(/\.\w+$/, '') : path).then(() => tell(tr('Path copied'))) },
    null,
    { label: tr('Delete'), icon: 'trash', bad: true, run: () => void ask({ title: tr('Delete {0}?', path.split('/').pop()), text: tr('Undo brings it back.'), yes: tr('Delete file'), bad: true }).then((y) => y !== null && (ws.closeTab(path), pack.editTexts(tr('Delete file'), [[path, null]]))) },
  ]

  return (
    <>
      <div className="head">
        <h3 className="cut" title={name}>{name}</h3>
        <Pop menu button={(b) => <Tool tiny icon="plus" label={tr('New file')} {...b} />}>
          {(close) => <MenuList close={close} items={[{ label: tr('Menu or form…'), icon: 'layout', run: () => setLibrary(true) }, null, { label: tr('JSON UI file'), icon: 'layout', run: () => void make('ui') }, { label: tr('Picture'), icon: 'image', run: () => void make('texture') }, { label: tr('Glyph sheet'), icon: 'grid-3x3', run: () => setGlyphs(true) }, { label: tr('Text file'), icon: 'file-text', run: () => void make('text') }, null, { label: tr('Import files…'), icon: 'upload', run: () => void attempt(async () => { const files = await chooseFiles(KNOWN, true); if (files.length) tell(broughtText(await bring(files))) }) }]} />}
        </Pop>
      </div>
      <div style={{ padding: '0 8px 6px' }}>
        <input className="field" type="search" placeholder={tr('Find file')} aria-label={tr('Find file')} value={find} onChange={(e) => setFind(e.target.value)} />
      </div>
      <div ref={box} className="tree scroll" style={{ padding: '0 4px 8px' }} onScroll={onScroll}>
        {long && <div style={{ height: first * ROW }} />}
        {(long ? rows.slice(first, last) : rows).map((r) => (
          <FileRow key={r.path + r.folder} {...r} kind={r.folder ? null : kindOf(r.path, pack.has)} active={w.active === r.path} closed={closed.has(r.path)} unsaved={pack.unsaved.has(r.path)} content={r.folder ? undefined : pack.bytes(r.path)} onFold={setClosed} onMenu={setMenu} />
        ))}
        {long && <div style={{ height: (rows.length - last) * ROW }} />}
        {!rows.length && <p className="empty">{tr('Nothing found')}</p>}
      </div>
      {menu && <Floating menu at={() => menu} onClose={() => setMenu(null)}><MenuList items={menu.folder ? folderItems(menu.path) : items(menu.path)} close={() => setMenu(null)} /></Floating>}
      {library && <MenuLibrary onClose={() => setLibrary(false)} />}
      {glyphs && <NewGlyphs onClose={() => setGlyphs(false)} />}
      {recolor && <Recolor folder={recolor} onClose={() => setRecolor(null)} />}
    </>
  )
}

/** A new UI file is useless until _ui_defs.json names it, so both happen together. */
export const newUiFile = (path: string, content?: object): void => ws.pack!.together('New UI file', () => putUiFile(path, content))
function putUiFile(path: string, content?: object): void {
  const pack = ws.pack!, name = path.split('/').pop()!.replace(/\.json$/, '').replace(/\W+/g, '_')
  pack.editText(path, 'New UI file', `${stringify((content ?? { namespace: name, root: { type: 'panel', size: [200, 140], controls: [{ back: { type: 'image', texture: 'textures/ui/White', color: [0.1, 0.1, 0.13], alpha: 0.85, keep_ratio: false } }, { title: { type: 'label', text: '#title_text', shadow: true, layer: 1, anchor_from: 'top_middle', anchor_to: 'top_middle', offset: [0, 8], bindings: [{ binding_name: '#title_text' }] } }] } }) as Json)}\n`)
  const text = pack.text('ui/_ui_defs.json') ?? '{\n  "ui_defs": []\n}\n', defs = (parse(text).value as { ui_defs?: string[] } | undefined)?.ui_defs ?? []
  if (!defs.includes(path)) pack.editText('ui/_ui_defs.json', 'New UI file', set(text, ['ui_defs'], [...defs, path]))
}

/** Renaming a picture also changes the places that show it. */
function followTexture(from: string, to: string, tell: (t: string) => void): void {
  if (kindOf(from) !== 'texture') return
  const pack = ws.pack!, a = from.replace(/\.\w+$/, ''), b = to.replace(/\.\w+$/, '')
  if (pack.has(`${a}.json`) && !pack.has(`${b}.json`)) pack.rename(`${a}.json`, `${b}.json`)
  let n = 0
  const edits = new Map<string, string>()
  for (const p of pack.paths()) {
    if (!p.endsWith('.json')) continue
    edits.set(p, pack.text(p)!.replaceAll(`"${a}"`, () => (n++, `"${b}"`)))
  }
  pack.editTexts('Rename picture', edits)
  if (n) tell(tr(n === 1 ? tr('Changed in {0} place') : tr('Changed in {0} places'), n))
}
