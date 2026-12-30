import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { PAGES_TH } from '../src/i18n/pages.th.ts'
import { plainPage, wikiPage } from '../src/wiki/render.ts'

/**
 * The pages of the website and their addresses. Each is one file in src/pages. The Thai ones, under /th/, are made from the same files with
 * the texts of src/i18n/pages.th.ts, so that every language has an address of its own, which can be sent and found.
 */
const TWICE = ['', 'privacy/', 'code-signing/', 'wiki/'], PROGRAM = ['app/', 'wiki/', 'th/wiki/']
/** Where the wiki was until 1.11.0. The programs and links from then still lead there. */
const MOVED = ['learn/', 'th/learn/']
export const ADDRESSES = ['app/', ...TWICE, ...TWICE.map((p) => `th/${p}`), ...MOVED]

const OTHER = { th: ['English', 'en'], en: ['ไทย', 'th'] } as const
const forward = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Sponge</title>
    <meta name="robots" content="noindex" />
    <meta http-equiv="refresh" content="2; url=../wiki/" />
    <script type="module" src="/src/wiki/moved.ts"></script>
  </head>
  <body><a href="../wiki/">Sponge</a></body>
</html>
`

/** Every text and every label that somebody reads. Comments, code and drawings stay. */
export function translated(html: string, say: (text: string) => string): string {
  let skip = 0
  return html.split(/(<!--[\s\S]*?-->|<[^>]+>)/).map((part) => {
    if (part.startsWith('<')) {
      if (/^<\/?(script|style|svg)\b/.test(part)) skip += part[1] === '/' ? -1 : 1
      return part.replace(/ (aria-label|title|placeholder|content|alt)="([^"]*)"/g, (_, name: string, text: string) => ` ${name}="${say(text)}"`)
    }
    const text = part.trim()
    return skip || !text ? part : part.replace(text, () => say(text))
  }).join('')
}

/** One page as it is before Vite puts its scripts and styles in. */
export function page(address: string): string {
  if (MOVED.includes(address)) return forward
  const thai = address.startsWith('th/'), own = address.replace(/^th\//, ''), language = thai ? 'th' : 'en', [name, code] = OTHER[language]
  let html = readFileSync(`src/pages/${own}index.html`, 'utf8')
  // the editor has one address for all languages, and pictures of it are there in both
  if (thai) html = translated(html, (t) => PAGES_TH[t] ?? t).replace('<html lang="en" data-lang="en">', '<html lang="th" data-lang="th">').replace(/href="(\.{1,2}\/)app\//g, (_, up: string) => `href="${up === './' ? '../' : '../../'}app/`).replace(/(\/landing\/[\w]+)-en\./g, '$1-th.')
  const up = '../'.repeat(address.split('/').length - 1) || './'
  return html
    .replace(/<!--language(?: (\w+))?-->/, (_, id?: string) => `<a class="square"${id ? ` id="${id}"` : ''} href="${up}${thai ? '' : 'th/'}${own}" hreflang="${code}" lang="${code}" aria-label="${name}" title="${name}"><img src="/landing/${code}.svg" width="36" height="24" alt="" /></a>`)
}
/** With its long texts, which are in docs: one for privacy and code signing each, and docs/wiki. */
function filled(address: string): string {
  const thai = address.startsWith('th/'), html = page(address).replace(/<!--text:([\w-]+)-->/, (_, text: string) => plainPage(readFileSync(`docs/${text}${thai ? '-th' : ''}.md`, 'utf8')))
  if (!html.includes('<!--articles-->')) return html
  const { nav, articles } = wikiPage(thai ? 'th' : 'en', (l, slug) => readFileSync(`docs/wiki/${l}/${slug}.md`, 'utf8'))
  return html.replace('<!--nav-->', () => nav).replace('<!--articles-->', () => articles)
}

const fileOf = (address: string): string => resolve(`${address}index.html`).replaceAll('\\', '/')
/** What a build makes. The desktop app has the editor and the wiki. Its landing page is the one on the web. */
export const inputs = (desktop: boolean): string[] => (desktop ? PROGRAM : ADDRESSES).map(fileOf)

/** Gives Vite the pages at their addresses, although there are no files at these places. */
export function pages(): Plugin {
  const files = new Map(ADDRESSES.map((a) => [fileOf(a), a]))
  return {
    name: 'sponge-pages',
    enforce: 'pre',
    resolveId: (id) => (files.has(id.replaceAll('\\', '/')) ? id.replaceAll('\\', '/') : undefined),
    load: (id) => (files.has(id) ? filled(files.get(id)!) : undefined),
    configureServer(server) {
      server.watcher.add(['docs/wiki', 'src/pages']).on('change', (f) => /docs\/|src\/pages\//.test(f.replaceAll('\\', '/')) && server.ws.send({ type: 'full-reload' }))
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? '').replace(/[?#].*/, ''), address = path.replace(/^\//, '').replace(/index\.html$/, '')
        if (!ADDRESSES.includes(address)) return next()
        server.transformIndexHtml(`/${address}index.html`, filled(address), request.originalUrl).then((html) => {
          response.setHeader('Content-Type', 'text/html')
          response.end(html)
        }, next)
      })
    },
  }
}
