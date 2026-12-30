import { tr } from '../../core/i18n.ts'
import { kindOf, type Pack } from '../../core/pack/pack.ts'
import { addMenu, markOf, PLACES, withProgress, type LayoutId } from '../../core/templates/menus.ts'
import { addHud } from '../../core/templates/parts.ts'
import type { Card } from '../../core/templates/cards.ts'
import type { SkinId } from '../../core/templates/skins.ts'
import type { DataForm } from '../../core/forms/form.ts'
import { addSamples, SAMPLES } from '../../core/forms/samples.ts'
import { DEFAULT_SCENES, newScene, type Scene } from '../ui/scenes.ts'
import { SITE } from '../site.ts'

export interface Kit {
  id: string
  name: string
  about: string
  layouts: LayoutId[]
  hud: boolean
  scenes: Scene[]
  /** The newer forms of the game, which are no menus of the pack. */
  forms?: DataForm
  /** The layouts without anything in them. */
  blank?: true
  /** Forms as the game draws them, without a design. */
  plain?: true
  open?: string
}

const icon = (name: string) => `textures/ui/icons/${name}`, art = (name: string) => `textures/ui/art/${name}`
const fill = (id: LayoutId, buttons: Scene['buttons']) => [...buttons, ...Array.from({ length: Math.max(0, PLACES[id] - buttons.length) }, () => ({ text: '', picture: '' }))]
/** A button with several values, see cards.ts. */
const c = (text: string, picture = '', card: Card = {}, to?: string) => ({ text, picture, card, ...(to ? { to } : {}) })
const TABS = (on: number) => ['Play', 'Store', 'Pass', 'Friends', 'Stats'].map((t, i) => c(t, '', i === on ? { state: 'chosen' } : {}, [undefined, 'Store', 'Battle pass', undefined, 'Statistics'][i]))
const b = (text: string, picture = '', to?: string) => ({ text, picture, ...(to ? { to } : {}) })

/** Places of a chest, most of them empty. */
const slots = (count: number, some: Record<number, Scene['buttons'][number]>) => Array.from({ length: count }, (_, i) => some[i] ?? { text: '', picture: '' })

