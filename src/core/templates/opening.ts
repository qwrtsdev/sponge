import { nodeAt, parse, remove, set, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'

/** How forms come and go: as the game does it, only fading, or at once. It counts for every form, also for those of the game. */
export type Opening = 'game' | 'fade' | 'none'

const FILE = 'ui/server_form.json', SCREEN = 'third_party_server_screen', KEYS = ['$screen_animations', '$background_animations'] as const
const FADE = ['exit_animation_push', 'exit_animation_pop', 'entrance_animation_push', 'entrance_animation_pop'].map((n) => `@common.screen_${n}_fade`)

export function openingOf(pack: Pack): Opening {
  const all = pack.json(FILE) as JsonObject | undefined, own = Object.entries(all ?? {}).find(([k]) => k.split('@')[0] === SCREEN)?.[1] as JsonObject | undefined, now = own?.[KEYS[0]]
  return !Array.isArray(now) ? 'game' : now.length ? 'fade' : 'none'
}

export function setOpening(pack: Pack, how: Opening): void {
  let text = pack.text(FILE) ?? '{\n  "namespace": "server_form"\n}\n'
  const key = Object.keys((parse(text).value ?? {}) as JsonObject).find((k) => k.split('@')[0] === SCREEN) ?? SCREEN
  const put = (k: string, v: Json | null): void => {
    if (v) text = set(text, [key, k], v)
    else if (nodeAt(parse(text).root, [key, k])) text = remove(text, [key, k])
  }
  put(KEYS[0], how === 'game' ? null : how === 'fade' ? FADE : [])
  // the dark ground behind a form fades by itself
  put(KEYS[1], how === 'none' ? [] : null)
  const left = (parse(text).value as JsonObject)[key]
  if (left && !Object.keys(left).length) text = remove(text, [key])
  pack.editText(FILE, 'Opening transition', text)
}
