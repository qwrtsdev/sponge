import { tr } from '../i18n.ts'
import { nodeAt, parse, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from './pack.ts'

const FILE = 'sounds/sound_definitions.json', ENDS = ['.ogg', '.wav', '.mp3', '.fsb']
const isObject = (v: Json | undefined): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Sounds of the game that fit menus. They play in the game, the browser has no files for them. */
export const GAME_SOUNDS: [string, string[]][] = [
  [tr('Click'), ['random.click', 'random.wood_click', 'random.stone_click', 'random.lever_click', 'random.pop', 'random.pop2', 'note.hat', 'ui.loom.select_pattern', 'ui.hardcore_toggle_press']],
  [tr('It worked'), ['random.levelup', 'random.toast', 'note.pling', 'note.bell', 'mob.villager.yes', 'ui.cartography_table.take_result', 'ui.stonecutter.take_result', 'ui.loom.take_result']],
  [tr('It did not work'), ['ui.reject', 'note.bass', 'mob.villager.no', 'random.fizz', 'random.glass', 'random.break']],
  [tr('Open and close'), ['ui.drawer_open', 'ui.drawer_close', 'random.chestopen', 'random.chestclosed', 'random.enderchestopen', 'random.enderchestclosed', 'random.shulkerboxopen', 'random.shulkerboxclosed', 'random.door_open', 'random.door_close', 'item.book.page_turn', 'random.screenshot']],
  [tr('Coins and presents'), ['random.orb', 'note.chime', 'note.iron_xylophone', 'random.potion.brewed', 'firework.twinkle', 'random.anvil_use']],
  [tr('Countdown and start'), ['note.harp', 'note.bit', 'note.xylophone', 'beacon.activate', 'beacon.deactivate', 'raid.horn', 'firework.launch', 'respawn_anchor.charge']],
  [tr('Win'), ['random.totem', 'firework.blast', 'firework.large_blast', 'beacon.power', 'note.enderdragon']],
]

export interface Sound {
  name: string
  /** Files of the pack; the game takes one of them by chance. */
  files: string[]
}

/** The sounds that the pack defines. */
export function soundsOf(pack: Pack): Sound[] {
  const all = pack.json(FILE), defs = isObject(all) ? (isObject(all.sound_definitions) ? all.sound_definitions : all) : {}
  return Object.entries(defs).flatMap(([name, d]) => {
    if (name === 'format_version' || !isObject(d)) return []
    const files = (Array.isArray(d.sounds) ? d.sounds : []).flatMap((s) => {
      const path = typeof s === 'string' ? s : isObject(s) ? String(s.name ?? '') : ''
      return ENDS.map((e) => path + e).find(pack.has) ?? (pack.has(path) ? path : [])
    })
    return [{ name, files }]
  })
}

/** A name for a file, such as "ui.my_click" for "My click.ogg". */
export const soundName = (file: string): string => `ui.${file.replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'sound'}`

/** Puts a sound file into the pack and makes it known to the game. Returns its name. */
export function addSound(pack: Pack, file: string, bytes: Uint8Array): string {
  const end = /\.(ogg|wav|mp3)$/i.exec(file)?.[0].toLowerCase() ?? '.ogg', used = new Set(soundsOf(pack).map((s) => s.name)), wanted = soundName(file)
  let name = wanted
  for (let n = 2; used.has(name) || pack.has(`sounds/${name.replace('.', '/')}${end}`); n++) name = `${wanted}${n}`
  const path = `sounds/${name.replace('.', '/')}`, text = pack.text(FILE) ?? '{\n  "format_version": "1.14.0",\n  "sound_definitions": {}\n}\n', old = isObject(parse(text).value as Json) && !nodeAt(parse(text).root, ['sound_definitions'])
  pack.editTexts('Add sound', [[path + end, bytes], [FILE, set(text, old && Object.keys(parse(text).value as JsonObject).length ? [name] : ['sound_definitions', name], { category: 'ui', sounds: [path] })]])
  return name
}
