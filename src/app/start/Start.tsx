import { useEffect, useRef, useState } from 'react'
import { language, tr, within } from '../../core/i18n.ts'
import { createPack } from '../../core/pack/create.ts'
import type { SkinId } from '../../core/templates/skins.ts'
import { canOpenFolders, pickFolder, readChosen, readDropped } from '../../storage/folder.ts'
import { forgetProject, listProjects, type Project } from '../../storage/projects.ts'
import { gameFilesAllowed } from '../../storage/vanilla.ts'
import { Button, Dialog, Icon, Tool, useVoice, mix } from '../kit.tsx'
import { startOf } from '../../core/forms/form.ts'
import { SAMPLES } from '../../core/forms/samples.ts'
import { FormView } from '../forms/FormView.tsx'
import { dressed, EMPTY, FORMS_KIT, FREE, fillKit, KITS, type Kit, linked } from './kits.ts'
import { LookSwitch } from './LookSwitch.tsx'
import { general } from '../prefs.ts'
import { menuPainter } from '../ui/preview.ts'
import { learnUrl } from '../wiki/learn.ts'
import { SITE } from '../site.ts'
import { drawWorld } from '../ui/background.ts'
import { ws } from '../workspace.ts'

const ago = (t: number): string => {
  const days = Math.floor((Date.now() - t) / 86_400_000)
  return days < 1 ? tr('today') : days === 1 ? tr('yesterday') : new Date(t).toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric' })
}
const PLACE = { browser: tr('in this browser'), folder: tr('folder on this device'), bridge: tr('through the bridge') }

