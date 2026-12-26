import { mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createBridge } from '../bridge/bridge.ts'
import { unzip } from '../src/core/pack/zip.ts'

let base: string, folder: string, server: Server, port: number
const TOKEN = 'secret'

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), 'sponge-'))
  folder = join(base, 'pack')
  await mkdir(join(folder, 'ui'), { recursive: true })
  await writeFile(join(folder, 'manifest.json'), '{}')
  await writeFile(join(base, 'private.txt'), 'private')
  await symlink(join(base, 'private.txt'), join(folder, 'link.txt'))
  await symlink(base, join(folder, 'out'))
  ;({ server } = await createBridge({ folder, token: TOKEN, deploy: 'echo done; exit 3', origins: ['http://localhost:5173'] }))
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  port = (server.address() as AddressInfo).port
})
afterAll(async () => {
  server.closeAllConnections()
  server.close()
  await rm(base, { recursive: true })
})

const call = (method: string, path: string, headers: Record<string, string> = {}, body?: string) =>
  new Promise<{ status: number; headers: Record<string, unknown>; body: Buffer }>((done, fail) => {
    const r = request({ port, host: '127.0.0.1', method, path, headers: { authorization: `Bearer ${TOKEN}`, ...headers } }, (res) => {
      const parts: Buffer[] = []
      res.on('data', (d: Buffer) => parts.push(d))
      res.on('end', () => done({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(parts) }))
    })
    r.on('error', fail)
    r.end(body)
  })

it('reads, writes and deletes in the folder', async () => {
  expect((await call('PUT', '/bridge/file?path=ui/new/a.json', {}, '{"a":1}')).status).toBe(200)
  expect(await readFile(join(folder, 'ui/new/a.json'), 'utf8')).toBe('{"a":1}')
  expect(await readdir(join(folder, 'ui/new'))).toEqual(['a.json'])
  const files = await unzip(new Uint8Array((await call('GET', '/bridge/pack')).body))
  expect([...files.keys()].sort()).toEqual(['manifest.json', 'ui/new/a.json'])
  expect((await call('DELETE', '/bridge/file?path=ui/new/a.json')).status).toBe(200)
  // the page only believes this one, and not a bridge that does not answer
  expect((await call('GET', '/bridge/file?path=ui/new/a.json')).status).toBe(404)
  expect((await call('GET', '/bridge/file?path=ui/new')).status).toBe(404)
})
it('needs the secret', async () => {
  for (const authorization of ['', 'Bearer wrong!', 'Bearer secre']) expect((await call('GET', '/bridge/info', { authorization })).status).toBe(401)
})
it('stays inside the folder', async () => {
  for (const path of ['../private.txt', '%2e%2e/private.txt', '/etc/passwd', 'link.txt', 'out/private.txt']) {
    const r = await call('GET', `/bridge/file?path=${path}`)
    expect([path, r.status]).toEqual([path, 400])
    expect(r.body.toString()).not.toContain('private\n')
    expect((await call('PUT', `/bridge/file?path=${path}`, {}, 'x')).status).toBe(400)
  }
  expect(await readFile(join(base, 'private.txt'), 'utf8')).toBe('private')
})
it('refuses other websites', async () => {
  expect((await call('GET', '/bridge/info', { origin: 'https://evil.example' })).status).toBe(403)
  expect((await call('GET', '/bridge/info', { host: 'evil.example' })).status).toBe(421)
  const ok = await call('GET', '/bridge/info', { origin: 'http://localhost:5173' })
  expect([ok.status, ok.headers['access-control-allow-origin']]).toEqual([200, 'http://localhost:5173'])
})
it('runs the one command and tells how it ended', async () => {
  const r = await call('POST', '/bridge/deploy', {}, 'rm -rf something')
  expect(r.body.toString()).toBe('done\n\n[exit 3]\n')
})
it('tells about files that other programs change', async () => {
  await writeFile(join(folder, 'ui/watched.json'), 'old')
  const seen = await new Promise<string>((done, fail) => {
    let text = ''
    const r = request({ port, host: '127.0.0.1', path: '/bridge/changes', headers: { authorization: `Bearer ${TOKEN}` } }, (res) => {
      res.on('data', (d: Buffer) => {
        text += d.toString()
        if (text.includes('ui/watched.json') && text.includes('new/b.json')) done(text), r.destroy()
      })
      // after our own save, which swaps the file, and in a folder that is new
      setTimeout(async () => {
        await call('PUT', '/bridge/file?path=ui/watched.json', {}, '{}')
        await new Promise((r) => setTimeout(r, 200))
        text = ''
        await writeFile(join(folder, 'ui/watched.json'), '{"a":1}')
        await mkdir(join(folder, 'new'))
        await new Promise((r) => setTimeout(r, 150))
        await writeFile(join(folder, 'new/b.json'), '{}')
      }, 100)
    })
    r.on('error', (e) => text.includes('watched') || fail(e))
    r.end()
    setTimeout(() => done(`nothing, only ${JSON.stringify(text)}`), 2_000)
  })
  expect(seen).toContain('ui/watched.json\n')
})
