import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { kindOf, manifestOf } from '../core/pack/pack.ts'
import { allowGameFiles, forgetGameFiles, GAME_VERSION } from '../storage/vanilla.ts'
import { fileIcon, Files } from './Files.tsx'
import { Button, Dialog, Icon, MenuList, middle, Picker, Pop, Tool, useVoice, type MenuItem } from './kit.tsx'
import { UiEditor } from './ui/UiEditor.tsx'
import { useWorkspace, ws } from './workspace.ts'

const Code = lazy(() => import('./Code.tsx')), PixelEditor = lazy(() => import('./pixel/PixelEditor.tsx'))

export function download(name: string, bytes: Uint8Array<ArrayBuffer> | Blob): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(bytes instanceof Blob ? bytes : new Blob([bytes]))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

export function setTheme(t: 'light' | 'dark' | 'auto'): void {
  if (t === 'auto') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = t
  localStorage.setItem('sponge:theme', t)
}

export function App() {
  const w = useWorkspace(), { attempt, tell, ask } = useVoice(), pack = w.pack!
  const [side, setSide] = useState(innerWidth > 900), [problems, setProblems] = useState(false), [commands, setCommands] = useState(false), [deploying, setDeploying] = useState(false), [asked, setAsked] = useState(false)
  const active = w.active && pack.has(w.active) ? w.active : null, kind = active ? kindOf(active, pack.has) : null, title = manifestOf(pack)?.name || w.project!.name
  const errors = w.findings.filter((f) => f.level === 'error').length, warnings = w.findings.filter((f) => f.level === 'warning').length, unsaved = pack.unsaved.size

  const save = () => attempt(async () => (await ws.save(), tell('Saved')))
  const exportPack = (raise: boolean) => attempt(async () => {
    const e = await ws.export(raise)
    download(e.name, e.bytes)
    tell(`${e.name} is in your downloads`)
  })
  const leave = async () => {
    if (unsaved && (await ask({ title: 'Go back to all packs?', text: 'Changes that are not saved stay in this browser and are here when you open the pack again.', yes: 'Go back' })) === null) return
    ws.close()
  }
  const undo = () => document.dispatchEvent(new CustomEvent('sponge:undo', { cancelable: true })) && ws.undo()
  const redo = () => document.dispatchEvent(new CustomEvent('sponge:redo', { cancelable: true })) && ws.redo()

  useEffect(() => {
    document.title = `${unsaved ? '• ' : ''}${title.replace(/§./g, '')}, Sponge`
    const stop = (e: BeforeUnloadEvent) => void (unsaved && w.store?.kind !== 'browser' && e.preventDefault())
    addEventListener('beforeunload', stop)
    return () => removeEventListener('beforeunload', stop)
  }, [unsaved, title, w.store])

  const latest = useRef({ save, undo, redo })
  latest.current = { save, undo, redo }
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const key = e.key.toLowerCase(), typing = (e.target as Element).closest?.('.cm-editor, input, textarea')
      if (key === 's') void latest.current.save()
      else if (key === 'k') setCommands((c) => !c)
      else if (key === 'z' && !typing) e.shiftKey ? latest.current.redo() : latest.current.undo()
      else if (key === 'y' && !typing) latest.current.redo()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])

  const dark = document.documentElement.dataset.theme
  const main: (MenuItem | null)[] = [
    { label: 'All packs', icon: 'home', run: () => void leave() },
    null,
    { label: 'Export as .mcpack', icon: 'download', run: () => void exportPack(false) },
    { label: 'Export with a higher version', icon: 'upload', run: () => void exportPack(true) },
    null,
    ws.game.state === 'on' || ws.game.state === 'loading' ? { label: 'Forget the game’s files', icon: 'server', run: () => void forgetGameFiles().then(() => ws.dropGame()) } : { label: 'Load the game’s files', icon: 'server', run: () => setAsked(true) },
    null,
    { label: 'Light', icon: 'sun', on: dark === 'light', run: () => (setTheme('light'), ws.changed()) },
    { label: 'Dark', icon: 'moon', on: dark === 'dark', run: () => (setTheme('dark'), ws.changed()) },
    { label: 'Same as the system', icon: 'computer', on: !dark, run: () => (setTheme('auto'), ws.changed()) },
  ]

  return (
    <div className="app">
      <header className="top">
        <Pop menu button={(b) => <button type="button" className="tool" aria-label="Menu" title="Menu" {...b}><img className="pixels" src="./icon.png" width={24} height={24} alt="" /></button>}>{(close) => <MenuList items={main} close={close} />}</Pop>
        <Tool icon="folder" label="Files" on={side} onClick={() => setSide(!side)} />
        <div className="tabs grow" role="tablist">
          {w.tabs.map((t) => (
            <div key={t} className="tab" data-on={t === w.active} title={t} onAuxClick={(e) => e.button === 1 && ws.closeTab(t)}>
              <button type="button" role="tab" aria-selected={t === w.active} className="name" onClick={() => ws.open(t)}>
                <Icon name={fileIcon(t)} size={12} />
                <span className="cut">{middle(t.split('/').pop()!, 22)}</span>
                {pack.unsaved.has(t) && <span className="dot" title="Not saved" />}
              </button>
              <Tool tiny icon="close" label={`Close ${t}`} onClick={() => ws.closeTab(t)} />
            </div>
          ))}
        </div>
        <Tool icon="search" label="Find anything" keys="Ctrl K" onClick={() => setCommands(true)} />
        <Tool icon="undo" label="Undo" keys="Ctrl Z" onClick={undo} />
        <Tool icon="redo" label="Redo" keys="Ctrl Shift Z" onClick={redo} />
        {w.store?.deploy && <Button icon="deploy" onClick={() => setDeploying(true)}><span className="hide-small">Send to server</span></Button>}
        <Button main icon="save" disabled={w.saving || !unsaved} onClick={() => void save()}>{w.saving ? 'Saving' : 'Save'}</Button>
      </header>

      <div className={`body ${side ? 'with-side' : ''}`}>
        {side && <aside className="side"><Side split={kind === 'ui' && !active!.endsWith('_ui_defs.json')} /></aside>}
        {!active ? (
          <div className="empty"><p>Open a file on the left, or press Ctrl K to find one.</p></div>
        ) : kind === 'ui' && !/_(ui_defs|global_variables)\.json$/.test(active) ? (
          <UiEditor key="ui" path={active} />
        ) : kind === 'texture' || kind === 'glyphs' ? (
          <Suspense fallback={<div />}><PixelEditor key={active} path={active} /></Suspense>
        ) : kind === 'sound' || kind === 'other' ? (
          <div className="empty"><p>Sponge cannot show this kind of file. It stays in the pack as it is.</p></div>
        ) : (
          <div className="center" style={{ display: 'flex', minHeight: 0, minWidth: 0 }}><Suspense fallback={<div className="code" />}><Code path={active} /></Suspense></div>
        )}
      </div>

      <footer className="bottom">
        <button type="button" className={errors ? 'bad' : ''} aria-expanded={problems} onClick={() => setProblems(!problems)}>
          <Icon name="problems" size={12} />
          {errors || warnings ? `${errors} mistake${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}` : 'No mistakes found'}
        </button>
        {w.game.state === 'loading' && <span className="num">Loading the game’s files, {Math.round((w.game.done / w.game.all) * 100)}%</span>}
        {w.game.state === 'failed' && <button type="button" className="bad" onClick={() => void ws.loadGame()}>The game’s files did not load. Try again</button>}
        <span className="grow" />
        <span className="cut hide-small">{unsaved ? `${unsaved} file${unsaved === 1 ? '' : 's'} not saved` : 'Everything is saved'}</span>
        <span className="cut hide-small">{w.store?.kind === 'browser' ? 'in this browser' : `in the folder ${w.store?.name}`}</span>
      </footer>

      {problems && <Problems onClose={() => setProblems(false)} />}
      {commands && <Commands items={main} close={() => setCommands(false)} />}
      {deploying && <Deploy onClose={() => setDeploying(false)} />}
      {asked && <GameFiles onClose={() => setAsked(false)} />}
      {w.conflicts.length > 0 && (
        <Dialog title="Changed outside" onClose={() => ws.forgetConflicts()}>
          <p>Another program changed {w.conflicts.length === 1 ? 'a file' : 'files'} that you changed here too. The next save puts your version over it.</p>
          <p className="mono">{w.conflicts.join(', ')}</p>
          <div className="ends"><Button main onClick={() => ws.forgetConflicts()}>Keep my version</Button></div>
        </Dialog>
      )}
    </div>
  )
}

