import { tr } from '../../i18n/tr.ts'
import { Switcher } from '../kit.tsx'
import { general } from '../prefs.ts'

/** Which look new menus and pieces get. */
export const LookSwitch = () => <Switcher label={tr('Look')} value={general.use().style} options={[['sponge', 'Sponge'], ['minecraft', tr('Like Minecraft')]]} onChange={(style) => general.set({ style })} />
