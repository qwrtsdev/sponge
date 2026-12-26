import { nodeAt, parse, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { listFile } from './menus.ts'
import { loadingParts, npcParts } from './npc.ts'
import { filesFor, putFiles, skinOf } from './art.ts'
import { pauseChanges, pauseParts, qrFile } from './pause.ts'
import { brand, type Skin, type SkinId } from './skins.ts'

/**
 * Parts of the game that every server fills: scoreboard, line above the hotbar, boss bar, chat and toasts. A pack can only have one
 * look for each, and it counts everywhere. Only what is different is written, so the rest follows the next versions of the game.
 */
const SPACES = { 'ui/scoreboards.json': 'scoreboard', 'ui/hud_screen.json': 'hud', 'ui/toast_screen.json': 'toast_screen', 'ui/npc_interact_screen.json': 'npc_interact', 'ui/progress_screen.json': 'progress', 'ui/pause_screen.json': 'pause' } as const
export interface GamePart {
  id: 'sidebar' | 'sidebar_logo' | 'actionbar' | 'boss' | 'chat' | 'toast' | 'npc' | 'loading' | 'pause'
  name: string
  help: string
  words: string
  /** The part by itself, for its picture in the library. */
  shot: (skin: Skin) => JsonObject
  file: keyof typeof SPACES
  /** Definitions of its own, for a part that is built anew instead of changed. */
  own?: (skin: Skin, answer: string) => Record<string, Json>
  /** Something that only its owner knows. It goes to {@link own} and {@link files}. */
  asks?: { title: string; text: string; label: string; example: string }
  files?: (answer: string) => [string, Uint8Array][]
  changes: (skin: Skin) => Record<string, JsonObject>
}

const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, ...(x || y ? { offset: [x, y] } : {}) })
const label = (text: string, more: JsonObject = {}): JsonObject => ({ type: 'label', text, color: [1, 1, 1], shadow: true, layer: 2, ...more })
const ofBoss = (name: string, to?: string): JsonObject => ({ binding_name: name, ...(to ? { binding_name_override: to } : {}), binding_type: 'collection', binding_collection_name: 'boss_bars' })
/** Texture and transparency of a box, for something that is a picture already. */
const boxed = (skin: Skin): JsonObject => { const { type: _, ...look } = skin.box(); return look }

/** Name and bar in a frame. {@link live} is what the server decides: how full it is, and its color. */
const boss = (skin: Skin, name: JsonObject, live: JsonObject): JsonObject[] => [
  { back: skin.box({ size: ['100%', 25], ...place('top_middle'), layer: 1 }) },
  { boss_name: label('#bossName', { ...place('top_middle', 0, 4), max_size: ['100% - 12px', 10], ...name }) },
  { bar: { ...skin.bar.empty, size: [170, 8], ...place('top_middle', 0, 14), layer: 2, controls: [{ fill: { type: 'image', texture: 'textures/ui/White', size: ['100% - 2px', '100% - 2px'], keep_ratio: false, clip_direction: 'left', clip_pixelperfect: false, layer: 1, ...live } }] } },
]

/** The frame of the scoreboard. {@link down} makes room at its top. */
const sidebar = (skin: Skin, down = 0): Record<string, JsonObject> => ({
  // without its bindings, or the frame would be as faint as the player sets the background of texts
  'scoreboard_sidebar/main': { texture: skin.box().texture!, alpha: 0.9, bindings: [], size: ['100%cm + 14px', `100%c + ${10 + down}px`] },
  'scoreboard_sidebar/main/displayed_objective': { offset: [0, 4 + down] },
  'scoreboard_sidebar/main/lists': { offset: [0, 15 + down] },
  'scoreboard_sidebar/main/lists/horizontal_padding': { size: [0, 0] },
  'scoreboard_sidebar/main/lists/scores': { ignored: true },
  'scoreboard_sidebar/displayed_objective_background': { ignored: true },
})
const big = (skin: Skin): JsonObject => brand(skin, [76, 36], 36)