/** Files above, elements below, with a line between them that can be moved. */
function Side({ split }: { split: boolean }) {
  const [part, setPart] = useState(() => Number(localStorage.getItem('sponge:split')) || 0.42), box = useRef<HTMLDivElement>(null)
  return (
    <div ref={box} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: split ? `0 0 ${part * 100}%` : 1 }}><Files /></div>
      {split && (
        <div
          className="divider"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (!e.buttons) return
            const b = box.current!.getBoundingClientRect(), p = Math.max(0.12, Math.min(0.85, (e.clientY - b.top) / b.height))
            setPart(p)
            localStorage.setItem('sponge:split', String(p))
          }}
        />
      )}
      <div id="side-slot" style={{ display: split ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0 }} />
    </div>
  )
}

function Problems({ onClose }: { onClose: () => void }) {
  const { findings } = useWorkspace(), order = { error: 0, warning: 1, info: 2 }
  return (
    <section className="sheet" style={{ bottom: 28 }} aria-label="Mistakes">
      <div className="head"><h3>Mistakes</h3><Tool tiny icon="close" label="Close" onClick={onClose} /></div>
      <div className="scroll">
        {[...findings].sort((a, b) => order[a.level] - order[b.level]).slice(0, 300).map((f, i) => (
          <button key={i} type="button" className={`finding ${f.level}`} onClick={() => {
            localStorage.setItem('sponge:view', JSON.stringify({ ...(JSON.parse(localStorage.getItem('sponge:view') ?? '{}') as object), mode: 'split' }))
            ws.show(f.file, f.path, f.at?.from)
          }}>
            <span>{f.message}</span>
            {f.hint && <span className="muted small">{f.hint}</span>}
            <span className="muted small mono">{middle(`${f.file}  ${f.path.filter((p) => typeof p === 'string' && p !== 'controls').join(' > ')}`, 90)}</span>
          </button>
        ))}
        {!findings.length && <p className="empty">The game should accept everything in this pack.</p>}
      </div>
    </section>
  )
}

