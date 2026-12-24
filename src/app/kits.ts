import { tr } from '../core/i18n.ts'
import type { Pack } from '../core/pack/pack.ts'
import { addHud, addMenu, markOf, PLACES, type LayoutId } from '../core/templates/menus.ts'
import { DEFAULT_SCENES, newScene, type Scene } from './scenes.ts'
import { SITE } from './site.ts'

export interface Kit {
  id: string
  name: string
  about: string
  layouts: LayoutId[]
  hud: boolean
  scenes: Scene[]
  open?: string
}

const ICONS = ['bedwars', 'duels', 'lobby', 'chest', 'compass', 'crown', 'settings', 'stats', 'sumo', 'archer', 'profile', 'back']
const icon = (name: string) => `textures/ui/icons/${name}`
const fill = (id: LayoutId, buttons: Scene['buttons']) => [...buttons, ...Array.from({ length: Math.max(0, PLACES[id] - buttons.length) }, () => ({ text: '', picture: '' }))]
const b = (text: string, picture = '', to?: string) => ({ text, picture, ...(to ? { to } : {}) })

const SCENES: Record<LayoutId, Scene> = {
  grid: newScene({ name: tr('Choose a game'), title: `${markOf('grid')}Games`, buttons: fill('grid', [b('§lBed Wars\n§r§e24 playing', icon('bedwars'), tr('List with a text')), b('§lDuels\n§r§e8 playing', icon('duels')), b('§lArchery\n§r§e2 playing', icon('archer')), b('Lobbies', icon('lobby')), b('Best players', icon('crown')), b('Rewards', icon('chest'), tr('Shop')), b('Profile', icon('profile')), b('My numbers', icon('stats')), b('Settings', icon('settings'))]) }),
  list: newScene({ name: tr('List with a text'), title: `${markOf('list')}Bed Wars`, text: '§fProtect your bed.\n\n§7While it stands you come back to life. The last team wins.', buttons: [b('Solo\n§78 teams of 1', icon('bedwars')), b('Duo\n§78 teams of 2', icon('bedwars')), b('Team\n§74 teams of 4', icon('bedwars')), b('My numbers', icon('stats')), b('Back', icon('back'), '<')] }),
  shop: newScene({ name: tr('Shop'), title: `${markOf('shop')}Item shop`, text: '§f42 Iron   §63 Gold   §b0 Diamonds', buttons: fill('shop', [b('§eFavorites'), b('Blocks'), b('Weapons'), b('Armor'), b('Tools'), b('Wool x16\n§f4 Iron', 'textures/blocks/wool_colored_white'), b('Sword\n§f10 Iron', 'textures/items/stone_sword'), b('Bow\n§c12 Gold', 'textures/items/bow_standby'), b('Pickaxe\n§f10 Iron', 'textures/items/iron_pickaxe'), b('Apple\n§63 Gold', 'textures/items/apple_golden'), b('Pearl\n§c4 Diamonds', 'textures/items/ender_pearl'), b('Chest\n§f24 Iron', icon('chest')), b('Tracker\n§63 Gold', icon('compass'))]) }),
  question: newScene({ name: tr('Question'), title: `${markOf('question')}Leave the match?`, text: '§fYour team keeps playing without you.', buttons: fill('question', [b('§aStay', '', '<'), b('§cLeave')]) }),
}
const HUD = newScene({ ...DEFAULT_SCENES[1]! })
export const LAYOUT_NAMES: Record<LayoutId, [string, string]> = { grid: [tr('Tiles'), tr('Nine places with a picture each, for choosing a game')], list: [tr('List with a text'), tr('Any number of lines, scrolls by itself')], shop: [tr('Shop'), tr('Five categories, a line for the money, twelve wares')], question: [tr('Question'), tr('One text and up to three answers')] }
export const sceneFor = (id: LayoutId): Scene => structuredClone(SCENES[id])

export const KITS: Kit[] = [
  { id: 'all', name: tr('Server menus'), about: tr('Tiles, list, shop and question, ready to open from your server'), layouts: ['grid', 'list', 'shop', 'question'], hud: false, scenes: Object.values(SCENES), open: 'ui/menus.json' },
  { id: 'shop', name: tr('Shop'), about: LAYOUT_NAMES.shop[1], layouts: ['shop'], hud: false, scenes: [SCENES.shop], open: 'ui/menus.json' },
  { id: 'list', name: tr('List with a text'), about: LAYOUT_NAMES.list[1], layouts: ['list'], hud: false, scenes: [SCENES.list], open: 'ui/menus.json' },
  { id: 'question', name: tr('Question'), about: LAYOUT_NAMES.question[1], layouts: ['question'], hud: false, scenes: [SCENES.question], open: 'ui/menus.json' },
  { id: 'hud', name: tr('Screen texts'), about: tr('A calmer scoreboard and line above the hotbar'), layouts: [], hud: true, scenes: [HUD], open: 'ui/hud_screen.json' },
  { id: 'empty', name: tr('Empty pack'), about: tr('Only what every pack needs'), layouts: [], hud: false, scenes: [] },
]

/** Puts everything of a kit into a pack. The icons come with the editor. */
export async function fillKit(pack: Pack, kit: Pick<Kit, 'layouts' | 'hud'>): Promise<void> {
  for (const id of kit.layouts) addMenu(pack, id)
  if (kit.hud) addHud(pack)
  if (kit.layouts.some((l) => l !== 'question')) await Promise.all(ICONS.map(async (name) => {
    const path = `${icon(name)}.png`
    if (!pack.has(path)) pack.write(path, new Uint8Array(await (await fetch(`${SITE}kits/${name}.png`)).arrayBuffer()))
  }))
}
