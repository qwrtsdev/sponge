/**
 * Makes the videos of the landing page: plays the real editor frame by frame and adds a smooth pointer, a camera that goes where the
 * action is, and a landscape behind the window. Needs ffmpeg and the dev server.
 *
 *   BROWSER=/path/to/browser node tools/video.ts [menus|textures] [en|th]
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { chromium, type CDPSession, type Page } from '@playwright/test'
import { TH } from '../src/i18n/th.ts'

const SITE = process.env.SITE ?? 'http://localhost:5174', RATE = 30
/** The recorded window and the finished picture, in pixels. */
const W = 1280, H = 800, OUT = { w: 1440, h: 900, window: 1328 }
type Spot = { x: number; y: number }
const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

class Film {
  private at: Spot = { x: W * 0.62, y: H * 0.72 }
  private down = 0
  /** Middle and size of what the camera shows, with their speeds. */
  private camera = { x: W / 2, y: H / 2, z: 1, vx: 0, vy: 0, vz: 0 }
  private aim = { x: W / 2, y: H / 2, z: 1 }
  frames = 0

  readonly page: Page
  private cdp: CDPSession
  private studio: Page
  private encoder: ChildProcess
  constructor(page: Page, cdp: CDPSession, studio: Page, encoder: ChildProcess) {
    this.page = page
    this.cdp = cdp
    this.studio = studio
    this.encoder = encoder
  }

  private async frame(): Promise<void> {
    await this.page.mouse.move(this.at.x, this.at.y)
    const { data } = await this.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92, optimizeForSpeed: true })
    // a spring without overshoot, so that a new target bends the movement instead of starting it again
    const c = this.camera, w = 5.2, dt = 1 / RATE
    for (const [k, v] of [['x', 'vx'], ['y', 'vy'], ['z', 'vz']] as const) {
      c[v] += (w * w * (this.aim[k] - c[k]) - 2 * w * c[v]) * dt
      c[k] += c[v] * dt
    }
    const jpeg = await this.studio.evaluate(([data, state]) => (window as unknown as { compose: (d: string, s: typeof state) => Promise<string> }).compose(data, state), [data, { x: c.x, y: c.y, z: c.z, px: this.at.x, py: this.at.y, down: this.down }] as const)
    if (!this.encoder.stdin!.write(Buffer.from(jpeg, 'base64'))) await once(this.encoder.stdin!, 'drain')
    this.frames++
  }
  async wait(seconds: number): Promise<void> {
    for (let i = 0; i < Math.round(seconds * RATE); i++) await this.frame()
  }
  /** Looks at a place, {@link z} times bigger. Without a place: at everything. */
  look(at?: Spot, z = 1): void {
    this.aim = { ...(at ?? { x: W / 2, y: H / 2 }), z }
  }
  /** Moves the pointer on a slight curve, longer ways a little faster. */
  async move(to: Spot, seconds = 0.35 + Math.hypot(to.x - this.at.x, to.y - this.at.y) / 1500): Promise<void> {
    const from = this.at, n = Math.max(2, Math.round(seconds * RATE)), bend = Math.min(26, Math.hypot(to.x - from.x, to.y - from.y) * 0.06)
    for (let i = 1; i <= n; i++) {
      const t = ease(i / n), side = Math.sin(t * Math.PI) * bend
      this.at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - side }
      await this.frame()
    }
  }
  async press(clickCount = 1): Promise<void> {
    this.down = 1
    await this.page.mouse.move(this.at.x, this.at.y)
    await this.page.mouse.down({ clickCount })
    await this.frame()
    await this.frame()
  }
  async release(clickCount = 1): Promise<void> {
    await this.page.mouse.up({ clickCount })
    this.down = 0
    await this.frame()
  }
  async click(at: Spot): Promise<void> {
    await this.move(at)
    await this.press()
    await this.release()
  }
  async middle(of: string | ReturnType<Page['locator']>): Promise<Spot> {
    const b = (await (typeof of === 'string' ? this.page.locator(of).first() : of).boundingBox())!
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
}

