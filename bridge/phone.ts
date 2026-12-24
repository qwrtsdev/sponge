import { randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer, type Server, type ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'

/** Letters and numbers that nobody mixes up when typing them on a phone. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', MOST_WRONG = 40
const WAIT = 25_000

export interface Phone {
  server: Server
  code: string
  /** Shows a new picture. */
  show: (png: Buffer) => void
  /** The screen of the phone in pixels, and whether one is watching right now. */
  screen: () => { w: number; h: number; watching: boolean }
}

/**
 * The live view for other devices in the same network. It only knows how to send the last picture of the menu: there is no way from
 * here to the files, to the command, or to the rest of the bridge. The address holds a code, and too many wrong ones close the door.
 */
export function createPhone(wait = WAIT): Phone {
  const code = [...randomBytes(8)].map((b) => LETTERS[b % LETTERS.length]).join('')
  let picture: Buffer | null = null, n = 0, wrong = 0, w = 0, h = 0, seen = 0
  const waiting = new Set<() => void>()
  const send = (response: ServerResponse): void => void response.writeHead(200, { 'content-type': 'image/png', 'x-number': String(n), 'cache-control': 'no-store' }).end(picture)
  const server = createServer((request, response) => {
    response.setHeader('x-content-type-options', 'nosniff')
    response.setHeader('referrer-policy', 'no-referrer')
    if (request.method !== 'GET') return void response.writeHead(405).end()
    if (wrong >= MOST_WRONG) return void response.writeHead(429).end('Too many wrong addresses. Start the bridge again.')
    if (!URL.canParse(request.url ?? '/', 'http://phone')) return void response.writeHead(400).end()
    const url = new URL(request.url ?? '/', 'http://phone'), [, given = '', what = ''] = url.pathname.split('/')
    if (what === '' && given === 'favicon.ico') return void response.writeHead(404).end()
    if (given.length !== code.length || !timingSafeEqual(Buffer.from(given.padEnd(code.length).slice(0, code.length)), Buffer.from(code)) || !['', 'picture'].includes(what)) {
      wrong++
      return void response.writeHead(404).end()
    }
    if (what === '') {
      const nonce = randomBytes(12).toString('base64url')
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': `default-src 'none'; img-src blob:; connect-src 'self'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'` })
      return void response.end(PAGE.replaceAll('NONCE', nonce).replace('CODE', code))
    }
    const size = (k: string) => Math.max(0, Math.min(8192, Math.round(Number(url.searchParams.get(k)) || 0)))
    ;[w, h] = [size('w'), size('h')]
    seen = Date.now()
    if (picture && Number(url.searchParams.get('after')) !== n) return send(response)
    // answers as soon as there is something new
    const done = (): void => {
      waiting.delete(done)
      clearTimeout(timer)
      seen = Date.now()
      if (!response.writableEnded) picture && Number(url.searchParams.get('after')) !== n ? send(response) : void response.writeHead(204).end()
    }
    const timer = setTimeout(done, wait)
    waiting.add(done)
    request.on('close', () => (waiting.delete(done), clearTimeout(timer)))
  })
  return {
    server, code,
    show: (png) => {
      picture = png
      n++
      for (const f of [...waiting]) f()
    },
    screen: () => ({ w, h, watching: waiting.size > 0 || Date.now() - seen < 3_000 }),
  }
}

/** Where other devices find this computer. */
export const addresses = (port: number, code: string): string[] => Object.values(networkInterfaces()).flatMap((all) => all ?? []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => `http://${a.address}:${port}/${code}`)

const PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Sponge</title>
<style nonce="NONCE">html,body{margin:0;height:100%;background:#17150f;color:#e8e3d3;font:17px/1.5 system-ui,sans-serif}body{display:grid;place-items:center;text-align:center}img{display:block;width:100vw;height:100dvh;object-fit:contain;image-rendering:pixelated}p{padding:24px;max-width:22em}[hidden]{display:none}</style>
<img hidden alt=""><p></p>
<script nonce="NONCE">
const th = navigator.language.startsWith('th'), img = document.querySelector('img'), p = document.querySelector('p')
const say = (en, thai) => { p.hidden = !en; p.textContent = th ? thai : en; img.hidden = !!en }
say('Waiting for the editor. Turn the phone sideways, as in the game.', 'กำลังรอตัวแก้ไข หมุนมือถือเป็นแนวนอนเหมือนในเกม')
let n = 0
const go = async () => {
  for (;;) {
    try {
      const k = devicePixelRatio, a = Math.round(innerWidth * k), b = Math.round(innerHeight * k), r = await fetch('/CODE/picture?after=' + n + '&w=' + Math.max(a, b) + '&h=' + Math.min(a, b))
      if (r.status === 200) {
        n = Number(r.headers.get('x-number'))
        const old = img.src
        img.src = URL.createObjectURL(await r.blob())
        await img.decode().catch(() => {})
        if (old) URL.revokeObjectURL(old)
        say('')
      } else if (r.status !== 204) throw 0
    } catch {
      say('The bridge does not answer. Is it still running?', 'บริดจ์ไม่ตอบ ยังทำงานอยู่ไหม')
      n = 0
      await new Promise((ok) => setTimeout(ok, 3000))
    }
  }
}
go()
</script></html>`
