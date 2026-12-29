import { fillKit, KITS, sceneFor } from '../app/start/kits.ts'
import { menuPainter, type Drawn } from '../app/ui/preview.ts'
import { language as spoken, tr } from '../core/i18n.ts'
import { createPack } from '../core/pack/create.ts'
import { markOf, type LayoutId } from '../core/templates/menus.ts'
import { ENGINES, serverCode, type Engine } from '../core/templates/servers.ts'
import { LOGO_OF } from '../learn/icons.ts'
import pause from 'pixelarticons/svg/pause.svg?raw'
import check from 'pixelarticons/svg/check.svg?raw'
import copy from 'pixelarticons/svg/copy.svg?raw'
import play from 'pixelarticons/svg/play.svg?raw'
import layoutSign from 'pixelarticons/svg/layout.svg?raw'
import pencilSign from 'pixelarticons/svg/pencil.svg?raw'
import formSign from 'pixelarticons/svg/list-box.svg?raw'
import codeSign from 'pixelarticons/svg/code.svg?raw'
import scriptSign from 'pixelarticons/svg/script.svg?raw'
import type { El } from '../core/ui/build.ts'
import type { Scene } from '../app/ui/scenes.ts'
import { digCaves } from './cave.ts'
import { colored } from './code.ts'
import { offerDownload, showStatus } from './download.ts'

/** The size of the pretended game screen. The biggest of the menus just fits. */
const W = 304, H = 216
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('menu'), pen = canvas.getContext('2d')!, packBox = $<HTMLInputElement>('pack'), heard = $('heard'), demo = canvas.closest<HTMLElement>('.demo')!
const cut = $<HTMLInputElement>('cut'), sides = [...$('code').children] as HTMLElement[], engines = [...$('engines').children], phone = matchMedia('(max-width: 660px)') // as in the styles
const plain = menuPainter(createPack('Plain', '', () => '')), kit = createPack('Menus', '', () => '')
await fillKit(kit, KITS[0]!).catch(() => {}) // without icons it still works
const drawn = menuPainter(kit)

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
let layout: LayoutId = 'grid', hover: string | null = null, pressed: string | null = null, now: Drawn | null = null, scale = 0

/** The same form from a server that does nothing special: no mark in the title, no pictures, no empty places. */
function vanilla(id: LayoutId): Scene {
  const s = sceneFor(id)
  return { ...s, title: s.title.replace(markOf(id), ''), buttons: s.buttons.filter((b) => b.text).map((b) => ({ ...b, picture: '' })) }
}

/** Draws the menu as it is now onto a canvas of the right size. */
function paint(on: CanvasRenderingContext2D): void {
  on.resetTransform()
  on.clearRect(0, 0, canvas.width, canvas.height)
  on.imageSmoothingEnabled = false
  on.scale(scale, scale)
  now = packBox.checked ? drawn(on, sceneFor(layout), W, H, { hover, pressed }) : plain(on, vanilla(layout), W, H, { hover, pressed })
}

let run = 0
function draw(): void {
  run++ // a menu that is still changing is finished at once
  const dots = devicePixelRatio || 1, fits = Math.max(1, Math.floor(((demo.clientWidth - 8) * dots) / W + 0.001))
  if (fits !== scale) {
    // whole pixels only, so that nothing gets blurred
    scale = fits
    canvas.width = W * scale
    canvas.height = H * scale
    canvas.style.width = `${(W * scale) / dots}px`
    // the switch above and the choices below are as wide as the menu
    demo.style.setProperty('--wide', canvas.style.width)
    canvas.hidden = false
  }
  paint(pen)
}

/** One menu turns into the next block by block. The new one can be used from the first moment. */
function dissolve(): void {
  if (calm || !scale) return draw()
  const id = ++run, start = performance.now(), next = document.createElement('canvas'), size = 8 * scale, blocks: [number, number][] = []
  next.width = canvas.width
  next.height = canvas.height
  paint(next.getContext('2d')!)
  for (let y = 0; y < next.height; y += size) for (let x = 0; x < next.width; x += size) blocks.splice(Math.floor(Math.random() * (blocks.length + 1)), 0, [x, y])
  const all = blocks.length, step = (): void => {
    if (id !== run) return
    const left = Math.max(0, 1 - (performance.now() - start) / 420) ** 2 * all // fast at first, then it settles
    pen.resetTransform()
    while (blocks.length > left) {
      const [x, y] = blocks.pop()!
      pen.clearRect(x, y, size, size)
      pen.drawImage(next, x, y, size, size, x, y, size, size)
    }
    if (blocks.length) requestAnimationFrame(step)
  }
  step()
}

