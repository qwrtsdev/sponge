import { useEffect, useRef, useState } from 'react'
import { createPack } from '../core/pack/create.ts'
import { canOpenFolders, pickFolder, readChosen, readDropped } from '../storage/folder.ts'
import { forgetProject, listProjects, type Project } from '../storage/projects.ts'
import { Button, Dialog, Icon, Tool, useVoice } from './kit.tsx'
import { fillKit, KITS, type Kit } from './kits.ts'
import { menuPainter } from './preview.ts'
import { SITE } from './site.ts'
import { drawWorld } from './ui/world.ts'
import { ws } from './workspace.ts'

const ago = (t: number): string => {
  const days = Math.floor((Date.now() - t) / 86_400_000)
  return days < 1 ? 'today' : days === 1 ? 'yesterday' : new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })
}
const PLACE = { browser: 'in this browser', folder: 'folder on this device', bridge: 'through the bridge' }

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
        if (!d) throw new Error('Drop a pack folder, a .mcpack or a .zip')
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
        <a className="brand" href={SITE}><img className="pixels logo" src={`${SITE}icon.png`} width={64} height={64} alt="" /><h1>Sponge</h1></a>
        <p>Build menus, textures and icons for Minecraft Bedrock. Your packs stay on this device.</p>
        <div className="actions">
          <Button main icon="plus" onClick={() => setKit(KITS.at(-1)!)}>New pack</Button>
          {canOpenFolders() && <Button icon="folder" onClick={() => void open(async () => {
            const f = await pickFolder()
            if (f) await ws.openFolder(f)
          })}>Open pack folder</Button>}
          <Button icon="upload" onClick={() => zip.current!.click()}>Open .mcpack or .zip</Button>
          {!canOpenFolders() && <Button icon="folder" onClick={() => folder.current!.click()}>Copy a pack folder</Button>}
          <Button plain icon="gear" onClick={settings}>Settings</Button>
          <input ref={zip} hidden type="file" accept=".mcpack,.zip,.mcaddon" onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void open(async () => ws.importZip(f.name, new Uint8Array(await f.arrayBuffer())))
          }} />
          <input ref={folder} hidden type="file" {...{ webkitdirectory: '' }} onChange={(e) => {
            const f = e.target.files
            if (f?.length) void open(async () => ws.import(f[0]!.webkitRelativePath.split('/')[0] || 'Pack', await readChosen(f)))
          }} />
        </div>
        {!canOpenFolders() && (
          <div className="note bad" role="note">
            <Icon name="problems" />
            <p>This browser cannot save into a folder by itself. {'brave' in navigator ? <>Brave can: open <span className="mono">brave://flags/#file-system-access-api</span>, choose Enabled and restart it. Until then, save</> : 'Save'} here and export the pack, or use the bridge from the project’s guide to work in the folder directly.</p>
          </div>
        )}
        <p className="legal small muted">Free software under the <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noreferrer">AGPL-3.0</a>. Packs you make with it are yours. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
      </section>
      <section>
        {projects && projects.length > 0 && (
          <>
            <h2>Your packs</h2>
            <div className="recent" style={{ marginBottom: 44 }}>
              {projects.map((p) => (
                <div key={p.id}>
                  <button type="button" className="item grow" onClick={() => void open(() => ws.reopen(p))}>
                    <Icon name={p.kind === 'browser' ? 'box' : 'folder'} />
                    <span className="grow"><strong style={{ fontWeight: 600 }}>{p.name.replace(/§./g, '')}</strong> <span className="muted small">{PLACE[p.kind]}, {ago(p.opened)}</span></span>
                  </button>
                  <Tool tiny icon="trash" label={`Remove ${p.name}`} onClick={() => void ask({ title: `Remove ${p.name}?`, text: p.kind === 'browser' ? 'The pack only exists in this browser. Export it first if you want to keep it.' : 'It only disappears from this list. The files in the folder stay.', yes: p.kind === 'browser' ? 'Delete pack' : 'Remove from list', bad: true }).then((y) => y !== null && forgetProject(p.id).then(refresh))} />
                </div>
              ))}
            </div>
          </>
        )}
        <h2>Start from something</h2>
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
      {over && <div className="drop">Drop your pack here</div>}
      {kit && <NewPack kit={kit} onClose={() => setKit(null)} />}
    </main>
  )
}

function NewPack({ kit, onClose }: { kit: Kit; onClose: () => void }) {
  const { attempt } = useVoice(), [name, setName] = useState('My pack'), [about, setAbout] = useState('')
  return (
    <Dialog title={kit.id === 'empty' ? 'New pack' : `New pack: ${kit.name.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault()
        void attempt(async () => {
          await newPack(kit, name.trim(), about.trim())
        })
      }}>
        <label className="label"><span>Name</span><input className="field" autoFocus required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="label"><span>Description, shown in the game</span><input className="field" value={about} onChange={(e) => setAbout(e.target.value)} /></label>
        <div className="ends"><Button onClick={onClose}>Cancel</Button><Button main type="submit" disabled={!name.trim()}>Create pack</Button></div>
      </form>
    </Dialog>
  )
}

/** Makes a pack from a kit and opens it. */
export async function newPack(kit: Kit, name: string, about: string): Promise<void> {
  await ws.create(name, about, (pack) => fillKit(pack, kit))
  if (kit.scenes.length) ws.setScenes(structuredClone(kit.scenes), 0)
  if (kit.open) ws.open(kit.open)
  await ws.save()
}

/** The card of a kit shows the real thing: the same engine draws the kit's own files. */
function KitPicture({ kit }: { kit: Kit }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let gone = false
    void (async () => {
      const pack = createPack('Preview', '', () => '')
      await fillKit(pack, kit).catch(() => {})
      const pen = ref.current?.getContext('2d'), w = 400, h = 225
      if (gone || !pen) return
      pen.resetTransform()
      pen.imageSmoothingEnabled = false
      pen.scale(2, 2)
      pen.drawImage(drawWorld(w, h), 0, 0)
      if (kit.scenes[0]) menuPainter(pack)(pen, kit.scenes[0], w, h)
    })()
    return () => void (gone = true)
  }, [kit])
  return <canvas ref={ref} width={800} height={450} aria-hidden />
}
