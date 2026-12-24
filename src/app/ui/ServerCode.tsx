import { serverCode } from '../../core/templates/menus.ts'
import { Button, Dialog, Switcher, useVoice } from '../kit.tsx'
import { general } from '../prefs.ts'
import type { Scene } from '../scenes.ts'

export const LANGUAGES = [['java', 'PowerNukkitX'], ['js', 'Script API']] as const

/** The other half of a menu: what the server has to send. */
export function ServerCode({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const { language } = general.use(), { tell, attempt } = useVoice(), code = serverCode(scene, language)
  return (
    <Dialog title="Code for the server" className="wide" onClose={onClose}>
      <p>Opens “{scene.name}” with the title, text and buttons of the preview.</p>
      <Switcher label="Language" value={language} options={LANGUAGES} onChange={(l) => general.set({ language: l })} />
      <pre className="log scroll">{code}</pre>
      <div className="ends"><Button onClick={onClose}>Close</Button><Button main icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(code), tell('Code copied')))}>Copy code</Button></div>
    </Dialog>
  )
}