/** The same menu for two servers. Above it stands as much in both as in the longer one, so that the same button is on the same line. */
const shown: [Engine, Engine] = ['java', 'js']
let sources: string[] = []
function write(): void {
  $('mark').textContent = markOf(layout)
  const scene = sceneFor(layout), first = scene.buttons[0]!.text.split('\n')[0]!
  sources = shown.map((e) => serverCode(scene, e))
  const all = sources.map((s) => s.trimEnd().replaceAll('\t', '    ').split('\n')), rows = all.map((lines) => lines.findIndex((l) => l.includes(first))), most = Math.max(...(phone.matches ? rows.slice(0, 1) : rows))
  $('code').style.setProperty('--longest', String(Math.max(...all.flat().map((l) => l.length))))
  all.forEach((lines, i) => {
    // before the function that opens the menu. Without an empty line there, below the note at the top
    lines.splice(lines.lastIndexOf('', rows[i]) + 1 || 1, 0, ...Array<string>(Math.max(0, most - rows[i]!)).fill(''))
    colored(sides[i]!, lines)
  })
}

/** The button under the pointer, found the way the game does: the topmost picture or text, then up to its button. */
function buttonAt(e: PointerEvent): El | null {
  const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H
  let el: El | null = now?.items.findLast(({ box: b }) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h)?.el ?? null
  while (el && el.type !== 'button') el = el.parent
  return el
}
const change = (h: string | null, p: string | null): void => {
  if (h === hover && p === pressed) return
  hover = h
  pressed = p
  canvas.style.cursor = h ? 'pointer' : ''
  draw()
}
canvas.addEventListener('pointermove', (e) => change(buttonAt(e)?.id ?? null, pressed))
canvas.addEventListener('pointerleave', () => change(null, null))
canvas.addEventListener('pointerdown', (e) => change(hover, buttonAt(e)?.id ?? null))
canvas.addEventListener('pointerup', (e) => {
  const el = buttonAt(e), hit = el && el.id === pressed ? el : null
  if (hit) {
    const i = now!.screen.builder.indexOf(hit, 'form_buttons')
    heard.textContent = i === undefined ? tr('Your server receives: closed') : tr('Your server receives: button {0}', i)
  }
  change(e.pointerType === 'mouse' ? hover : null, null)
})

