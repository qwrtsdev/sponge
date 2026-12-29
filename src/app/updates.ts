import { useSyncExternalStore } from 'react'
import { installNewest, newestVersion, onDesktop } from '../storage/desktop.ts'
import { general } from './prefs.ts'
import { ws } from './workspace.ts'

/** A newer version of the program. The website is always the newest one, so only the program looks for it. */
interface Updates { step: 'start' | 'looking' | 'none' | 'unknown' | 'found' | 'loading' | 'failed'; version: string; /** In percent. */ done: number; later: boolean }
let now: Updates = { step: 'start', version: '', done: 0, later: false }
const ears = new Set<() => void>(), listen = (f: () => void) => (ears.add(f), () => void ears.delete(f)), get = (): Updates => now
const say = (more: Partial<Updates>): void => {
  now = { ...now, ...more }
  ears.forEach((f) => f())
}
export const useUpdates = (): Updates => useSyncExternalStore(listen, get)

export async function lookForUpdate(): Promise<void> {
  if (now.step === 'looking' || now.step === 'loading') return
  say({ step: 'looking' })
  try {
    const version = await newestVersion()
    say(version ? { step: 'found', version } : { step: 'none' })
  } catch {
    say({ step: 'unknown' })
  }
}

let looked = false
/** Once after the program was opened, if the person has not turned it off. */
export function lookOnce(): void {
  if (!onDesktop || looked || !general.get().updates) return
  looked = true
  void lookForUpdate()
}

/** Not in the way any more until the program is opened again. The settings still have it. */
export const updateLater = (): void => say({ later: true })

/** The program closes and opens again as the new version. What is not saved in a folder yet is written down before, as always. */
export async function installUpdate(): Promise<void> {
  say({ step: 'loading', done: 0 })
  try {
    await ws.settled()
    await installNewest()
  } catch {
    say({ step: 'failed' })
  }
}
document.addEventListener('sponge:update', (e) => say({ done: (e as CustomEvent<number>).detail }))