/** Runs in the second page: puts window, landscape and pointer together. */
const STUDIO = async ({ w, h, inner, W, H }: { w: number; h: number; inner: number; W: number; H: number }): Promise<void> => {
  const { drawWorld } = (await import(/* @vite-ignore */ '/src/editor/ui/background.ts' as string)) as { drawWorld: (w: number, h: number) => OffscreenCanvas }
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, world = drawWorld(w / 4, h / 4), s = inner / W, left = (w - inner) / 2, top = (h - H * s) / 2
  canvas.width = w
  canvas.height = h
  // the pointer, in blocks like everything here
  const ARROW = ['kk........', 'kwk.......', 'kwwk......', 'kwwwk.....', 'kwwwwk....', 'kwwwwwk...', 'kwwwwwwk..', 'kwwwwwwwk.', 'kwwwwwwwwk', 'kwwwwwkkkk', 'kwwkwwk...', 'kwk.kwwk..', 'kk..kwwk..', '.....kwwk.', '.....kkk..']
  Object.assign(window, { compose: async (data: string, c: { x: number; y: number; z: number; px: number; py: number; down: number }) => {
    const shot = new Image()
    shot.src = `data:image/jpeg;base64,${data}`
    await shot.decode()
    // never shows more than the edge of the landscape
    const keep = (v: number, size: number, edge: number) => { const lo = size / 2 / c.z - edge, hi = size + edge - size / 2 / c.z; return Math.max(lo, Math.min(hi, v)) }
    const cx = keep(left + c.x * s, w, 0), cy = keep(top + c.y * s, h, 0)
    pen.resetTransform()
    pen.translate(w / 2, h / 2)
    pen.scale(c.z, c.z)
    pen.translate(-cx, -cy)
    pen.imageSmoothingEnabled = false
    pen.drawImage(world, 0, 0, w, h)
    pen.imageSmoothingEnabled = true
    pen.imageSmoothingQuality = 'high'
    pen.save()
    pen.beginPath()
    pen.roundRect(left, top, inner, H * s, 8)
    for (const [y, blur, a] of [[1, 2, 0.3], [6, 14, 0.28], [18, 44, 0.3]] as const) {
      pen.shadowColor = `rgb(0 0 0 / ${a})`
      pen.shadowBlur = blur * c.z
      pen.shadowOffsetY = y * c.z
      pen.fill()
    }
    pen.shadowColor = 'transparent'
    pen.clip()
    pen.drawImage(shot, left, top, inner, H * s)
    pen.restore()
    const size = (c.down ? 1.75 : 2) * s, ax = left + c.px * s, ay = top + c.py * s
    ARROW.forEach((row, y) => [...row].forEach((k, x) => {
      if (k === '.') return
      pen.fillStyle = k === 'k' ? '#17150f' : '#fff'
      pen.fillRect(ax + x * size, ay + y * size, size + 0.4, size + 0.4)
    }))
    return canvas.toDataURL('image/jpeg', 0.95).split(',')[1]!
  } })
}

