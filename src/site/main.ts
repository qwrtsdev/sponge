import { fillKit, KITS, sceneFor } from '../app/kits.ts'
import { menuPainter, type Drawn } from '../app/preview.ts'
import { language as spoken, tr } from '../core/i18n.ts'
import { createPack } from '../core/pack/create.ts'
import { markOf, serverCode, type LayoutId } from '../core/templates/menus.ts'
import type { El } from '../core/ui/build.ts'

/** The size of the pretended game screen. The biggest of the menus just fits. */
const W = 304, H = 216
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('menu'), pen = canvas.getContext('2d')!, packBox = $<HTMLInputElement>('pack'), heard = $('heard')
const plain = menuPainter(createPack('Plain', '', () => '')), kit = createPack('Menus', '', () => '')
await fillKit(kit, KITS[0]!).catch(() => {}) // without icons it still works
const drawn = menuPainter(kit)

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
let layout: LayoutId = 'grid', language: 'java' | 'js' = 'java', hover: string | null = null, pressed: string | null = null, now: Drawn | null = null, scale = 0

/** Draws the menu as it is now onto a canvas of the right size. */
function paint(on: CanvasRenderingContext2D): void {
  on.resetTransform()
  on.clearRect(0, 0, canvas.width, canvas.height)
  on.imageSmoothingEnabled = false
  on.scale(scale, scale)
  now = (packBox.checked ? drawn : plain)(on, sceneFor(layout), W, H, { hover, pressed })
}

let run = 0
function draw(): void {
  run++ // a menu that is still changing is finished at once
  const dots = devicePixelRatio || 1, fits = Math.max(1, Math.floor((canvas.parentElement!.clientWidth * dots) / W + 0.001))
  if (fits !== scale) {
    // whole pixels only, so that nothing gets blurred
    scale = fits
    canvas.width = W * scale
    canvas.height = H * scale
    canvas.style.width = `${(W * scale) / dots}px`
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

function write(): void {
  $('mark').textContent = markOf(layout)
  $('code').textContent = serverCode(sceneFor(layout), language)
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
choose('languages', (v) => void (language = v as typeof language))

/** The page opens with what players get today and then puts the pack on, once. Whoever is faster than that keeps their choice. */
const turn = calm ? 0 : window.setTimeout(() => show(true), 1400)
function show(withPack: boolean): void {
  clearTimeout(turn)
  packBox.checked = withPack
  dissolve()
}
packBox.addEventListener('change', () => show(packBox.checked))
packBox.checked = calm
new ResizeObserver(draw).observe(canvas.parentElement!)
draw()
write()

/** Whoever reads this page in a language their browser would not have chosen gets the editor in it too. */
for (const a of document.querySelectorAll('a[href$="app/"]')) a.addEventListener('click', () => {
  const kept = JSON.parse(localStorage.getItem('sponge:general') ?? '{}') as { lang?: string }
  if ((kept.lang ?? 'auto') === 'auto' && navigator.language.toLowerCase().startsWith('th') !== (spoken === 'th')) localStorage.setItem('sponge:general', JSON.stringify({ ...kept, lang: spoken }))
})

/** The pictures of the editor come into focus from big pixels, once, when they are first seen. */
for (const image of calm ? [] : document.querySelectorAll<HTMLImageElement>('picture img')) {
  const cover = document.createElement('canvas'), blocks = [48, 24, 12, 6], pens = cover.getContext('2d')!
  const show = (size: number): void => {
    cover.width = Math.ceil(image.clientWidth / size)
    cover.height = Math.ceil(image.clientHeight / size)
    pens.drawImage(image, 0, 0, cover.width, cover.height)
  }
  new IntersectionObserver(async (entries, seen) => {
    const ratio = Math.max(...entries.map((e) => (e.isIntersecting ? e.intersectionRatio : -1)))
    if (ratio < 0) return
    await image.decode().catch(() => {})
    if (!cover.isConnected && blocks.length === 4) {
      show(blocks[0]!)
      image.after(cover)
    }
    if (ratio < 0.3) return
    seen.disconnect()
    const next = (): void => {
      blocks.shift()
      if (!blocks.length) return cover.remove()
      show(blocks[0]!)
      setTimeout(next, 80)
    }
    next()
  }, { threshold: [0, 0.3] }).observe(image)
}
