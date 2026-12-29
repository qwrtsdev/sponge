import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { allFormsCode } from '../../core/forms/code.ts'
import { formsOf } from '../../core/forms/form.ts'
import { manifestOf } from '../../core/pack/pack.ts'
import { canShow, trialFiles } from '../../core/pack/trial.ts'
import { zipFiles } from '../../core/pack/zip.ts'
import { download } from '../App.tsx'
import { Button, Dialog, useVoice } from '../kit.tsx'
import { learnUrl } from '../wiki/learn.ts'
import { ws } from '../workspace.ts'
import { examples } from './addMenu.ts'
import { isSent } from './scenes.ts'
import { codeOf } from './ServerCode.tsx'

/** A file with which the menus open in a world of one's own. Without it the pack shows nothing there, because no server asks for a menu. */
export function Trial({ onClose }: { onClose: () => void }) {
  const { attempt, tell } = useVoice(), [saved, setSaved] = useState(false), [stamp] = useState(() => new Date().toTimeString().slice(0, 5)), name = manifestOf(ws.pack!)?.name.replace(/§./g, '') || ws.project!.name
  const save = () => attempt(async () => {
    ws.flushAll()
    const pack = ws.pack!, menus = examples().filter((s) => isSent(s.kind)).map((s) => ({ name: s.name, code: codeOf(s, 'js') })).filter((m) => canShow(m.code)), forms = formsOf(pack)
    if (!menus.length && !forms.length) throw new Error(tr('There is no menu to test yet'))
    const files = trialFiles(pack, menus, forms.length ? { names: forms.map((f) => f.name), code: (id) => allFormsCode(forms, 'js', id).text } : null, stamp)
    const where = await download(`${name.replace(/[^\w.-]+/g, '-')}-test.mcaddon`, await zipFiles(files))
    if (!where) return
    tell(where)
    // it stays open, because the steps are needed now
    setSaved(true)
  })
  return (
    <Dialog title={tr('Test in Minecraft')} onClose={onClose}>
      <p>{tr('A menu only opens when a server or a script asks for it. This file has a script that does, for a world of your own.')}</p>
      <ol className="plain">
        <li>{tr('Save the file and open it with Minecraft.')}</li>
        <li>{tr('Create a world. Under Behavior packs, activate “{0}”.', `${name}, test ${stamp}, script`)}</li>
        <li>{tr('Join it, hold the compass and use it.')}</li>
      </ol>
      <p className="muted small">{tr('Only for testing. After a change, save a new file.')} <a href={learnUrl('testing')} target="_blank" rel="noopener">{tr('More ways to test')}</a></p>
      <div className="ends"><Button onClick={onClose}>{saved ? tr('Close') : tr('Cancel')}</Button><Button main icon="download" onClick={() => void save()}>{tr('Save test file')}</Button></div>
    </Dialog>
  )
}
