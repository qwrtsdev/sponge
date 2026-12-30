import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { addForm, SAMPLES } from '../../core/forms/samples.ts'
import type { LayoutId } from '../../core/templates/menus.ts'
import { gameFilesAllowed } from '../../storage/vanilla.ts'
import { Button, Dialog, Switcher, useVoice } from '../kit.tsx'
import { general } from '../prefs.ts'
import { KitPicture } from '../start/KitPicture.tsx'
import { BLANK, EMPTY, formOf, HUD, LAYOUT_GROUPS, LAYOUT_NAMES, PLAIN, PLAIN_NAMES, sceneFor, sentTo, type Kit, type PlainId } from '../start/kits.ts'
import { LookSwitch } from '../start/LookSwitch.tsx'
import { learnUrl } from '../wiki/learn.ts'
import { ws } from '../workspace.ts'
import { addMenuTo, addPlain, addScreenTexts, giveDesign } from './addMenu.ts'

/** The keyboard of a phone would cover the pictures. */
const TOUCH = matchMedia('(pointer: coarse)').matches
type Side = 'designs' | 'forms'
const SIDES: Record<Side, string> = { designs: tr('Sponge’s Designs'), forms: tr('Minecraft forms') }
interface Entry { id: string; side: Side; group: string; name: string; about: string; words: string; kit: Kit; run: () => Promise<void> | void }

/** What people call them who do not know our names. */
const ALSO: Partial<Record<LayoutId, string>> = {
  grid: 'server selector navigator compass', games: 'minigames modes', input: 'text field input switch slider dropdown settings report feedback รายงาน ตั้งค่า', list: 'rules info help about กฎ', wide: 'players party', quests: 'tasks missions progress ภารกิจ',
  confirm: 'dialog popup yes no', question: 'dialog popup confirm', news: 'announcement update', store: 'buy sell coins', shop: 'buy sell coins', chest: 'kits inventory', large_chest: 'inventory', rewards: 'daily login gift', maps: 'poll vote', map: 'warp teleport', profile: 'player account', free: 'custom own',
}
const ofPack = (id: LayoutId): Kit => ({ ...EMPTY, layouts: [id], scenes: [sceneFor(id)] })
const DESIGNS: Entry[] = [{ id: 'blank', side: 'designs', group: tr('Draw it yourself'), name: tr('Blank menu'), about: tr('An empty window'), words: 'empty new page frame', kit: { ...EMPTY, layouts: ['free'], blank: true, scenes: [BLANK] }, run: async () => (await addMenuTo('free', true), ws.open('ui/menus.json')) }, ...[[tr('Draw it yourself'), ['free']] as const, ...LAYOUT_GROUPS.map(([g, ids]) => [g, ids.filter((id) => id !== 'free')] as const)].flatMap(([group, ids]) => ids.map((id): Entry => ({ id, side: 'designs', group, name: LAYOUT_NAMES[id], about: sentTo(id), words: `${id} ${sceneFor(id).name} ${ALSO[id] ?? ''}`, kit: ofPack(id), run: async () => (await addMenuTo(id), ws.open('ui/menus.json')) }))), { id: 'hud', side: 'designs', group: tr('Screens of the game'), name: tr('Screen texts'), about: tr('Scoreboard, boss bar, chat and toasts'), words: 'hud scoreboard sidebar boss bar bossbar chat toast action bar title สกอร์บอร์ด บอส แชต แชท', kit: { ...EMPTY, hud: true, scenes: [HUD] }, run: addScreenTexts }]
const about: Record<PlainId, string> = { form: tr('A text and any number of buttons'), input: tr('Text fields, switches, sliders and lists, one button to send'), confirm: tr('A question with two answers') }
const FORMS: Entry[] = [
  ...(Object.keys(PLAIN) as PlainId[]).map((id): Entry => ({ id, side: 'forms', group: tr('Forms'), name: PLAIN_NAMES[id], about: about[id], words: PLAIN[id].name, kit: { ...EMPTY, scenes: [PLAIN[id]] }, run: () => ws.open(addPlain(id)) })),
  { id: 'custom', side: 'forms', group: tr('Data-driven forms'), name: tr('Form'), about: tr('Buttons and inputs together, with values that change live'), words: 'data-driven form ddui custom', kit: { ...EMPTY, forms: SAMPLES.settings! }, run: () => ws.open(addForm(ws.pack!, 'custom')) },
  { id: 'message', side: 'forms', group: tr('Data-driven forms'), name: tr('Message box'), about: tr('A short question with two or three buttons'), words: 'data-driven message ddui', kit: { ...EMPTY, forms: SAMPLES.confirm! }, run: () => ws.open(addForm(ws.pack!, 'message')) },
]

