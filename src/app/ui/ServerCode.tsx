import { tr } from '../../core/i18n.ts'
import { chestCode } from '../../core/templates/chests.ts'
import { npcCode } from '../../core/templates/npc.ts'
import { screenCode, toastCode } from '../../core/templates/screens.ts'
import { askCode, ENGINES, formCode, serverCode, type Engine } from '../../core/templates/servers.ts'
import { flowCode, needsFlow, reached, withValues } from '../../core/templates/flow.ts'
import { manifestOf } from '../../core/pack/pack.ts'
import { canPlug, pluginOf } from '../../core/pack/plugin.ts'
import { download } from '../App.tsx'
import { Button, Choice, Dialog, useVoice } from '../kit.tsx'
import { general } from '../prefs.ts'
import { learnUrl } from '../wiki/learn.ts'
import { ws } from '../workspace.ts'
import { answersOf, BOSS_COLORS, type Scene } from './scenes.ts'

export function codeOf(s: Scene, engine: Engine): string {
  if (needsFlow(ws.scenes, s)) return flowCode(ws.scenes, s, engine)
  return withValues(plainCode(s, engine), s.values ?? {}, engine)
}
function plainCode(s: Scene, engine: Engine): string {
  if (s.kind === 'hud') return screenCode({ ...s, boss: { ...s.boss, color: Math.max(0, BOSS_COLORS.findIndex(([c]) => c === s.boss.color)) } }, engine)
  if (s.kind === 'chest') return chestCode(s.title, s.buttons, engine)
  if (s.kind === 'toast') return toastCode(s.title, s.text, engine)
  if (s.kind === 'npc') return npcCode(s, engine)
  if (s.kind === 'input') return formCode(s.title, s.inputs ?? [], engine)
  return s.kind === 'confirm' ? askCode(s.title, s.text, answersOf(s), engine) : serverCode(s, engine)
}

/** The page in the wiki that says where the code goes. */
const PAGE: Record<Engine, string> = { java: 'powernukkitx', js: 'bds', php: 'pocketmine', nukkit: 'nukkit', python: 'endstone', lse: 'levilamina', go: 'dragonfly', geyser: 'geyser' }

/** The other half of a menu: what the server has to send. */
export function ServerCode({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const { language } = general.use(), { tell, attempt } = useVoice(), code = codeOf(scene, language), more = scene.kind === 'form' || scene.kind === 'confirm' ? reached(ws.scenes, scene).length - 1 : 0, plug = canPlug(language, code)
  return (
    <Dialog title={tr('Code for the server')} className="wide" onClose={onClose}>
      <p>{scene.kind === 'hud' || scene.kind === 'toast' ? tr('Shows “{0}” as in the preview.', scene.name) : tr('Opens “{0}” as in the preview.', scene.name)}{more > 0 && ` ${tr('Its buttons lead to {0} more.', more)}`} {tr('Numbers and names in it are your examples.')} <a href={learnUrl('real-values')} target="_blank" rel="noreferrer">{tr('Put in real ones')}</a> <a href={learnUrl(PAGE[language])} target="_blank" rel="noreferrer">{tr('Where does the code go?')}</a></p>
      <Choice label={tr('Server software')} value={language} options={ENGINES} onChange={(l) => general.set({ language: l })} />
      <pre className="log scroll">{code}</pre>
      {plug && <p className="muted small">{language === 'js' ? tr('No script yet? Download an add-on with this code. Open it for a world of yours, or unpack it into “behavior_packs” of a server. Then type /menu in the game.') : language === 'lse' ? tr('No plugin yet? Download one with this code, unpack it into the folder “plugins”, restart the server and type /menu in the game.') : tr('No plugin yet? Download one with this code, put it into the folder “plugins”, restart the server and type /menu in the game.')}</p>}
      {plug && <p className="muted small">{tr('The server needs your pack too: Export .mcpack, in the menu of the logo.')}</p>}
      <div className="ends"><Button onClick={onClose}>{tr('Close')}</Button>{plug && <Button icon="download" onClick={() => void attempt(async () => {
        const m = manifestOf(ws.pack!), p = await pluginOf(language, m?.name || ws.project!.name, m?.uuid || ws.project!.id, code), where = await download(p.file, p.bytes)
        if (where) tell(where)
      })}>{language === 'js' ? tr('Download add-on') : tr('Download plugin')}</Button>}<Button main icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(code), tell(tr('Code copied'))))}>{tr('Copy code')}</Button></div>
    </Dialog>
  )
}