export function Start({ settings }: { settings: () => void }) {
  const { attempt, ask } = useVoice(), [projects, setProjects] = useState<Project[] | null>(null), [over, setOver] = useState(false), [kit, setKit] = useState<Kit | null>(null), [busy, setBusy] = useState(false)
  const zip = useRef<HTMLInputElement>(null), folder = useRef<HTMLInputElement>(null)
  const refresh = () => void listProjects().then(setProjects, () => setProjects([]))
  useEffect(refresh, [])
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
        await ('zip' in d ? ws.importZip(d.name, d.zip) : ws.import(d.name, d.files))
      })
    }
    addEventListener('dragover', drag)
    addEventListener('dragleave', out)
    addEventListener('drop', drop)
    return () => (removeEventListener('dragover', drag), removeEventListener('dragleave', out), removeEventListener('drop', drop))
  }, [])

  return (
    <main className="start" aria-busy={busy}>
      <section className="left">
        <a className="brand" href={SITE}><img className="pixels logo" src={`${SITE}icon.png`} width={64} height={64} alt="" /><h1>Sponge</h1><span className="beta">Beta</span></a>
        <p>{tr('Menus and pictures for Minecraft Bedrock. Your packs stay on this device.')}</p>
        <div className="actions">
          <Button main icon="plus" onClick={() => setKit(EMPTY)}>{tr('New pack')}</Button>
          {canOpenFolders() && <Button icon="folder" onClick={() => void open(async () => {
            const f = await pickFolder()
            if (f) await ws.openFolder(f)
          })}>{tr('Open pack folder')}</Button>}
          <Button icon="upload" onClick={() => zip.current!.click()}>{tr('Open .mcpack or .zip')}</Button>
          {!canOpenFolders() && <Button icon="folder" onClick={() => folder.current!.click()}>{tr('Import a pack folder')}</Button>}
          <Button plain icon="book-open" onClick={() => void window.open(learnUrl(), '_blank', 'noopener')}>{tr('Learn')}</Button>
          <Button plain icon="gear" onClick={settings}>{tr('Settings')}</Button>
          <input ref={zip} hidden type="file" accept=".mcpack,.zip,.mcaddon" onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void open(async () => ws.importZip(f.name, new Uint8Array(await f.arrayBuffer())))
          }} />
          <input ref={folder} hidden type="file" {...{ webkitdirectory: '' }} onChange={(e) => {
            const f = e.target.files
            if (f?.length) void open(async () => ws.import(f[0]!.webkitRelativePath.split('/')[0] || tr('Pack'), await readChosen(f)))
          }} />
        </div>
        {!canOpenFolders() && (
          <div className="note bad" role="note">
            <Icon name="problems" />
            <p>{tr('This browser cannot save into folders.')} {'brave' in navigator ? <>{mix('Brave can: open {0}, choose Enabled and restart it.', <span className="mono">brave://flags/#file-system-access-api</span>)} {tr('Until then, save here and export, or use the bridge (see the guide).')}</> : tr('Save here and export.')}</p>
          </div>
        )}
        <div className="maker">
          <a href="https://github.com/qwrtsdev" target="_blank" rel="noreferrer">{mix('Made by {0}', <b><img src={`${SITE}qwrtsdev.webp`} width="28" height="28" alt="" />qwrtsdev</b>)}</a>
          <a href="https://github.com/qwrtsdev/sponge" target="_blank" rel="noreferrer"><Icon name="github" />{tr('Source code')}</a>
        </div>
        <p className="legal small muted">{`Sponge ${import.meta.env.SPONGE_VERSION as string}. `}{mix('Free software under the {0}. Packs you make with it are yours. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.', <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noreferrer">AGPL-3.0</a>)}</p>
      </section>
      <section>
        {projects && projects.length > 0 && (
          <>
            <h2>{tr('Your packs')}</h2>
            <div className="recent" style={{ marginBottom: 44 }}>
              {projects.map((p) => (
                <div key={p.id}>
                  <button type="button" className="item grow" onClick={() => void open(() => ws.reopen(p))}>
                    <Icon name={p.kind === 'browser' ? 'box' : 'folder'} />
                    <span className="grow"><strong style={{ fontWeight: 600 }}>{p.name.replace(/§./g, '')}</strong> <span className="muted small">{PLACE[p.kind as keyof typeof PLACE]}, {ago(p.opened)}</span></span>
                  </button>
                  <Tool tiny icon="trash" label={tr('Remove {0}', p.name)} onClick={() => void ask({ title: tr('Remove {0}?', p.name), text: p.kind === 'browser' ? tr('It exists only in this browser. Export it first to keep it.') : tr('The files in the folder stay.'), yes: p.kind === 'browser' ? tr('Delete pack') : tr('Remove from list'), bad: true }).then((y) => y !== null && forgetProject(p.id).then(refresh))} />
                </div>
              ))}
            </div>
          </>
        )}
        <h2>{tr('Templates')}</h2>
        <div className="kits">
          {KITS.map((k) => (
            <button key={k.id} type="button" className="card" onClick={() => setKit(k)}>
              <KitPicture kit={k} />
              <strong>{k.name}</strong>
              <span className="muted small">{k.about}</span>
            </button>
          ))}
        </div>
      </section>
      {over && <div className="drop">{tr('Drop your pack here')}</div>}
      {kit && <NewPack kit={kit} onClose={() => setKit(null)} />}
    </main>
  )
}

const TYPES = {
  menus: { kit: FREE, name: tr('Menus (JSON UI)'), about: tr('Your own look. Players need your resource pack') },
  forms: { kit: FORMS_KIT, name: tr('Data-driven forms (DDUI)'), about: tr('The look of the game, with live values. No pack needed') },
  blank: { kit: EMPTY, name: tr('Blank pack'), about: tr('For textures, sounds, or your own files') },
}
function NewPack({ kit: asked, onClose }: { kit: Kit; onClose: () => void }) {
  // both kinds of menus fit into one pack, but whoever begins wants one of them
  const [type, setType] = useState<keyof typeof TYPES>('menus'), kit = asked === EMPTY ? TYPES[type].kit : asked
  const { attempt } = useVoice(), [name, setName] = useState('My pack'), [about, setAbout] = useState(''), { style } = general.use(), looks = kit.layouts.length > 0
  return (
    <Dialog title={asked === EMPTY ? tr('New pack') : tr('New pack: {0}', within(kit.name))} onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault()
        void attempt(async () => {
          await newPack(kit, name.trim(), about.trim(), looks ? style : 'sponge')
        })
      }}>
        <label className="label"><span>{tr('Name')}</span><input className="field" autoFocus required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="label"><span>{tr('Description, shown in the game')}</span><input className="field" value={about} onChange={(e) => setAbout(e.target.value)} /></label>
        {asked === EMPTY && (
          <fieldset className="types">
            <legend>{tr('Project type')}</legend>
            {(Object.keys(TYPES) as (keyof typeof TYPES)[]).map((id) => (
              <label key={id}><input type="radio" name="type" checked={type === id} onChange={() => setType(id)} /><span><strong>{TYPES[id].name}</strong><span className="muted small">{TYPES[id].about}</span></span></label>
            ))}
          </fieldset>
        )}
        {looks && (
          <>
            <div className="label"><span>{tr('Default starter')}</span><LookSwitch /></div>
            <KitPicture kit={kit} style={style} key={style + kit.id} />
            {style === 'minecraft' && ws.game.state !== 'on' && !gameFilesAllowed() && <p className="muted small">{tr('Shown with simple stand-ins until you load the game’s files in Settings, Storage. In the game it looks right in any case.')}</p>}
          </>
        )}
        <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main type="submit" disabled={!name.trim()}>{tr('Create pack')}</Button></div>
      </form>
    </Dialog>
  )
}

/** Makes a pack from a kit and opens it. */
export async function newPack(kit: Kit, name: string, about: string, style: SkinId = 'sponge'): Promise<void> {
  await ws.create(name, about, (pack) => fillKit(pack, kit, style))
  if (kit.scenes.length) ws.setScenes(linked(kit.scenes.map((s) => dressed(s, style))), 0)
  if (kit.open) ws.open(kit.open)
  await ws.save()
}

/** The card of a kit shows the real thing: the same engine draws the kit's own files. */
const noop = (): void => {}
function KitPicture({ kit, style = 'sponge' }: { kit: Kit; style?: SkinId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let gone = false
    void (async () => {
      const pack = createPack(tr('Preview'), '', () => '')
      await fillKit(pack, kit, style).catch(() => {})
      const pen = ref.current?.getContext('2d'), w = 400, h = 225
      if (gone || !pen) return
      pen.resetTransform()
      pen.imageSmoothingEnabled = false
      pen.scale(2, 2)
      pen.drawImage(drawWorld(w, h), 0, 0)
      if (kit.scenes[0]) menuPainter(pack)(pen, dressed(kit.scenes[0], style), w, h)
    })()
    return () => void (gone = true)
  }, [kit])
  if (kit.forms) return <span className="kit-picture kit-form" aria-hidden inert><FormView form={SAMPLES.settings!} state={startOf(SAMPLES.settings!)} onState={noop} play chosen={-1} onChoose={noop} onOrder={noop} onPress={noop} onClose={noop} scale={1} still /></span>
  return <canvas ref={ref} className="kit-picture" width={800} height={450} aria-hidden />
}
