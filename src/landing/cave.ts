/** The ground below the landscape: one big picture of rock over all sections with a hole around the content of each. Behind the holes is
 * a wall, which the style sheet moves slower than the page. */
import { BLOCKS, pixels, random, SIDE, type Block } from './blocks.ts'

/** How big one pixel of a block is on the page. A block is 16 of them. */
const PIXEL = 3, STEP = SIDE * PIXEL
const canvasOf = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!]
}
const [tiles, tilesPen] = canvasOf(SIDE, SIDE * BLOCKS.length)
tilesPen.putImageData(new ImageData(new Uint8ClampedArray(pixels()), SIDE, SIDE * BLOCKS.length), 0, 0)

/** What lies in the rock, as deep as in the game: coal and iron high up, then gold, and diamonds at the bottom. */
const ORES: Record<string, [Block, number][]> = { dirt: [['stone', 0.03]], stone: [['coal', 0.035], ['iron', 0.03], ['gold', 0.012]], deep: [['gold', 0.02], ['ruby', 0.02], ['diamond', 0.02], ['emerald', 0.004]], bedrock: [] }
function oreAt(rock: Block, x: number, y: number): Block {
  let dice = random(x, y, 30)
  for (const [ore, share] of ORES[rock] ?? []) if ((dice -= share) < 0) return rock === 'deep' && ore === 'gold' ? 'ruby' : ore
  return rock
}

/** Draws the rock of all sections in `ground` and puts torches at the edges of their caves. */
export function digCaves(ground: HTMLElement): void {
  const [canvas, pen] = canvasOf(1, 1), [turf, turfPen] = canvasOf(1, 1), layers = [...ground.querySelectorAll<HTMLElement>('.layer')]
  canvas.className = 'rock'
  canvas.setAttribute('aria-hidden', 'true')
  ground.prepend(canvas)
  // the uppermost blocks once more, as they look at night. The style sheet shows them as much as it is night
  turf.className = 'rock night'
  turf.setAttribute('aria-hidden', 'true')
  canvas.after(turf)

  const draw = (): void => {
    const wide = ground.clientWidth, all = ground.clientHeight + STEP, columns = Math.ceil(wide / STEP) + 1, rows = Math.ceil(all / STEP), left = Math.floor((wide - columns * STEP) / 2 / PIXEL)
    canvas.width = Math.ceil(wide / PIXEL)
    canvas.height = Math.ceil(all / PIXEL)
    canvas.style.width = `${canvas.width * PIXEL}px`
    canvas.style.height = `${canvas.height * PIXEL}px`
    ground.querySelectorAll('.torch').forEach((t) => t.remove())
    const room = (wide - layers[0]!.querySelector('.wide')!.clientWidth) / 2 >= STEP * 2
    // in blocks: where each layer begins, and the cave around its content
    const begins = layers.map((l) => Math.round((l.offsetTop + STEP) / STEP))
    const caves = layers.map((l) => {
      const c = l.querySelector<HTMLElement>('.wide')!, pad = parseFloat(getComputedStyle(c).paddingTop), half = c.clientWidth / 2 / STEP + (room ? 2.4 : 1)
      return { top: Math.round((l.offsetTop + STEP + pad) / STEP) - 3, bottom: Math.round((l.offsetTop + STEP + l.offsetHeight - pad) / STEP) + 1, a: Math.round(columns / 2 - half), b: Math.round(columns / 2 + half) - 1 }
    })
    const layerAt = (x: number, y: number): number => {
      let i = begins.findLastIndex((b) => y >= b)
      // the next rock begins with single blocks
      if (i + 1 < begins.length && begins[i + 1]! - y <= 2 && random(x, y, 31) < 0.6 - (begins[i + 1]! - y) * 0.2) i++
      return Math.max(0, i)
    }
    const step = (x: number) => Math.floor(random(Math.floor(x / 2) + (x % 5 === 0 ? 40 : 0), 0, 32) * 2)
    const open = (x: number, y: number): boolean => caves.some((c) => {
      const jag = (n: number, seed: number) => Math.floor(random(Math.floor(n / 2), seed, 33) * 2)
      return y >= c.top + jag(x, c.top) + (x <= c.a + 1 || x >= c.b - 1 ? 1 : 0) && y <= c.bottom - jag(x, c.bottom) && x >= c.a + jag(y, 1) && x <= c.b - jag(y, 2)
    })
    const lights: [number, number][] = []
    for (const [i, c] of caves.entries()) for (const right of [false, true]) {
      // beside the content where there is room, otherwise one above it
      if (!room && right !== (i % 2 === 0)) continue
      const y = room ? c.top + 3 + (right === (i % 2 === 0) ? 0 : 4) : c.top + 1
      let x = right ? c.b : c.a
      while (x > c.a - 1 && x < c.b + 1 && (!open(x, y) || left + x * SIDE < 0 || (left + (x + 1) * SIDE) * PIXEL > wide)) x += right ? -1 : 1
      lights.push([x, y])
      const t = document.createElement('i')
      t.className = 'torch'
      t.style.translate = `${(left + x * SIDE) * PIXEL}px ${y * STEP - STEP}px`
      ground.append(t)
    }
    // the lake of lava lies behind the rock too
    const lake = Math.round((ground.querySelector<HTMLElement>('.lava')!.offsetTop + STEP) / STEP), hot = (x: number, y: number) => y >= lake - (random(x >> 1, 1, 35) > 0.7 ? 1 : 0) && y < lake + (random(x >> 1, 2, 35) > 0.55 ? 3 : 2)
    pen.imageSmoothingEnabled = false
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      if ((y === 0 && step(x) === 0) || hot(x, y)) continue // the sky looks in between the highest blocks
      const top = y === 0 || (y === 1 && step(x) === 0), rock = layers[layerAt(x, y)]!.dataset.rock as Block, hollow = open(x, y), px = left + x * SIDE, py = y * SIDE
      if (!hollow) pen.drawImage(tiles, 0, BLOCKS.indexOf(top ? 'side' : oreAt(rock, x, y)) * SIDE, SIDE, SIDE, px, py, SIDE, SIDE)
      if (top) continue
      // light goes down by the same amount with every block, as in the game
      const light = Math.max(0, 0.9 - Math.min(Math.abs(y - lake + 1), Math.abs(y - lake - 2)) / 5, ...lights.map(([a, b]) => 1 - (Math.abs(a - x) + Math.abs(b - y)) / 9)), dark = hollow ? 0.75 - light * 0.28 : Math.min(0.46, 0.08 + y * 0.03) - light * 0.2
      pen.fillStyle = `rgb(14 12 12 / ${Math.max(0, dark).toFixed(3)})`
      pen.fillRect(px, py, SIDE, SIDE)
      if (light > 0) {
        pen.fillStyle = `rgb(255 150 50 / ${(light * (hollow ? 0.1 : 0.14)).toFixed(3)})`
        pen.fillRect(px, py, SIDE, SIDE)
      }
      if (!hollow) continue
      // the rock around throws a shadow on the wall behind
      pen.fillStyle = 'rgb(0 0 0 / 0.3)'
      if (!open(x, y - 1)) pen.fillRect(px, py, SIDE, 5)
      if (!open(x - 1, y)) pen.fillRect(px, py, 3, SIDE)
      if (!open(x + 1, y)) pen.fillRect(px + SIDE - 3, py, 3, SIDE)
      if (!open(x, y + 1)) pen.fillRect(px, py + SIDE - 2, SIDE, 2)
    }
    turf.width = canvas.width
    turf.height = SIDE * 4
    turf.style.width = canvas.style.width
    turf.style.height = `${STEP * 4}px`
    turfPen.drawImage(canvas, 0, 0)
    turfPen.globalCompositeOperation = 'source-atop'
    for (let y = 0; y < 4; y++) {
      turfPen.fillStyle = `rgb(12 18 44 / ${0.56 - y * 0.14})`
      turfPen.fillRect(0, y * SIDE, turf.width, SIDE)
    }
  }
  sprites()
  let waiting = 0
  const soon = (): void => {
    cancelAnimationFrame(waiting)
    waiting = requestAnimationFrame(draw)
  }
  new ResizeObserver(soon).observe(ground)
}

