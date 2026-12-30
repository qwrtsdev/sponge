import { useEffect, useState, type ReactNode } from 'react'
import { tr } from '../core/i18n.ts'
import { describePack, manifestOf, setFact, setVersion } from '../core/pack/pack.ts'
import { onDesktop } from '../storage/desktop.ts'
import { nextVersion } from '../storage/next.ts'
import { chooseGameVersion, forgetGameFiles, GAME_VERSIONS, gameFilesAllowed, gameVersion } from '../storage/vanilla.ts'
import { GameFiles } from './start/GameFiles.tsx'
import { PackIcon } from './start/PackIcon.tsx'
import { Button, Choice, Dialog, Icon, Switcher, Text, useVoice } from './kit.tsx'
import { drawing, general, setTheme, viewing } from './prefs.ts'
import { ENGINES } from '../core/templates/servers.ts'
import { News, UpdateBar } from './News.tsx'
import { NEWEST, PRIVACY } from './site.ts'
import { installUpdate, lookForUpdate, useUpdates } from './updates.ts'
import { BACKDROPS, DEVICES } from './ui/UiEditor.tsx'
import { useWorkspace, ws } from './workspace.ts'
import { KEYS } from '../core/keys.ts'

const PARTS = [['pack', 'box', tr('Pack')], ['look', 'sun', tr('Look')], ['editors', 'sliders', tr('Editors')], ['storage', 'server', tr('Storage')], ['discord', 'gamepad', 'Discord'], ['help', 'info-box', tr('Help')]] as const
type Part = (typeof PARTS)[number][0]

