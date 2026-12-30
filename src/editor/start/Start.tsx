import { PackIcon } from './PackIcon.tsx'
import { useEffect, useRef, useState } from 'react'
import { language, tr, within } from '../../i18n/tr.ts'
import { setFact, setVersion, type Pack } from '../../core/pack/pack.ts'
import type { SkinId } from '../../core/templates/skins.ts'
import { onDesktop } from '../../storage/desktop.ts'
import { canOpenFolders, pickFolder, readChosen, readDropped } from '../../storage/folder.ts'
import { copyProject, forgetProject, iconOf, listProjects, renameProject, versionOf, type Project } from '../../storage/projects.ts'
import { Button, Dialog, Floating, Icon, MenuList, Tool, useVoice, mix, type MenuItem } from '../kit.tsx'
import { dressed, EMPTY, fillKit, KITS, type Kit, linked } from './kits.ts'
import { KitPicture } from './KitPicture.tsx'
import { wikiUrl } from '../wiki/address.ts'
import { useDiscord } from '../discord.ts'
import { FACTS } from '../Settings.tsx'
import { News, UpdateBar } from '../News.tsx'
import { DISCORD, NEWEST, SITE } from '../site.ts'
import { installUpdate, lookOnce, updateLater, useUpdates } from '../updates.ts'
import { ws } from '../workspace.ts'
import { general } from '../prefs.ts'

const ago = (t: number): string => {
  const days = Math.floor((Date.now() - t) / 86_400_000)
  return days < 1 ? tr('opened at {0}', new Date(t).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })) : days === 1 ? tr('yesterday') : new Date(t).toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric' })
}
const PLACE = { browser: onDesktop ? tr('in Sponge') : tr('in this browser'), folder: tr('folder on this device'), bridge: tr('through the bridge') }