const SCENES: Record<LayoutId, Scene> = {
  grid: newScene({ name: 'Choose a game', title: `${markOf('grid')}Games`, buttons: fill('grid', [b('§lBed Wars\n§r§e24 playing', icon('bedwars'), 'List with a text'), b('§lDuels\n§r§e8 playing', icon('duels')), b('§lArchery\n§r§e2 playing', icon('archer')), b('Lobbies', icon('lobby')), b('Best players', icon('crown')), b('Rewards', icon('chest'), 'Shop'), b('Profile', icon('profile')), b('My numbers', icon('stats')), b('Settings', icon('settings'))]) }),
  free: newScene({ name: 'Free menu', title: `${markOf('free')}My menu`, buttons: [b('§lPlay\n§r§e54 online', icon('bedwars')), b('Shop', icon('chest')), b('Friends', icon('profile')), b('Rewards', icon('crown')), b('Settings', icon('settings'))] }),
  games: newScene({ name: 'Game selector', title: `${markOf('games')}Games`, buttons: fill('games', [b('§lBed Wars\n§r§e24 playing', art('bedwars')), b('§lDuels\n§r§e8 playing', art('duels')), b('§lArchery\n§r§e2 playing', art('archer')), b('§lSumo\n§r§e6 playing', art('sumo')), b('§lTreasure\n§r§e11 playing', art('chest')), b('§lLobby\n§r§e3 online', art('lobby'))]) }),
  lobby: newScene({ name: 'Lobby', title: `${markOf('lobby')}Sponge`, buttons: [...TABS(0), c('Knight', icon('duels'), { second: 'Outfit of the day', price: '§61080', tag: 'New!', rarity: 4 }), c('Season 3', icon('crown'), { second: 'Step 4 of 30', rarity: 4 }), c('Teams of three', icon('bedwars'), { second: 'Tap to change', count: '3v3' }), c('Play', '', { second: '54 online' }), c('Friends', art('lobby'), { second: '2 are online', rarity: 2 }), c('Join our Discord', icon('profile'), { second: '500 coins for you', rarity: 2 }), c('What is new', icon('stats'), { second: 'Winter update', rarity: 3 }, 'News')] }),
  store: newScene({ name: 'Store', title: `${markOf('store')}Store`, text: '§e340 coins', buttons: [...[['crown', 'Featured'], ['duels', 'Weapons'], ['archer', 'Bows'], ['profile', 'Outfits'], ['chest', 'Bundles']].map(([i, note], n) => c(note!, icon(i!), { note: note!, ...(n === 0 ? { state: 'chosen' as const } : {}) })), ...[0, 1, 2].map(() => b('')),
    c('Gold crown', icon('crown'), { second: 'Hat', price: '§e1080', tag: 'New!', rarity: 4, note: '§6Gold crown\n§7Only this week\n\n§fTap to buy' }), c('Royal swords', icon('duels'), { second: 'Weapon', price: '§e575', rarity: 3 }), c('Hunter bow', icon('archer'), { second: 'Bow', price: '§e310', rarity: 2 }), c('Starter chest', icon('chest'), { second: 'Bundle', price: '§e400', count: 'x3', tag: '-33%', rarity: 1 }), c('Night cap', icon('sumo'), { second: 'Hat', price: '§e140', rarity: 0 }),
    c('Bed of clouds', icon('bedwars'), { second: 'Bed', price: '§e745', rarity: 3 }), c('Golden stats', icon('stats'), { second: 'Card', price: '§e310', rarity: 2, state: 'locked' }), c('Your figure', icon('profile'), { second: 'Yours', rarity: 1, state: 'done' })] }),
  pass: newScene({ name: 'Battle pass', title: `${markOf('pass')}Battle pass`, text: withProgress('1300 of 2000 XP', 65), buttons: [c('50 coins', icon('chest'), { count: '1', rarity: 1, state: 'done' }), c('Crown', icon('crown'), { count: '2', rarity: 4, state: 'chosen' }), c('Double XP', icon('stats'), { count: '3', rarity: 2, state: 'locked' }), c('Swords', icon('duels'), { count: '4', rarity: 3, state: 'locked' }), c('Mystery chest', icon('chest'), { count: '5', rarity: 5, state: 'locked' }), c('<'), c('>'), c('Collect all', icon('chest'), { second: '1 reward is waiting', rarity: 1 }), c('Premium pass', icon('crown'), { second: 'Twice the rewards', count: '950', rarity: 4 })] }),
  featured: newScene({ name: 'Featured games', title: `${markOf('featured')}Free for all`, text: '§76 games in total', buttons: [c('Islands', art('islands'), { second: 'Everybody against everybody', count: '107 playing', tag: 'New!', rarity: 3 }), c('Bed Wars', icon('bedwars'), { second: '49 playing', rarity: 1, note: '§aBed Wars\n§749 playing\n\n§eMap changes in\n§f47 minutes' }), c('Duels', icon('duels'), { second: '41 playing', rarity: 3 }), c('Sumo', icon('sumo'), { second: '35 playing', rarity: 5 }), c('Archery', icon('archer'), { second: '33 playing', rarity: 2, tag: 'Double XP' }), c('Build', icon('lobby'), { second: '9 playing', rarity: 4 })] }),
  news: newScene({ name: 'News', title: `${markOf('news')}Winter update!`, text: '§fVisit the winter lobby, play Snowball fight, and find the ten hidden gifts.\n\n§7Everybody who plays this week gets a hat of snow.', buttons: [c('Take me there', art('snow')), c('Not now', '', {}, '<')] }),
  stats: newScene({ name: 'Statistics', title: `${markOf('stats')}Statistics`, text: '§e§lAlex\n§r§7Level: §f12\n§7Rank: §bVIP', buttons: [c('Season 3', '', { state: 'chosen' }), c('All time'), ...([['Games', '128'], ['Kills', '342'], ['Wins', '51'], ['Deaths', '207'], ['Losses', '77'], ['Best streak', '9'], ['Win rate', '40 %'], ['Beds broken', '96'], ['Time played', '31 h'], ['Assists', '88']] as const).map(([n, price]) => c(n, '', { price }))] }),
  reward: newScene({ name: 'Reward reveal', title: `${markOf('reward')}You got something`, text: '§6§lGold crown\n§r§7Legendary', buttons: [c('Open another', icon('crown'), { count: 'x2' }), c('Done', '', {}, '<')] }),
  sections: newScene({ name: 'New and open games', title: `${markOf('sections')}Choose a map`, buttons: [c('Forest', art('forest'), { tag: 'Free', rarity: 1 }), c('Desert', art('desert'), { rarity: 4 }), c('Snow', art('snow'), { rarity: 2 }), c('Join Alex', icon('profile'), { second: 'Forest', count: '1 / 4', rarity: 1 }), c('Join Sam', icon('profile'), { second: 'Snow', count: '3 / 4', rarity: 1 })] }),
  map: newScene({ name: 'Places on a map', title: `${markOf('map')}Where do you want to live?`, buttons: ([['Spawn', 'lobby', '129'], ['Forest', 'archer', '41'], ['Desert', 'sumo', '18'], ['Snow', 'crown', '27'], ['Islands', 'bedwars', '33']] as const).map(([n, i, players]) => c(n, icon(i), { note: `§eTravel to ${n}\n§7Players there: §f${players}` })) }),
  maps: newScene({ name: 'Map vote', title: `${markOf('maps')}Choose a map`, buttons: [b('§lForest\n§r§a5 votes, yours', art('forest')), b('§lDesert\n§r§72 votes', art('desert')), b('§lSnow\n§r§70 votes', art('snow')), b('§lIslands\n§r§73 votes', art('islands'))] }),
  overview: newScene({ name: 'Overview', title: `${markOf('overview')}Welcome`, buttons: [b('§lPlay\n§r§e54 online', art('bedwars')), b('§lMap of the week\n§r§7Islands', art('islands')), b('§lShop', art('chest')), b('§lLobbies', art('lobby'))] }),
  rewards: newScene({ name: 'Daily rewards', title: `${markOf('rewards')}Daily rewards`, buttons: [b('§7Day 1\n§7taken', icon('chest')), b('§7Day 2\n§7taken', icon('chest')), b('§e§lDay 3\n§r§a50 coins', icon('chest')), b('Day 4\n§750 coins', icon('chest')), b('Day 5\n§7Bow', icon('archer')), b('Day 6\n§7100 coins', icon('chest')), b('§lDay 7\n§r§b500 coins and a crown', icon('crown'))] }),
  chest: newScene({ name: 'Chest', title: `${markOf('chest')}Kits`, buttons: slots(27, { 10: b('§eStarter kit\n§7Sword and food', 'textures/items/stone_sword'), 11: b(withProgress('Wool', 64), 'textures/blocks/wool_colored_white'), 12: b(withProgress('Golden apple\n§7Only for members', 3), 'textures/items/apple_golden'), 14: b('Bow\n§710 arrows', 'textures/items/bow_standby'), 15: b('Pickaxe', 'textures/items/iron_pickaxe'), 16: b(withProgress('Ender pearl', 16), 'textures/items/ender_pearl'), 26: b('Back', icon('back'), '<') }) }),
  large_chest: newScene({ name: 'Large chest', title: `${markOf('large_chest')}Item shop`, text: '', buttons: slots(54, { 1: b('§eBlocks', 'textures/blocks/wool_colored_white'), 3: b('Weapons', 'textures/items/stone_sword'), 5: b('Tools', 'textures/items/iron_pickaxe'), 7: b('Food', 'textures/items/apple_golden'), 19: b(withProgress('Wool\n§f4 Iron', 16), 'textures/blocks/wool_colored_white'), 20: b('Sword\n§f10 Iron', 'textures/items/stone_sword'), 21: b('Bow\n§612 Gold', 'textures/items/bow_standby'), 22: b('Pickaxe\n§f10 Iron', 'textures/items/iron_pickaxe'), 23: b(withProgress('Golden apple\n§63 Gold', 2), 'textures/items/apple_golden'), 24: b('Ender pearl\n§24 Emeralds', 'textures/items/ender_pearl'), 25: b('Chest\n§f24 Iron', icon('chest')), 45: b('Back', icon('back'), '<'), 53: b('Next page', icon('compass')) }) }),
  real_chest: newScene({ name: 'Chest with real items', kind: 'chest', title: `${markOf('real_chest')}Kits`, buttons: slots(27, { 10: b('§eStarter kit', 'stone_sword'), 11: b(withProgress('', 16), 'bread'), 13: b('§bMiner', 'iron_pickaxe'), 15: b('§dMage', 'ender_pearl'), 16: b(withProgress('', 64), 'arrow') }) }),
  wide: newScene({ name: 'Friends', title: `${markOf('wide')}Friends`, text: '§7You are not in a party', buttons: [b('§aAlex\n§7Bed Wars, for 12 minutes', icon('profile')), b('§aSam\n§7in the lobby', icon('profile')), b('§7Robin\n§7last seen yesterday', icon('profile')), b('Start a party', icon('crown')), b('Back', icon('back'), '<')] }),
  quests: newScene({ name: 'Quests', title: `${markOf('quests')}Quests`, buttons: [b(withProgress('§lWin 3 matches\n§r§72 of 3, §e50 coins', 67), icon('bedwars')), b(withProgress('§lBreak 10 beds\n§r§74 of 10, §e80 coins', 40), icon('sumo')), b(withProgress('§lHit 100 targets\n§r§aDone, take your reward', 100), icon('archer')), b(withProgress('§lPlay with a friend\n§r§70 of 1, ends in 4 hours', 0), icon('profile'))] }),
  profile: newScene({ name: 'Profile', title: `${markOf('profile')}My profile`, text: '§e§lAlex\n§r§7Rank: §bVIP\n§7Level: §f12\n§a||||||||§8||||\n§7Streak: §f4 days', buttons: [b('My numbers', icon('stats')), b('Cosmetics', icon('crown')), b('Quests', icon('compass')), b('Rewards', icon('chest')), b('Settings', icon('settings'))] }),
  list: newScene({ name: 'List with a text', title: `${markOf('list')}Bed Wars`, text: '§fProtect your bed.\n\n§7While it stands you come back to life. The last team wins.', buttons: [b('Solo\n§78 teams of 1', icon('bedwars')), b('Duo\n§78 teams of 2', icon('bedwars')), b('Team\n§74 teams of 4', icon('bedwars')), b('My numbers', icon('stats')), b('Back', icon('back'), '<')] }),
  shop: newScene({ name: 'Shop', title: `${markOf('shop')}Item shop`, text: '§f42 Iron   §63 Gold   §b0 Diamonds', buttons: fill('shop', [b('§eFavorites'), b('Blocks'), b('Weapons'), b('Armor'), b('Tools'), b('Wool x16\n§f4 Iron', 'textures/blocks/wool_colored_white'), b('Sword\n§f10 Iron', 'textures/items/stone_sword'), b('Bow\n§c12 Gold', 'textures/items/bow_standby'), b('Pickaxe\n§f10 Iron', 'textures/items/iron_pickaxe'), b('Apple\n§63 Gold', 'textures/items/apple_golden'), b('Pearl\n§c4 Diamonds', 'textures/items/ender_pearl'), b('Chest\n§f24 Iron', icon('chest')), b('Tracker\n§63 Gold', icon('compass'))]) }),
  question: newScene({ name: 'Question', title: `${markOf('question')}Leave the match?`, text: '§fYour team keeps playing without you.', buttons: fill('question', [b('§aStay', '', '<'), b('§cLeave')]) }),
  confirm: newScene({ name: 'Yes or no', kind: 'confirm', title: `${markOf('confirm')}Delete this home?`, text: '§fThe place disappears from your list. What you have built there stays.', buttons: [b('§cDelete'), b('Keep', '', '<')] }),
  input: newScene({ name: 'Form with fields', kind: 'input', title: `${markOf('input')}Settings`, inputs: [{ kind: 'label', text: '§7What you change here counts in every game.' }, { kind: 'input', text: 'Nickname', value: 'Your name' }, { kind: 'toggle', text: 'Show other players', value: 'true' }, { kind: 'toggle', text: 'Invitations from friends', value: '' }, { kind: 'slider', text: 'Players in a team', value: '4', options: ['1', '8'] }, { kind: 'dropdown', text: 'Language', value: 'English', options: ['English', 'Español'] }] }),
}
/** The three forms that a server can send, as the game draws them. Every design is one of these with a mark in its title. */
export const PLAIN = {
  form: newScene({ name: 'Buttons', title: 'Games', text: 'Pick a game.', buttons: [b('Bed Wars\n24 playing'), b('Duels\n8 playing'), b('Settings')] }),
  input: newScene({ name: 'Fields', kind: 'input', title: 'Settings', inputs: [{ kind: 'input', text: 'Nickname', value: 'Your name' }, { kind: 'toggle', text: 'Show other players', value: 'true' }, { kind: 'slider', text: 'Players in a team', value: '4', options: ['1', '8'] }, { kind: 'dropdown', text: 'Language', value: 'English', options: ['English', 'Español'] }] }),
  confirm: newScene({ name: 'Two buttons', kind: 'confirm', title: 'Delete this home?', text: 'What you have built there stays.', buttons: [b('Delete'), b('Keep', '', '<')] }),
}
export type PlainId = keyof typeof PLAIN
export const HUD = newScene({ ...DEFAULT_SCENES[1]! }), TOAST = newScene({ name: 'Toast', kind: 'toast', title: 'Quest done', text: 'You get 50 coins' })
export const NPC = newScene({ name: 'NPC dialog', kind: 'npc', title: 'Mira the smith', text: 'Good to see you, {player}! Bring me five iron ingots, and I will make a sword for you.', buttons: ['Here they are', 'What do you sell?', 'See you later'].map((text) => ({ text, picture: '' })), values: { player: 'Alex' } })
export const LOADING = newScene({ name: 'Loading screen', kind: 'loading', title: 'Joining the lobby', text: 'Building terrain' })
export const PAUSE = newScene({ name: 'Pause menu', kind: 'pause', title: '', text: '' })
export const LAYOUT_NAMES: Record<LayoutId, string> = {
  grid: tr('Tiles'),
  games: tr('Game selector'),
  free: tr('Free menu'),
  maps: tr('Map vote'),
  overview: tr('Overview'),
  shop: tr('Item shop'),
  rewards: tr('Daily rewards'),
  chest: tr('Chest'),
  large_chest: tr('Large chest'),
  real_chest: tr('Chest with real items'),
  list: tr('List with a text'),
  wide: tr('Friends'),
  quests: tr('Quests'),
  profile: tr('Profile'),
  question: tr('Question'),
  confirm: tr('Yes or no'),
  input: tr('Form with fields'),
  lobby: tr('Lobby'),
  store: tr('Store'),
  pass: tr('Battle pass'),
  featured: tr('Featured games'),
  news: tr('News'),
  stats: tr('Statistics'),
  reward: tr('Reward reveal'),
  sections: tr('New and open games'),
  map: tr('Places on a map'),
}
/** For menus with entries inside entries. */
export const LAYOUT_GROUPS: readonly (readonly [string, LayoutId[]])[] = [[tr('Pictures'), ['grid', 'games', 'maps', 'overview', 'rewards', 'free', 'featured', 'sections', 'map']], [tr('Full screen'), ['lobby', 'store', 'pass', 'reward']], [tr('Shops and chests'), ['shop', 'chest', 'large_chest', 'real_chest']], [tr('Lists'), ['list', 'wide', 'quests', 'profile', 'stats']], [tr('Questions and fields'), ['question', 'confirm', 'input', 'news']]]
/** Which of the three forms a design is made of. A real chest is none of them. */
export const formOf = (id: LayoutId): PlainId | 'chest' => SCENES[id].kind as PlainId | 'chest'
export const PLAIN_NAMES: Record<PlainId, string> = { form: tr('Buttons'), input: tr('Fields'), confirm: tr('Two buttons') }
/** What the server has to send for a design. */
export function sentTo(id: LayoutId): string {
  const form = formOf(id), places = PLACES[id]
  return form === 'chest' ? tr('A chest, {0} places', places) : form !== 'form' ? PLAIN_NAMES[form] : places ? tr('Buttons, {0} places', places) : tr('Buttons, any number')
}
export const sceneFor = (id: LayoutId, style: SkinId = 'sponge'): Scene => dressed(SCENES[id], style)

