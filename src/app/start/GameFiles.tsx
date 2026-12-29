import { useState } from 'react'
import { tr } from '../../core/i18n.ts'
import { allowGameFiles, GAME_VERSIONS, gameFilesAsked, gameVersion } from '../../storage/vanilla.ts'
import { Button, Dialog, mix } from '../kit.tsx'
import { useWorkspace, ws } from '../workspace.ts'

const LEGAL = mix('These files belong to Mojang. They load from Mojang’s GitHub page, stay on this device and never go into your pack. Loading them means you accept the {0}.', <a href="https://www.minecraft.net/eula" target="_blank" rel="noreferrer">Minecraft End User License Agreement</a>)

/** Asks before anything of Mojang loads, wherever it is needed. */
export function GameFiles({ why }: { why: string }) {
  const { game } = useWorkspace()
  return (
    <>
      <p>{why}</p>
      <p>{LEGAL}</p>
      <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
        <span>{game.state === 'failed' ? tr('They did not load') : tr('About 1 MB')} <span className="muted small">{tr('Version {0}. Pictures load when needed', GAME_VERSIONS[gameVersion()].name)}</span></span>
        <Button disabled={game.state === 'loading'} onClick={() => (allowGameFiles(), void ws.loadGame())}>{game.state === 'failed' ? tr('Try again') : game.state === 'loading' ? tr('Loading, {0}%', Math.round((game.done / game.all) * 100)) : tr('Accept and load')}</Button>
      </div>
    </>
  )
}

/** Asked once, when the first pack with menus opens: without these files the preview only has simple stand-ins. */
export function AskGameFiles() {
  const { pack, project, game, active } = useWorkspace(), [later, setLater] = useState(false)
  if (later || !pack || !active?.startsWith('ui/') || project?.kind === 'practice' || game.state !== 'off' || gameFilesAsked()) return null
  const no = (): void => (allowGameFiles(false), setLater(true))
  return (
    <Dialog title={tr('Preview with the real game files?')} onClose={no}>
      <p>{tr('Then menus, buttons and pictures of the game look exactly as players see them. Without the files Sponge draws simple stand-ins.')}</p>
      <p className="muted">{LEGAL}</p>
      <div className="ends">
        <Button data-first onClick={no}>{tr('Not now')}</Button>
        <Button main onClick={() => (allowGameFiles(), setLater(true), void ws.loadGame())}>{tr('Accept and load')}</Button>
      </div>
    </Dialog>
  )
}
