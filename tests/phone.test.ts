import { connect, type AddressInfo } from 'node:net'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createBridge } from '../bridge/bridge.ts'
import { createPhone, type Phone } from '../bridge/phone.ts'

const open: (() => unknown)[] = []
afterEach(async () => {
  for (const f of open.splice(0)) await f()
})
async function start(): Promise<Phone & { at: string; port: number }> {
  const p = createPhone(150)
  await new Promise<void>((ok) => p.server.listen(0, '127.0.0.1', ok))
  open.push(() => (p.server.closeAllConnections(), p.server.close()))
  const { port } = p.server.address() as AddressInfo
  return { ...p, port, at: `http://127.0.0.1:${port}/${p.code}` }
}
const status = async (url: string, o?: RequestInit) => (await fetch(url, o)).status

describe('the live view for phones', () => {
  it('sends the newest picture, waits for the next one and knows the screen', async () => {
    const p = await start()
    expect((await fetch(p.at)).headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(await status(`${p.at}/picture?after=0&w=2400&h=1080`)).toBe(204) // nothing yet
    expect(p.screen()).toMatchObject({ w: 2400, h: 1080, watching: true })
    const next = fetch(`${p.at}/picture?after=0&w=2400&h=1080`)
    await new Promise((ok) => setTimeout(ok, 40))
    p.show(Buffer.from('one'))
    const r = await next
    expect([r.status, r.headers.get('x-number'), await r.text()]).toEqual([200, '1', 'one'])
    expect(await status(`${p.at}/picture?after=1&w=1&h=1`)).toBe(204)
    expect(await (await fetch(`${p.at}/picture?after=0&w=1&h=1`)).text()).toBe('one')
  })
  it('has nothing else to give', async () => {
    const p = await start(), base = `http://127.0.0.1:${p.port}`
    for (const path of ['/', '/bridge/info', '/bridge/pack', `/${p.code}/../bridge/pack`, `/${p.code}/manifest.json`, `/${p.code}x`, `/${'a'.repeat(8)}/picture`, '/%2e%2e/%2e%2e/etc/passwd']) expect(await status(base + path)).toBe(404)
    for (const method of ['PUT', 'POST', 'DELETE']) expect(await status(p.at, { method })).toBe(405)
  })
  it('closes after many wrong codes, and survives nonsense', async () => {
    const p = await start()
    for (const line of ['GET // HTTP/1.1', 'GET http://[ HTTP/1.1', 'GET \x00 HTTP/1.1', 'hello']) await new Promise<void>((ok) => {
      const s = connect(p.port, '127.0.0.1', () => s.end(`${line}\r\nhost: x\r\nconnection: close\r\n\r\n`))
      s.on('close', () => ok()).on('error', () => ok()).resume()
    })
    expect(await status(p.at)).toBe(200)
    for (let i = 0; i < 45; i++) await status(`http://127.0.0.1:${p.port}/wrong${i}`)
    expect(await status(p.at)).toBe(429)
  })
  it('gets its pictures only through the bridge, with its secret', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'sponge-')), p = await start()
    await writeFile(join(folder, 'manifest.json'), '{}')
    const { server } = await createBridge({ folder, token: 't', phone: { show: p.show, screen: p.screen, addresses: [p.at] } })
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
    open.push(() => (server.closeAllConnections(), server.close()), () => rm(folder, { recursive: true }))
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/bridge`, headers = { authorization: 'Bearer t' }
    expect((await (await fetch(`${base}/info`, { headers })).json()).phone).toEqual([p.at])
    expect(await status(`${base}/view`, { method: 'PUT', body: 'x' })).toBe(401)
    expect(await (await fetch(`${base}/view`, { method: 'PUT', body: 'new', headers })).json()).toMatchObject({ watching: false })
    expect(await (await fetch(`${p.at}/picture?after=0`)).text()).toBe('new')
  })
})
