import { createHash } from 'node:crypto'
import { appendFileSync, copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Connect, Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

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

/** Adds the policy and a service worker that knows every file of the build, so that the editor opens without a network. */
function finish(): Plugin {
  let out = ''
  return {
    name: 'sponge-finish',
    apply: 'build',
    configResolved: (c) => void (out = join(c.root, c.build.outDir)),
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
    closeBundle() {
      for (const f of ['LICENSE', 'NOTICE.md']) copyFileSync(f, join(out, f))
      // Vite lists the libraries, fonts are missing there
      const fonts = 'node_modules/@fontsource-variable'
      for (const f of readdirSync(fonts)) appendFileSync(join(out, 'licenses.md'), `\n## ${f} (OFL-1.1)\n\n${readFileSync(join(fonts, f, 'LICENSE'), 'utf8')}`)
      const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !['sw.js', '_headers'].includes(f.name)).map((f) => join(f.parentPath, f.name)).filter((f) => ![join(out, 'index.html'), join(out, 'th', 'index.html')].includes(f) && !f.startsWith(join(out, 'landing')) && !/assets.world-/.test(f)).sort(), hash = createHash('sha256')
      for (const f of files) hash.update(f.slice(out.length)).update(readFileSync(f))
      // without the name of the page: some hosts answer "app/index.html" with a redirect, which cannot open a page without a network
      const list = files.map((f) => `.${f.slice(out.length).replaceAll('\\', '/')}`.replace(/index\.html$/, ''))
      writeFileSync(join(out, 'sw.js'), `const NAME = 'sponge-app-${hash.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(list)}\n${readFileSync('src/sw.js', 'utf8')}`)
    },
  }
}

/** Web servers answer "/app" with "/app/", and "/th" too. Vite's own ones need to be told. */
function folders(): Plugin {
  const slash = (server: { middlewares: Connect.Server }) => void server.middlewares.use((request, response, next) => (/^\/(app|th)(\?|$)/.test(request.url ?? '') ? void response.writeHead(302, { location: request.url!.replace(/^\/\w+/, '$&/') }).end() : next()))
  return { name: 'sponge-folders', configureServer: slash, configurePreviewServer: slash }
}

export default defineConfig({
  // the one place for the number is package.json
  define: { 'import.meta.env.SPONGE_VERSION': JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  plugins: [react(), folders(), finish()],
  appType: 'mpa',
  base: './',
  build: {
    rolldownOptions: { input: ['index.html', 'th/index.html', 'app/index.html'] },
    target: 'es2024',
    license: { fileName: 'licenses.md' },
    chunkSizeWarningLimit: 700,
  },
  test: { include: ['tests/**/*.test.ts'] },
})
