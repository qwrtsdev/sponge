import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { tr } from '../i18n/tr.ts'
import { keyOf } from '../core/keys.ts'
import { allFormsCode } from '../core/forms/code.ts'
import { formsOf } from '../core/forms/form.ts'
import type { JsonObject } from '../core/json.ts'
import { kindOf, manifestOf } from '../core/pack/pack.ts'
import type { Finding } from '../core/ui/check.ts'
import { slide, steady } from './carry.ts'
import { Compare } from './files/Compare.tsx'
import { bring, broughtText, fromComputer } from './files/bring.ts'
import { fileIcon, Files } from './files/Files.tsx'
import { History } from './files/History.tsx'
import { Languages } from './files/Languages.tsx'
import { Button, Dialog, Edge, Icon, MenuList, middle, Picker, Pop, Tool, useVoice, type MenuItem } from './kit.tsx'
import { wikiItems } from './wiki/address.ts'
import { general, viewing } from './prefs.ts'
import { addMenuTo } from './ui/addMenu.ts'
import { MenuLibrary } from './ui/MenuLibrary.tsx'
import { Search } from './files/Search.tsx'
import { useDiscord } from './discord.ts'
import { DISCORD, NEWEST, SITE } from './site.ts'
import { onDesktop, saveOnDesktop } from '../storage/desktop.ts'
import { SoundFile } from './files/Sounds.tsx'
import { UiEditor } from './ui/UiEditor.tsx'
import { Trial } from './ui/Trial.tsx'
import { Wiki } from './wiki/Wiki.tsx'
import { useWorkspace, ws } from './workspace.ts'
import { TagMaker } from './pixel/TagMaker.tsx'

const Assistant = lazy(() => import('./assistant/Assistant.tsx')), ThemeDialog = lazy(async () => ({ default: (await import('./ui/ThemeDialog.tsx')).ThemeDialog })), Code = lazy(() => import('./files/Code.tsx')), PixelEditor = lazy(() => import('./pixel/PixelEditor.tsx')), FormEditor = lazy(() => import('./forms/FormEditor.tsx'))

