import { fillKit, KITS, sceneFor } from '../app/kits.ts'
import { menuPainter, type Drawn } from '../app/preview.ts'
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

let layout: LayoutId = 'grid', language: 'java' | 'js' = 'java', hover: string | null = null, pressed: string | null = null, now: Drawn | null = null, scale = 0

function draw(): void {
  const dots = devicePixelRatio || 1, fits = Math.max(1, Math.floor((canvas.parentElement!.clientWidth * dots) / W))
  if (fits !== scale) {
    // whole pixels only, so that nothing gets blurred
    scale = fits
    canvas.width = W * scale
    canvas.height = H * scale
    canvas.style.width = `${(W * scale) / dots}px`
  }
  pen.resetTransform()
  pen.clearRect(0, 0, canvas.width, canvas.height)
  pen.imageSmoothingEnabled = false
  pen.scale(scale, scale)
  now = (packBox.checked ? drawn : plain)(pen, sceneFor(layout), W, H, { hover, pressed })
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
    heard.textContent = i === undefined ? 'Your server receives: closed' : `Your server receives: button ${i}`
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
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, turn = calm ? 0 : window.setTimeout(() => show(true), 1400)
function show(withPack: boolean): void {
  clearTimeout(turn)
  packBox.checked = withPack
  draw()
}
packBox.addEventListener('change', () => show(packBox.checked))
packBox.checked = calm
new ResizeObserver(draw).observe(canvas.parentElement!)
draw()
write()