/** Everything that can be chosen, in one place. The part about the pack is only there while one is open. */
export function Settings({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  const { pack } = useWorkspace(), parts = PARTS.filter(([id]) => (id === 'pack' ? pack : id !== 'discord' || onDesktop)), [part, setPart] = useState<Part>(pack ? 'pack' : 'look')
  return (
    <Dialog title={tr('Settings')} className="settings" onClose={onClose}>
      <nav aria-label={tr('Settings')}>
        {parts.map(([id, icon, name]) => <button key={id} type="button" className="item" aria-current={id === part ? 'page' : undefined} onClick={() => setPart(id)}><Icon name={icon} />{name}</button>)}
      </nav>
      <div className="panel scroll" key={part}>{{ pack: <PackPart />, look: <Look />, editors: <Editors />, storage: <Storage />, discord: <Discord />, help: <Help onTour={onTour} /> }[part]}</div>
      <div className="ends"><Button main onClick={onClose}>{tr('Done')}</Button></div>
    </Dialog>
  )
}

/** One setting: what it is on the left, the control on the right. */
function Setting({ name, note, children }: { name: string; note?: string; children: ReactNode }) {
  return (
    <div className="setting">
      <div><span>{name}</span>{note && <span className="muted small">{note}</span>}</div>
      {children}
    </div>
  )
}
const Check = ({ name, note, on, set }: { name: string; note?: string; on: boolean; set: (on: boolean) => void }) => (
  <Setting name={name} {...(note ? { note } : {})}><input type="checkbox" className="check" aria-label={name} checked={on} onChange={(e) => set(e.target.checked)} /></Setting>
)

/** Compares what the pack changes in the game with the preview, before players get that version. */
function NextVersion() {
  const { pack } = useWorkspace(), { attempt } = useVoice(), [found, setFound] = useState<Awaited<ReturnType<typeof nextVersion>> | 'busy' | null>(null), allowed = gameFilesAllowed()
  const compare = async (): Promise<void> => {
    setFound('busy')
    setFound((await attempt(() => nextVersion(pack!))) ?? null)
  }
  return (
    <>
      <Setting name={tr('Next game version')} note={allowed ? tr('Compares the game files your pack changes with Mojang’s preview') : tr('Needs the game’s files, see Storage')}>
        <Button disabled={!allowed || found === 'busy'} onClick={() => void compare()}>{found === 'busy' ? tr('Comparing') : tr('Compare')}</Button>
      </Setting>
      {found && found !== 'busy' && (
        <div className="next" role="status">
          <p>{!found.files ? tr('Your pack changes no menu files of the game') : found.changes.length ? tr('Different in {0}. Look at these again:', found.version) : tr('Nothing you change is different in {0}', found.version)}</p>
          {found.changes.length > 0 && <ul>{found.changes.map((c) => <li key={c.file + (c.name ?? '')}><code>{c.name ?? c.file}</code> {c.gone ? tr('is gone') : tr('changed')}{c.name && <span className="muted"> {c.file}</span>}</li>)}</ul>}
        </div>
      )}
    </>
  )
}

/** Also in the window for a new pack. */
export const FACTS = [
  ['game', tr('Lowest game version'), tr('Older games do not load the pack'), /^\d+\.\d+\.\d+$/],
  ['authors', tr('Authors'), tr('With commas between them'), /^/],
  ['url', tr('Website'), '', /^(https?:\/\/\S+)?$/],
  ['license', tr('License'), tr('What others may do with it'), /^/],
] as const

function PackPart() {
  const { pack } = useWorkspace(), m = pack && manifestOf(pack)
  if (!m) return <p className="muted">{tr('manifest.json is missing or broken.')}</p>
  const fixed = !/^\d+\.\d+\.\d+$/.test(m.version)
  return (
    <>
      <Setting name={tr('Name')}><Text label={tr('Name')} value={m.name} check={(v) => !!v.trim()} onChange={(v) => describePack(pack, 'name', v.trim())} /></Setting>
      <Setting name={tr('Description')}><Text label={tr('Description')} value={m.description} onChange={(v) => describePack(pack, 'description', v)} /></Setting>
      <Setting name={tr('Icon')} note={tr('A square PNG')}><PackIcon png={(pack.bytes('pack_icon.png') as Uint8Array<ArrayBuffer> | undefined) ?? null} onChange={(png) => pack.editTexts(tr('Choose icon'), [['pack_icon.png', png]])} /></Setting>
      <Setting name={tr('Version')} note={fixed ? tr('{0} is filled in by a build script', m.version) : tr('Raise it so players download the pack again')}>
        {fixed ? <span /> : <Text label={tr('Version')} mono value={m.version} check={(v) => /^\d+\.\d+\.\d+$/.test(v)} onChange={(v) => setVersion(pack, v)} />}
      </Setting>
      <NextVersion />
      {FACTS.map(([field, label, note, check]) => <Setting key={field} name={label} note={note}><Text label={label} mono={field === 'game'} value={m[field]} check={(v) => check.test(v)} onChange={(v) => setFact(pack, field, v)} /></Setting>)}
    </>
  )
}

/** Only the program can reach Discord, a page in the browser cannot. */
function Discord() {
  const { discord, discordPack } = general.use()
  return (
    <>
      <Check name={tr('Show what I am doing')} note={tr('Friends see “Drawing pixels”, for example. Discord has to run on this computer')} on={discord} set={(on) => general.set({ discord: on, discordKnown: true })} />
      {discord && <Check name={tr('Show the name of the pack')} note={tr('Off: nobody sees what your pack is called')} on={discordPack} set={(on) => general.set({ discordPack: on })} />}
      <p><a href={PRIVACY} target="_blank" rel="noreferrer">{tr('Privacy')}</a></p>
    </>
  )
}

function Look() {
  const { theme, lang } = general.use(), { attempt } = useVoice()
  return (
    <>
      <Setting name={tr('Colors')}><Switcher label={tr('Colors')} value={theme} options={[['auto', tr('System')], ['light', tr('Light')], ['dark', tr('Dark')]]} onChange={setTheme} /></Setting>
      <Setting name={tr('Language')} note={tr('Sponge reloads')}>
        <Switcher label={tr('Language')} value={lang} options={[['auto', onDesktop ? tr('System') : tr('Browser')], ['en', 'English'], ['th', 'ไทย']]} onChange={(l) => l !== lang && (general.set({ lang: l }), void attempt(() => ws.restart()))} />
      </Setting>
    </>
  )
}

function Editors() {
  const v = viewing.use(), d = drawing.use()
  return (
    <>
      <h3>{tr('Menu preview')}</h3>
      <Setting name={tr('Screen size')}><Choice label={tr('Screen size')} value={v.device} options={DEVICES.map((x) => [x[0], x[1]] as const)} onChange={(device) => viewing.set({ device })} /></Setting>
      <Setting name={tr('Backdrop')}><Choice label={tr('Backdrop')} value={v.backdrop} options={BACKDROPS} onChange={(backdrop) => viewing.set({ backdrop })} /></Setting>
      <Check name={tr('Outlines')} on={v.outlines} set={(outlines) => viewing.set({ outlines })} />
      <Check name={tr('Safe areas')} note={tr('What the edges and the buttons of the game cover')} on={v.safe} set={(safe) => viewing.set({ safe })} />
      <h3>{tr('Drawing')}</h3>
      <Check name={tr('Pixel grid')} on={d.grid} set={(grid) => drawing.set({ grid })} />
      <Check name={tr('Onion skin')} note={tr('Faint, for drawing animations')} on={d.onion} set={(onion) => drawing.set({ onion })} />
      <h3>{tr('Code')}</h3>
      <Check name={tr('Suggestions for this line')} note={tr('Below the code. A click adds it')} on={v.fits} set={(fits) => viewing.set({ fits })} />
      <h3>{tr('Code for the server')}</h3>
      <Setting name={tr('Server software')}><Choice label={tr('Server software')} value={general.use().language} options={ENGINES} onChange={(language) => general.set({ language })} /></Setting>
    </>
  )
}

const size = (bytes: number): string => (bytes < 1e6 ? `${Math.round(bytes / 1e3)} kB` : `${(bytes / 1e6).toFixed(1)} MB`)

function Storage() {
  const { game } = useWorkspace(), { attempt, tell } = useVoice(), [room, setRoom] = useState<{ used: number; safe: boolean } | null>(null)
  const look = async () => setRoom({ used: (await navigator.storage?.estimate?.())?.usage ?? 0, safe: (await navigator.storage?.persisted?.()) ?? false })
  useEffect(() => void look(), [game.state])
  const on = game.state === 'on' || (game.state === 'off' && gameFilesAllowed())
  return (
    <>
      <h3>{tr('The game’s files')}</h3>
      {on || game.state === 'loading' ? (
        <Setting name={on ? tr('Loaded') : tr('Loading, {0}%', Math.round((game.done / game.all) * 100))} note={tr('From Mojang’s GitHub page')}>
          <Button disabled={!on} onClick={() => void attempt(async () => (await forgetGameFiles(), ws.dropGame()))}>{tr('Remove')}</Button>
        </Setting>
      ) : (
        <GameFiles why={tr('Shows the game’s own menus in the preview and finds wrong names.')} />
      )}
      <Setting name={tr('Game version')} note={tr('The preview becomes the next version')}>
        <Choice label={tr('Game version')} value={gameVersion()} options={[['stable', `${GAME_VERSIONS.stable.name} ${tr('Stable')}`], ['preview', `${GAME_VERSIONS.preview.name} ${tr('Preview version')}`]] as const} onChange={(v) => { chooseGameVersion(v); ws.dropGame(); if (gameFilesAllowed()) void ws.loadGame() }} />
      </Setting>
      <h3>{tr('Saving')}</h3>
      <Check name={tr('Autosave')} note={tr('Right after each change')} on={general.use().autosave} set={(autosave) => general.set({ autosave })} />
      <h3>{onDesktop ? tr('This computer') : tr('This browser')}</h3>
      <Setting name={tr('Storage used')} note={tr('Packs, unsaved work and the game’s files')}><span className="num">{room ? size(room.used) : ''}</span></Setting>
      {!onDesktop && <Setting name={tr('Persistent storage')} note={room?.safe ? tr('The browser will not delete them') : tr('The browser may delete them when the disk is full')}>
        {room?.safe ? <Icon name="check" /> : <Button disabled={!room} onClick={() => void attempt(async () => {
          if (!(await navigator.storage?.persist?.())) tell(tr('The browser said no. Try again later'), true)
          await look()
        })}>{tr('Request')}</Button>}
      </Setting>}
    </>
  )
}

function Updates() {
  const { step, version } = useUpdates(), [reading, setReading] = useState(false), there = step === 'found' || step === 'loading' || step === 'failed'
  const note = { start: '', looking: tr('Looking'), none: tr('You have the newest version'), unknown: tr('GitHub did not answer. Try again later'), found: tr('New version available: {0}', version), loading: `Sponge ${version}`, failed: tr('The update did not work. Try again, or download it.') }[step]
  return (
    <>
      <Setting name={tr('Updates')} {...(note ? { note } : {})}>
        {step === 'loading' ? <UpdateBar /> : <div className="row">
          {(step === 'failed' || step === 'unknown') && <a href={NEWEST} target="_blank" rel="noreferrer">{tr('Download')}</a>}
          {step === 'found' && <Button icon="circle-question" onClick={() => setReading(true)}>{tr('What’s new')}</Button>}
          {there ? <Button main icon="download" onClick={() => void installUpdate()}>{step === 'failed' ? tr('Try again') : tr('Update')}</Button> : <Button disabled={step === 'looking'} onClick={() => void lookForUpdate()}>{tr('Check for updates')}</Button>}
        </div>}
      </Setting>
      {reading && <News version={version} onClose={() => setReading(false)} />}
      <Check name={tr('Look for updates')} note={tr('Asks GitHub each time you open Sponge')} on={general.use().updates} set={(updates) => general.set({ updates })} />
    </>
  )
}

function Help({ onTour }: { onTour: () => void }) {
  return (
    <>
      <Setting name={`Sponge ${import.meta.env.SPONGE_VERSION as string}`}><a href="https://github.com/qwrtsdev/sponge/blob/main/CHANGELOG.md" target="_blank" rel="noreferrer">{tr('What’s new')}</a></Setting>
      {onDesktop && <Updates />}
      <Setting name={tr('Tour')} note={tr('The basics on an example pack')}><Button onClick={onTour}>{tr('Start the tour')}</Button></Setting>
      <Check name={tr('Welcome window')} note={tr('When you open Sponge')} on={general.use().welcome} set={(welcome) => general.set({ welcome })} />
      {KEYS.map(([group, keys]) => (
        <div key={group}>
          <h3>{group === 'Everywhere' ? tr('Shortcuts') : group}</h3>
          <dl className="keys">{keys.map(([what, key]) => <div key={what}><dt>{what}</dt><dd className="mono">{key}</dd></div>)}</dl>
        </div>
      ))}
    </>
  )
}
