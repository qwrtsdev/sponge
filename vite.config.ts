import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { learnPage, plainPage } from './src/learn/render.ts'

/** What the finished page may do. A pack from a stranger must never be able to load a script or send something away. */
const POLICY = [
  "default-src 'self'",
  "connect-src 'self' https://raw.githubusercontent.com http://127.0.0.1:*",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'", // the code editor writes its own styles
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** The program for computers (desktop/) talks to its other half through the first two, and reads on GitHub what is new in a version. */
const DESKTOP = ' ipc: http://ipc.localhost https://api.github.com'

/** Adds the policy and a service worker that knows every file of the build, so that the editor opens without a network. */
function finish(): Plugin {
  let out = '', policy = POLICY
  return {
    name: 'sponge-finish',
    apply: 'build',
    configResolved(c) {
      out = join(c.root, c.build.outDir)
      if (c.mode === 'desktop') policy = POLICY.replace(/connect-src [^;]*/, `$&${DESKTOP}`)
    },
    // only the two landing pages, where no pack is ever opened, may ask GitHub for the newest release
    transformIndexHtml: (_, { path }) => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: /^\/(th\/)?index\.html$/.test(path) ? policy.replace(/connect-src [^;]*/, '$& https://api.github.com') : policy }, injectTo: 'head-prepend' }],
    closeBundle() {
      for (const f of ['LICENSE', 'NOTICE.md']) copyFileSync(f, join(out, f))
      // Vite lists the libraries, fonts are missing there
      for (const fonts of ['node_modules/@fontsource-variable', 'node_modules/@fontsource']) for (const f of readdirSync(fonts)) appendFileSync(join(out, 'licenses.md'), `\n## ${f} (OFL-1.1)\n\n${readFileSync(join(fonts, f, 'LICENSE'), 'utf8')}`)
      const names: Record<string, string> = { 'game-font-OFL.txt': 'Minecraft Font (OFL-1.1)', 'makham-OFL.txt': 'Makham 8 (OFL-1.1)', 'lobe-icons-MIT.txt': 'Lobe Icons (MIT)', 'pixel-perfection-CC-BY-SA.txt': 'Pixel Perfection CE (CC BY-SA 4.0)' }
      for (const f of readdirSync('public/licenses')) appendFileSync(join(out, 'licenses.md'), `\n## ${names[f] ?? f}\n\n${readFileSync(join('public/licenses', f), 'utf8')}`)
      const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !['sw.js', '_headers'].includes(f.name)).map((f) => join(f.parentPath, f.name)).filter((f) => ![join(out, 'index.html'), join(out, 'th', 'index.html')].includes(f) && !f.startsWith(join(out, 'landing')) && !/assets.world-/.test(f)).sort(), hash = createHash('sha256')
      for (const f of files) hash.update(f.slice(out.length)).update(readFileSync(f))
      // without the name of the page: some hosts answer "app/index.html" with a redirect, which cannot open a page without a network
      const list = files.map((f) => `.${f.slice(out.length).replaceAll('\\', '/')}`.replace(/index\.html$/, ''))
      writeFileSync(join(out, 'sw.js'), `const NAME = 'sponge-app-${hash.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(list)}\n${readFileSync('src/sw.js', 'utf8')}`)
    },
  }
}

/**
 * What a chat shows for a link. Title and text are those of the page. The picture needs a whole address, which the host tells while it
 * builds; SITE_URL is for a domain of your own.
 */
function preview(): Plugin {
  const { SITE_URL, CF_PAGES_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env, site = (SITE_URL ?? CF_PAGES_URL ?? (VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : '')).replace(/\/+$/, '')
  return {
    name: 'sponge-preview',
    transformIndexHtml: {
      order: 'post',
      handler(html, { path }) {
        const find = (what: RegExp): string => what.exec(html)?.[1] ?? '', thai = /lang="th"/.test(find(/<html([^>]*)>/)), title = find(/<title>([^<]*)</), text = find(/<meta name="description" content="([^"]*)"/)
        const all: [string, string][] = [
          ['og:type', 'website'], ['og:site_name', 'Sponge'], ['og:locale', thai ? 'th_TH' : 'en_US'], ['og:title', title], ['og:description', text],
          ...(site ? [['og:url', `${site}${path.replace(/index\.html$/, '')}`] as [string, string]] : []),
          ['og:image', `${site}/landing/og-${thai ? 'th' : 'en'}.png`], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', title],
        ]
        return [...all.map(([property, content]) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const })), { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' as const }]
      },
    },
  }
}

/** Puts the texts of the wiki into its two pages. */
function learn(): Plugin {
  return {
    name: 'sponge-learn',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const language = html.includes('lang="th" data-lang') ? 'th' : 'en'
        if (html.includes('<!--text:')) return html.replace(/<!--text:([\w-]+)-->/, (_, name: string) => plainPage(readFileSync(`docs/${name}${language === 'th' ? '-th' : ''}.md`, 'utf8')))
        if (!html.includes('<!--articles-->')) return
        const { nav, articles } = learnPage(language, (l, slug) => readFileSync(`docs/learn/${l}/${slug}.md`, 'utf8'))
        return html.replace('<!--nav-->', () => nav).replace('<!--articles-->', () => articles)
      },
    },
    configureServer: (server) => void server.watcher.add('docs/learn').on('change', (f) => f.includes('docs/learn') && server.ws.send({ type: 'full-reload' })),
  }
}

/** Web servers answer "/app" with "/app/", and "/th" too. Vite's own ones need to be told. */
function folders(): Plugin {
  const slash = (server: { middlewares: Connect.Server }) => void server.middlewares.use((request, response, next) => (/^\/(app|th|learn|th\/learn|privacy|th\/privacy|code-signing|th\/code-signing)(\?|$)/.test(request.url ?? '') ? void response.writeHead(302, { location: request.url!.replace(/^\/[\w/]+/, '$&/') }).end() : next()))
  return { name: 'sponge-folders', configureServer: slash, configurePreviewServer: slash }
}

export default defineConfig(({ mode }) => ({
  // the one place for the number is package.json
  define: { 'import.meta.env.SPONGE_VERSION': JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  plugins: [react(), folders(), learn(), preview(), finish()],
  appType: 'mpa',
  base: './',
  build: {
    // the program has the editor and the wiki. Its landing page is the one on the web
    rolldownOptions: { input: [...(mode === 'desktop' ? [] : ['index.html', 'th/index.html', 'privacy/index.html', 'th/privacy/index.html', 'code-signing/index.html', 'th/code-signing/index.html']), 'app/index.html', 'learn/index.html', 'th/learn/index.html'] },
    ...(mode === 'desktop' ? { outDir: 'desktop/web' } : {}),
    target: 'es2024',
    // light-dark() stays as it is. The stand-in for older browsers knows only the colors of the whole page, and not of a dark bar on a light one
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
    license: { fileName: 'licenses.md' },
    chunkSizeWarningLimit: 700,
  },
  // Rust makes thousands of files there, more than a system lets one program watch
  server: { watch: { ignored: ['**/desktop/**', '**/.session/**'] } },
  test: { include: ['tests/**/*.test.ts'] },
}))