/** Examples lead to each other by name. A way to one that is not in the pack is left out, or Flow and the prompt for an AI would call it missing. */
export const linked = (scenes: Scene[], there: readonly string[] = []): Scene[] => { const names = new Set([...there, ...scenes.map((s) => s.name)]); return scenes.map((s) => ({ ...s, buttons: s.buttons.map((b) => { if (!b.to || b.to === '<' || names.has(b.to)) return b; const { to: _, ...rest } = b; return rest }) })) }

/** Example texts in colors that can be read on the light buttons of the game. */
export function dressed(scene: Scene, style: SkinId): Scene {
  const s = structuredClone(scene), dark: Record<string, string> = { e: '8', 7: '8', f: '8', b: '3', a: '2' }
  // on pictures the bright ones are right in both looks
  if (style === 'minecraft' && !/^ui:(games|maps|overview):/.test(s.title)) for (const b of s.buttons) b.text = b.text.replace(/§([e7fba])/g, (_, c: string) => `§${dark[c]}`)
  return s
}

const ALL = LAYOUT_GROUPS.flatMap(([, ids]) => ids)
const names = (ids: LayoutId[]): string => ids.map((id, i) => (i ? LAYOUT_NAMES[id].toLowerCase() : LAYOUT_NAMES[id])).join(', ')
/** One for each kind of menu, with everything of that kind. Single menus are in "New file" of an open pack. */
export const KITS: Kit[] = [
  { id: 'all', name: tr('Server menus'), about: tr('All {0} menus below in one pack', ALL.length), layouts: ALL, hud: false, scenes: ALL.map((id) => SCENES[id]), open: 'ui/menus.json' },
  ...LAYOUT_GROUPS.map(([name, all], i): Kit => {
    // the tiles are on the card before this one already
    const ids = all[0] === 'grid' ? [...all.slice(1), all[0]] : all
    return { id: `group${i}`, name, about: names(ids), layouts: ids, hud: false, scenes: ids.map((id) => SCENES[id]), open: 'ui/menus.json' }
  }),
  { id: 'hud', name: tr('Screen texts'), about: tr('Scoreboard, boss bar, chat and toasts'), layouts: [], hud: true, scenes: [HUD, TOAST], open: 'ui/hud_screen.json' },
  { id: 'plain', name: tr('Forms'), about: tr('Buttons, fields and two buttons, as every player has them'), layouts: [], hud: false, scenes: Object.values(PLAIN), plain: true, open: 'ui/server_form.json' },
  { id: 'forms', name: tr('Data-driven forms'), about: tr('Buttons and inputs together, with values that change live'), layouts: [], hud: false, scenes: [], forms: SAMPLES.settings!, open: 'forms/settings.json' },
]
export const FORMS_KIT: Kit = KITS.at(-1)!
export const EMPTY: Kit = { id: 'empty', name: '', about: '', layouts: [], hud: false, scenes: [] }
/** A window with nothing in it, to draw into. */
export const BLANK: Scene = newScene({ name: 'Menu', title: `${markOf('free')}My menu` })
export const FREE: Kit = { id: 'free', name: '', about: '', layouts: ['free'], hud: false, scenes: [SCENES.free], open: 'ui/menus.json' }

