#!/usr/bin/env node
/**
 * Connects the editor to a folder on this computer, for browsers without folder access and for deploying to a server.
 *
 *   npm run bridge -- ../mineclaude/pack --deploy "./dev deploy pack" --in ../mineclaude
 *
 * With --phone, a second and much smaller server shows a picture of the menu to other devices in the same network, see phone.ts.
 *
 * Only this computer can reach it, and only with the secret in the printed address. The page can read and write inside the one
 * folder, and start the one command given here. It can never choose the command.
 */
import { spawn } from 'node:child_process'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, readdirSync, statSync, watch, type FSWatcher } from 'node:fs'
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { zipSync, type Zippable } from 'fflate'
import { checkPath } from '../src/core/pack/pack.ts'
import { addresses, createPhone, type Phone } from './phone.ts'

const MOST_BODY = 64 * 1024 * 1024
const SKIP = new Set(['node_modules', '.git', '.DS_Store', 'Thumbs.db'])
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' }

export interface Options {
  folder: string
  /** A shell command, or none. */
  deploy?: string | undefined
  /** Where the command runs. */
  deployIn?: string | undefined
  /** The built editor. */
  site?: string | undefined
  token?: string | undefined
  /** The live view for other devices, and where they find it. */
  phone?: { show: Phone['show']; screen: Phone['screen']; addresses: string[] } | undefined
  /** Further addresses of the editor that may connect, such as Vite's. */
  origins?: string[]
}