export const GAME_PARTS: GamePart[] = [
  {
    id: 'sidebar', name: 'Scoreboard', help: 'In a frame, without the red numbers', words: 'sidebar lines score', file: 'ui/scoreboards.json',
    shot: (skin) => skin.box({ size: [84, 40], controls: [{ title: label('§eSPONGE', place('top_middle', 0, 4)) }, { lines: label('Players: §a12\nCoins: §6340', place('top_left', 6, 15)) }] }),
    changes: (skin) => sidebar(skin),
  },
  {
    id: 'sidebar_logo', name: 'Scoreboard with a logo', help: 'Your picture above the title, instead of the plain one', words: 'sidebar lines score picture brand', file: 'ui/scoreboards.json',
    shot: (skin) => skin.box({ size: [84, 78], controls: [{ logo: { ...big(skin), ...place('top_middle', 0, 5), layer: 2 } }, { title: label('§eSPONGE', place('top_middle', 0, 42)) }, { lines: label('Players: §a12\nCoins: §6340', place('top_left', 6, 53)) }] }),
    changes: (skin) => {
      const { type: _, ...picture } = big(skin)
      return {
        ...sidebar(skin, 38),
        // its height was the sum of all parts, and the logo lies on the frame
        scoreboard_sidebar: { size: ['100%cm', '100%cm'] },
        // a picture of the game that nobody misses becomes the logo, so it comes and goes with the scoreboard
        'scoreboard_sidebar/displayed_objective_background': { ignored: false, ...picture, alpha: 1, bindings: [], offset: [0, 5], layer: 3 },
      }
    },
  },
  {
    id: 'actionbar', name: 'Action bar', help: 'In a frame', words: 'actionbar text', file: 'ui/hud_screen.json',
    shot: (skin) => skin.box({ size: [110, 18], controls: [{ text: label('§ePress jump twice') }] }),
    changes: (skin) => ({ hud_actionbar_text: { texture: skin.box().texture!, size: ['100%c + 16px', '100%c + 8px'] } }),
  },
  {
    id: 'boss', name: 'Boss bar', help: 'Name and bar together in a frame. The server chooses the color', words: 'health dragon progress top', file: 'ui/hud_screen.json',
    shot: (skin) => ({ type: 'panel', size: [182, 26], controls: boss(skin, { text: 'Round 2' }, { color: [0.93, 0.21, 0], clip_ratio: 0.4 }) }),
    changes: (skin) => ({ boss_health_panel: { size: [182, 28], controls: boss(skin, { bindings: [ofBoss('#bossName')] }, { bindings: [ofBoss('#progress_percentage', '#clip_ratio'), ofBoss('#bar_color', '#color')] }) } }),
  },
  {
    id: 'chat', name: 'Chat', help: 'Every message in a frame of its own', words: 'messages lines text', file: 'ui/hud_screen.json',
    shot: (skin) => ({ type: 'stack_panel', size: [120, 36], controls: ['<Alex> Ready?', '§7Sam joined the game'].map((t, i) => ({ [`line${i}`]: { type: 'panel', size: ['100%', 18], controls: [{ back: skin.box({ size: ['100%', 16], ...place('top_left'), controls: [{ text: label(t, place('left_middle', 6)) }] }) }] } })) }),
    changes: (skin) => ({
      chat_grid_item: { size: ['100% - 2px', '100%c + 2px'] },
      'chat_grid_item/chat_background': { texture: skin.box().texture!, size: ['100%', '100%c + 6px'] },
      'chat_grid_item/chat_background/chat_text': { offset: [6, 3], size: ['100% - 12px', 'default'] },
    }),
  },
  {
    id: 'toast', name: 'Toast', help: 'The short news at the top, in a frame', words: 'notification news popup', file: 'ui/toast_screen.json',
    shot: (skin) => skin.box({ size: [120, 30], controls: [{ title: label('§eQuest done', place('top_left', 7, 5)) }, { text: label('You get 50 coins', place('top_left', 7, 15)) }] }),
    changes: (skin) => ({ 'popup/background': boxed(skin), 'text_stack_panel/title': { color: [0.96, 0.82, 0.35] } }),
  },
  {
    id: 'npc', name: 'NPC dialog', help: 'What an NPC says, with its figure and up to six buttons', words: 'dialogue talk villager quest', file: 'ui/npc_interact_screen.json', own: npcParts,
    shot: (skin) => npcParts(skin).npc as JsonObject,
    changes: () => ({ 'npc_screen_contents/student': { ignored: true }, npc_screen_contents: { modifications: [{ array_name: 'controls', operation: 'insert_back', value: [{ 'own_npc@pieces.npc': { bindings: [{ binding_name: '#student_view_visible', binding_name_override: '#visible' }] } }] }] } }),
  },
  {
    id: 'loading', name: 'Loading screen', help: 'With your logo, while the world or another dimension loads', words: 'progress wait logo transfer', file: 'ui/progress_screen.json', own: loadingParts,
    shot: (skin) => ({ ...(loadingParts(skin).loading as JsonObject), size: [220, 180] }),
    changes: () => ({ world_loading_progress_screen: { $screen_content: 'pieces.loading' } }),
  },
  {
    id: 'pause', name: 'Pause menu', help: 'Logo, buttons in your theme, and a button with your Discord', words: 'escape menu resume quit store discord link qr', file: 'ui/pause_screen.json', own: pauseParts,
    asks: { title: 'Address of your Discord', text: 'Players see it as text and as a QR code. The game does not open web addresses by itself.', label: 'Address', example: 'discord.gg/your-server' },
    files: (address) => [qrFile(address)],
    shot: (skin) => ({ type: 'panel', size: [120, 90], controls: [{ logo: { ...brand(skin, [100, 26], 26), ...place('top_middle', 0, 2) } }, ...['Resume Game', 'Settings', 'Store'].map((t, i) => ({ [`line${i}`]: { ...(skin.press((ink) => ({ words: label(t, { color: ink, ...skin.onButton }) }))[0]!.default as JsonObject), size: ['100%', 18], ...place('top_middle', 0, 32 + i * 20) } }))] }),
    changes: pauseChanges,
  },
]