/** All menus with their pictures. What Minecraft draws and what the pack draws stand apart, because players need the pack only for the second.
 * {@link dress} gives a design to a form that is there already. {@link flow}: the new one lies beside the others, to be connected. */
export function MenuLibrary({ dress, flow, find = '', onClose }: { dress?: PlainId; flow?: boolean; find?: string; onClose: () => void }) {
  const { attempt, tell } = useVoice(), { style } = general.use(), [side, setSide] = useState<Side>('designs'), [typed, setTyped] = useState(find)
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean), under = (e: Entry): string => (none ? tr('Nothing found. Draw your own') : words.length && !dress ? SIDES[e.side] : e.group)
  const all = dress ? DESIGNS.filter((e) => !['free', 'blank', 'hud'].includes(e.id) && formOf(e.id as LayoutId) === dress).map((e): Entry => ({ ...e, run: async () => (await giveDesign(e.id as LayoutId), ws.open('ui/menus.json')) })) : [...DESIGNS, ...FORMS]
  // who types a word looks for it on both sides
  const found = all.filter((e) => (words.length || dress ? words.every((w) => `${e.name} ${e.group} ${e.about} ${e.words}`.toLowerCase().includes(w)) : e.side === side)), none = !found.length && !dress
  if (none) found.push(DESIGNS[0]!)
  const groups = [...new Set(found.map(under))]
  const pick = (e: Entry) => attempt(async () => {
    await e.run()
    onClose()
    if (flow) tell(tr('Added. Drag from a button to it'))
    else if (!dress && e.side === 'designs' && e.id !== 'blank') tell(tr('Added. Click a text in it to write your own'))
  })
  return (
    <Dialog className="wide menus" title={dress ? tr('Choose a design') : tr('New menu')} onClose={onClose}>
      <div className="row">
        {!dress && <Switcher label={tr('Who draws it')} value={words.length ? ('' as Side) : side} options={[['designs', SIDES.designs], ['forms', SIDES.forms]]} onChange={(v) => (setSide(v), setTyped(''))} />}
        <input className="field grow" type="search" {...(TOUCH ? {} : { 'data-first': true })} placeholder={tr('Find menu')} aria-label={tr('Find menu')} value={typed} onChange={(e) => setTyped(e.target.value)} />
      </div>
      {!words.length && <p className="muted small">{dress ? tr('The same form, drawn by your pack. Your texts stay.') : side === 'designs' ? tr('A form of Minecraft, drawn by your pack. Players without the pack see the gray form.') : tr('Drawn by Minecraft, the same for every player. No pack needed.')} <a href={learnUrl('form-kinds')} target="_blank" rel="noopener">{tr('What is the difference?')}</a></p>}
      <div className="scroll">
        {(side === 'forms' || style === 'minecraft') && ws.game.state !== 'on' && !gameFilesAllowed() && <p className="muted small">{tr('Shown with simple stand-ins until you load the game’s files in Settings, Storage. In the game it looks right in any case.')}</p>}
        {groups.map((g) => {
          const there = found.filter((e) => under(e) === g)
          return (
            <section key={g}>
              <h3>{g}</h3>
              <div className="kits">
                {there.map((e) => (
                  <button key={e.id} type="button" className="card" onClick={() => void pick(e)}>
                    <KitPicture kit={e.kit} style={e.side === 'designs' ? style : 'sponge'} />
                    <strong>{e.name}</strong>
                    <span className="muted small">{e.about}</span>
                  </button>
                ))}
              </div>
            </section>
          )
        })}
        {!found.length && <p className="empty">{tr('Nothing found')}</p>}
      </div>
      <div className="ends">{found.some((e) => e.side === 'designs') && <div className="row small look"><span className="muted">{tr('Look')}</span><LookSwitch /></div>}<Button onClick={onClose}>{tr('Cancel')}</Button></div>
    </Dialog>
  )
}
