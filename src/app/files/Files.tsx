import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type PointerEvent as Press, type SetStateAction } from 'react'
import { tr } from '../../core/i18n.ts'
import { parse, set, stringify, type Json } from '../../core/json.ts'
import { checkPath, describePack, kindOf, manifestOf, type Kind } from '../../core/pack/pack.ts'
import { formName, isFormFile } from '../../core/forms/form.ts'
import { namedIn } from '../../core/pack/places.ts'
import { Floating, Icon, MenuList, Pop, ROW, Sign, Tool, useRows, useVoice, type MenuItem } from '../kit.tsx'
import { examples } from '../ui/addMenu.ts'
import { MenuLibrary } from '../ui/MenuLibrary.tsx'
import { ALONE } from '../ui/scenes.ts'
import { NewPicture } from './NewPicture.tsx'
import { NewGlyphs } from '../pixel/Glyphs.tsx'
import { bring, broughtText, KNOWN } from './bring.ts'
import { chooseFiles } from './choose.ts'
import { Recolor } from '../pixel/Recolor.tsx'
import { carry, steady } from '../carry.ts'
import { Thumb } from '../ui/TexturePicker.tsx'
import { theStage } from '../wiki/lessons.ts'
import { useWorkspace, ws } from '../workspace.ts'

const KIND_ICONS: Record<Kind, string> = { ui: 'layout', form: 'list-box', texture: 'image', nineslice: 'slices', glyphs: 'grid-3x3', manifest: 'info-box', lang: 'text-align-left', json: 'brackets', text: 'file-text', sound: 'zap', other: 'file' }
export const fileIcon = (path: string): string => KIND_ICONS[kindOf(path, ws.pack?.has)]