/** The icon of a pack. Without one it is a box or a folder. */
function Face({ p }: { p: Project }) {
  // nothing until it is known, so that no box turns into a picture
  const [src, setSrc] = useState<string | null | undefined>()
  useEffect(() => {
    let url = '', gone = false
    void iconOf(p).catch(() => null).then((bytes) => { if (!gone) setSrc(bytes && (url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/png' })))) })
    return () => { gone = true; URL.revokeObjectURL(url) }
  }, [p.id, p.opened])
  return <span className="face">{src ? <img src={src} width={36} height={36} alt="" onLoad={(e) => e.currentTarget.classList.toggle('pixels', e.currentTarget.naturalWidth <= 72)} onError={() => setSrc(null)} /> : src === null && <Icon name={p.kind === 'browser' ? 'box' : 'folder'} />}</span>
}

/** Tells two packs with one name apart. */
function Version({ p }: { p: Project }) {
  const [version, setVersion] = useState('')
  useEffect(() => void versionOf(p).then(setVersion, () => {}), [p.id, p.opened])
  return version && `${version}, `
}

/** The way from an empty pack to players, for the first visit. */
const INTRO = [
  ['menu', tr('Make a menu'), tr('Press New pack. Add buttons, texts and pictures.')],
  ['test', tr('Test it in Minecraft'), tr('Press Test in Minecraft. A compass opens your menu in your own world, without a server.')],
  ['server', tr('Put it on your server'), tr('Export the pack for your players. Copy the code that opens the menu.')],
] as const

/** Names that open one at a time: all texts at once are too much for the program for Linux. */
function LicenseTexts({ parts }: { parts: string[] }) {
  const [open, setOpen] = useState(-1)
  return parts.map((part, i) => {
    const at = part.indexOf('\n')
    return <details key={i} open={open === i} onToggle={(e) => (e.currentTarget.open ? setOpen(i) : setOpen((o) => (o === i ? -1 : o)))}><summary>{part.slice(0, at)}</summary>{open === i && <pre className="small mono">{part.slice(at).trim()}</pre>}</details>
  })
}

/** The file is written by the build. With the desktop app it also has the libraries of the program, which are many and nobody chose, so they are one line. */
function Licenses({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState<string | null>(), [all, setAll] = useState(false)
  useEffect(() => void fetch(`${SITE}licenses.md`).then((r) => (r.ok ? r.text() : null)).then(setText, () => setText(null)), [])
  const parts = text?.split(/^## /m).slice(1) ?? [], isRust = (p: string): boolean => p.startsWith('Rust: '), rust = parts.filter(isRust)
  return (
    <Dialog title={tr('Licenses of fonts and libraries')} className="news" onClose={onClose}>
      <div className="scroll licenses" tabIndex={0} aria-busy={text === undefined}>
        {text === undefined ? <p className="muted">{tr('Loading')}</p> : text === null ? <p>{tr('The file with the licenses is not here')}</p> : <LicenseTexts parts={parts.filter((p) => !isRust(p))} />}
        {rust.length > 0 && <details onToggle={(e) => e.target === e.currentTarget && setAll(e.currentTarget.open)}><summary>{tr('Tauri and its libraries')}</summary>{all && <div className="inner"><LicenseTexts parts={rust.map((p) => p.slice(6))} /></div>}</details>}
      </div>
      <div className="ends">
        <a href="https://github.com/qwrtsdev/sponge/blob/main/docs/credits.md" target="_blank" rel="noreferrer">{tr('Credits')}</a>
        <Button data-first onClick={onClose}>{tr('Close')}</Button>
      </div>
    </Dialog>
  )
}

export function Start({ settings }: { settings: () => void }) {
  const { attempt, ask } = useVoice(), [projects, setProjects] = useState<Project[] | null>(null), [over, setOver] = useState(false), [kit, setKit] = useState<Kit | null>(null), [busy, setBusy] = useState(false)
  const zip = useRef<HTMLInputElement>(null), folder = useRef<HTMLInputElement>(null), [menu, setMenu] = useState<{ p: Project; at: DOMRect | { x: number; y: number } } | null>(null)
  const refresh = () => void listProjects().then(setProjects, () => setProjects([]))
  useEffect(refresh, [])
  useDiscord('start')
  const [licenses, setLicenses] = useState(false), { intro } = general.use()
  /** The same pack once more: in the place of the one that is here, or beside it. */
  const again = async (name: string, here: string, file: string): Promise<boolean | null> => {
    const how = await ask({ title: tr('{0} is already here', name.replace(/§./g, '')), text: `${tr('The file has version {0}. The one in Sponge has {1}.', file, here)} ${tr('Replacing deletes the one in Sponge, with everything that you changed in it.')}`, yes: tr('Keep both'), other: tr('Replace it') })
    return how === null ? null : how === 'other'
  }
  const open = async (work: () => Promise<unknown>) => {
    setBusy(true)
    await attempt(work)
    setBusy(false)
  }

  useEffect(() => {
    const files = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
    const drag = (e: DragEvent) => files(e) && (e.preventDefault(), setOver(true)), out = (e: DragEvent) => !e.relatedTarget && setOver(false)
    const drop = (e: DragEvent) => {
      if (!files(e)) return
      e.preventDefault()
      setOver(false)
      const items = e.dataTransfer!.items
      void open(async () => {
        const d = await readDropped(items)
        if (!d) throw new Error(tr('Drop a folder, .mcpack or .zip'))
        await ('zip' in d ? ws.importZip(d.name, d.zip, again) : ws.import(d.name, d.files, again))
      })
    }
    addEventListener('dragover', drag)
    addEventListener('dragleave', out)
    addEventListener('drop', drop)
    return () => (removeEventListener('dragover', drag), removeEventListener('dragleave', out), removeEventListener('drop', drop))
  }, [])

  const more = (p: Project): (MenuItem | null)[] => [
    { label: tr('Open'), icon: p.kind === 'browser' ? 'box' : 'folder', run: () => void open(() => ws.reopen(p)) },
    ...(p.kind === 'browser' ? [{ label: tr('Rename'), icon: 'label', run: () => void ask({ title: tr('Rename pack'), yes: tr('Rename'), field: { label: tr('Name'), value: p.name, check: (v) => (v.trim() ? null : tr('Write a name')) } }).then((name) => { if (name) void open(async () => (await renameProject(p, name.trim()), refresh())) }) }] : []),
    // the bridge answers only while it runs
    { label: tr('Duplicate'), icon: 'copy', off: p.kind === 'bridge', run: () => void open(async () => (await copyProject(p), refresh())) },
    null,
    { label: p.kind === 'browser' ? tr('Delete') : tr('Remove from list'), icon: 'trash', bad: true, run: () => void ask({ title: tr('Remove {0}?', p.name), text: p.kind === 'browser' ? tr('It exists only here. Export it first to keep it.') : tr('The files in the folder stay.'), yes: p.kind === 'browser' ? tr('Delete pack') : tr('Remove from list'), bad: true }).then((y) => y !== null && forgetProject(p.id).then(refresh)) },
  ]

  return (
    <main className="start" aria-busy={busy}>
      <section className="left">
        <a className="brand" {...(onDesktop ? {} : { href: SITE })}><img className="pixels logo" src={`${SITE}icon.png`} width={64} height={64} alt="" /><h1>Sponge</h1><span className="beta">Beta</span></a>
        <p className="what">{tr('Menus and pictures for Minecraft Bedrock. Your packs stay on this device.')}</p>
        <NewVersion />
        <nav className="aside">
          <Button plain icon="book-open" onClick={() => void window.open(wikiUrl(), '_blank', 'noopener')}><span>{tr('Learn')}</span></Button>
          <Button plain icon="gear" onClick={settings}><span>{tr('Settings')}</span></Button>
          <Button plain icon="discord" onClick={() => void window.open(DISCORD, '_blank', 'noopener')}><span>Discord</span></Button>
        </nav>
        <div className="actions">
          <Button main icon="plus" onClick={() => setKit(EMPTY)}>{tr('New pack')}</Button>
          {canOpenFolders() && <Button icon="folder" onClick={() => void open(async () => {
            const f = await pickFolder()
            if (f) await ws.openFolder(f)
          })}>{tr('Open pack folder')}</Button>}
          <Button icon="upload" onClick={() => zip.current!.click()}>{tr('Open .mcpack or .zip')}</Button>
          {!canOpenFolders() && <Button icon="folder" onClick={() => folder.current!.click()}>{tr('Import a pack folder')}</Button>}
          <input ref={zip} hidden type="file" accept=".mcpack,.zip,.mcaddon" onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void open(async () => ws.importZip(f.name, new Uint8Array(await f.arrayBuffer()), again))
          }} />
          <input ref={folder} hidden type="file" {...{ webkitdirectory: '' }} onChange={(e) => {
            const f = e.target.files
            if (f?.length) void open(async () => ws.import(f[0]!.webkitRelativePath.split('/')[0] || tr('Pack'), await readChosen(f), again))
          }} />
        </div>
        {!canOpenFolders() && (
          <div className="note" role="note">
            <p>{tr('This browser cannot save into folders.')} {'brave' in navigator ? <>{mix('Brave can: open {0}, choose Enabled and restart it.', <span className="mono">brave://flags/#file-system-access-api</span>)} {tr('Until then, save here and export, or use the bridge (see the guide).')}</> : tr('Save here and export.')}</p>
          </div>
        )}
        <div className="maker">
          <a href="https://github.com/qwrtsdev" target="_blank" rel="noreferrer">{mix('Made by {0}', <b><img src={`${SITE}qwrtsdev.webp`} width="28" height="28" alt="" />qwrtsdev</b>)}</a>
          <a href="https://github.com/qwrtsdev/sponge" target="_blank" rel="noreferrer"><Icon name="github" />{tr('Source code')}</a>
        </div>
        <p className="legal small muted">{`Sponge ${import.meta.env.SPONGE_VERSION as string}. `}{mix('Free software under the {0}. Packs you make with it are yours. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.', <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noreferrer">AGPL-3.0</a>)}{' '}<button type="button" onClick={() => setLicenses(true)}>{tr('Licenses of fonts and libraries')}</button></p>
        {licenses && <Licenses onClose={() => setLicenses(false)} />}
      </section>
      <section className="packs">
        {intro && (
          <div className="intro">
            <ol>
              {INTRO.map(([picture, title, about]) => <li key={picture}><img src={`${SITE}start/${picture}.webp`} width={800} height={448} alt="" /><strong>{title}</strong><span className="muted small">{about}</span></li>)}
            </ol>
            <Button onClick={() => general.set({ intro: false })}>{tr('I understand')}</Button>
          </div>
        )}
        {projects && projects.length > 0 && (
          <>
            <h2>{tr('Your packs')}</h2>
            <div className="recent">
              {projects.map((p) => (
                <div key={p.id} onContextMenu={(e) => { e.preventDefault(); setMenu({ p, at: { x: e.clientX, y: e.clientY } }) }}>
                  <button type="button" className="item grow" onClick={() => void open(() => ws.reopen(p))}>
                    <Face p={p} />
                    <span className="grow"><strong style={{ fontWeight: 600 }}>{p.name.replace(/§./g, '')}</strong> <span className="muted small"><Version p={p} />{PLACE[p.kind as keyof typeof PLACE]}, {ago(p.opened)}</span></span>
                  </button>
                  <Tool tiny icon="more-vertical" label={tr('More for {0}', p.name)} aria-haspopup="menu" onClick={(e) => setMenu({ p, at: e.currentTarget.getBoundingClientRect() })} />
                </div>
              ))}
            </div>
          </>
        )}
        {GROUPS.map(([title, about, kits]) => (
          <div key={title}>
            <h2>{title}</h2>
            {about && <p className="muted small">{about}</p>}
            <div className="kits">
              {kits.map((k) => (
                <button key={k.id} type="button" className="card" onClick={() => setKit(k)}>
                  <KitPicture kit={k} />
                  <strong>{k.name}</strong>
                  <span className="muted small">{k.about}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
      {over && <div className="drop">{tr('Drop your pack here')}</div>}
      {menu && <Floating menu at={() => menu.at} onClose={() => setMenu(null)}><MenuList items={more(menu.p)} close={() => setMenu(null)} /></Floating>}
      {kit && <NewPack kit={kit} onClose={() => setKit(null)} />}
    </main>
  )
}

/** Only in the program: a newer one is there. */
function NewVersion() {
  const { step, version, later } = useUpdates(), [reading, setReading] = useState(false)
  useEffect(lookOnce, [])
  if (later || !/^(found|loading|failed)$/.test(step)) return null
  return (
    <>
    <div className="note newer" role="status">
      <img className="pixels" src={`${SITE}icon.png`} width={40} height={40} alt="" />
      <p><strong>Sponge {version}</strong><span>{step === 'failed' ? tr('The update did not work. Try again, or download it.') : step === 'loading' ? tr('It opens again by itself') : tr('New version available')}</span></p>
      {step === 'loading' ? <UpdateBar /> : <div className="does">
        <Button main icon="download" onClick={() => void installUpdate()}>{step === 'found' ? tr('Update') : tr('Try again')}</Button>
        {step === 'found' ? <Button icon="question" onClick={() => setReading(true)}>{tr('What’s new')}</Button> : <Button icon="external-link" onClick={() => void window.open(NEWEST, '_blank', 'noopener')}>{tr('Download')}</Button>}
        <Button icon="clock" onClick={updateLater}>{tr('Later')}</Button>
      </div>}
    </div>
    {reading && <News version={version} onClose={() => setReading(false)} />}
    </>
  )
}

/** What the pack draws and what the game draws, because players need the pack only for the first. */
const isGames = (k: Kit): boolean => Boolean(k.plain || k.forms)
const GROUPS = [[tr('Sponge’s Designs'), '', KITS.filter((k) => !isGames(k))], [tr('Minecraft forms'), tr('The game draws them. No pack needed.'), KITS.filter(isGames)]] as const

function NewPack({ kit, onClose }: { kit: Kit; onClose: () => void }) {
  const { attempt } = useVoice(), [name, setName] = useState('My pack'), [about, setAbout] = useState(''), [icon, setIcon] = useState<Uint8Array<ArrayBuffer> | null>(null)
  const [more, setMore] = useState({ version: '1.0.0', game: '1.21.0', authors: '', url: '', license: '' })
  return (
    <Dialog title={kit === EMPTY ? tr('New pack') : tr('New pack: {0}', within(kit.name))} onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault()
        void attempt(async () => {
          await newPack(kit, name.trim(), about.trim(), 'sponge', (pack) => {
            setVersion(pack, more.version)
            for (const [field] of FACTS) setFact(pack, field, more[field])
            if (icon) pack.write('pack_icon.png', icon)
          })
        })
      }}>
        <label className="label"><span>{tr('Name')}</span><input className="field" autoFocus required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="label"><span>{tr('Description, shown in the game')}</span><input className="field" value={about} onChange={(e) => setAbout(e.target.value)} /></label>
        <details className="names more">
          <summary>{tr('More options')}</summary>
          <p className="muted small">{tr('All of it can wait. It is in Settings, Pack, later.')}</p>
          <PackIcon png={icon} onChange={setIcon} />
          {[['version', tr('Version'), '', /^\d+\.\d+\.\d+$/] as const, ...FACTS].map(([field, label, note, check]) => (
            <label key={field} className="label"><span>{label}</span><input className="field" required={field === 'version' || field === 'game'} pattern={check.source.slice(1).replace(/\$$/, '') || undefined} title={note} value={more[field]} onChange={(e) => setMore({ ...more, [field]: e.target.value })} /></label>
          ))}
        </details>
        {kit !== EMPTY && <KitPicture kit={kit} />}
        <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main type="submit" disabled={!name.trim()}>{tr('Create pack')}</Button></div>
      </form>
    </Dialog>
  )
}

/** Makes a pack from a kit and opens it. */
export async function newPack(kit: Kit, name: string, about: string, style: SkinId = 'sponge', more?: (pack: Pack) => void): Promise<void> {
  await ws.create(name, about, async (pack) => (more?.(pack), fillKit(pack, kit, style)))
  if (kit.scenes.length) ws.setScenes(linked(kit.scenes.map((s) => dressed(s, style))), 0)
  if (kit.open) ws.open(kit.open)
  await ws.save()
}
