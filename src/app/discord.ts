import { useEffect } from 'react'
import { onDesktop, showOnDiscord } from '../storage/desktop.ts'
import { general } from './prefs.ts'

/** What friends read, always in English. Each has a picture of the same name in Discord's Developer Portal. */
const TEXTS = { menu: 'In designing', draw: 'Drawing pixels', form: 'Building a form', code: 'Writing some code', learn: 'Reading the wiki', start: 'Choosing a pack' }
export type Sign = keyof typeof TEXTS

/** Tells Discord what is being done, if it runs on this computer and the settings allow it. The name of the pack has a setting of its own. */
export function useDiscord(sign: Sign, name = ''): void {
  const { discordPack, ...g } = general.use(), discord = g.discord && g.discordKnown, pack = discordPack && sign !== 'learn' ? name.replace(/§./g, '') : ''
  useEffect(() => {
    if (!onDesktop) return
    let gone = false, t: ReturnType<typeof setTimeout>
    const tell = async (): Promise<void> => {
      await showOnDiscord(discord ? { details: TEXTS[sign], pack, sign, version: import.meta.env.SPONGE_VERSION as string } : null).catch(() => false)
      // again and again, because Discord can be started later than Sponge
      if (discord && !gone) t = setTimeout(() => void tell(), 60_000)
    }
    // not for every tab that is only passed on the way: Discord takes five changes in 20 seconds
    t = setTimeout(() => void tell(), 4_000)
    return () => (gone = true, clearTimeout(t))
  }, [sign, pack, discord])
}
