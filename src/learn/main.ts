/** Pages are chosen by CSS alone, see learn.css. This marks the open one, searches, and takes the page along to the other language. */
const nav = document.getElementById('topics')!, links = [...nav.querySelectorAll<HTMLAnchorElement>('a')], other = document.getElementById('other') as HTMLAnchorElement, find = document.getElementById('find') as HTMLInputElement
const site = document.title, start = other.href

// the editor shows the wiki in a window of its own: same colors, and other pages open outside of it
if (parent !== window) {
  document.documentElement.dataset.framed = ''
  const { theme } = parent.document.documentElement.dataset
  if (theme) document.documentElement.dataset.theme = theme
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.out')) a.target = '_blank'
}

// a lesson opens in the editor, in the language of this page. In the window over a pack it gets a tab of its own
const spoken = document.documentElement.lang, done = new Set(JSON.parse(localStorage.getItem('sponge:lessons') ?? '[]') as string[])
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-lesson]')) {
  if (parent !== window) a.target = '_blank'
  a.toggleAttribute('data-done', done.has(a.dataset.lesson!))
  a.addEventListener('click', () => {
    const kept = JSON.parse(localStorage.getItem('sponge:general') ?? '{}') as { lang?: string }
    if ((kept.lang ?? 'auto') === 'auto' && navigator.language.toLowerCase().startsWith('th') !== (spoken === 'th')) localStorage.setItem('sponge:general', JSON.stringify({ ...kept, lang: spoken }))
  })
}

function mark(): void {
  const at = links.find((a) => a.hash === location.hash) ?? links[0]!
  for (const a of links) a.toggleAttribute('data-on', a === at)
  for (const a of links) a === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
  document.title = `${at.textContent} - Sponge`
  if (!location.hash) document.title = site
  other.href = start + location.hash
  if (nav.matches(':popover-open')) nav.hidePopover()
}
addEventListener('hashchange', mark)
mark()

const text = new Map(links.map((a) => [a, document.getElementById(a.hash.slice(1))!.textContent!.toLowerCase()]))
find.addEventListener('input', () => {
  const words = find.value.toLowerCase().split(/\s+/).filter(Boolean)
  for (const a of links) a.hidden = !words.every((w) => text.get(a)!.includes(w))
  for (const s of nav.querySelectorAll('section')) s.hidden = [...s.querySelectorAll('a')].every((a) => a.hidden)
  document.getElementById('nothing')!.hidden = links.some((a) => !a.hidden)
})
find.addEventListener('keydown', (e) => {
  const first = links.find((a) => !a.hidden)
  if (e.key === 'Enter' && first) location.hash = first.hash
})
