import { tr } from '../core/i18n.ts'
import { allowGameFiles, GAME_VERSION } from '../storage/vanilla.ts'
import { Button, mix } from './kit.tsx'
import { useWorkspace, ws } from './workspace.ts'

/** Asks before anything of Mojang loads, wherever it is needed. */
export function GameFiles({ why }: { why: string }) {
  const { game } = useWorkspace()
  return (
    <>
      <p>{why}</p>
      <p>{mix('These files belong to Mojang. They load from Mojang’s GitHub page, stay on this device and never go into your pack. Loading them means you accept the {0}.', <a href="https://www.minecraft.net/eula" target="_blank" rel="noreferrer">Minecraft End User License Agreement</a>)}</p>
      <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
        <span>{game.state === 'failed' ? tr('They did not load') : tr('About 1 MB')} <span className="muted small">{tr('Version {0}. Pictures load when needed', GAME_VERSION)}</span></span>
        <Button disabled={game.state === 'loading'} onClick={() => (allowGameFiles(), void ws.loadGame())}>{game.state === 'failed' ? tr('Try again') : game.state === 'loading' ? tr('Loading, {0}%', Math.round((game.done / game.all) * 100)) : tr('Accept and load')}</Button>
      </div>
    </>
  )
}
