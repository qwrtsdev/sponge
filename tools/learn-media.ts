/**
 * Makes the pictures and clips of the wiki from the real editor, in both languages, the pictures also in both themes. Needs ffmpeg and
 * the dev server.
 *
 *   BROWSER=/path/to/browser node tools/learn-media.ts [name ...]
 */
import { chromium, type CDPSession, type Locator, type Page } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, rmSync } from 'node:fs'
import { TH } from '../src/core/th.ts'

const SITE = process.env.SITE ?? 'http://localhost:5174', TO = 'public/learn', wanted = process.argv.slice(2)
type Say = (text: string) => string
interface Scene {
  /** The card on the start page. */
  kit: string
  size?: [number, number]
  /** Brings the editor to what the picture shows, and gives the places that get a number. */
  show: (p: Page, say: Say) => Promise<(string | Locator)[] | void>
  /** Only this part of the window. */
  only?: string
}
const ws = (p: Page, run: string): Promise<unknown> => p.evaluate(`(async () => { const ws = window.ws; ${run} })()`)
const picked = (p: Page, button: number): Promise<unknown> => p.evaluate((n) => { const w = window as any, s = w.stage, up = (e: any): any => (e && e.type !== 'button' ? up(e.parent) : e), e = s.items.map((i: any) => up(i.el)).find((e: any) => e && s.screen.builder.indexOf(e, 'form_buttons') === n); w.ws.select([e.id]) }, button)

/** Three menus are enough to see what the flow is. */
const few = (p: Page): Promise<unknown> => ws(p, `ws.changeScenes(ws.scenes.filter((s) => ['Choose a game', 'List with a text', 'Shop'].includes(s.name)).map(({ spot, ...s }) => s)); ws.setScenes(ws.scenes, 0)`)

const SHOTS: Record<string, Scene> = {
  workspace: { kit: 'Server menus', show: async (p) => { await picked(p, 1); return ['.tabs', '.side', '[data-tour=example]', '.stage', '.right'] } },
  library: { kit: 'Server menus', show: async (p) => { await p.locator('[data-tour=add]').click(); await p.waitForTimeout(500) } },
  flow: { kit: 'Server menus', show: async (p) => { await few(p); await p.locator('[data-tour=flow]').click(); await p.waitForTimeout(700) } },
  forms: { kit: 'Data-driven forms', show: async (p) => { await p.waitForTimeout(300) } },
  pixels: { kit: 'Server menus', show: async (p) => { await ws(p, `ws.open('textures/ui/icons/crown.png')`); await p.waitForTimeout(900) } },
  code: { kit: 'Server menus', show: async (p, say) => { await p.getByRole('button', { name: say('Code beside the preview'), exact: true }).click(); await p.locator('.cm-content').waitFor(); await picked(p, 0); await p.waitForTimeout(900) } },
  mistakes: { kit: 'Server menus', show: async (p) => { await ws(p, `const f = 'ui/menus.json'; ws.pack.editText(f, 'x', ws.pack.text(f).replace('"size"', '"sise"').replace('"offset"', '"ofset"'))`); await p.waitForTimeout(700); await p.locator('footer.bottom button').first().click(); await p.waitForTimeout(500) } },
  screens: { kit: 'Server menus', size: [1360, 860], show: async (p, say) => { await p.locator('[data-tour=view]').click(); await p.getByRole('menuitem', { name: say('Screen size') }).hover(); await p.waitForTimeout(400); await p.getByRole('menuitem', { name: say('All screen sizes') }).click(); await p.waitForTimeout(900) } },
  servercode: { kit: 'Server menus', show: async (p) => { await p.locator('[data-tour=code]').click(); await p.waitForTimeout(500) } },
  assistant: { kit: 'Server menus', show: async (p, say) => { await p.locator('[data-tour=menu]').click(); await p.getByRole('menuitem', { name: say('Connect with AI') }).click(); await p.waitForTimeout(900) } },
  languages: { kit: 'Server menus', show: async (p) => { await ws(p, `ws.pack.editTexts('x', [['texts/en_US.lang', 'shop.title=Item shop\\nshop.buy=Buy\\nshop.empty=Nothing here yet\\n'], ['texts/th_TH.lang', 'shop.title=ร้านค้า\\nshop.buy=ซื้อ\\n'], ['texts/languages.json', '["en_US", "th_TH"]\\n']]); ws.open('texts/en_US.lang')`); await p.waitForTimeout(700) } },
}

