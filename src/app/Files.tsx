import { useMemo, useState } from 'react'
import { parse, set, stringify, type Json } from '../core/json.ts'
import { checkPath, kindOf, type Kind } from '../core/pack/pack.ts'
import { createBitmap } from '../core/pixel/image.ts'
import { encodePng } from '../core/pixel/png.ts'
import { Floating, Icon, MenuList, Pop, Tool, useVoice, type MenuItem } from './kit.tsx'
import { fillKit, LAYOUT_NAMES, sceneFor } from './kits.tsx'
import { markOf, type LayoutId } from '../core/templates/menus.ts'
import { Thumb } from './ui/TexturePicker.tsx'
import { useWorkspace, ws } from './workspace.ts'

const KIND_ICONS: Record<Kind, string> = { ui: 'layout', texture: 'image', nineslice: 'slices', glyphs: 'grid-3x3', manifest: 'info-box', lang: 'text-align-left', json: 'brackets', text: 'file-text', sound: 'zap', other: 'file' }
export const fileIcon = (path: string): string => KIND_ICONS[kindOf(path, ws.pack?.has)]

export function Files() {
  const w = useWorkspace(), pack = w.pack!, { ask, attempt, tell } = useVoice()
  const [find, setFind] = useState(''), [closed, setClosed] = useState<ReadonlySet<string>>(new Set()), [menu, setMenu] = useState<{ path: string; x: number; y: number } | null>(null)
  const rows = useMemo(() => {
    const words = find.trim().toLowerCase(), out: { path: string; name: string; depth: number; folder: boolean }[] = [], seen = new Set<string>()
    for (const path of pack.paths()) {
      if (words && !path.toLowerCase().includes(words)) continue
      if (words) {
        out.push({ path, name: path, depth: 0, folder: false })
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

  const make = async (kind: 'ui' | 'texture' | 'glyphs' | 'text') => {
    const guess = { ui: 'ui/menu.json', texture: 'textures/ui/icon.png', glyphs: 'font/glyph_E1.png', text: 'texts/en_US.lang' }[kind]
    const path = await ask({ title: { ui: 'New UI file', texture: 'New picture', glyphs: 'New glyph sheet', text: 'New file' }[kind], yes: 'Create', field: { label: 'Path', value: guess, check: (v) => badName(v, kind === 'texture' || kind === 'glyphs' ? '.png' : '') } })
    if (path === null) return
    await attempt(() => {
      if (kind === 'texture') pack.write(path, encodePng(createBitmap(16, 16)))
      else if (kind === 'glyphs') pack.write(path, encodePng(createBitmap(256, 256)))
      else if (kind === 'ui') newUiFile(path)
      else pack.editText(path, 'New file', path.endsWith('.json') ? '{\n}\n' : '')
      ws.open(path)
    })
  }
  /** A ready-made menu for the pack that is open. */
  const addLayout = (id: LayoutId) => attempt(async () => {
    await fillKit(pack, { layouts: [id], hud: false })
    ws.setScenes([...ws.scenes, sceneFor(id)], ws.scenes.length)
    ws.open('ui/menus.json')
    tell(`Added. Titles that begin with ${markOf(id)} show it`)
  })
  const badName = (v: string, end: string): string | null => {
    try {
      checkPath(v)
    } catch (e) {
      return (e as Error).message
    }
    return pack.has(v) ? 'This file exists already' : end && !v.endsWith(end) ? `The name must end with ${end}` : null
  }
  const items = (path: string): (MenuItem | null)[] => [
    { label: 'Open', icon: 'file', run: () => ws.open(path) },
    { label: 'Rename', icon: 'pencil', run: () => void ask({ title: 'Rename file', yes: 'Rename', field: { label: 'New path', value: path, check: (v) => (v === path ? 'This is the old name' : badName(v, '')) } }).then(async (to) => {
      if (to) await attempt(() => (ws.flush(path), pack.rename(path, to), ws.renamed(path, to), followTexture(path, to, tell)))
    }) },
    { label: 'Duplicate', icon: 'copy', run: () => void attempt(() => {
      ws.flush(path)
      const dot = path.lastIndexOf('.')
      let to = '', n = 2
      do to = `${path.slice(0, dot)}_${n++}${path.slice(dot)}`
      while (pack.has(to))
      pack.write(to, pack.bytes(path)!.slice())
      ws.open(to)
    }) },
    { label: 'Copy path', icon: 'link', run: () => void navigator.clipboard.writeText(kindOf(path) === 'texture' ? path.replace(/\.\w+$/, '') : path).then(() => tell('Path copied')) },
    null,
    { label: 'Delete', icon: 'trash', bad: true, run: () => void ask({ title: `Delete ${path.split('/').pop()}?`, text: 'It is gone from the pack after the next save.', yes: 'Delete file', bad: true }).then((y) => y !== null && (ws.closeTab(path), pack.delete(path), ws.changed())) },
  ]

  return (
    <>
      <div className="head">
        <h3>Files</h3>
        <Pop menu button={(b) => <Tool tiny icon="plus" label="New file" {...b} />}>
          {(close) => <MenuList close={close} items={[...(Object.keys(LAYOUT_NAMES) as LayoutId[]).map((id) => ({ label: `Menu: ${LAYOUT_NAMES[id][0].toLowerCase()}`, icon: 'layout', run: () => void addLayout(id) })), null, { label: 'UI file', icon: 'layout', run: () => void make('ui') }, { label: 'Picture', icon: 'image', run: () => void make('texture') }, { label: 'Glyph sheet', icon: 'grid-3x3', run: () => void make('glyphs') }, { label: 'Texts or other', icon: 'file-text', run: () => void make('text') }]} />}
        </Pop>
      </div>
      <div style={{ padding: '0 8px 6px' }}>
        <input className="field" type="search" placeholder="Find file" aria-label="Find file" value={find} onChange={(e) => setFind(e.target.value)} />
      </div>
      <div className="tree scroll" style={{ padding: '0 4px 8px' }}>
        {rows.map((r) => {
          const kind = r.folder ? null : kindOf(r.path, pack.has)
          return (
            <div
              key={r.path + r.folder}
              className="node"
              aria-selected={w.active === r.path}
              style={{ paddingInlineStart: 6 + r.depth * 12 }}
              title={r.path}
              draggable={kind === 'texture'}
              onDragStart={(e) => e.dataTransfer.setData('text/sponge-texture', r.path.replace(/\.\w+$/, ''))}
              onContextMenu={(e) => {
                if (r.folder) return
                e.preventDefault()
                setMenu({ path: r.path, x: e.clientX, y: e.clientY })
              }}
            >
              <button
                type="button"
                className="row grow"
                style={{ height: '100%', padding: 0, border: 0, background: 'none', gap: 7, textAlign: 'start' }}
                {...(r.folder ? { 'aria-expanded': !closed.has(r.path) } : {})}
                onClick={() => {
                  if (!r.folder) return ws.open(r.path)
                  setClosed((c) => {
                    const next = new Set(c)
                    if (!next.delete(r.path)) next.add(r.path)
                    return next
                  })
                }}
              >
                {kind === 'texture' || kind === 'glyphs' ? <Thumb name={r.path.replace(/\.\w+$/, '')} size={18} /> : <Icon name={r.folder ? (closed.has(r.path) ? 'chevron-right' : 'chevron-down') : fileIcon(r.path)} size={12} />}
                <span className="cut">{r.name}</span>
                {pack.unsaved.has(r.path) && <span className="dot" title="Not saved" />}
              </button>
              {!r.folder && <Tool tiny className="more" icon="more-vertical" label={`More for ${r.name}`} onClick={(e) => {
                const b = e.currentTarget.getBoundingClientRect()
                setMenu({ path: r.path, x: b.left, y: b.bottom })
              }} />}
            </div>
          )
        })}
        {!rows.length && <p className="empty">Nothing found</p>}
      </div>
      {menu && <Floating menu at={() => menu} onClose={() => setMenu(null)}><MenuList items={items(menu.path)} close={() => setMenu(null)} /></Floating>}
    </>
  )
}

/** A new UI file is useless until _ui_defs.json names it, so both happen together. */
export function newUiFile(path: string, content?: object): void {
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
  for (const p of pack.paths()) {
    if (!p.endsWith('.json')) continue
    const text = pack.text(p)!, next = text.replaceAll(`"${a}"`, () => (n++, `"${b}"`))
    if (next !== text) pack.editText(p, 'Rename picture', next)
  }
  if (n) tell(`Changed in ${n} place${n === 1 ? '' : 's'}`)
}
