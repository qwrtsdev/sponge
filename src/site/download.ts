import { DOING } from '../core/doing.ts'
import { tr } from '../core/i18n.ts'

/** The files of a release, each known by its ending. Their names have the version in them, so they are asked for every time. */
const SYSTEMS = {
  windows: { button: tr('Download for Windows'), ending: '.exe' },
  mac: { button: tr('Download for Mac'), ending: '.dmg' },
  debian: { button: '', ending: '.deb' },
  fedora: { button: '', ending: '.rpm' },
  linux: { button: '', ending: '.AppImage' },
} as const
export type System = keyof typeof SYSTEMS
const LATEST = 'https://api.github.com/repos/qwrtsdev/sponge/releases/latest'

/** What the browser tells about the computer. Of Linux most say no more than that, and the AppImage runs on all of them. Null: a phone, or nothing we have a file for. */
export function systemOf(agent: string, fingers = 0): System | null {
  // an iPad says that it is a Mac, but no Mac can be touched
  if (/Android|iPhone|iPad|iPod|CrOS|Mobile/.test(agent) || (/Macintosh/.test(agent) && fingers > 1)) return null
  if (/Windows/.test(agent)) return 'windows'
  if (/Macintosh|Mac OS X/.test(agent)) return 'mac'
  if (!/Linux|X11/.test(agent) || /aarch64|armv|riscv/.test(agent)) return null
  return /Fedora|Red Hat|CentOS/.test(agent) ? 'fedora' : /Ubuntu|Debian|Mint/.test(agent) ? 'debian' : 'linux'
}

export interface Release { tag_name: string; assets: { name: string; size: number; browser_download_url: string }[] }
/** Only addresses of our own releases, whatever the answer says. */
export function filesOf(release: Release): Partial<Record<System, { url: string; size: number }>> {
  const out: Partial<Record<System, { url: string; size: number }>> = {}
  for (const id of Object.keys(SYSTEMS) as System[]) {
    const a = release.assets.find((x) => x.name.endsWith(SYSTEMS[id].ending) && x.browser_download_url.startsWith('https://github.com/qwrtsdev/sponge/releases/download/'))
    if (a) out[id] = { url: a.browser_download_url, size: a.size }
  }
  return out
}

/** The card on the picture of the program: the same texts as the program sends, one after the other, and a clock. */
export function showStatus(card: HTMLElement, signs: Partial<Record<keyof typeof DOING, string>>, calm: boolean): void {
  const text = card.querySelector('.doing')!, sign = card.querySelector('i')!, clock = card.querySelector('.time')!, all = Object.keys(signs) as (keyof typeof DOING)[]
  let seconds = 754
  const turn = (): void => {
    const now = all[Math.floor(seconds / 4) % all.length]!
    clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    if (text.textContent === DOING[now] && sign.childElementCount) return
    text.textContent = DOING[now]
    sign.innerHTML = signs[now]! // our own files, nothing from outside
  }
  turn()
  if (calm) return
  let timer = 0
  new IntersectionObserver((seen) => {
    clearInterval(timer)
    if (seen.at(-1)!.isIntersecting) timer = window.setInterval(() => { seconds++; turn() }, 1000)
  }).observe(card)
}

/** The button for this computer, three of them on Linux, and the list of all systems. Without an answer from GitHub every link still leads to the page of the release. */
export function offerDownload(box: HTMLElement): void {
  const main = box.querySelector<HTMLAnchorElement>('.get')!, note = box.querySelector<HTMLElement>('.which b')!, list = box.querySelector('details')!, mine = systemOf(navigator.userAgent, navigator.maxTouchPoints)
  const linux = mine === 'linux' || mine === 'debian' || mine === 'fedora', three = box.querySelector<HTMLElement>('.three')!, split = main.parentElement!
  // Linux has three files. The one that fits stands out, if the browser tells which one that is
  main.hidden = linux
  three.hidden = !linux
  split.classList.toggle('alone', linux)
  if (linux) for (const a of three.querySelectorAll('a')) a.classList.toggle('main', mine === 'linux' || a.dataset.for === mine)
  else if (mine) main.querySelector('span')!.textContent = SYSTEMS[mine].button
  // a phone gets no button to press, only the reason and the version
  split.hidden = !mine
  box.querySelector<HTMLElement>('.none')!.hidden = mine !== null
  addEventListener('pointerdown', (e) => { if (!list.contains(e.target as Node)) list.open = false })
  list.addEventListener('keydown', (e) => { if (e.key === 'Escape') { list.open = false; list.querySelector<HTMLElement>('summary')!.focus() } })
  const ask = async (): Promise<void> => {
    const r = await fetch(LATEST, { headers: { accept: 'application/vnd.github+json' } })
    if (!r.ok) return
    const release = (await r.json()) as Release, files = filesOf(release), mb = (n: number): string => `${Math.round(n / 1e6)} MB`, version = release.tag_name.replace(/^v/, '')
    for (const a of box.querySelectorAll<HTMLAnchorElement>('a[data-for]')) {
      const f = files[a.dataset.for as System]
      if (f) { a.href = f.url; a.querySelector('small')!.textContent = mb(f.size) }
    }
    const own = mine && files[mine]
    if (own) main.href = own.url
    note.textContent = own && !linux ? `${tr('Version {0}', version)}, ${mb(own.size)}` : tr('Version {0}', version)
  }
  // GitHub hears of a visitor only when this part of the page comes near
  const near = new IntersectionObserver((all) => {
    if (!all.some((e) => e.isIntersecting)) return
    near.disconnect()
    void ask().catch(() => {})
  }, { rootMargin: '600px' })
  near.observe(box)
}
