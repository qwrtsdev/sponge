import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** What the finished page may do. A pack from a stranger must never be able to load a script or send something away. */
const POLICY = [
  "default-src 'self'",
  "connect-src 'self' https://raw.githubusercontent.com http://127.0.0.1:*",
  "img-src 'self' data: blob:",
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
      const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js').map((f) => join(f.parentPath, f.name)).sort(), hash = createHash('sha256')
      for (const f of files) hash.update(f.slice(out.length)).update(readFileSync(f))
      const list = files.map((f) => `.${f.slice(out.length).replaceAll('\\', '/')}`)
      writeFileSync(join(out, 'sw.js'), `const NAME = 'sponge-app-${hash.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(list)}\n${readFileSync('src/sw.js', 'utf8')}`)
    },
  }
}

export default defineConfig({
  plugins: [react(), finish()],
  base: './',
  build: { target: 'es2024', chunkSizeWarningLimit: 700 },
  test: { include: ['tests/**/*.test.ts'] },
})
