/**
 * Makes the pictures of the README, the one that GitHub shows when the project is shared, and the code picture of the landing page.
 * Needs ffmpeg and the dev server.
 *
 *   BROWSER=/path/to/browser node tools/readme-art.ts [links]
 *
 * With "links" it only makes the pictures that chats show for a link to the page.
 *
 * The two animated pictures come from the videos of the landing page:
 *
 *   ffmpeg -i public/landing/menus-en.mp4 -vf "fps=15,scale=960:-1:flags=lanczos" -c:v libwebp_anim -quality 68 -loop 0 docs/images/menus.webp
 */
import { chromium, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { TH } from '../src/core/th.ts'

const all = process.argv[2] !== 'links', SITE = process.env.SITE ?? 'http://localhost:5174', TO = 'docs/images'
// the landscape needs the real graphics chip, otherwise it gets coarse
const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const webp = (png: string): void => {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-quality', '88', png.replace('.png', '.webp')])
  rmSync(png)
}
const open = async (scheme: 'dark' | 'light', w: number, h: number, scale: number, lang = 'en'): Promise<Page> => {
  const p = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: scale, reducedMotion: 'reduce' })
  await p.addInitScript((lang) => { localStorage.setItem('sponge:general', JSON.stringify({ welcome: false, lang })); localStorage.setItem('sponge:game-files', 'no') }, lang)
  return p
}

/** The first screen of the landing page with its live menu, as a banner. */
async function banner(p: Page, w: number, h: number, file: string, line: string, page = ''): Promise<void> {
  await p.goto(SITE + page)
  await p.locator('#world.there').waitFor()
  await p.evaluate(([w, h, line]) => {
    document.querySelectorAll('header, .depth, .flip, .hotbar, #heard, .ground').forEach((e) => e.remove())
    const size = Math.min(h, w * 0.34), style = document.createElement('style') // the text has half the width, however high it is
    style.textContent = `.back { inset: 0 0 -115px; } .sky { box-sizing: border-box; align-items: center; min-height: 0; height: ${h}px; width: ${w - 128}px; padding: 0 0 ${Math.round(h * 0.06)}px; gap: 40px; } .sky .say { padding: 0; } .demo { justify-self: end; width: ${Math.min(616, Math.round(h * 1.12))}px; } .screen { border-width: 0; background: none; }`
    document.head.append(style)
    document.querySelector('.say')!.innerHTML = `<div style="display:flex;align-items:center;gap:22px"><img src="/icon.png" width="${Math.round(size * 0.24)}" style="image-rendering:pixelated"><span style="font:600 ${Math.round(size * 0.21)}px/1 var(--pixel)">Sponge</span></div><p style="font-size:${Math.round(size * 0.062)}px;line-height:1.4;margin-top:6px;max-width:22em">${line}</p>`
  }, [w, h, line] as const)
  await p.waitForTimeout(900)
  await p.screenshot({ path: file, clip: { x: 0, y: 0, width: w, height: h } })
}

/** The code editor with a mistake and its solution. */
async function mistake(e: Page, file: string, lang: 'en' | 'th'): Promise<void> {
  const say = (text: string): string => (lang === 'th' ? (TH[text] ?? text) : text)
  await e.goto(`${SITE}/app/`)
  await e.getByText(say('Server menus')).first().click()
  await e.getByRole('button', { name: say('Create pack'), exact: true }).click()
  await e.locator('.stage').waitFor()
  await e.waitForTimeout(900)
  await e.getByRole('button', { name: say('Files'), exact: true }).click()
  await e.getByRole('button', { name: say('Code beside the preview'), exact: true }).click()
  await e.locator('.cm-content').waitFor()
  await e.evaluate(() => {
    const ws = (window as any).ws
    ws.setScenes(ws.scenes, 0)
    ws.select(['main_screen_content/menus_factory/menus_root[0]/grid/title'])
    ws.pack.editText('ui/menus.json', 'x', ws.pack.text('ui/menus.json').replace('"type": "label"', '"type": "text"'))
  })
  await e.waitForTimeout(500)
  await e.evaluate(() => (window as any).ws.show('ui/menus.json', ['window', 'controls', 2, 'title', 'layer']))
  await e.waitForTimeout(1200)
  await e.locator('.cm-lintRange-error').first().hover()
  await e.waitForTimeout(700)
  await e.screenshot({ path: file })
}

for (const lang of all ? (['en', 'th'] as const) : []) {
  const e = await open('dark', 1280, 800, 1.125, lang)
  await mistake(e, `public/landing/code-${lang}.png`, lang)
  webp(`public/landing/code-${lang}.png`)
  await e.close()
}
for (const scheme of all ? (['dark', 'light'] as const) : []) {
  const p = await open(scheme, 1280, 900, 2)
  await banner(p, 1280, 420, `${TO}/banner-${scheme}.png`, 'Bring your Minecraft: Bedrock Edition server to life, menu by menu.')
  webp(`${TO}/banner-${scheme}.png`)
  await p.close()

  const e = await open(scheme, 1280, 800, 1.5)
  await mistake(e, `${TO}/code-${scheme}.png`, 'en')
  await e.evaluate(() => (window as any).ws.undo())
  await e.getByRole('button', { name: 'Files', exact: true }).click()
  await e.evaluate(() => (window as any).ws.open('textures/ui/icons/bedwars.png'))
  await e.getByRole('toolbar', { name: 'Tools' }).waitFor()
  await e.waitForTimeout(700)
  await e.screenshot({ path: `${TO}/textures-${scheme}.png` })
  for (const n of ['code', 'textures']) webp(`${TO}/${n}-${scheme}.png`)
  await e.close()
}
// one form of the server, without and with the pack. The ground is transparent, so it fits both themes
const f = await open('light', 1500, 900, 2)
await f.goto(SITE)
await f.locator('#menu').waitFor()
for (const [name, choice] of all ? ([['form', '#plain'], ['menu', '#pack']] as const) : []) {
  await f.locator(choice).check({ force: true })
  await f.waitForTimeout(300)
  const png = await f.locator('#menu').evaluate((c: HTMLCanvasElement) => c.toDataURL('image/png').split(',')[1]!)
  writeFileSync(`${TO}/${name}.png`, Buffer.from(png, 'base64'))
}
await f.close()
// GitHub wants 1280 x 640 and takes no WebP here
const s = await open('light', 1280, 900, 1)
if (all) await banner(s, 1280, 640, `${TO}/social.png`, 'Bring your Minecraft: Bedrock Edition server to life, menu by menu.')
// what chats show for a link to the page
for (const [lang, page, line] of [['en', '/', 'Bring your Minecraft: Bedrock Edition server to life, menu by menu.'], ['th', '/th/', 'ปลุกเซิร์ฟเวอร์ Minecraft Bedrock ให้มีชีวิต ทีละเมนู']] as const) await banner(s, 1200, 630, `public/landing/og-${lang}.png`, line, page)
await browser.close()