/** Pictures for the style sheet: the walls behind the caves, four steps of a torch and eight of lava. */
function sprites(): void {
  const [torch, t] = canvasOf(SIDE * 4, SIDE)
  for (let f = 0; f < 4; f++) {
    const put = (color: string, x: number, y: number, w = 1, h = 1): void => {
      t.fillStyle = color
      t.fillRect(f * SIDE + x, y, w, h)
    }
    put('#5a4129', 7, 8, 2, 7)
    put('#755738', 7, 8, 1, 7)
    put('#d8520d', 6, 5, 4, 3)
    put('#f79a26', 6 + (f % 2), 4, 3, 3)
    put('#fff0a0', 7, 5 + (f === 2 ? 1 : 0), 2, 3)
    put('#f79a26', [7, 8, 7, 8][f]!, [2, 3, 1, 2][f]!, 1, 2)
  }
  const [lava, l] = canvasOf(SIDE * 4, SIDE * 4 * 8), hot = BLOCKS.indexOf('lava') * SIDE
  for (let f = 0; f < 8; f++) for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
    // the picture goes around once in eight steps, every block from another place
    const from = (f * 2 + x * 6 + y * 4) % SIDE
    l.drawImage(tiles, 0, hot + from, SIDE, SIDE - from, x * SIDE, (f * 4 + y) * SIDE, SIDE, SIDE - from)
    if (from) l.drawImage(tiles, 0, hot, SIDE, from, x * SIDE, (f * 4 + y) * SIDE + SIDE - from, SIDE, from)
  }
  const walls = (['dirt', 'stone', 'deep', 'bedrock'] as const).map((rock) => {
    const [c, w] = canvasOf(SIDE * 8, SIDE * 8)
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) w.drawImage(tiles, 0, BLOCKS.indexOf(rock) * SIDE, SIDE, SIDE, x * SIDE, y * SIDE, SIDE, SIDE)
    return [`wall-${rock}`, c] as const
  })
  for (const [name, c] of [['torch', torch], ['lava', lava], ...walls] as const) c.toBlob((b) => b && document.documentElement.style.setProperty(`--${name}`, `url(${URL.createObjectURL(b)})`))
}
