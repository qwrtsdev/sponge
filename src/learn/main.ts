/** Pages are chosen by CSS alone, see learn.css. This marks the open one, searches, copies code, and takes the page along to the other language. */
const $$ = <T extends HTMLElement>(what: string, from: ParentNode = document): T[] => [...from.querySelectorAll<T>(what)]
const nav = document.getElementById('topics')!, links = $$<HTMLAnchorElement>('details a', nav), groups = $$<HTMLDetailsElement>('details', nav), other = document.getElementById('other') as HTMLAnchorElement, find = document.getElementById('find') as HTMLInputElement
const site = document.title, start = other.href, thai = document.documentElement.lang === 'th'
const kept = <T>(name: string, empty: T): T => { try { return (JSON.parse(localStorage.getItem(name) ?? 'null') as T | null) ?? empty } catch { return empty } }

// the editor shows the wiki in a window of its own: same colors, and other pages open outside of it
if (parent !== window) {
  document.documentElement.dataset.framed = ''
  const { theme } = parent.document.documentElement.dataset
  if (theme) document.documentElement.dataset.theme = theme
  for (const a of $$<HTMLAnchorElement>('.out')) a.target = '_blank'
}

// a lesson opens in the editor, in the language of this page. In the window over a pack it gets a tab of its own
const done = new Set(kept<string[]>('sponge:lessons', []))
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('a[href*="lesson="]')) return
  const g = kept<{ lang?: string }>('sponge:general', {})
  if ((g.lang ?? 'auto') === 'auto' && navigator.language.toLowerCase().startsWith('th') !== thai) localStorage.setItem('sponge:general', JSON.stringify({ ...g, lang: thai ? 'th' : 'en' }))
})
for (const a of $$<HTMLAnchorElement>('a[href*="lesson="]')) if (parent !== window) a.target = '_blank'
for (const a of $$('a[data-lesson]')) a.toggleAttribute('data-done', done.has(a.dataset.lesson!))
const all = $$<HTMLAnchorElement>('.lessons a'), next = all.find((a) => !a.hasAttribute('data-done')), offer = document.querySelector<HTMLAnchorElement>('[data-next]'), bar = document.querySelector('progress')
if (bar) {
  bar.value = all.length - all.filter((a) => !a.hasAttribute('data-done')).length
  const count = document.getElementById('count')!
  count.textContent = count.dataset.of!.replace('{0}', String(bar.value)).replace('{1}', String(all.length))
}
if (offer && next) { offer.href = next.href; offer.querySelector('b')!.textContent = next.querySelector('strong')!.textContent }
if (offer && !next) offer.hidden = true

// a lesson that was just finished gets its achievement, as in the game
function award(icon: Element, title: string, name: string, big = false): Promise<void> {
  const box = document.createElement('div'), first = document.createElement('span'), second = document.createElement('b')
  box.className = `award${big ? ' big' : ''}`
  box.role = 'status'
  first.textContent = title
  second.textContent = name
  box.append(icon.cloneNode(), first, second)
  document.body.append(box)
  return new Promise((ok) => setTimeout(() => { box.classList.add('away'); setTimeout(() => (box.remove(), ok()), 420) }, 5200))
}
const fresh = all.find((a) => a.dataset.lesson === sessionStorage.getItem('sponge:finished'))
sessionStorage.removeItem('sponge:finished')
if (fresh) setTimeout(() => void award(fresh.querySelector('.ic')!, thai ? 'เรียนจบแล้ว!' : 'Lesson done!', fresh.dataset.award!).then(() => {
  if (!next) void award(document.querySelector('summary .ic')!, thai ? 'ครบทุกบทเรียน!' : 'All lessons done!', thai ? 'รู้ลึกถึงเบดร็อก' : 'Down to bedrock', true)
}), 500)

