import { tr } from '../../core/i18n.ts'
import { serverCode } from '../../core/templates/menus.ts'
import { Button, Dialog, Switcher, useVoice } from '../kit.tsx'
import { general } from '../prefs.ts'
import type { Scene } from '../scenes.ts'

export const LANGUAGES = [['java', 'PowerNukkitX'], ['js', 'Script API']] as const

/** The other half of a menu: what the server has to send. */
export function ServerCode({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const { language } = general.use(), { tell, attempt } = useVoice(), code = serverCode(scene, language)
  return (
    <Dialog title={tr('Code for the server')} className="wide" onClose={onClose}>
      <p>{tr('Opens “{0}” with the title, text and buttons of the preview.', scene.name)}</p>
      <Switcher label={tr('Kind of server')} value={language} options={LANGUAGES} onChange={(l) => general.set({ language: l })} />
      <pre className="log scroll">{code}</pre>
      <div className="ends"><Button onClick={onClose}>{tr('Close')}</Button><Button main icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(code), tell(tr('Code copied'))))}>{tr('Copy code')}</Button></div>
    </Dialog>
  )
}
