import { language } from '../core/i18n.ts'

/** The address of the folder with the landing page. The editor is one folder below it, and either may be served from any place. */
const here = import.meta.url
export const SITE = import.meta.env?.DEV ? '/' : new URL('../', here).href
/** Where people who make menus talk to each other. */
/** The newest version of the program, with what is new in it. */
export const NEWEST = 'https://github.com/qwrtsdev/sponge/releases/latest'
export const DISCORD = 'https://discord.gg/ggskG8PrMc'
/** What leaves this computer and what does not. */
export const PRIVACY = `https://spge.qwrts.dev/${language === 'th' ? 'th/' : ''}privacy/`