const FILMS: Record<string, (f: Film, say: (s: string) => string) => Promise<void>> = {
  /** Drag a title, watch its line change, then use the menu like a player. */
  async menus(f, say) {
    const p = f.page, button = (name: string) => p.getByRole('button', { name: say(name), exact: true })
    await button('Files').click()
    await button('Code beside the preview').click()
    await p.locator('.cm-content').waitFor()
    await p.waitForTimeout(400)
    const b = (await p.locator('.stage').boundingBox())!, fit = Math.min((b.width - 28) / 480, (b.height - 28) / 270), z = fit > 1 ? Math.floor(fit * 4) / 4 : fit
    const gui = (x: number, y: number): Spot => ({ x: b.x + (b.width - 480 * z) / 2 + x * z, y: b.y + (b.height - 270 * z) / 2 + y * z })
    // the code jumps to the title by itself as soon as it is clicked

    await f.wait(0.7)
    f.look({ x: 470, y: 420 }, 1.5)
    await f.click(gui(124, 54))
    await f.wait(0.5)
    await f.press()
    await f.move(gui(240, 54), 1.1)
    await f.release()
    await f.wait(1.3)
    f.look(gui(240, 120), 1.75)
    await f.click(await f.middle('[data-tour=try]'))
    f.look(gui(240, 135), 2.1)
    for (const at of [gui(152, 92), gui(240, 142), gui(328, 142)]) {
      await f.move(at)
      await f.wait(0.12)
    }
    await f.click(gui(240, 92))
    await f.wait(0.5)
    f.look()
    await f.click(await f.middle('[data-tour=try]'))
    await f.click(await f.middle(button('Undo')))
    await f.wait(0.9)
  },

  /** Paint an icon, and the menu has it. */
  async textures(f, say) {
    const p = f.page, tab = (name: string) => p.locator('.tab button.name', { hasText: name })
    await p.getByRole('button', { name: say('Files'), exact: true }).click()
    await p.waitForTimeout(600)
    const b = (await p.locator('.stage').boundingBox())!, z = Math.floor(Math.min((b.width - 28) / 480, (b.height - 28) / 270) * 4) / 4, crown: Spot = { x: b.x + b.width / 2, y: b.y + b.height / 2 + 8 * z }

    await p.evaluate(() => import('/src/editor/pixel/PixelEditor.tsx' as string)) // so that it opens at once
    f.look(crown, 2.2)
    await f.wait(1)
    // a double click on the crown opens it
    await f.click({ x: crown.x, y: crown.y - 14 })
    await f.wait(0.12)
    await f.press(2)
    await f.release(2)
    f.look()
    await p.locator('.paint .stage').waitFor()
    await p.waitForTimeout(300)
    await f.wait(0.5)
    const s = (await p.locator('.stage').boundingBox())!, k = Math.floor(Math.min((s.width - 48) / 32, (s.height - 48) / 32)), px = (x: number, y: number): Spot => ({ x: s.x + Math.round((s.width - 32 * k) / 2) + (x + 0.5) * k, y: s.y + Math.round((s.height - 32 * k) / 2) + (y + 0.5) * k })
    const swatch = (n: number) => f.middle(p.locator('.swatches:not([role]) .swatch').nth(n))
    f.look({ x: 760, y: 400 }, 1.35)
    await f.click(await swatch(26)) // light blue: gold becomes diamond
    await f.click(await f.middle(p.getByRole('button', { name: say('Fill'), exact: true })))
    await f.click(px(8, 14))
    await f.wait(0.35)
    await f.click(await swatch(25)) // and its shadow a darker blue
    await f.click(px(28, 17))
    await f.wait(0.4)
    await f.click(await f.middle(tab('menus.json')))
    f.look(crown, 2.2)
    await f.move({ x: crown.x + 90, y: crown.y + 60 }, 0.8)
    await f.wait(1.8)
    f.look()
    await f.wait(1)
  },
}

const [only, language] = process.argv.slice(2)
const browser = await chromium.launch(process.env.BROWSER ? { executablePath: process.env.BROWSER } : {})
for (const name of Object.keys(FILMS).filter((n) => !only || n === only)) for (const lang of ['en', 'th'].filter((l) => !language || l === language)) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, colorScheme: 'dark' }), studio = await browser.newPage()
  await page.addInitScript((lang) => { localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, lang })); localStorage.setItem('sponge:game-files', 'no') }, lang)
  await page.goto(`${SITE}/app/`)
  await studio.goto(`${SITE}/app/`)
  await studio.evaluate(STUDIO, { w: OUT.w, h: OUT.h, inner: OUT.window, W, H })
  const say = (s: string): string => (lang === 'th' ? TH[s]! : s)
  await page.getByText(say('Server menus')).first().click()
  await page.getByRole('button', { name: say('Create pack'), exact: true }).click()
  await page.locator('.stage').waitFor()
  await page.waitForTimeout(900)

  const file = `public/landing/${name}-${lang}.mp4`
  // JPEG uses the full range of values, video does not. Without saying so everything gets too dark
  const encoder = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] })
  const film = new Film(page, await page.context().newCDPSession(page), studio, encoder), start = Date.now()
  await FILMS[name]!(film, say)
  encoder.stdin!.end()
  await once(encoder, 'close')
  // the program for Linux can only play this one
  await once(spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-an', '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', file.replace('.mp4', '.webm')], { stdio: 'inherit' }), 'close')
  await once(spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-frames:v', '1', '-quality', '82', file.replace('.mp4', '.webp')], { stdio: 'inherit' }), 'close')
  console.log(`${file}: ${(film.frames / RATE).toFixed(1)} s, made in ${Math.round((Date.now() - start) / 1000)} s`)
  await page.close()
  await studio.close()
}
await browser.close()