/** Gives a part of the game our look. What a pack says about the same things already is replaced. */
export const putPart = (pack: Pack, part: GamePart, style: SkinId, answer = part.asks?.example ?? ''): void => pack.together('Change a part of the game', () => {
  const label = 'Change a part of the game', skin = skinOf(pack, style), all = part.changes(skin)
  let text = pack.text(part.file) ?? `{\n  "namespace": "${SPACES[part.file]}"\n}\n`
  for (const [k, v] of Object.entries(all)) {
    const old = nodeAt(parse(text).root, [k])
    // other settings of the same element stay
    if (old?.type === 'object') for (const [name, value] of Object.entries(v)) text = set(text, [k, name], value as Json)
    else text = set(text, [k], v)
  }
  pack.editText(part.file, label, text)
  const own = part.own?.(skin, answer)
  if (own) {
    let defs = pack.text('ui/pieces.json') ?? '{\n  "namespace": "pieces"\n}\n'
    for (const [k, v] of Object.entries(own)) defs = set(defs, [k], v)
    pack.editText('ui/pieces.json', label, defs)
    listFile(pack, 'ui/pieces.json', label)
  }
  putFiles(pack, label, filesFor([all, own ?? {}] as Json))
  for (const [path, bytes] of part.files?.(answer) ?? []) pack.editTexts(label, [[path, bytes]])
})

/** All of them at once, for a new pack. */
export const addHud = (pack: Pack, style: SkinId = 'sponge'): void => pack.together('Add screen texts', () => { for (const p of GAME_PARTS) if (!['sidebar_logo', 'npc', 'loading', 'pause'].includes(p.id)) putPart(pack, p, style) })