let shown: HTMLAnchorElement | null = null
function mark(): void {
  // "#menus/chests" is a part of the page "#menus"
  const at = links.find((a) => a.hash === location.hash.split('/')[0]) ?? links[0]!
  // a part that has another name by now: the page is still right
  if (location.hash.includes('/') && !document.getElementById(decodeURIComponent(location.hash.slice(1)))) return location.replace(at.hash)
  for (const a of links) { a.toggleAttribute('data-on', a === at); a === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') }
  document.title = location.hash ? `${at.textContent} - Sponge` : site
  other.href = start + location.hash
  if (nav.matches(':popover-open')) nav.hidePopover()
  if (at === shown) return
  shown = at
  // pages that were read are ticked off in the ways of the overview
  const seen = new Set(kept<string[]>('sponge:read', [])).add(at.hash.slice(1))
  localStorage.setItem('sponge:read', JSON.stringify([...seen]))
  for (const li of $$('.routes li')) li.toggleAttribute('data-read', seen.has(li.querySelector('a')!.hash.slice(1)))
  for (const g of groups) g.open = g.contains(at)
  watch(document.getElementById(at.hash.slice(1))!)
}

// "On this page" follows what is being read
let seen: IntersectionObserver | null = null
function watch(page: HTMLElement): void {
  seen?.disconnect()
  const parts = $$<HTMLAnchorElement>('.toc a', page), above = new Set<string>()
  if (!parts.length) return
  seen = new IntersectionObserver((all) => {
    for (const e of all) e.isIntersecting || e.boundingClientRect.top > innerHeight / 3 ? above.delete(e.target.id) : above.add(e.target.id)
    for (const e of all) if (e.isIntersecting) above.add(e.target.id)
    const now = parts.filter((a) => above.has(a.hash.slice(1))).at(-1)
    for (const a of parts) a.toggleAttribute('data-on', a === now)
  }, { rootMargin: '0px 0px -66% 0px' })
  for (const a of parts) seen.observe(document.getElementById(a.hash.slice(1))!)
}
addEventListener('hashchange', mark)
mark()

// ---- explanations ----
const whys = JSON.parse(document.getElementById('whys')!.textContent!) as string[], note = document.createElement('div')
note.className = 'why'
note.id = 'why'
note.role = 'tooltip'
document.body.append(note)
let told: HTMLElement | null = null
function tell(what: HTMLElement | null): void {
  if (what === told) return
  told?.removeAttribute('data-hot')
  told?.removeAttribute('aria-describedby')
  told = what
  note.classList.toggle('on', !!what)
  if (!what) return
  what.dataset.hot = ''
  what.setAttribute('aria-describedby', 'why')
  note.textContent = whys[Number(what.dataset.w)]!
  // above it, or below if there is no room. A part over two lines gets its note at the first one
  const r = what.getClientRects()[0]!, w = note.offsetWidth, h = note.offsetHeight, x = Math.max(10, Math.min(innerWidth - w - 10, r.x + r.width / 2 - w / 2)), below = r.y - h - 8 < 70
  note.classList.toggle('below', below)
  note.style.setProperty('--at', `${r.x + r.width / 2 - x}px`)
  note.style.translate = `${x}px ${below ? r.bottom + 8 : r.y - h - 8}px`
}
const partAt = (e: Event): HTMLElement | null => (e.target instanceof Element ? e.target.closest<HTMLElement>('.ex') : null)
document.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') tell(partAt(e)) })
document.addEventListener('focusin', (e) => tell(partAt(e)))
document.addEventListener('click', (e) => tell(partAt(e)))
document.addEventListener('scroll', () => tell(null), { capture: true, passive: true })
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tell(null) })

/** A step and its lines belong together, whichever of them is looked at. */
function light(e: Event): void {
  const at = e.target instanceof Element ? e.target.closest<HTMLElement>('.walk li, .l') : null, box = at?.closest<HTMLElement>('.walked'), steps = at?.dataset.s!.split(' ') ?? []
  for (const x of $$('.walked [data-hot]:not(.ex)')) x.removeAttribute('data-hot')
  if (box) for (const x of $$('.walk li, .l', box)) if (x.dataset.s!.split(' ').some((n) => steps.includes(n))) x.dataset.hot = ''
}
for (const kind of ['pointerover', 'focusin', 'click']) document.addEventListener(kind, light)
/** Some servers do not need every step. */
const fit = (box: HTMLElement): void => { const pre = $$('pre', box).find((p) => !p.hidden)!, there = new Set($$('.l', pre).flatMap((l) => l.dataset.s!.split(' '))); for (const li of $$('.walk li', box)) li.hidden = !there.has(li.dataset.s!) }