const choose = (group: string, then: (value: string) => void): void => $(group).addEventListener('click', (e) => {
  const b = (e.target as Element).closest('button')
  if (!b) return
  for (const other of $(group).querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === b))
  then(b.value)
  write()
})
choose('layouts', (v) => {
  layout = v as LayoutId
  hover = pressed = null
  show(true)
})
const copier = $('copy')
copier.innerHTML = copy + check // our own two files
copier.addEventListener('click', () => void navigator.clipboard.writeText(sources[bigger()]!).then(() => {
  copier.classList.add('done')
  setTimeout(() => copier.classList.remove('done'), 1600)
}))
/** The divider uncovers more of the one or the other. The bigger one is marked, and that one is copied. A phone has no divider and shows only the first. */
const bigger = (): number => (!phone.matches && cut.valueAsNumber < 50 ? 1 : 0)
cut.addEventListener('input', () => {
  cut.parentElement!.style.setProperty('--cut', cut.value)
  engines.forEach((e, i) => e.classList.toggle('on', i === bigger()))
})
sides.forEach((side, i) => side.addEventListener('scroll', () => { sides[1 - i]!.scrollLeft = side.scrollLeft }, { passive: true }))
const lists = engines.map((e) => e.querySelector('select')!)
function name(): void {
  lists.forEach((list, i) => {
    list.value = shown[i]!
    list.previousElementSibling!.outerHTML = shown[i] === 'js' ? scriptSign : `<img src="/logos/servers/${LOGO_OF[shown[i]!]}.webp" width="24" height="24" alt="" />`
  })
}
lists.forEach((list, i) => {
  list.replaceChildren(...ENGINES.map(([e, title]) => new Option(title.replace(/ \(.*/, ''), e)))
  list.addEventListener('change', () => {
    const was = shown[i]!
    shown[i] = list.value as Engine
    if (shown[1 - i] === shown[i]) shown[1 - i] = was // the same twice is no comparison, so they change places
    name()
    write()
  })
})
name()
phone.addEventListener('change', write)

/** The page opens with what players get today and then puts the pack on, once. Whoever is faster than that keeps their choice. */
const turn = calm ? 0 : window.setTimeout(() => show(true), 1400)
function show(withPack: boolean): void {
  clearTimeout(turn)
  ;(withPack ? packBox : $<HTMLInputElement>('plain')).checked = true
  heard.textContent = withPack ? tr('With your pack. The answers stay the same.') : tr('Without a pack: one gray list.')
  dissolve()
}
for (const b of [packBox, $('plain')]) b.addEventListener('change', () => show(packBox.checked))
if (calm) packBox.checked = true
new ResizeObserver(draw).observe(demo)
draw()
write()

offerDownload(document.querySelector<HTMLElement>('.download')!)
showStatus(document.querySelector<HTMLElement>('.status')!, { draw: pencilSign, menu: layoutSign, form: formSign, code: codeSign }, calm)
digCaves(document.querySelector<HTMLElement>('.ground')!)

/** The bar shows which part of the page is in the middle of the screen. */
const named = [...document.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]')]
const middle = new IntersectionObserver((all) => {
  for (const { target, isIntersecting } of all) {
    // a part without a name in the bar belongs to the last one that has one
    if (!isIntersecting) continue
    for (const a of named) a.removeAttribute('aria-current')
    named.findLast((a) => { const at = document.querySelector(a.hash)!; return at === target || at.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING })?.setAttribute('aria-current', 'location')
  }
}, { rootMargin: '-45% 0px -55%' })
for (const part of document.querySelectorAll('.layer')) middle.observe(part)
// above the first part nothing is marked
new IntersectionObserver((all) => { if (all.at(-1)!.isIntersecting) for (const a of named) a.removeAttribute('aria-current') }, { rootMargin: '-45% 0px -55%' }).observe(document.querySelector('.hero')!)

/** The landscape comes last, the page is complete without it. Out of sight and with reduced motion its time stands still. */
async function landscape(): Promise<void> {
  const place = $<HTMLCanvasElement>('world'), dark = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  const { startWorld } = await import('./world.ts'), world = await startWorld(place, () => Math.max(165, Math.min(235, place.clientHeight * 0.22)), (night) => {
    // the first screen follows the time in the landscape, no longer the theme of the system
    root.dataset.sky = night > 0.3 ? 'night' : 'day'
    root.style.setProperty('--night', night.toFixed(2))
  })
  world.begin(dark.matches)
  dark.addEventListener('change', () => world.begin(dark.matches))
  if (!calm) new IntersectionObserver((all) => world.run(all.at(-1)!.isIntersecting)).observe(place)
  place.classList.add('there')
}
landscape().catch(() => {}) // without WebGL the plain sky stays

/** Whoever reads this page in a language their browser would not have chosen gets the editor in it too. */
for (const a of document.querySelectorAll('a[href$="app/"]')) a.addEventListener('click', () => {
  const kept = JSON.parse(localStorage.getItem('sponge:general') ?? '{}') as { lang?: string }
  if ((kept.lang ?? 'auto') === 'auto' && navigator.language.toLowerCase().startsWith('th') !== (spoken === 'th')) localStorage.setItem('sponge:general', JSON.stringify({ ...kept, lang: spoken }))
})

/** The videos run while they are seen. Who pauses one keeps it paused, and with reduced motion they wait to be started. */
for (const film of document.querySelectorAll('.film')) {
  const video = film.querySelector('video')!, button = film.querySelector('button')!
  let wanted = !calm
  const say = (): void => {
    button.innerHTML = video.paused ? play : pause // our own two files, nothing from outside
    button.ariaLabel = video.paused ? tr('Play video') : tr('Pause')
  }
  const run = (on: boolean): void => void (on ? video.play().catch(() => {}) : video.pause())
  const turn = (): void => run((wanted = video.paused))
  video.addEventListener('play', say)
  video.addEventListener('pause', say)
  video.addEventListener('click', turn)
  button.addEventListener('click', turn)
  say()
  new IntersectionObserver((seen) => run(wanted && seen.at(-1)!.isIntersecting), { threshold: 0.35 }).observe(video)
}
