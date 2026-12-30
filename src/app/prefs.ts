import type { SkinId } from '../core/templates/skins.ts'
import type { Engine } from '../core/templates/servers.ts'
import { useSyncExternalStore } from 'react'
import type { Language } from '../core/i18n.ts'
import { parseHex } from '../core/pixel/image.ts'
import type { PixelOptions } from './pixel/stage.ts'
import type { View } from './ui/stage.ts'

/** Choices of the person, not of a pack. Kept in this browser; every part of the app that uses one hears of a change at once. */
function pref<T extends object>(key: string, start: T, always: Partial<T> = {}) {
  const ears = new Set<() => void>()
  let value: T
  try {
    value = { ...start, ...(JSON.parse(localStorage.getItem(key) ?? '{}') as object), ...always }
  } catch {
    value = start
  }
  const get = () => value
  const listen = (f: () => void) => (ears.add(f), () => void ears.delete(f))
  return {
    get,
    set(more: Partial<T>): void {
      value = { ...value, ...more }
      localStorage.setItem(key, JSON.stringify(value))
      ears.forEach((f) => f())
    },
    use: () => useSyncExternalStore(listen, get),
  }
}

export type Theme = 'auto' | 'light' | 'dark'
export const general = pref('sponge:general', { theme: 'auto' as Theme, language: 'java' as Engine, style: 'sponge' as SkinId, lang: 'auto' as 'auto' | Language, welcome: true, /** The three pictures on the start page. */ intro: true, toured: false, autosave: false, /** Texts of players show "§l" instead of bold letters. */ codes: false, /** Whether the program looks for a newer version when it opens. */ updates: true, discord: true, /** Whether somebody was told about it. Before that nothing is sent. */ discordKnown: false, discordPack: false })
/** The preview, code beside it, code below it, or only the code. */
export type Mode = 'design' | 'split' | 'below' | 'code'
export const viewing = pref('sponge:view', { device: 'pc', mode: 'design' as Mode, code: 'split' as 'split' | 'below', dock: true, side: innerWidth > 900, outlines: false, safe: false, backdrop: 'world' as View['backdrop'], fits: true, table: true, byLayer: false, used: [] as string[] })
export const drawing = pref<PixelOptions>('sponge:pixels', { tool: 'pencil', color: parseHex('f2cb4e')!, second: 0, size: 1, round: false, filled: false, perfect: true, mirrorX: false, mirrorY: false, dither: 1, tolerance: 0, connected: true, grid: true, tiled: false, onion: true, reference: true, text: 'Sponge', bold: false, shadow: false, letters: 1 }, { tool: 'pencil', tiled: false, dither: 1 })

export function setTheme(theme: Theme): void {
  if (theme === 'auto') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = theme
  general.set({ theme })
}