// ---- code: one server for all boxes, the same as in the editor ----
function choose(engine: string): void {
  for (const f of $$('.many')) {
    if (!f.querySelector(`[role=tab][data-engine="${engine}"]`)) return
    for (const t of $$('[role=tab]', f)) { t.setAttribute('aria-selected', String(t.dataset.engine === engine)); t.tabIndex = t.dataset.engine === engine ? 0 : -1 }
    for (const p of $$('[role=tabpanel]', f)) p.hidden = p.dataset.engine !== engine
  }
  $$('.walked').forEach(fit)
}
choose(kept<{ language?: string }>('sponge:general', {}).language ?? 'js')
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('.copy, [role=tab]')
  if (!b) return
  if (b.matches('.copy')) {
    const said = b.textContent
    void navigator.clipboard.writeText($$('pre', b.closest('figure')!).find((p) => !p.hidden)!.textContent!).then(() => { b.textContent = thai ? 'คัดลอกแล้ว' : 'Copied'; setTimeout(() => (b.textContent = said), 1400) })
    return
  }
  // the box stays where it is, although the ones above it get another height
  const y = b.getBoundingClientRect().top
  choose(b.dataset.engine!)
  localStorage.setItem('sponge:general', JSON.stringify({ ...kept('sponge:general', {}), language: b.dataset.engine }))
  scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' })
})
document.addEventListener('keydown', (e) => {
  const tab = (e.target as Element).closest<HTMLElement>('[role=tab]'), way = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (tab && way) {
    const all = $$('[role=tab]', tab.parentElement!), to = all[(all.indexOf(tab) + way + all.length) % all.length]!
    to.click()
    to.focus()
  }
  if (e.key === '/' && !(e.target as Element).closest('input') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (nav.checkVisibility()) find.focus() }
})

// ---- search: every part of every page ----
interface Part { hash: string; page: string; title: string; text: string; first: boolean }
let parts: Part[] | null = null
const found = document.getElementById('found')!
/** All parts of all pages, from one heading to the next. Read when somebody searches for the first time. */
const read = (): Part[] => links.flatMap((a) => {
  const page = document.getElementById(a.hash.slice(1))!, out: Part[] = [{ hash: a.hash, page: a.textContent!, title: a.textContent!, text: '', first: true }]
  for (const e of page.querySelector('.text')!.children) {
    if (e.matches('.steps, .routes, .index')) continue
    if (e.matches('h2[id]')) out.push({ hash: `#${e.id}`, page: a.textContent!, title: e.textContent!, text: '', first: false })
    else out.at(-1)!.text += ` ${e.textContent!.replace(/\s+/g, ' ')}`
  }
  return out
})
find.addEventListener('input', () => {
  const words = find.value.toLowerCase().split(/\s+/).filter(Boolean)
  for (const g of [...groups, ...$$('.part', nav)]) g.hidden = words.length > 0
  found.hidden = !words.length
  document.getElementById('nothing')!.hidden = true
  if (!words.length) return
  const has = (t: string): boolean => words.every((w) => t.toLowerCase().includes(w))
  const hits = (parts ??= read()).filter((p) => has(`${p.page} ${p.title} ${p.text}`)).map((p) => ({ p, rank: (p.first && has(p.title) ? 0 : has(p.title) ? 1 : p.first ? 2 : 3) })).sort((a, b) => a.rank - b.rank).slice(0, 30)
  found.replaceChildren(...hits.map(({ p }) => {
    const a = document.createElement('a'), name = document.createElement('strong'), where = document.createElement('span'), at = p.text.toLowerCase().indexOf(words[0]!)
    a.href = p.hash
    name.textContent = p.title
    where.className = 'muted'
    where.textContent = `${p.first ? '' : `${p.page}. `}${at < 0 ? p.text.slice(0, 70) : `${at > 24 ? '…' : ''}${p.text.slice(Math.max(0, at - 24), at + 50)}`}`.trim()
    a.append(name, where)
    return a
  }))
  document.getElementById('nothing')!.hidden = hits.length > 0
})
// somebody may have typed before this script was there
if (find.value) find.dispatchEvent(new Event('input'))
find.addEventListener('keydown', (e) => {
  const first = found.querySelector('a')
  if (e.key === 'Enter' && first && !found.hidden) location.hash = first.hash
  if (e.key === 'Escape' && find.value) { e.preventDefault(); find.value = ''; find.dispatchEvent(new Event('input')) }
})

// ---- films and parts to play with, only while they are seen ----
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
for (const film of $$('.film')) {
  const v = film.querySelector('video')!, b = film.querySelector<HTMLElement>('.hold')!
  let wanted = !calm
  const run = (on: boolean): void => void (on ? v.play().catch(() => {}) : v.pause()), turn = (): void => { wanted = v.paused; run(wanted) }
  v.addEventListener('play', () => (film.dataset.on = ''))
  v.addEventListener('pause', () => delete film.dataset.on)
  v.addEventListener('click', turn)
  b.addEventListener('click', turn)
  new IntersectionObserver((all) => run(wanted && all.at(-1)!.isIntersecting), { threshold: 0.4 }).observe(v)
}
const waiting = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { waiting.unobserve(e.target); void import('./live.ts').then((m) => m.play(e.target as HTMLElement)) } }, { rootMargin: '300px' })
for (const e of $$('.live')) waiting.observe(e)