function Commands({ items, close }: { items: (MenuItem | null)[]; close: () => void }) {
  const pack = ws.pack!, runs = new Map<string, () => void>()
  for (const m of items) if (m) runs.set(m.label, m.run)
  const options = [
    ...pack.paths().map((id) => ({ id, label: id.split('/').pop()!, note: id, picture: <Icon name={fileIcon(id)} size={12} /> })),
    ...[...ws.library.defs.values()].filter((d) => d.parts.at(-1)!.origin === 'pack').map((d) => ({ id: `@${d.id}`, label: d.name, note: `Element in ${d.parts.at(-1)!.file}`, picture: <Icon name="frame" size={12} /> })),
    ...[...runs.keys()].map((id) => ({ id, note: 'Command', picture: <Icon name="zap" size={12} /> })),
  ]
  return (
    <Dialog title="Find anything" className="palette-box" onClose={close}>
      <Picker placeholder="Find a file, an element or a command" options={options} onPick={(id) => {
        close()
        if (runs.has(id)) runs.get(id)!()
        else if (id.startsWith('@')) {
          const part = ws.library.defs.get(id.slice(1))!.parts.at(-1)!
          ws.show(part.file, part.path)
        } else ws.open(id)
      }} />
    </Dialog>
  )
}

function Deploy({ onClose }: { onClose: () => void }) {
  const [log, setLog] = useState(''), [state, setState] = useState<'ready' | 'running' | 'done' | 'failed'>('ready'), end = useRef<HTMLPreElement>(null), info = (ws.store as { info?: { deploy: string } }).info
  useEffect(() => void end.current?.scrollTo(0, end.current.scrollHeight), [log])
  const run = async () => {
    setState('running')
    setLog('')
    try {
      await ws.save()
      setState((await ws.store!.deploy!((t) => setLog((l) => l + t))) ? 'done' : 'failed')
    } catch (e) {
      setLog((l) => `${l}\n${e instanceof Error ? e.message : String(e)}`)
      setState('failed')
    }
  }
  return (
    <Dialog title="Send to server" onClose={onClose}>
      <p>{state === 'done' ? 'The server has the new pack. Leave the server and join again to see it.' : state === 'failed' ? 'It did not work. The last lines say why.' : 'Saves the pack and then runs this on your computer. Players may be moved for a moment.'}</p>
      {state === 'ready' ? <p className="mono note">{info?.deploy}</p> : <pre ref={end} className="log scroll">{log || 'Starting…'}</pre>}
      <div className="ends">
        <Button onClick={onClose}>{state === 'done' ? 'Close' : 'Cancel'}</Button>
        {state !== 'done' && <Button main disabled={state === 'running'} onClick={() => void run()}>{state === 'running' ? 'Sending' : state === 'failed' ? 'Try again' : 'Send'}</Button>}
      </div>
    </Dialog>
  )
}

function GameFiles({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Load the game’s files" onClose={onClose}>
      <p>With the game’s own menus, the preview shows what your pack changes in them, and mistakes in names are found.</p>
      <p>These files belong to Mojang. Your browser loads them from Mojang’s public GitHub page and keeps them only on this device. They never go into your pack. By loading them you accept the <a href="https://www.minecraft.net/eula" target="_blank" rel="noreferrer">Minecraft End User License Agreement</a>.</p>
      <p className="muted small">Version {GAME_VERSION}, about 1 MB. Pictures are loaded when they are needed.</p>
      <div className="ends">
        <Button onClick={onClose}>Not now</Button>
        <Button main onClick={() => (allowGameFiles(), onClose(), void ws.loadGame())}>Accept and load</Button>
      </div>
    </Dialog>
  )
}
