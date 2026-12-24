import { useEffect, useState, type ReactNode } from 'react'
import { describePack, manifestOf, setVersion } from '../core/pack/pack.ts'
import { allowGameFiles, forgetGameFiles, GAME_VERSION, gameFilesAllowed } from '../storage/vanilla.ts'
import { Button, Choice, Dialog, Icon, Switcher, Text, useVoice } from './kit.tsx'
import { drawing, general, setTheme, viewing } from './prefs.ts'
import { LANGUAGES } from './ui/ServerCode.tsx'
import { BACKDROPS, DEVICES } from './ui/UiEditor.tsx'
import { useWorkspace, ws } from './workspace.ts'

const PARTS = [['pack', 'box', 'Pack'], ['look', 'sun', 'Look'], ['editors', 'sliders', 'Editors'], ['storage', 'server', 'Storage'], ['help', 'info-box', 'Help']] as const
type Part = (typeof PARTS)[number][0]

/** Everything that can be chosen, in one place. The part about the pack is only there while one is open. */
export function Settings({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  const { pack } = useWorkspace(), parts = PARTS.filter(([id]) => id !== 'pack' || pack), [part, setPart] = useState<Part>(pack ? 'pack' : 'look')
  return (
    <Dialog title="Settings" className="settings" onClose={onClose}>
      <nav aria-label="Settings">
        {parts.map(([id, icon, name]) => <button key={id} type="button" className="item" aria-current={id === part ? 'page' : undefined} onClick={() => setPart(id)}><Icon name={icon} />{name}</button>)}
      </nav>
      <div className="panel scroll" key={part}>{{ pack: <PackPart />, look: <Look />, editors: <Editors />, storage: <Storage />, help: <Help onTour={onTour} /> }[part]}</div>
      <div className="ends"><Button main onClick={onClose}>Done</Button></div>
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
  if (!m) return <p className="muted">The file manifest.json is missing or cannot be read.</p>
  const fixed = !/^\d+\.\d+\.\d+$/.test(m.version)
  return (
    <>
      <Setting name="Name"><Text label="Name" value={m.name} check={(v) => !!v.trim()} onChange={(v) => describePack(pack, 'name', v.trim())} /></Setting>
      <Setting name="Description"><Text label="Description" value={m.description} onChange={(v) => describePack(pack, 'description', v)} /></Setting>
      <Setting name="Version" note={fixed ? `${m.version} is filled in by a build script` : 'Three numbers. Players only download the pack again when it is higher'}>
        {fixed ? <span /> : <Text label="Version" mono value={m.version} check={(v) => /^\d+\.\d+\.\d+$/.test(v)} onChange={(v) => setVersion(pack, v)} />}
      </Setting>
    </>
  )
}

function Look() {
  return <Setting name="Colors"><Switcher label="Colors" value={general.use().theme} options={[['auto', 'Like the system'], ['light', 'Light'], ['dark', 'Dark']]} onChange={setTheme} /></Setting>
}

function Editors() {
  const v = viewing.use(), d = drawing.use()
  return (
    <>
      <h3>Menu preview</h3>
      <Setting name="Screen size"><Choice label="Screen size" value={v.device} options={DEVICES.map((x) => [x[0], x[1]] as const)} onChange={(device) => viewing.set({ device })} /></Setting>
      <Setting name="Behind the menu"><Choice label="Behind the menu" value={v.backdrop} options={BACKDROPS} onChange={(backdrop) => viewing.set({ backdrop })} /></Setting>
      <Check name="Outline all elements" on={v.outlines} set={(outlines) => viewing.set({ outlines })} />
      <h3>Drawing</h3>
      <Check name="Pixel grid" on={d.grid} set={(grid) => drawing.set({ grid })} />
      <Check name="Show the frame before" note="Faintly, while you draw an animation" on={d.onion} set={(onion) => drawing.set({ onion })} />
      <h3>Code for the server</h3>
      <Setting name="Language"><Switcher label="Language" value={general.use().language} options={LANGUAGES} onChange={(language) => general.set({ language })} /></Setting>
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
      <h3>The game’s files</h3>
      {on || game.state === 'loading' ? (
        <Setting name={on ? 'Loaded' : `Loading, ${Math.round((game.done / game.all) * 100)}%`} note={`Version ${GAME_VERSION}`}>
          <Button disabled={!on} onClick={() => void attempt(async () => (await forgetGameFiles(), ws.dropGame()))}>Remove</Button>
        </Setting>
      ) : (
        <>
          <p>With the game’s own menus, the preview shows what your pack changes in them, and mistakes in names are found.</p>
          <p>These files belong to Mojang. Your browser loads them from Mojang’s public GitHub page and keeps them only on this device. They never go into your pack. By loading them you accept the <a href="https://www.minecraft.net/eula" target="_blank" rel="noreferrer">Minecraft End User License Agreement</a>.</p>
          <Setting name={game.state === 'failed' ? 'They did not load' : 'About 1 MB'} note={`Version ${GAME_VERSION}. Pictures are loaded when they are needed`}>
            <Button onClick={() => (allowGameFiles(), void ws.loadGame())}>{game.state === 'failed' ? 'Try again' : 'Accept and load'}</Button>
          </Setting>
        </>
      )}
      <h3>This browser</h3>
      <Setting name="Space used" note="Packs, unsaved work and the game’s files"><span className="num">{room ? size(room.used) : ''}</span></Setting>
      <Setting name="Keep my packs when the disk is full" note={room?.safe ? 'The browser will not clear them by itself' : 'Without this the browser may clear them. Export what matters'}>
        {room?.safe ? <Icon name="check" /> : <Button disabled={!room} onClick={() => void attempt(async () => {
          if (!(await navigator.storage?.persist?.())) tell('The browser said no. It often agrees once you have used the page more', true)
          await look()
        })}>Ask the browser</Button>}
      </Setting>
    </>
  )
}

const KEYS: [string, [string, string][]][] = [
  ['Everywhere', [['Save', 'Ctrl S'], ['Find anything', 'Ctrl K'], ['Settings', 'Ctrl ,'], ['Undo', 'Ctrl Z'], ['Redo', 'Ctrl Shift Z'], ['Move the view', 'Space and drag'], ['Show everything', 'Ctrl 0']]],
  ['Menus', [['Add panel, text, picture, stack, button', 'R T I S B'], ['Move by one pixel, by ten', 'Arrows, Shift'], ['Duplicate', 'Ctrl D'], ['Copy, cut, paste', 'Ctrl C X V'], ['Delete', 'Del'], ['Try it', 'P']]],
  ['Drawing', [['Pencil, eraser, fill, pick color', 'B E G I'], ['Line, rectangle, ellipse, lighten', 'L U O D'], ['Select, freely, by color, move', 'M Q W V'], ['Thinner, thicker', '[ ]'], ['Swap colors', 'X'], ['Frame before, after', ', .'], ['Select all, nothing', 'Ctrl A, Esc']]],
]
function Help({ onTour }: { onTour: () => void }) {
  return (
    <>
      <Setting name="Tour" note="Shows the basics on an example pack"><Button onClick={onTour}>Start the tour</Button></Setting>
      <Check name="Welcome window" note="When you open Sponge" on={general.use().welcome} set={(welcome) => general.set({ welcome })} />
      {KEYS.map(([group, keys]) => (
        <div key={group}>
          <h3>{group === 'Everywhere' ? 'Shortcuts' : group}</h3>
          <dl className="keys">{keys.map(([what, key]) => <div key={what}><dt>{what}</dt><dd className="mono">{key}</dd></div>)}</dl>
        </div>
      ))}
    </>
  )
}
