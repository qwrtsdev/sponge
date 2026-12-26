import type { Engine } from '../core/templates/servers.ts'

/** The icons of the wiki, in the order in which they stand in public/learn/icons.png. They are drawn in tools/learn-icons.ts. */
export const ICON_NAMES = [
  'start', 'editor', 'menus', 'servers', 'json-ui', 'packs', 'addons',
  'first-menu', 'buttons', 'pictures', 'install', 'layout', 'groups', 'colors', 'pieces', 'borders', 'animation', 'phones',
  'flow', 'values', 'forms', 'chest', 'screen', 'data-forms', 'npc', 'read-code', 'sounds', 'languages', 'glyphs', 'code', 'history', 'ai', 'script', 'folder', 'file',
] as const
export type IconName = (typeof ICON_NAMES)[number]
/** The sign of a server software: its own logo in public/logos/servers, or for Mojang's own software an icon of ours. */
export const LOGOS = ['powernukkitx', 'pocketmine', 'nukkit', 'endstone', 'levilamina', 'dragonfly', 'geyser', 'mot', 'script'] as const
export type Logo = (typeof LOGOS)[number]
export const LOGO_OF: Record<Engine, Logo> = { java: 'powernukkitx', js: 'script', php: 'pocketmine', nukkit: 'nukkit', python: 'endstone', lse: 'levilamina', go: 'dragonfly', geyser: 'geyser' }
