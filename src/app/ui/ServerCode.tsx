import { tr } from '../../core/i18n.ts'
import { askCode, ENGINES, formCode, serverCode, titleCode } from '../../core/templates/servers.ts'
import { Button, Choice, Dialog, useVoice } from '../kit.tsx'
import { general } from '../prefs.ts'
import { answersOf, type Scene } from '../scenes.ts'

/** The other half of a menu: what the server has to send. */
export function ServerCode({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const { language } = general.use(), { tell, attempt } = useVoice(), code = scene.kind === 'hud' ? titleCode(scene.title, scene.subtitle, language) : scene.kind === 'input' ? formCode(scene.title, scene.inputs ?? [], language) : scene.kind === 'confirm' ? askCode(scene.title, scene.text, answersOf(scene), language) : serverCode(scene, language)
  return (
    <Dialog title={tr('Code for the server')} className="wide" onClose={onClose}>
      <p>{scene.kind === 'hud' ? tr('Sends the title of “{0}”.', scene.name) : tr('Opens “{0}” as in the preview.', scene.name)}</p>
      <Choice label={tr('Kind of server')} value={language} options={ENGINES} onChange={(l) => general.set({ language: l })} />
      <pre className="log scroll">{code}</pre>
      <div className="ends"><Button onClick={onClose}>{tr('Close')}</Button><Button main icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(code), tell(tr('Code copied'))))}>{tr('Copy code')}</Button></div>
    </Dialog>
  )
}
