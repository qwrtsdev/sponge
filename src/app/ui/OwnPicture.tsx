import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { createBitmap } from '../../core/pixel/image.ts'
import { encodePng } from '../../core/pixel/png.ts'
import { gameSidecar, gameTexture } from '../../storage/vanilla.ts'
import { Button, Dialog, Switcher, useVoice } from '../kit.tsx'
import { ws } from '../workspace.ts'

/**
 * Makes a picture of the game editable: as a copy that only the pack's own menus use, or under its own name, which changes it in the
 * whole game. The copy is made on this device from the files that the person has loaded from Mojang.
 */
export function OwnPicture({ name, onClose }: { name: string; onClose: () => void }) {
  const { attempt } = useVoice(), loaded = ws.game.state === 'on', short = name.split('/').pop()!
  const uses = ws.pack!.paths().filter((p) => /^ui\/.*\.json$/.test(p) && ws.pack!.text(p)!.includes(`"${name}"`))
  const [where, setWhere] = useState<'mine' | 'all'>(uses.length ? 'mine' : 'all'), [begin, setBegin] = useState<'copy' | 'blank'>(loaded ? 'copy' : 'blank')
  const make = () => attempt(async () => {
    const pack = ws.pack!, like = ws.pictures.texture(name), size = (n: number | undefined) => Math.max(1, Math.min(256, n ?? 16))
    const [picture, side] = begin === 'copy' ? await Promise.all([gameTexture(name), gameSidecar(name)]) : [null, null], bitmap = picture ?? createBitmap(size(like?.width), size(like?.height))
    let to = name
    if (where === 'mine') for (let n = 1; to === name || pack.texturePath(to); n++) to = `textures/ui/my/${short}${n > 1 ? n : ''}`
    pack.editTexts('Make a picture of my own', [
      [`${to}.png`, encodePng(bitmap)], ...(side ? [[`${to}.json`, side] as const] : []),
      ...(where === 'mine' ? uses.map((p) => [p, pack.text(p)!.replaceAll(`"${name}"`, `"${to}"`)] as const) : []),
    ])
    ws.open(`${to}.png`)
  })
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <Dialog title={tr('Draw your own {0}?', short)} onClose={onClose}>
        <p>{tr('This picture belongs to the game.')}</p>
        <div className="label"><span>{tr('Applies to')}</span><Switcher label={tr('Applies to')} value={where} options={[...(uses.length ? [['mine', tr('Only in my menus')] as const] : []), ['all', tr('In the whole game')]]} onChange={setWhere} /></div>
        <div className="label"><span>{tr('Begin with')}</span><Switcher label={tr('Begin with')} value={begin} options={[...(loaded ? [['copy', tr('The game’s picture')] as const] : []), ['blank', tr('Blank')]]} onChange={setBegin} /></div>
        {!loaded && <p className="muted small">{tr('To begin with the game’s picture, load the game’s files in Settings, Storage.')}</p>}
        <div className="ends"><Button onClick={onClose}>{tr('Cancel')}</Button><Button main onClick={() => (onClose(), void make())}>{tr('Create picture')}</Button></div>
      </Dialog>
    </div>
  )
}
