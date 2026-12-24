import { useEffect, useState, type ReactNode } from 'react'
import { tr } from '../core/i18n.ts'
import { describePack, manifestOf, setVersion } from '../core/pack/pack.ts'
import { allowGameFiles, forgetGameFiles, GAME_VERSION, gameFilesAllowed } from '../storage/vanilla.ts'
import { Button, Choice, Dialog, Icon, Switcher, Text, useVoice, mix } from './kit.tsx'
import { drawing, general, setTheme, viewing } from './prefs.ts'
import { LANGUAGES } from './ui/ServerCode.tsx'
import { BACKDROPS, DEVICES } from './ui/UiEditor.tsx'
import { useWorkspace, ws } from './workspace.ts'

const PARTS = [['pack', 'box', tr('Pack')], ['look', 'sun', tr('Look')], ['editors', 'sliders', tr('Editors')], ['storage', 'server', tr('Storage')], ['help', 'info-box', tr('Help')]] as const
type Part = (typeof PARTS)[number][0]

/** Everything that can be chosen, in one place. The part about the pack is only there while one is open. */
export function Settings({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  const { pack } = useWorkspace(), parts = PARTS.filter(([id]) => id !== 'pack' || pack), [part, setPart] = useState<Part>(pack ? 'pack' : 'look')
  return (
    <Dialog title={tr('Settings')} className="settings" onClose={onClose}>
      <nav aria-label={tr('Settings')}>
        {parts.map(([id, icon, name]) => <button key={id} type="button" className="item" aria-current={id === part ? 'page' : undefined} onClick={() => setPart(id)}><Icon name={icon} />{name}</button>)}
      </nav>
      <div className="panel scroll" key={part}>{{ pack: <PackPart />, look: <Look />, editors: <Editors />, storage: <Storage />, help: <Help onTour={onTour} /> }[part]}</div>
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

function PackPart() {
  const { pack } = useWorkspace(), m = pack && manifestOf(pack)
  if (!m) return <p className="muted">{tr('The file manifest.json is missing or cannot be read.')}</p>
  const fixed = !/^\d+\.\d+\.\d+$/.test(m.version)
  return (
    <>
      <Setting name={tr('Name')}><Text label={tr('Name')} value={m.name} check={(v) => !!v.trim()} onChange={(v) => describePack(pack, 'name', v.trim())} /></Setting>
      <Setting name={tr('Description')}><Text label={tr('Description')} value={m.description} onChange={(v) => describePack(pack, 'description', v)} /></Setting>
      <Setting name={tr('Version')} note={fixed ? tr('{0} is filled in by a build script', m.version) : tr('Three numbers. Players only download the pack again when it is higher')}>
        {fixed ? <span /> : <Text label={tr('Version')} mono value={m.version} check={(v) => /^\d+\.\d+\.\d+$/.test(v)} onChange={(v) => setVersion(pack, v)} />}
      </Setting>
    </>
  )
}

function Look() {
  const { theme, lang } = general.use(), { attempt } = useVoice()
  return (
    <>
      <Setting name={tr('Colors')}><Switcher label={tr('Colors')} value={theme} options={[['auto', tr('System')], ['light', tr('Light')], ['dark', tr('Dark')]]} onChange={setTheme} /></Setting>
      <Setting name={tr('Language')} note={tr('Sponge opens again in the new language')}>
        <Switcher label={tr('Language')} value={lang} options={[['auto', tr('Browser')], ['en', 'English'], ['th', 'ไทย']]} onChange={(l) => l !== lang && (general.set({ lang: l }), void attempt(() => ws.restart()))} />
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
      <Setting name={tr('Behind the menu')}><Choice label={tr('Behind the menu')} value={v.backdrop} options={BACKDROPS} onChange={(backdrop) => viewing.set({ backdrop })} /></Setting>
      <Check name={tr('Outline all elements')} on={v.outlines} set={(outlines) => viewing.set({ outlines })} />
      <h3>{tr('Drawing')}</h3>
      <Check name={tr('Pixel grid')} on={d.grid} set={(grid) => drawing.set({ grid })} />
      <Check name={tr('Show the frame before')} note={tr('Faintly, while you draw an animation')} on={d.onion} set={(onion) => drawing.set({ onion })} />
      <h3>{tr('Code')}</h3>
      <Check name={tr('Show what fits on the current line')} note={tr('Below the code. A click adds it')} on={v.fits} set={(fits) => viewing.set({ fits })} />
      <h3>{tr('Code for the server')}</h3>
      <Setting name={tr('Kind of server')}><Switcher label={tr('Kind of server')} value={general.use().language} options={LANGUAGES} onChange={(language) => general.set({ language })} /></Setting>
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
        <Setting name={on ? tr('Loaded') : tr('Loading, {0}%', Math.round((game.done / game.all) * 100))} note={tr('Version {0}', GAME_VERSION)}>
          <Button disabled={!on} onClick={() => void attempt(async () => (await forgetGameFiles(), ws.dropGame()))}>{tr('Remove')}</Button>
        </Setting>
      ) : (
        <>
          <p>{tr('With the game’s own menus, the preview shows what your pack changes in them, and mistakes in names are found.')}</p>
          <p>{mix('These files belong to Mojang. Your browser loads them from Mojang’s public GitHub page and keeps them only on this device. They never go into your pack. By loading them you accept the {0}.', <a href="https://www.minecraft.net/eula" target="_blank" rel="noreferrer">Minecraft End User License Agreement</a>)}</p>
          <Setting name={game.state === 'failed' ? tr('They did not load') : tr('About 1 MB')} note={tr('Version {0}. Pictures are loaded when they are needed', GAME_VERSION)}>
            <Button onClick={() => (allowGameFiles(), void ws.loadGame())}>{game.state === 'failed' ? tr('Try again') : tr('Accept and load')}</Button>
          </Setting>
        </>
      )}
      <h3>{tr('Saving')}</h3>
      <Check name={tr('Save by itself')} note={tr('A moment after each change. The history can still take everything back')} on={general.use().autosave} set={(autosave) => general.set({ autosave })} />
      <h3>{tr('This browser')}</h3>
      <Setting name={tr('Space used')} note={tr('Packs, unsaved work and the game’s files')}><span className="num">{room ? size(room.used) : ''}</span></Setting>
      <Setting name={tr('Keep my packs when the disk is full')} note={room?.safe ? tr('The browser will not clear them by itself') : tr('Without this the browser may clear them. Export what matters')}>
        {room?.safe ? <Icon name="check" /> : <Button disabled={!room} onClick={() => void attempt(async () => {
          if (!(await navigator.storage?.persist?.())) tell(tr('The browser said no. It often agrees once you have used the page more'), true)
          await look()
        })}>{tr('Ask the browser')}</Button>}
      </Setting>
    </>
  )
}

const KEYS: [string, [string, string][]][] = [
  ['Everywhere', [[tr('Save'), 'Ctrl S'], [tr('Find anything'), 'Ctrl K'], [tr('Search in all files'), 'Ctrl Shift F'], [tr('Settings'), 'Ctrl ,'], [tr('Undo'), 'Ctrl Z'], [tr('Redo'), 'Ctrl Shift Z'], [tr('Move the view'), tr('Space and drag')], [tr('Show everything'), 'Ctrl 0']]],
  [tr('Code'), [[tr('Suggestions'), 'Ctrl Space'], [tr('Next mistake'), 'F8'], [tr('Go to what a name means'), tr('F12, Ctrl and click')], [tr('Find in the file'), 'Ctrl F']]],
  [tr('Menus'), [[tr('Add panel, text, picture, stack, button'), 'R T I S B'], [tr('Move by one pixel, by ten'), tr('Arrows, Shift')], [tr('Select several: click, or draw a box'), 'Shift'], [tr('Edit the picture'), tr('Double click, Enter')], [tr('Duplicate'), 'Ctrl D'], [tr('Copy, cut, paste'), 'Ctrl C X V'], [tr('Delete'), 'Del'], [tr('Scroll a list while editing'), tr('Alt and scroll')], [tr('Lock, hide while editing'), 'L H'], [tr('Try it'), 'P']]],
  [tr('Drawing'), [[tr('Pencil, eraser, fill, pick color'), 'B E G I'], [tr('Line, rectangle, ellipse, lighten, text'), 'L U O D T'], [tr('Select, freely, by color, move'), 'M Q W V'], [tr('Thinner, thicker'), '[ ]'], [tr('Swap colors'), 'X'], [tr('Frame before, after'), ', .'], [tr('Select all, nothing'), 'Ctrl A, Esc']]],
]
function Help({ onTour }: { onTour: () => void }) {
  return (
    <>
      <Setting name={tr('Tour')} note={tr('Shows the basics on an example pack')}><Button onClick={onTour}>{tr('Start the tour')}</Button></Setting>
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