interface Line { path: string; name: string; depth: number; folder: boolean; where?: string }
interface Asked { path: string; folder: boolean; x: number; y: number }
const folderOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')))
/** One line of the list. It is only drawn again when something about it has changed, also what is in the file. */
const FileRow = memo(function FileRow({ path, name, where, depth, folder, kind, active, closed, unsaved, into, wrong, onFold, onMenu, onTake }: Line & { kind: Kind | null; active: boolean; closed: boolean; unsaved: boolean; content: Uint8Array | undefined; into: boolean; wrong: string | undefined; onFold: Dispatch<SetStateAction<ReadonlySet<string>>>; onMenu: (m: Asked) => void; onTake: (e: Press<HTMLElement>, path: string, folder: boolean) => void }) {
  return (
    <div
      className={into ? 'node into' : 'node'}
      aria-selected={active}
      style={{ paddingInlineStart: 6 + depth * 12 }}
      title={path}
      // files from the computer that are dropped here go into this folder
      data-folder={/^textures\//.test(path) ? (folder ? path : folderOf(path)) : undefined}
      // and those of the pack into this one
      data-into={folder ? path : folderOf(path)}
      onPointerDown={(e) => e.button || (e.target as Element).closest('.tool') || onTake(e, path, folder)}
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
      {wrong && <Sign icon="problems" text={wrong} />}
      <Tool tiny className="more" icon="more-vertical" label={tr('More for {0}', name)} onClick={(e) => {
        const b = e.currentTarget.getBoundingClientRect()
        onMenu({ path, folder, x: b.left, y: b.bottom })
      }} />
    </div>
  )
})

export function Files() {
  const w = useWorkspace(), pack = w.pack!, { ask, attempt, tell } = useVoice(), name = (manifestOf(pack)?.name || w.project!.name).replace(/§./g, '')
  const [find, setFind] = useState(''), [closed, setClosed] = useState<ReadonlySet<string>>(new Set()), [menu, setMenu] = useState<Asked | null>(null), [glyphs, setGlyphs] = useState(false), [library, setLibrary] = useState(false), [recolor, setRecolor] = useState<string | null>(null), [into, setInto] = useState<string | null>(null)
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

  const rename = (): void => void ask({ title: tr('Rename pack'), yes: tr('Rename'), field: { label: tr('Name'), value: manifestOf(pack)?.name ?? name, check: (v) => (v.trim() ? null : tr('Write a name')) } }).then((v) => { if (v) void attempt(() => describePack(pack, 'name', v.trim())) })
  const strays = w.misplaced
  /** What is said about a row. A closed folder says it for what is in it. */
  const wrong = (r: Line): string | undefined => (!r.folder ? strays.get(r.path) : closed.has(r.path) ? [...strays].find(([p]) => p.startsWith(`${r.path}/`))?.[1] : undefined)
  const move = (moves: [string, string][], label: string): void => void attempt(() => {
    const { places, lost } = ws.moveFiles(moves, label), at = ws.pack!.version, why = moves.map(([, to]) => ws.misplaced.get(to)).find(Boolean) ?? (lost && tr('A menu counts through these pictures and no longer finds {0}. Move all of them', lost.split('/').pop()!))
    if (why) tell(why, true, { label: tr('Undo'), run: () => ws.pack?.version === at && ws.undo() })
    else if (places) tell(tr(places === 1 ? tr('Changed in {0} place') : tr('Changed in {0} places'), places))
  })
  /** What is said before a file is deleted: who would miss it. */
  const loss = (path: string): { text: string; yes: string } => {
    const bare = path.replace(/\.\w+$/, ''), all = ['texture', 'sound'].includes(kindOf(path)) ? [...new Set([...ws.scenes.filter((s) => s.buttons.some((b) => b.picture === bare)).map((s) => s.name), ...namedIn(pack, path).map((p) => (isFormFile(p) ? formName(p) : p))])] : []
    const names = all.slice(0, 3).join(', '), back = tr('Undo brings it back.')
    return all.length ? { text: `${tr('It is used in {0}, and would be missing there.', all.length > 3 ? tr('{0} and {1} more', names, all.length - 3) : names)} ${back}`, yes: tr('Delete anyway') } : { text: back, yes: tr('Delete file') }
  }
  /** A file or folder is dragged: into a folder of this list, and a picture also into the preview. */
  const take = (e: Press<HTMLElement>, path: string, folder: boolean): void => {
    const row = e.currentTarget, tree = row.parentElement!, picture = !folder && kindOf(path) === 'texture', name = path.split('/').pop()!
    let last: PointerEvent | null = null
    // events of a finger always belong to where it began
    const under = (at: PointerEvent): Element | null => { const el = document.elementFromPoint(at.clientX, at.clientY); return el && tree.contains(el) ? el : null }
    /** The folder there, null if it cannot go into it. */
    const target = (at: PointerEvent): string | null => {
      const el = under(at), to = el ? (el.closest<HTMLElement>('[data-into]')?.dataset.into ?? '') : null
      return to === null || to === folderOf(path) || (folder && `${to}/`.startsWith(`${path}/`)) ? null : to
    }
    // near the upper and the lower edge the list scrolls along
    const roll = (): void => {
      if (!last) return
      const b = tree.getBoundingClientRect(), y = last.clientY, over = Math.min(0, y - b.top - 20) + Math.max(0, y - b.bottom + 20)
      if (over && under(last)) tree.scrollTop += Math.max(-10, Math.min(10, over / 2))
      requestAnimationFrame(roll)
    }
    carry(e, () => {
      requestAnimationFrame(roll)
      const thumb = picture && row.querySelector('canvas')
      if (!thumb) return row.cloneNode(true) as HTMLElement
      const box = document.createElement('div'), img = box.appendChild(new Image())
      box.className = 'shot'
      img.src = thumb.toDataURL()
      return box
    }, (at) => {
      last = at
      const to = at && target(at)
      setInto(to)
      const shown = picture && !!theStage.now?.aim(to === null ? at : null)
      return to !== null || shown
    }, (at) => {
      const to = target(at)
      if (to === null) return void document.dispatchEvent(new CustomEvent('sponge:picture', { detail: { texture: path.replace(/\.\w+$/, ''), at } }))
      const base = to && `${to}/`
      setClosed((c) => new Set([...c].filter((f) => f !== to)))
      move(folder ? ws.pack!.paths().filter((p) => p.startsWith(`${path}/`)).map((p) => [p, `${base}${name}${p.slice(path.length)}`]) : [[path, base + name]], tr('Move file'))
    }, () => setMenu({ path, folder, x: e.clientX, y: e.clientY }))
  }
  const taking = useRef(take), onTake = useCallback((...a: Parameters<typeof take>) => taking.current(...a), [])
  taking.current = take

  // a short list is there as a whole, so that the browser can find in it
  const { box, first, last, onScroll } = useRows(rows.length, ROW), long = rows.length > 400
  useLayoutEffect(() => steady(box.current!), [])

  const [picture, setPicture] = useState(false)
  const make = async (kind: 'ui' | 'text') => {
    const path = await ask({ title: { ui: tr('New UI file'), text: tr('New file') }[kind], yes: tr('Create'), field: { label: tr('Path'), value: { ui: 'ui/my_ui.json', text: 'texts/en_US.lang' }[kind], check: (v) => badName(v, '') } })
    if (path === null) return
    await attempt(() => {
      if (kind === 'ui') {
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
    { label: tr('Rename'), icon: 'pencil', run: () => void ask({ title: tr('Rename file'), yes: tr('Rename'), field: { label: tr('New path'), value: path, check: (v) => (v === path ? tr('This is the old name') : badName(v, '')) } }).then((to) => to && move([[path, to]], tr('Rename file'))) },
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
    { label: tr('Delete'), icon: 'trash', bad: true, run: () => void ask({ title: tr('Delete {0}?', path.split('/').pop()), ...loss(path), bad: true }).then((y) => y !== null && (ws.closeTab(path), pack.editTexts(tr('Delete file'), [[path, null]]))) },
  ]

  return (
    <>
      <div className="head">
        <h3 className="cut" title={tr('{0}. Double click renames it', name)} onDoubleClick={rename}>{name}</h3>
        <Pop menu button={(b) => <Tool tiny icon="plus" label={tr('New file')} {...b} />}>
          {(close) => <MenuList close={close} items={[{ label: tr('Menu or form…'), icon: 'layout', run: () => setLibrary(true) }, null, { label: tr('JSON UI file'), icon: 'layout', run: () => void make('ui') }, { label: tr('Picture'), icon: 'image', run: () => setPicture(true) }, { label: tr('Glyph sheet'), icon: 'grid-3x3', run: () => setGlyphs(true) }, { label: tr('Text file'), icon: 'file-text', run: () => void make('text') }, null, { label: tr('Import files…'), icon: 'upload', run: () => void attempt(async () => { const files = await chooseFiles(KNOWN, true); if (files.length) tell(broughtText(await bring(files))) }) }]} />}
        </Pop>
      </div>
      <div style={{ padding: '0 8px 6px' }}>
        <input className="field" type="search" placeholder={tr('Find file')} aria-label={tr('Find file')} value={find} onChange={(e) => setFind(e.target.value)} />
      </div>
      <div ref={box} className={into === '' ? 'tree scroll into' : 'tree scroll'} style={{ padding: '0 4px 8px' }} onScroll={onScroll}>
        {long && <div style={{ height: first * ROW }} />}
        {(long ? rows.slice(first, last) : rows).map((r) => (
          <FileRow key={r.path + r.folder} {...r} kind={r.folder ? null : kindOf(r.path, pack.has)} active={w.active === r.path} closed={closed.has(r.path)} unsaved={pack.unsaved.has(r.path)} content={r.folder ? undefined : pack.bytes(r.path)} into={r.folder && r.path === into} wrong={wrong(r)} onFold={setClosed} onMenu={setMenu} onTake={onTake} />
        ))}
        {long && <div style={{ height: (rows.length - last) * ROW }} />}
        {!rows.length && <p className="empty">{tr('Nothing found')}</p>}
      </div>
      {menu && <Floating menu at={() => menu} onClose={() => setMenu(null)}><MenuList items={menu.folder ? folderItems(menu.path) : items(menu.path)} close={() => setMenu(null)} /></Floating>}
      {library && <MenuLibrary onClose={() => setLibrary(false)} />}
      {picture && <NewPicture onClose={() => setPicture(false)} onGlyph={() => (setPicture(false), setGlyphs(true))} />}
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
