import { tr } from '../core/i18n.ts'
import type { Pack } from '../core/pack/pack.ts'
import { addMenu, markOf, PLACES, withProgress, type LayoutId } from '../core/templates/menus.ts'
import { addHud } from '../core/templates/parts.ts'
import type { SkinId } from '../core/templates/skins.ts'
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

const icon = (name: string) => `textures/ui/icons/${name}`, art = (name: string) => `textures/ui/art/${name}`
const fill = (id: LayoutId, buttons: Scene['buttons']) => [...buttons, ...Array.from({ length: Math.max(0, PLACES[id] - buttons.length) }, () => ({ text: '', picture: '' }))]
const b = (text: string, picture = '', to?: string) => ({ text, picture, ...(to ? { to } : {}) })

/** Places of a chest, most of them empty. */
const slots = (count: number, some: Record<number, Scene['buttons'][number]>) => Array.from({ length: count }, (_, i) => some[i] ?? { text: '', picture: '' })

const SCENES: Record<LayoutId, Scene> = {
  grid: newScene({ name: tr('Choose a game'), title: `${markOf('grid')}Games`, buttons: fill('grid', [b('§lBed Wars\n§r§e24 playing', icon('bedwars'), tr('List with a text')), b('§lDuels\n§r§e8 playing', icon('duels')), b('§lArchery\n§r§e2 playing', icon('archer')), b('Lobbies', icon('lobby')), b('Best players', icon('crown')), b('Rewards', icon('chest'), tr('Shop')), b('Profile', icon('profile')), b('My numbers', icon('stats')), b('Settings', icon('settings'))]) }),
  games: newScene({ name: tr('Game selector'), title: `${markOf('games')}Games`, buttons: fill('games', [b('§lBed Wars\n§r§e24 playing', art('bedwars')), b('§lDuels\n§r§e8 playing', art('duels')), b('§lArchery\n§r§e2 playing', art('archer')), b('§lSumo\n§r§e6 playing', art('sumo')), b('§lTreasure\n§r§e11 playing', art('chest')), b('§lLobby\n§r§e3 online', art('lobby'))]) }),
  maps: newScene({ name: tr('Map vote'), title: `${markOf('maps')}Choose a map`, buttons: [b('§lForest\n§r§a5 votes, yours', art('forest')), b('§lDesert\n§r§72 votes', art('desert')), b('§lSnow\n§r§70 votes', art('snow')), b('§lIslands\n§r§73 votes', art('islands'))] }),
  overview: newScene({ name: tr('Overview'), title: `${markOf('overview')}Welcome`, buttons: [b('§lPlay\n§r§e54 online', art('bedwars')), b('§lMap of the week\n§r§7Islands', art('islands')), b('§lShop', art('chest')), b('§lLobbies', art('lobby'))] }),
  rewards: newScene({ name: tr('Daily rewards'), title: `${markOf('rewards')}Daily rewards`, buttons: [b('§7Day 1\n§7taken', icon('chest')), b('§7Day 2\n§7taken', icon('chest')), b('§e§lDay 3\n§r§a50 coins', icon('chest')), b('Day 4\n§750 coins', icon('chest')), b('Day 5\n§7Bow', icon('archer')), b('Day 6\n§7100 coins', icon('chest')), b('§lDay 7\n§r§b500 coins and a crown', icon('crown'))] }),
  chest: newScene({ name: tr('Chest'), title: `${markOf('chest')}Kits`, buttons: slots(27, { 10: b('§eStarter kit\n§7Sword and food', 'textures/items/stone_sword'), 11: b(withProgress('Wool', 64), 'textures/blocks/wool_colored_white'), 12: b(withProgress('Golden apple\n§7Only for members', 3), 'textures/items/apple_golden'), 14: b('Bow\n§710 arrows', 'textures/items/bow_standby'), 15: b('Pickaxe', 'textures/items/iron_pickaxe'), 16: b(withProgress('Ender pearl', 16), 'textures/items/ender_pearl'), 26: b('Back', icon('back'), '<') }) }),
  large_chest: newScene({ name: tr('Large chest'), title: `${markOf('large_chest')}Item shop`, text: '', buttons: slots(54, { 1: b('§eBlocks', 'textures/blocks/wool_colored_white'), 3: b('Weapons', 'textures/items/stone_sword'), 5: b('Tools', 'textures/items/iron_pickaxe'), 7: b('Food', 'textures/items/apple_golden'), 19: b(withProgress('Wool\n§f4 Iron', 16), 'textures/blocks/wool_colored_white'), 20: b('Sword\n§f10 Iron', 'textures/items/stone_sword'), 21: b('Bow\n§612 Gold', 'textures/items/bow_standby'), 22: b('Pickaxe\n§f10 Iron', 'textures/items/iron_pickaxe'), 23: b(withProgress('Golden apple\n§63 Gold', 2), 'textures/items/apple_golden'), 24: b('Ender pearl\n§24 Emeralds', 'textures/items/ender_pearl'), 25: b('Chest\n§f24 Iron', icon('chest')), 45: b('Back', icon('back'), '<'), 53: b('Next page', icon('compass')) }) }),
  wide: newScene({ name: tr('Friends'), title: `${markOf('wide')}Friends`, text: '§7You are not in a party', buttons: [b('§aAlex\n§7Bed Wars, for 12 minutes', icon('profile')), b('§aSam\n§7in the lobby', icon('profile')), b('§7Robin\n§7last seen yesterday', icon('profile')), b('Start a party', icon('crown')), b('Back', icon('back'), '<')] }),
  quests: newScene({ name: tr('Quests'), title: `${markOf('quests')}Quests`, buttons: [b(withProgress('§lWin 3 matches\n§r§72 of 3, §e50 coins', 67), icon('bedwars')), b(withProgress('§lBreak 10 beds\n§r§74 of 10, §e80 coins', 40), icon('sumo')), b(withProgress('§lHit 100 targets\n§r§aDone, take your reward', 100), icon('archer')), b(withProgress('§lPlay with a friend\n§r§70 of 1, ends in 4 hours', 0), icon('profile'))] }),
  profile: newScene({ name: tr('Profile'), title: `${markOf('profile')}My profile`, text: '§e§lAlex\n§r§7Rank: §bVIP\n§7Level: §f12\n§a||||||||§8||||\n§7Streak: §f4 days', buttons: [b('My numbers', icon('stats')), b('Cosmetics', icon('crown')), b('Quests', icon('compass')), b('Rewards', icon('chest')), b('Settings', icon('settings'))] }),
  list: newScene({ name: tr('List with a text'), title: `${markOf('list')}Bed Wars`, text: '§fProtect your bed.\n\n§7While it stands you come back to life. The last team wins.', buttons: [b('Solo\n§78 teams of 1', icon('bedwars')), b('Duo\n§78 teams of 2', icon('bedwars')), b('Team\n§74 teams of 4', icon('bedwars')), b('My numbers', icon('stats')), b('Back', icon('back'), '<')] }),
  shop: newScene({ name: tr('Shop'), title: `${markOf('shop')}Item shop`, text: '§f42 Iron   §63 Gold   §b0 Diamonds', buttons: fill('shop', [b('§eFavorites'), b('Blocks'), b('Weapons'), b('Armor'), b('Tools'), b('Wool x16\n§f4 Iron', 'textures/blocks/wool_colored_white'), b('Sword\n§f10 Iron', 'textures/items/stone_sword'), b('Bow\n§c12 Gold', 'textures/items/bow_standby'), b('Pickaxe\n§f10 Iron', 'textures/items/iron_pickaxe'), b('Apple\n§63 Gold', 'textures/items/apple_golden'), b('Pearl\n§c4 Diamonds', 'textures/items/ender_pearl'), b('Chest\n§f24 Iron', icon('chest')), b('Tracker\n§63 Gold', icon('compass'))]) }),
  question: newScene({ name: tr('Question'), title: `${markOf('question')}Leave the match?`, text: '§fYour team keeps playing without you.', buttons: fill('question', [b('§aStay', '', '<'), b('§cLeave')]) }),
  confirm: newScene({ name: tr('Yes or no'), kind: 'confirm', title: `${markOf('confirm')}Delete this home?`, text: '§fThe place disappears from your list. What you have built there stays.', buttons: [b('§cDelete'), b('Keep', '', '<')] }),
  input: newScene({ name: tr('Form with fields'), kind: 'input', title: `${markOf('input')}Settings`, inputs: [{ kind: 'label', text: '§7What you change here counts in every game.' }, { kind: 'input', text: 'Nickname', value: 'Your name' }, { kind: 'toggle', text: 'Show other players', value: 'true' }, { kind: 'toggle', text: 'Invitations from friends', value: '' }, { kind: 'slider', text: 'Players in a team', value: '4', options: ['1', '8'] }, { kind: 'dropdown', text: 'Language', value: 'English', options: ['English', 'ไทย'] }] }),
}
export const HUD = newScene({ ...DEFAULT_SCENES[1]! }), TOAST = newScene({ name: tr('Toast'), kind: 'toast', title: 'Quest done', text: 'You get 50 coins' })
export const LAYOUT_NAMES: Record<LayoutId, [string, string]> = {
  grid: [tr('Tiles'), tr('Nine tiles with pictures')],
  games: [tr('Game selector'), tr('Big pictures, up to 12 games')],
  maps: [tr('Map vote'), tr('Four maps with their votes')],
  overview: [tr('Overview'), tr('One big, one wide and two small pictures')],
  shop: [tr('Shop'), tr('Categories, money and 12 wares')],
  rewards: [tr('Daily rewards'), tr('Seven days, the last one is wider')],
  chest: [tr('Chest'), tr('A form that looks like a chest')],
  large_chest: [tr('Large chest'), tr('The same with 54 places')],
  list: [tr('List with a text'), tr('A list that scrolls')],
  wide: [tr('Friends'), tr('Wide rows with a line above them')],
  quests: [tr('Quests'), tr('Rows with a bar for the progress')],
  profile: [tr('Profile'), tr('The player, a text and buttons')],
  question: [tr('Question'), tr('A text with up to 3 answers')],
  confirm: [tr('Yes or no'), tr('A question with two buttons')],
  input: [tr('Form with fields'), tr('Text fields, switches, sliders and lists')],
}
/** For menus with entries inside entries. */
export const LAYOUT_GROUPS: readonly (readonly [string, LayoutId[]])[] = [[tr('Pictures'), ['grid', 'games', 'maps', 'overview', 'rewards']], [tr('Shops and chests'), ['shop', 'chest', 'large_chest']], [tr('Lists'), ['list', 'wide', 'quests', 'profile']], [tr('Questions and forms'), ['question', 'confirm', 'input']]]
export const sceneFor = (id: LayoutId, style: SkinId = 'sponge'): Scene => dressed(SCENES[id], style)