/** A pointer that moves smoothly, and a picture for every moment. */
class Clip {
  private at = { x: 700, y: 520 }
  readonly page: Page
  private readonly cdp: CDPSession
  private readonly encoder: ReturnType<typeof spawn>
  constructor(page: Page, cdp: CDPSession, encoder: ReturnType<typeof spawn>) { this.page = page; this.cdp = cdp; this.encoder = encoder }
  private async frame(): Promise<void> {
    await this.page.mouse.move(this.at.x, this.at.y)
    await this.page.evaluate(({ x, y }) => { const c = document.getElementById('clip-pointer')!; c.style.translate = `${x}px ${y}px`; if (!c.matches(':popover-open')) c.showPopover() }, this.at)
    const { data } = await this.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true })
    if (!this.encoder.stdin!.write(Buffer.from(data, 'base64'))) await once(this.encoder.stdin!, 'drain')
  }
  async wait(seconds: number): Promise<void> { for (let i = 0; i < seconds * 24; i++) await this.frame() }
  async to(x: number, y: number): Promise<void> {
    const from = this.at, n = Math.max(6, Math.round((0.35 + Math.hypot(x - from.x, y - from.y) / 1100) * 24))
    for (let i = 1; i <= n; i++) { const t = i / n, e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; this.at = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e }; await this.frame() }
  }
  async on(what: string | Locator): Promise<void> { const b = (await (typeof what === 'string' ? this.page.locator(what).first() : what).boundingBox())!; await this.to(b.x + b.width / 2, b.y + b.height / 2) }
  async click(what?: string | Locator): Promise<void> { if (what) await this.on(what); await this.page.mouse.down(); await this.frame(); await this.page.mouse.up(); await this.frame() }
  async drag(dx: number, dy: number): Promise<void> { await this.page.mouse.down(); await this.frame(); await this.to(this.at.x + dx, this.at.y + dy); await this.wait(0.2); await this.page.mouse.up(); await this.frame() }
  /** The middle of a button in the preview. */
  async button(n: number): Promise<{ x: number; y: number }> {
    return this.page.evaluate((n) => { const s = (window as any).stage, i = s.items.find((i: any) => { let e = i.el; while (e && e.type !== 'button') e = e.parent; return e && s.screen.builder.indexOf(e, 'form_buttons') === n }), b = i.box, r = document.querySelector('.stage')!.getBoundingClientRect(); return { x: r.x + s.pan.x + (b.x + b.w / 2) * s.zoom, y: r.y + s.pan.y + (b.y + b.h / 2) * s.zoom } }, n)
  }
}
const CLIPS: Record<string, { kit: string; play: (c: Clip, say: Say) => Promise<void> }> = {
  // two buttons become a row that keeps itself tidy
  autolayout: { kit: 'blank', play: async (c) => {
    const a = await c.button(1), b = await c.button(2)
    await c.wait(0.4); await c.to(a.x, a.y); await c.click(); await c.page.keyboard.down('Shift'); await c.to(b.x, b.y); await c.click(); await c.page.keyboard.up('Shift'); await c.wait(0.5)
    await c.page.keyboard.press('Shift+A'); await c.wait(1); const x = await c.button(1); await c.to(x.x, x.y); await c.drag(-70, 40); await c.wait(1.2)
  } },
  connect: { kit: 'Server menus', play: async (c) => {
    await few(c.page)
    await c.click('[data-tour=flow]'); await c.wait(0.7)
    const from = c.page.locator('.flow article').first().locator('.port').nth(1), to = c.page.locator('.flow article').filter({ hasText: 'Shop' }).last()
    await c.on(from); const b = (await to.boundingBox())!, a = (await from.boundingBox())!
    await c.drag(b.x + 60 - a.x, b.y + 40 - a.y); await c.wait(1.4)
  } },
  tryit: { kit: 'Server menus', play: async (c) => {
    await c.click('[data-tour=try]'); await c.wait(0.4)
    for (const n of [1, 4, 0]) { const b = await c.button(n); await c.to(b.x, b.y); await c.wait(0.35) }
    await c.click(); await c.wait(0.8); const b = await c.button(2); await c.to(b.x, b.y); await c.wait(1.2)
  } },
}