export async function createBridge(o: Options): Promise<{ server: Server; token: string }> {
  const root = await realpath(o.folder)
  const token = o.token ?? randomBytes(24).toString('base64url')
  let deploying = false

  /** The real place of a file in the folder. Refuses links that lead out of it. */
  const place = async (path: string | null): Promise<string> => {
    const full = join(root, checkPath(path ?? ''))
    for (let at = full; at !== root; at = dirname(at)) {
      const real = await realpath(at).catch(() => null)
      if (real === null) continue
      if (real !== root && !real.startsWith(root + sep)) throw new Error('This file is a link to a place outside the folder')
      break
    }
    return full
  }

  const list = async (folder: string, prefix = ''): Promise<string[]> => {
    const out: string[] = []
    for (const e of await readdir(folder, { withFileTypes: true })) {
      if (SKIP.has(e.name) || e.name.endsWith('.sponge-tmp')) continue
      if (e.isDirectory()) out.push(...(await list(join(folder, e.name), `${prefix}${e.name}/`)))
      else if (e.isFile()) out.push(prefix + e.name)
    }
    return out
  }

  const api = async (request: IncomingMessage, response: ServerResponse, url: URL): Promise<void> => {
    const json = (value: unknown) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value))
    const what = `${request.method} ${url.pathname}`
    if (what === 'GET /bridge/info') {
      const site = basename(root) === 'pack' ? basename(dirname(root)) : basename(root)
      return void json({ name: site, folder: root, deploy: o.deploy ?? null, phone: o.phone?.addresses ?? null })
    }
    if (url.pathname === '/bridge/view') {
      if (!o.phone) throw new Error('The bridge was started without --phone')
      if (request.method === 'PUT') o.phone.show(await readBody(request))
      return void json(o.phone.screen())
    }
    if (what === 'GET /bridge/pack') {
      const all: Zippable = {}
      for (const path of await list(root)) all[path] = [await readFile(join(root, path)), { level: 0 }]
      return void response.writeHead(200, { 'content-type': 'application/zip' }).end(Object.keys(all).length ? zipSync(all) : undefined)
    }
    if (what === 'GET /bridge/file') {
      const bytes = await readFile(await place(url.searchParams.get('path')))
      return void response.writeHead(200, { 'content-type': 'application/octet-stream' }).end(bytes)
    }
    if (what === 'PUT /bridge/file') {
      const to = await place(url.searchParams.get('path')), body = await readBody(request)
      await mkdir(dirname(to), { recursive: true })
      // first beside it, then in one move: a crash in between never leaves half a file
      const beside = `${to}.${randomBytes(4).toString('hex')}.sponge-tmp`
      await writeFile(beside, body)
      await rename(beside, to)
      return void json({ saved: true })
    }
    if (what === 'DELETE /bridge/file') {
      const at = await place(url.searchParams.get('path'))
      if (!(await lstat(at)).isFile()) throw new Error('Only files can be deleted')
      await rm(at)
      return void json({ deleted: true })
    }
    if (what === 'GET /bridge/changes') {
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' })
      response.write('\n')
      const stop = watchTree(root, (path) => response.write(path + '\n'))
      const alive = setInterval(() => response.write('\n'), 20_000)
      request.on('close', () => {
        stop()
        clearInterval(alive)
      })
      return
    }
    if (what === 'POST /bridge/deploy') {
      if (!o.deploy) throw new Error('The bridge was started without --deploy')
      if (deploying) throw new Error('A deploy is running already')
      deploying = true
      response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
      const child = spawn(o.deploy, { shell: true, cwd: o.deployIn ?? root, stdio: ['ignore', 'pipe', 'pipe'] })
      child.stdout.pipe(response, { end: false })
      child.stderr.pipe(response, { end: false })
      const end = (line: string) => {
        deploying = false
        response.end(line)
      }
      child.on('error', (e) => end(`\n${e.message}\n[exit 1]\n`))
      child.on('close', (code) => end(`\n[exit ${code ?? 1}]\n`))
      return
    }
    response.writeHead(404).end()
  }

  const page = async (response: ServerResponse, path: string): Promise<void> => {
    const site = o.site && resolve(o.site)
    if (!site || !existsSync(join(site, 'index.html'))) {
      response.writeHead(503, { 'content-type': 'text/plain' }).end('Run "npm run build" first.')
      return
    }
    if (path === '/app') return void response.writeHead(302, { location: '/app/' }).end()
    const wanted = resolve(site, '.' + decodeURIComponent(path.endsWith('/') ? `${path}index.html` : path))
    if (!wanted.startsWith(site + sep) || !existsSync(wanted)) return void response.writeHead(404).end()
    const bytes = await readFile(wanted)
    response.writeHead(200, { 'content-type': TYPES[extname(wanted)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff' }).end(bytes)
  }

  const server = createServer((request, response) => {
    void (async () => {
      const port = request.socket.localPort, here = [`127.0.0.1:${port}`, `localhost:${port}`]
      // Another website could point its own name at this computer. Its name in "Host" gives it away.
      if (!here.includes(request.headers.host ?? '')) return void response.writeHead(421).end()
      const url = new URL(request.url ?? '/', `http://${here[0]}`)
      if (!url.pathname.startsWith('/bridge/')) return request.method === 'GET' ? await page(response, url.pathname) : void response.writeHead(405).end()
      const origin = request.headers.origin
      if (origin && !here.some((h) => origin === `http://${h}`)) {
        if (!o.origins?.includes(origin)) return void response.writeHead(403).end()
        response.setHeader('access-control-allow-origin', origin)
        response.setHeader('access-control-allow-headers', 'authorization')
        response.setHeader('access-control-allow-methods', 'GET, PUT, DELETE, POST')
        response.setHeader('access-control-allow-private-network', 'true')
      }
      if (request.method === 'OPTIONS') return void response.writeHead(204).end()
      const given = Buffer.from(request.headers.authorization?.replace(/^Bearer /, '') ?? ''), wanted = Buffer.from(token)
      if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return void response.writeHead(401).end()
      await api(request, response, url)
    })().catch((e: unknown) => {
      if (!response.headersSent) response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' })
      response.end(e instanceof Error ? e.message.replaceAll(root, '') : 'Something went wrong')
    })
  })
  return { server, token }
}

/**
 * Tells about every changed file below a folder. Watches folders, not files: Node's own recursive watching loses a file as soon as it
 * is replaced by another one, which is how most programs save, this one included.
 */
function watchTree(root: string, onChange: (path: string) => void): () => void {
  const watchers = new Map<string, FSWatcher>(), tell = (full: string) => onChange(relative(root, full).split(sep).join('/'))
  const add = (folder: string): void => {
    if (watchers.has(folder)) return
    try {
      const w = watch(folder, (_, name) => {
        if (!name || SKIP.has(name) || name.endsWith('.sponge-tmp')) return
        const full = join(folder, name)
        if (!statSync(full, { throwIfNoEntry: false })?.isDirectory()) return tell(full)
        add(full)
        // files may have arrived before we looked
        for (const e of readdirSync(full, { withFileTypes: true })) if (e.isFile()) tell(join(full, e.name))
      })
      watchers.set(folder, w)
      w.on('error', () => (w.close(), watchers.delete(folder)))
      for (const e of readdirSync(folder, { withFileTypes: true })) if (e.isDirectory() && !SKIP.has(e.name)) add(join(folder, e.name))
    } catch {
      // the folder is gone again
    }
  }
  add(root)
  return () => watchers.forEach((w) => w.close())
}

function readBody(request: IncomingMessage): Promise<Buffer> {
  return new Promise((done, fail) => {
    const parts: Buffer[] = []
    let size = 0
    request.on('data', (part: Buffer) => {
      size += part.length
      if (size > MOST_BODY) {
        fail(new Error('The file is bigger than 64 MB'))
        request.destroy()
      } else parts.push(part)
    })
    request.on('end', () => done(Buffer.concat(parts)))
    request.on('error', fail)
  })
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { deploy: { type: 'string' }, in: { type: 'string' }, port: { type: 'string', default: '7331' }, dev: { type: 'boolean', default: false }, phone: { type: 'boolean', default: false } },
  })
  const folder = positionals[0]
  if (!folder || !existsSync(folder)) {
    console.error('Usage: npm run bridge -- <pack folder> [--deploy "<command>"] [--in <folder for the command>] [--port 7331] [--phone] [--dev]')
    process.exit(1)
  }
  const site = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
  const phone = values.phone ? createPhone() : null, phonePort = Number(values.port) + 1, seen = phone ? addresses(phonePort, phone.code) : []
  const { server, token } = await createBridge({ phone: phone ? { ...phone, addresses: seen } : undefined, folder, deploy: values.deploy, deployIn: values.in, site, origins: ['http://localhost:5173', 'http://127.0.0.1:5173'] })
  server.on('error', (e) => {
    console.error(e.message)
    process.exit(1)
  })
  // only this one can be reached from other devices
  phone?.server.on('error', (e) => console.error(`No live view: ${e.message}`)).listen(phonePort, '0.0.0.0', () => console.log(`Live view for devices in your network, pictures only:\n\n${seen.map((a) => `  ${a}`).join('\n') || '  This computer is in no network'}\n`))
  server.listen(Number(values.port), '127.0.0.1', () => {
    const at = values.dev ? `http://localhost:5173/app/#bridge=${values.port}.${token}` : `http://127.0.0.1:${values.port}/app/#bridge=${values.port}.${token}`
    console.log(`Folder:  ${resolve(folder)}\nDeploy:  ${values.deploy ?? 'off'}\n\nOpen this address. It holds a secret, so do not share it:\n\n  ${at}\n`)
  })
}