/** Puts everything of a kit into a pack. The icons come with the editor. */
export async function fillKit(pack: Pack, kit: Pick<Kit, 'layouts' | 'hud' | 'forms' | 'plain' | 'blank'>, style: SkinId = 'sponge'): Promise<void> {
  for (const id of kit.layouts) addMenu(pack, id, style, kit.blank)
  if (kit.hud) addHud(pack, style)
  if (kit.forms) addSamples(pack)
  if (kit.plain) fileForForms(pack)
  await fillPictures(pack, kit.blank ? [] : kit.layouts.flatMap((id) => SCENES[id].buttons.map((x) => x.picture)))
}
/** Examples are shown beside a UI file. Forms of the game need none, so a pack without one gets the empty file in which their look could be changed. */
export function fileForForms(pack: Pack): string {
  const own = ['ui/menus.json', 'ui/server_form.json', ...pack.paths().filter((p) => !/\/_/.test(p) && kindOf(p, pack.has) === 'ui')].find((p) => pack.has(p)), file = own ?? 'ui/server_form.json'
  if (!own) pack.editText(file, 'Add form', '{\n  "namespace": "server_form"\n}\n')
  return file
}
/** What {@link fillPictures} can bring, for people who want to choose one. */
export const OWN_PICTURES: readonly string[] = [...'archer back bedwars chest compass crown duels lobby profile settings stats sumo'.split(' ').map(icon), ...'archer bedwars chest desert duels forest islands lobby map snow sumo'.split(' ').map(art)]
/** Where the editor has one of them. */
export const urlOf = (name: string): string => `${SITE}kits/${name.replace(/^textures\/ui\/(icons\/)?/, '')}.png`
/** Our pictures for examples come with the editor: those that are named, and those that a menu or piece has in it. */
export async function fillPictures(pack: Pack, names: string[] = []): Promise<void> {
  for (const [path, bytes] of await picturesOf(pack, names)) pack.write(path, bytes)
}
/** The pictures that the menus of a pack show and that it does not have. */
export async function picturesOf(pack: Pack, names: string[] = []): Promise<[string, Uint8Array][]> {
  const inside = ['ui/menus.json', 'ui/pieces.json'].flatMap((f) => [...(pack.text(f) ?? '').matchAll(/"(textures\/ui\/art\/\w+)"/g)].map((m) => m[1]!))
  const pictures = new Set([...names, ...inside].filter((x) => /^textures\/ui\/(icons|art)\//.test(x)))
  return Promise.all([...pictures].map((name) => [`${name}.png`, name] as const).filter(([path]) => !pack.has(path)).map(async ([path, name]): Promise<[string, Uint8Array]> => [path, new Uint8Array(await (await fetch(urlOf(name))).arrayBuffer())]))
}