const browser = await chromium.launch({ executablePath: process.env.BROWSER })
async function open(lang: 'en' | 'th', theme: 'dark' | 'light', kit: string, [w, h]: [number, number]): Promise<[Page, Say]> {
  const say: Say = (t) => (lang === 'th' ? (TH[t] ?? t) : t), p = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: theme, deviceScaleFactor: 1 })
  await p.addInitScript((lang) => { localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, lang, language: 'js' })); localStorage.setItem('sponge:game-files', 'no') }, lang)
  await p.goto(`${SITE}/app/`)
  await (kit === 'blank' ? p.getByRole('button', { name: say('New blank pack') }).first() : p.locator('.kits').getByText(say(kit), { exact: true }).first()).click()
  await p.getByRole('button', { name: say('Create pack'), exact: true }).click()
  if (kit === 'blank') {
    await p.getByRole('button', { name: say('Menu or form…') }).click()
    await p.getByRole('dialog').getByRole('button', { name: new RegExp(`^${say('Free menu')}`) }).click()
  }
  await p.locator('.stage, .dd-form').first().waitFor()
  await p.waitForTimeout(1100)
  return [p, say]
}
mkdirSync(TO, { recursive: true })
for (const [name, s] of Object.entries(SHOTS)) if (!wanted.length || wanted.includes(name)) for (const lang of ['en', 'th'] as const) for (const theme of ['dark', 'light'] as const) {
  const [p, say] = await open(lang, theme, s.kit, s.size ?? [1280, 800]), places = (await s.show(p, say)) ?? []
  for (const [i, at] of places.entries()) {
    const b = (await (typeof at === 'string' ? p.locator(at).first() : at).boundingBox())!
    await p.evaluate(([x, y, n]) => { const d = document.createElement('div'); d.textContent = String(n); d.style.cssText = `position:fixed;z-index:99;left:${x}px;top:${y}px;width:34px;height:34px;display:grid;place-items:center;border-radius:4px;background:#f2cf4d;color:#3a2f08;font:700 20px system-ui;box-shadow:inset 0 -4px 0 #b8902c,0 0 0 3px #1d1a16`; document.body.append(d) }, [Math.round(Math.min(b.x + b.width - 44, b.x + Math.min(b.width / 2, 150))), Math.round(at === '[data-tour=example]' ? b.y + b.height + 8 : b.y + Math.min(b.height / 2 - 17, 90)), i + 1] as const)
  }
  const file = `${TO}/${name}-${lang}-${theme}`
  await (s.only ? p.locator(s.only).screenshot({ path: `${file}.png` }) : p.screenshot({ path: `${file}.png` }))
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${file}.png`, '-quality', '82', '-compression_level', '6', `${file}.webp`])
  rmSync(`${file}.png`)
  await p.close()
  console.log(`${file}.webp`)
}
for (const [name, c] of Object.entries(CLIPS)) if (!wanted.length || wanted.includes(name)) for (const lang of ['en', 'th'] as const) {
  const [p, say] = await open(lang, 'dark', c.kit, [1120, 700]), file = `${TO}/${name}-${lang}.mp4`
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 'clip-pointer'; d.popover = 'manual'; d.innerHTML = '<svg width="26" height="30" viewBox="0 0 13 15" shape-rendering="crispEdges"><path d="M0 0v13h1v-1h1v-1h1v-1h1v2h1v2h2v-2h-1v-2h-1v-1h4v-1h-1V8h-1V7h-1V6h-1V5h-1V4H5V3H4V2H3V1H2V0z" fill="#111"/><path d="M1 2v9h1v-1h1V9h2V8h2V7H6V6H5V5H4V4H3V3H2V2z" fill="#fff"/></svg>'; d.style.cssText = 'position:fixed;inset:0 auto auto 0;margin:0;padding:0;border:0;background:none;pointer-events:none;overflow:visible'; document.body.append(d) })
  const encoder = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', '24', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', file], { stdio: ['pipe', 'inherit', 'inherit'] })
  await c.play(new Clip(p, await p.context().newCDPSession(p), encoder), say)
  encoder.stdin!.end()
  await once(encoder, 'close')
  // the first moment stands there until the clip runs
  // the program for Linux can only play this one
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-an', '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', file.replace('.mp4', '.webm')])
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-frames:v', '1', '-quality', '78', file.replace('.mp4', '.webp')])
  await p.close()
  console.log(file)
}
await browser.close()
