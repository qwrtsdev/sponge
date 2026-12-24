import { useState } from 'react'
import { serverCode } from '../../core/templates/menus.ts'
import { Button, Dialog, useVoice } from '../kit.tsx'
import type { Scene } from '../scenes.ts'

/** The other half of a menu: what the server has to send. */
export function ServerCode({ scene, onClose }: { scene: Scene; onClose: () => void }) {
  const [language, setLanguage] = useState<'java' | 'js'>(() => (localStorage.getItem('sponge:language') === 'js' ? 'js' : 'java')), { tell, attempt } = useVoice(), code = serverCode(scene, language)
  const choose = (l: 'java' | 'js') => (setLanguage(l), localStorage.setItem('sponge:language', l))
  return (
    <Dialog title="Code for the server" className="wide" onClose={onClose}>
      <p>Opens “{scene.name}” with the title, text and buttons of the preview.</p>
      <div className="group" role="group" aria-label="Language">
        <Button aria-pressed={language === 'java'} main={language === 'java'} onClick={() => choose('java')}>PowerNukkitX</Button>
        <Button aria-pressed={language === 'js'} main={language === 'js'} onClick={() => choose('js')}>Script API</Button>
      </div>
      <pre className="log scroll">{code}</pre>
      <div className="ends"><Button onClick={onClose}>Close</Button><Button main icon="copy" onClick={() => void attempt(async () => (await navigator.clipboard.writeText(code), tell('Code copied')))}>Copy code</Button></div>
    </Dialog>
  )
}