/** Gives a file to the person: into the downloads, or in the program to where they say. The text tells it, and null means that they changed their mind. */
export async function download(name: string, bytes: Uint8Array<ArrayBuffer> | Blob): Promise<string> {
  if (onDesktop) {
    const [, folder = '', file = ''] = /^(.*)[\\/](.*)$/.exec((await saveOnDesktop(name, bytes instanceof Blob ? new Uint8Array(await bytes.arrayBuffer()) : bytes)) ?? '') ?? []
    return file && tr('{0} is in {1}', file, folder)
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(bytes instanceof Blob ? bytes : new Blob([bytes]))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  return tr('{0} is in your downloads', name)
}

/** The title of the start page, as index.html has it. */
const HOME = document.title

export function App({ settings }: { settings: () => void }) {
  const w = useWorkspace(), { attempt, tell, ask } = useVoice(), pack = w.pack!
  const { side, mode } = viewing.use(), setSide = (on: boolean) => viewing.set({ side: on }), [problems, setProblems] = useState(false), [commands, setCommands] = useState(false), [deploying, setDeploying] = useState(false), [comparing, setComparing] = useState(false), [asking, setAsking] = useState(false), [theming, setTheming] = useState(false), [tagging, setTagging] = useState(false), [searching, setSearching] = useState(false), [page, setPage] = useState<string | null>(null)
  const [trying, setTrying] = useState(false), [dropping, setDropping] = useState(false)
  const active = w.active && pack.has(w.active) ? w.active : null, kind = active ? kindOf(active, pack.has) : null, title = manifestOf(pack)?.name || w.project!.name
  const errors = w.checked.filter((f) => f.level === 'error').length, warnings = w.checked.filter((f) => f.level === 'warning').length, unsaved = pack.unsaved.size, forms = formsOf(pack)

  useDiscord(page !== null || !ws.kept ? 'learn' : kind === 'texture' || kind === 'glyphs' ? 'draw' : kind === 'form' ? 'form' : active && (kind !== 'ui' || mode === 'code') ? 'code' : 'menu', title)

  const save = () => (ws.kept ? attempt(async () => {
    await ws.save()
    // it is saved all the same, but the game does not read such a file
    const broken = ws.findings.find((f) => f.level === 'error' && f.at && /\.json$/i.test(f.file))
    if (broken) tell(tr('Saved, but Minecraft cannot read {0}: {1}, line {2}', broken.file.split('/').pop()!, broken.message, lineOf(broken)), true, { label: tr('Show'), run: () => showFinding(broken) })
    else tell(tr('Saved'))
  }) : tell(tr('This is only practice, so nothing is saved')))
  const exportPack = (raise: boolean) => attempt(async () => {
    const e = await ws.export(raise)
    const where = await download(e.name, e.bytes)
    if (where) tell(where)
    // nothing was exported, so there is no new version
    else if (e.raised) ws.undo()
  })
  const leave = async () => {
    if (unsaved && ws.kept && (await ask({ title: tr('Go back to all packs?'), text: tr('Unsaved changes stay here for next time.'), yes: tr('Go back') })) === null) return
    ws.close()
  }
  // on a small screen the list lies over the menu, so it is only there when it is asked for. An iPad gets there by being turned
  useEffect(() => {
    const small = matchMedia('(max-width: 900px)'), away = () => small.matches && viewing.set({ side: false })
    away()
    small.addEventListener('change', away)
    return () => small.removeEventListener('change', away)
  }, [])
  // the open file is always in sight, also among many
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => tabs.current ? steady(tabs.current) : undefined, [])
  useEffect(() => { void tabs.current?.querySelector('[data-on=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }) }, [w.active, w.tabs.length])
  // a drawing has a history of its own, and the pack only hears of a stroke a moment later
  const { drawing } = w
  useSyncExternalStore((on) => drawing?.subscribe(on) ?? (() => {}), () => drawing?.history.done)

  const undo = () => document.dispatchEvent(new CustomEvent('sponge:undo', { cancelable: true })) && ws.undo()
  const redo = () => document.dispatchEvent(new CustomEvent('sponge:redo', { cancelable: true })) && ws.redo()

  useEffect(() => {
    document.title = `${unsaved ? '* ' : ''}${title.replace(/§./g, '')} - Sponge`
    const stop = (e: BeforeUnloadEvent) => void (unsaved && w.kept && w.store?.kind !== 'browser' && e.preventDefault())
    addEventListener('beforeunload', stop)
    return () => {
      removeEventListener('beforeunload', stop)
      document.title = HOME
    }
  }, [unsaved, title, w.store])

  // saves by itself a moment after the last change. Not while another program changed the same file, and not again and again when it fails
  const { autosave } = general.use(), failed = useRef(-1)
  useEffect(() => {
    if (!autosave || !unsaved || w.saving || w.conflicts.length || failed.current === pack.version) return
    const t = setTimeout(() => void attempt(async () => {
      failed.current = pack.version
      await ws.save()
      failed.current = -1
    }), 1_200)
    return () => clearTimeout(t)
  }, [autosave, w.version])

  // told once until it works again
  const [knows, setKnows] = useState(false)
  useEffect(() => { if (!w.lost) setKnows(false) }, [w.lost])

  const latest = useRef({ save, undo, redo })
  latest.current = { save, undo, redo }
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const key = keyOf(e).toLowerCase(), typing = (e.target as Element).closest?.('.cm-editor, input:not([type=checkbox]):not([type=radio]), textarea')
      if (key === 's') void latest.current.save()
      else if (key === 'k') setCommands((c) => !c)
      else if (key === 'f' && e.shiftKey) setProblems(false), setSearching((s) => !s)
      else if (key === 'z' && !typing) e.shiftKey ? latest.current.redo() : latest.current.undo()
      else if (key === 'y' && !typing) latest.current.redo()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])

  // files from the computer go into the pack. Left alone, the browser would show them instead of Sponge
  useEffect(() => {
    const over = (e: DragEvent) => { if (fromComputer(e)) e.preventDefault(), setDropping(true) }, out = (e: DragEvent) => !e.relatedTarget && setDropping(false)
    const drop = (e: DragEvent) => {
      if (!fromComputer(e)) return
      setDropping(false)
      // the preview and a picture have taken it already
      if (e.defaultPrevented) return
      e.preventDefault()
      const files = [...e.dataTransfer!.files], folder = (e.target as Element).closest<HTMLElement>('[data-folder]')?.dataset.folder
      if (!document.querySelector('dialog[open]')) void attempt(async () => tell(broughtText(await bring(files, folder))))
    }
    addEventListener('dragover', over)
    addEventListener('dragleave', out)
    addEventListener('drop', drop)
    return () => (removeEventListener('dragover', over), removeEventListener('dragleave', out), removeEventListener('drop', drop))
  }, [])

  // two and three fingers on the preview or a picture
  useEffect(() => {
    const back = () => latest.current.undo(), again = () => latest.current.redo()
    const paint = () => setTheming(true), away = () => setPage(null)
    // the wiki would lie over the lesson that was begun in it
    document.addEventListener('sponge:lesson', away)
    document.addEventListener('sponge:theme', paint)
    document.addEventListener('sponge:back', back)
    document.addEventListener('sponge:again', again)
    return () => (document.removeEventListener('sponge:lesson', away), document.removeEventListener('sponge:theme', paint), document.removeEventListener('sponge:back', back), document.removeEventListener('sponge:again', again))
  }, [])

  const main: (MenuItem | null)[] = [
    { label: tr('All packs'), icon: 'home', run: () => void leave() },
    null,
    { label: tr('Search files'), icon: 'search', keys: 'Ctrl Shift F', run: () => setSearching(true) },
    { label: tr('Unsaved changes'), icon: 'file-text', off: !unsaved, run: () => setComparing(true) },
    ...(forms.length ? [{ label: tr('Export forms as code'), icon: 'server', run: () => { const f = allFormsCode(forms, general.get().language, String(((pack.json('manifest.json') as JsonObject | undefined)?.header as JsonObject | undefined)?.uuid ?? '')); void attempt(async () => { const where = await download(f.name, new TextEncoder().encode(f.text)); if (where) tell(where) }) } }] : []),
    { label: tr('Menu theme'), icon: 'colors-swatch', run: () => setTheming(true) },
    { label: tr('Connect with AI'), icon: 'message-text', run: () => setAsking(true) },
    { label: tr('Test in Minecraft'), icon: 'gamepad', run: () => setTrying(true) },
    { label: tr('Export .mcpack'), icon: 'download', run: () => void exportPack(false) },
    { label: tr('Export new version'), icon: 'upload', run: () => void exportPack(true) },
    null,
    { label: tr('Learn'), icon: 'book-open', items: wikiItems(setPage) },
    { label: 'Discord', icon: 'discord', run: () => void window.open(DISCORD, '_blank', 'noopener') },
    { label: tr('Settings'), icon: 'gear', keys: 'Ctrl ,', run: settings },
  ]

  return (
    <div className="app">
      <header className="top">
        <Pop menu button={(b) => <button type="button" className="tool" data-tour="menu" aria-label={tr('Menu')} title={tr('Menu')} {...b}><img className="pixels" src={`${SITE}icon.png`} width={24} height={24} alt="" /></button>}>{(close) => <MenuList items={main} close={close} />}</Pop>
        <Tool data-tour="files" icon="folder" className={!side && w.misplaced.size ? 'marked' : ''} label={tr('Files')} on={side} onClick={() => setSide(!side)} />
        <div ref={tabs} className="tabs grow" role="tablist">
          {w.tabs.map((t, i) => (
            <div key={t} className="tab" data-on={t === w.active} title={t} onAuxClick={(e) => e.button === 1 && ws.closeTab(t)}
              onPointerDown={(e) => e.button || (e.target as Element).closest('.tool') || slide(e, e.currentTarget, (to) => (ws.moveTab(t, to), ws.open(t)))}>
              <button type="button" role="tab" aria-selected={t === w.active} className="name" onClick={() => ws.open(t)}
                onKeyDown={(e) => { if (e.ctrlKey && e.shiftKey && /^Arrow(Left|Right)$/.test(e.key)) e.preventDefault(), ws.moveTab(t, i + (e.key === 'ArrowLeft' ? -1 : 1)) }}>
                <Icon name={fileIcon(t)} size={12} />
                <span className="cut">{middle(t.split('/').pop()!, 22)}</span>
                {pack.unsaved.has(t) && <span className="dot" title={tr('Not saved')} />}
              </button>
              <Tool tiny icon="close" label={tr('Close {0}', t)} onClick={() => ws.closeTab(t)} />
            </div>
          ))}
        </div>
        <Tool icon="search" label={tr('Find anything')} keys="Ctrl K" onClick={() => setCommands(true)} />
        <Pop menu button={(b) => <Tool icon="book-open" className="hide-small" label={tr('Learn')} {...b} />}>{(close) => <MenuList items={wikiItems(setPage)} close={close} />}</Pop>
        <Tool icon="gear" className="hide-small" label={tr('Settings')} keys="Ctrl ," onClick={settings} />
        <Tool icon="undo" label={tr('Undo')} keys="Ctrl Z" disabled={!drawing?.canUndo && !pack.canUndo} onClick={undo} />
        <Tool icon="redo" label={tr('Redo')} keys="Ctrl Shift Z" disabled={!drawing?.canRedo && !pack.canRedo} onClick={redo} />
        <History />
        {w.store?.deploy && <Button icon="deploy" onClick={() => setDeploying(true)}><span className="hide-small">{tr('Send to server')}</span></Button>}
        <Button main icon="save" disabled={w.saving || !unsaved} onClick={() => void save()}><span className="one-of">{[tr('Saving'), tr('Save'), tr('Saved')].map((t, i) => <span key={t} data-on={i === (w.saving ? 0 : unsaved ? 1 : 2)}>{t}</span>)}</span></Button>
      </header>

      <div className={`body ${side ? 'with-side' : ''}`}>
        <Edge of="side" open={side} onOpen={setSide} />
        {side && <aside className="side"><Side split={kind === 'ui' && mode !== 'code' && !active!.endsWith('_ui_defs.json')} /></aside>}
        {side && <div className="beside" onClick={() => setSide(false)} />}
        {!active ? (
          <Empty />
        ) : kind === 'ui' && !/_(ui_defs|global_variables)\.json$/.test(active) ? (
          <UiEditor key="ui" path={active} onExport={() => void exportPack(false)} onTrial={() => setTrying(true)} />
        ) : kind === 'form' ? (
          <Suspense fallback={<div />}><FormEditor path={active} /></Suspense>
        ) : kind === 'texture' || kind === 'glyphs' ? (
          <Suspense fallback={<div />}><PixelEditor key={`${active} ${w.redrawn.get(active) ?? 0}`} path={active} /></Suspense>
        ) : kind === 'lang' ? (
          <Languages path={active} />
        ) : kind === 'sound' ? (
          <SoundFile key={active} path={active} />
        ) : kind === 'other' ? (
          <div className="empty"><p>{tr('Sponge cannot show this file. It stays in the pack unchanged.')}</p></div>
        ) : (
          <div className="center" style={{ display: 'flex', minHeight: 0, minWidth: 0 }}><Suspense fallback={<div className="code" />}><Code path={active} /></Suspense></div>
        )}
      </div>

      <footer className="bottom">
        <button type="button" className={errors ? 'bad' : ''} aria-expanded={problems} onClick={() => (setSearching(false), setProblems(!problems))}>
          <Icon name="problems" size={12} />
          {errors || warnings ? tr(errors === 1 ? (warnings === 1 ? tr('{0} mistake, {1} warning') : tr('{0} mistake, {1} warnings')) : warnings === 1 ? tr('{0} mistakes, {1} warning') : tr('{0} mistakes, {1} warnings'), errors, warnings) : tr('No mistakes found')}
        </button>
        {w.game.state === 'loading' && <span className="num">{tr('Loading the game’s files, {0}%', Math.round((w.game.done / w.game.all) * 100))}</span>}
        {w.game.state === 'failed' && <button type="button" className="bad" onClick={() => void ws.loadGame()}>{tr('The game’s files did not load. Try again')}</button>}
        <span className="grow" />
        {unsaved && w.kept ? <button type="button" className="hide-small" title={tr('Kept here until you save. Show the changes')} onClick={() => setComparing(true)}>{tr(unsaved === 1 ? tr('{0} file not saved') : tr('{0} files not saved'), unsaved)}</button> : w.kept && <span className="cut hide-small">{tr('Everything is saved')}</span>}
        <span className="cut hide-small">{!w.kept ? tr('Practice, not saved') : w.store?.kind === 'browser' ? (onDesktop ? tr('in Sponge') : tr('in this browser')) : tr('in the folder {0}', w.store?.name)}</span>
      </footer>

      {problems && <Problems onClose={() => setProblems(false)} />}
      {page !== null && <Wiki slug={page} onClose={() => setPage(null)} />}
      {commands && <Commands items={[...main, { label: tr('Rank tag'), run: () => setTagging(true) }, ...wikiItems(setPage).flatMap((g) => g?.items ?? []).map((i) => i && { ...i, icon: 'book-open' })]} close={() => setCommands(false)} />}
      {searching && <Search onClose={() => setSearching(false)} />}
      {comparing && <Compare onClose={() => setComparing(false)} />}
      {theming && <Suspense fallback={null}><ThemeDialog onClose={() => setTheming(false)} /></Suspense>}
      {dropping && <div className="drop">{tr('Drop pictures and sounds here')}</div>}
      {trying && <Trial onClose={() => setTrying(false)} />}
      {tagging && <TagMaker onClose={() => setTagging(false)} />}
      {asking && <Suspense fallback={null}><Assistant onClose={() => setAsking(false)} /></Suspense>}
      {deploying && <Deploy onClose={() => setDeploying(false)} />}
      {w.twice && (
        <Dialog title={tr('Open in another tab')} onClose={() => ws.knowsTwice()}>
          <p>{tr('This pack is open in another tab too. What is saved last replaces the other. Close one of them.')}</p>
          <div className="ends"><Button onClick={() => ws.knowsTwice()}>{tr('Continue here')}</Button><Button main onClick={() => ws.close()}>{tr('All packs')}</Button></div>
        </Dialog>
      )}
      {w.lost && !knows && (
        <Dialog title={tr('Your changes are not kept')} onClose={() => setKnows(true)}>
          <p>{w.lost}</p>
          <p>{tr('Export the pack now, or the changes are gone when you close Sponge. Deleting old packs on the start page makes room.')}</p>
          <div className="ends"><Button onClick={() => setKnows(true)}>{tr('Close')}</Button><Button main onClick={() => (setKnows(true), void exportPack(false))}>{tr('Export .mcpack')}</Button></div>
        </Dialog>
      )}
      {w.newer && (
        <Dialog title={tr('Made with a newer Sponge')} onClose={() => { ws.newer = null; ws.changed() }}>
          <p>{tr('This pack is from Sponge {0}, and you have {1}. Some of its menus or words may be missing here. Update Sponge before you change it.', w.newer, import.meta.env.SPONGE_VERSION as string)}</p>
          <div className="ends">{onDesktop && <a href={NEWEST} target="_blank" rel="noreferrer">{tr('Download')}</a>}<Button main onClick={() => { ws.newer = null; ws.changed() }}>{tr('Continue here')}</Button></div>
        </Dialog>
      )}
      {w.conflicts.length > 0 && (
        <Dialog title={tr('Changed outside')} onClose={() => ws.forgetConflicts()}>
          <p>{tr('Another program changed these files too. Saving replaces its version with yours.')}</p>
          <p className="mono">{w.conflicts.join(', ')}</p>
          <div className="ends"><Button main onClick={() => ws.forgetConflicts()}>{tr('Keep my version')}</Button></div>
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
          onMouseDown={(e) => e.preventDefault()}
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

const lineOf = (f: Finding): number => (ws.pack!.text(f.file) ?? '').slice(0, f.at!.from).split('\n').length
function showFinding(f: Finding): void {
  viewing.set({ mode: viewing.get().code })
  ws.show(f.file, f.path, f.at?.from)
}

function Problems({ onClose }: { onClose: () => void }) {
  const { checked: findings } = useWorkspace(), order = { error: 0, warning: 1, info: 2 }, { tell } = useVoice(), safe = findings.filter((f) => f.fix?.safe).length
  return (
    <section className="sheet" style={{ bottom: 28 }} aria-label={tr('Mistakes')}>
      <div className="head">
        <h3>{tr('Mistakes')}</h3>
        {safe > 1 && <Button main onClick={() => tell(tr('{0} solved', ws.fixAll()))}>{tr('Solve {0} at once', safe)}</Button>}
        <Tool tiny icon="close" label={tr('Close')} onClick={onClose} />
      </div>
      <div className="scroll">
        {[...findings].sort((a, b) => order[a.level] - order[b.level]).slice(0, 300).map((f, i, all) => (
          <div key={i} className="found">
            {f.level === 'info' && all[i - 1]?.level !== 'info' && <p className="muted small notes">{tr('Good to know, no mistakes')}</p>}
            <button type="button" className={`finding ${f.level}`} onClick={() => showFinding(f)}>
              <span>{f.message}</span>
              {f.hint && <span className="muted small">{f.hint}</span>}
              <span className="muted small mono">{middle(`${f.at ? tr('{0}, line {1}', f.file, lineOf(f)) : f.file}  ${f.path.filter((p) => typeof p === 'string' && p !== 'controls').join(' > ')}`, 90)}</span>
            </button>
            {f.fix && <Button onClick={() => ws.fix(f)}>{f.fix.label}</Button>}
          </div>
        ))}
        {!findings.length && <p className="empty">{tr('The game should accept this pack.')}</p>}
      </div>
    </section>
  )
}

function Commands({ items, close }: { items: (MenuItem | null)[]; close: () => void }) {
  const pack = ws.pack!, runs = new Map<string, () => void>()
  for (const m of items) if (m?.run) runs.set(m.label, m.run)
  const pages = ws.scenes.flatMap((s, i) => (/^(form|input|confirm|chest)$/.test(s.kind) && pack.has('ui/menus.json') ? [{ id: `>${i}`, label: s.name, note: tr('Menu'), words: [s.title, s.text, ...s.buttons.map((b) => b.text)].join(' '), picture: <Icon name="layout" size={12} /> }] : []))
  const options = [
    ...pages,
    ...pack.paths().map((id) => ({ id, label: id.split('/').pop()!, note: id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : undefined, picture: <Icon name={fileIcon(id)} size={12} /> })),
    ...[...ws.library.defs.values()].filter((d) => d.parts.at(-1)!.origin === 'pack').map((d) => ({ id: `@${d.id}`, label: d.name, note: tr('Element in {0}', d.parts.at(-1)!.file), picture: <Icon name="frame" size={12} /> })),
    ...[...runs.keys()].map((id) => ({ id, note: tr('Command'), picture: <Icon name="zap" size={12} /> })),
  ]
  return (
    <Dialog title={tr('Find anything')} className="palette-box" onClose={close}>
      <Picker placeholder={tr('Find anything')} options={options} onPick={(id) => {
        close()
        if (runs.has(id)) runs.get(id)!()
        else if (id.startsWith('>')) ws.open('ui/menus.json'), ws.setScenes(ws.scenes, Number(id.slice(1)))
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
    <Dialog title={tr('Send to server')} onClose={onClose}>
      <p>{state === 'done' ? tr('Done. Rejoin the server to see it.') : state === 'failed' ? tr('Failed. See the last lines.') : tr('Saves the pack, then runs this on your computer. Players may be moved briefly.')}</p>
      {state === 'ready' ? <p className="mono note">{info?.deploy}</p> : <pre ref={end} className="log scroll">{log || tr('Starting…')}</pre>}
      <div className="ends">
        <Button onClick={onClose}>{state === 'done' ? tr('Close') : tr('Cancel')}</Button>
        {state !== 'done' && <Button main disabled={state === 'running'} onClick={() => void run()}>{state === 'running' ? tr('Sending') : state === 'failed' ? tr('Try again') : tr('Send')}</Button>}
      </div>
    </Dialog>
  )
}

/** Nothing is open. A pack without menus says how to begin. */
function Empty() {
  const { attempt } = useVoice(), [library, setLibrary] = useState(false), pack = ws.pack!, menus = pack.paths().some((p) => kindOf(p, pack.has) === 'ui'), empty = pack.paths().every((p) => !p.includes('/'))
  return (
    <>
      <div className="empty">
        {empty ? <><h2>{tr('This pack is empty')}</h2><p>{tr('Begin with a menu. Each menu is a page, and a button in it can open the next.')}</p></> : <p>{tr('Open a file on the left or press Ctrl K.')}</p>}
        <div className="row">
          {menus && pack.has('ui/menus.json') && <Button main icon="image" onClick={() => ws.open('ui/menus.json')}>{tr('Open your menus')}</Button>}
          {!menus && <Button main={empty} icon="plus" onClick={() => void attempt(async () => (await addMenuTo('free', true), ws.open('ui/menus.json')))}>{tr('Blank menu')}</Button>}
          <Button icon="layout" onClick={() => setLibrary(true)}>{tr('Menu or form…')}</Button>
        </div>
        {empty && <p className="small">{tr('For pictures, texts and sounds, press the plus above the files.')}</p>}
      </div>
      {library && <MenuLibrary onClose={() => setLibrary(false)} />}
    </>
  )
}