/** Example texts in colors that can be read on the light buttons of the game. */
export function dressed(scene: Scene, style: SkinId): Scene {
  const s = structuredClone(scene), dark: Record<string, string> = { e: '8', 7: '8', f: '8', b: '3', a: '2' }
  // on pictures the bright ones are right in both looks
  if (style === 'minecraft' && !/^ui:(games|maps|overview):/.test(s.title)) for (const b of s.buttons) b.text = b.text.replace(/§([e7fba])/g, (_, c: string) => `§${dark[c]}`)
  return s
}

const ALL = LAYOUT_GROUPS.flatMap(([, ids]) => ids)
export const KITS: Kit[] = [
  { id: 'all', name: tr('Server menus'), about: tr('{0} ready menus for your server', ALL.length), layouts: ALL, hud: false, scenes: ALL.map((id) => SCENES[id]), open: 'ui/menus.json' },
  ...ALL.filter((id) => id !== 'grid').map((id): Kit => ({ id, name: LAYOUT_NAMES[id][0], about: LAYOUT_NAMES[id][1], layouts: [id], hud: false, scenes: [SCENES[id]], open: 'ui/menus.json' })),
  { id: 'hud', name: tr('Screen texts'), about: tr('Scoreboard, boss bar, chat and toasts'), layouts: [], hud: true, scenes: [HUD, TOAST], open: 'ui/hud_screen.json' },
  { id: 'empty', name: tr('Empty pack'), about: tr('Only what every pack needs'), layouts: [], hud: false, scenes: [] },
]

/** Puts everything of a kit into a pack. The icons come with the editor. */
export async function fillKit(pack: Pack, kit: Pick<Kit, 'layouts' | 'hud'>, style: SkinId = 'sponge'): Promise<void> {
  for (const id of kit.layouts) addMenu(pack, id, style)
  if (kit.hud) addHud(pack, style)
  // the pictures of their examples
  const pictures = new Set(kit.layouts.flatMap((id) => SCENES[id].buttons.map((x) => x.picture)).filter((x) => /^textures\/ui\/(icons|art)\//.test(x)))
  await Promise.all([...pictures].map(async (name) => {
    const path = `${name}.png`
    if (!pack.has(path)) pack.write(path, new Uint8Array(await (await fetch(`${SITE}kits/${path.replace(/^textures\/ui\/(icons\/)?/, '')}`)).arrayBuffer()))
  }))
}
