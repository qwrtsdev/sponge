import type { Box } from './layout.ts'

type Rect = Pick<Box, 'x' | 'y' | 'w' | 'h'>
export type Sign = 'up' | 'down' | 'left' | 'right' | 'sneak' | 'jump' | 'menu' | 'slot' | 'more'

/** What the game keeps of the screen for itself. */
export interface Safe {
  /** How far it moves everything in, from the sides and from top and bottom. */
  inset: readonly [number, number]
  /** Its own buttons for fingers, while playing. They lie above everything and take every tap. */
  buttons: (Rect & { sign: Sign })[]
  /** For menus: what fits in here fits on every screen of this kind. */
  fits: Rect | null
}

/**
 * Measured on an iPad with 590 x 410 menu pixels, with the arrows for walking. The buttons at the top are part of the menus and keep
 * their size, and so does the hotbar, which the game places by itself on these devices. The ones for walking and jumping are taken as growing with the height of the screen.
 * ponytail: not measured on phones, and players can move and resize these buttons. Take more devices in when there are pictures.
 */
export function safeOf(device: 'computer' | 'tv' | 'touch', width: number, height: number, playing: boolean): Safe {
  const inset = device === 'touch' ? ([(width * 15) / 590, (height * 4.4) / 410] as const) : device === 'tv' ? ([width * 0.05, height * 0.05] as const) : ([0, 0] as const)
  const [sw, sh] = device === 'touch' ? [320, 210] : [376, 250], buttons: Safe['buttons'] = []
  if (playing && device === 'touch') {
    const k = height / 410, step = 64.1 * k, x = 3.5 * k, y = height - 204.5 * k, arrow = (sign: Sign, col: number, row: number) => buttons.push({ sign, x: x + col * step, y: y + row * step, w: step, h: step })
    arrow('up', 1, 0)
    arrow('left', 0, 1)
    arrow('sneak', 1, 1)
    arrow('right', 2, 1)
    arrow('down', 1, 2)
    buttons.push({ sign: 'jump', x: width - 92 * k, y: height - 137.7 * k, w: 65.7 * k, h: 65.7 * k })
    for (const i of [-1, 0, 1]) buttons.push({ sign: 'menu', x: width / 2 - 8.85 + i * 19, y: 5.3, w: 17.7, h: 17.7 })
    for (let i = 0; i < 10; i++) buttons.push({ sign: i < 9 ? 'slot' : 'more', x: width / 2 - 100.9 + i * 20.18, y: height - 27.7, w: 20.18, h: 21.5 })
  }
  return { inset, buttons, fits: playing ? null : { x: (width - sw) / 2, y: (height - sh) / 2, w: sw, h: sh } }
}

/** The buttons that lie on one of these boxes. */
export const covered = (safe: Safe, boxes: readonly Rect[]): Set<Rect> => new Set(safe.buttons.filter((a) => boxes.some((b) => b.w > 0 && b.h > 0 && a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5)))

const SIGNS: Partial<Record<Sign, readonly (readonly [number, number])[]>> = {
  up: [[0.5, 0.3], [0.78, 0.65], [0.22, 0.65]], down: [[0.5, 0.7], [0.78, 0.35], [0.22, 0.35]], left: [[0.3, 0.5], [0.65, 0.22], [0.65, 0.78]], right: [[0.7, 0.5], [0.35, 0.22], [0.35, 0.78]],
  jump: [[0.5, 0.22], [0.72, 0.5], [0.28, 0.5]], sneak: [[0.5, 0.6], [0.66, 0.4], [0.34, 0.4]],
}

/** Draws it over a screen of this size. {@link line} is one pixel of the display. */
export function drawSafe(pen: CanvasRenderingContext2D, safe: Safe, width: number, height: number, hit: ReadonlySet<Rect>, line: number): void {
  const { inset: [ix, iy], fits } = safe, inner = fits ?? { x: ix, y: iy, w: width - 2 * ix, h: height - 2 * iy }
  pen.save()
  pen.lineWidth = line
  if (inner.x > 0 || inner.y > 0) {
    pen.fillStyle = 'rgb(0 0 0 / 0.3)'
    pen.beginPath()
    pen.rect(0, 0, width, height)
    pen.rect(inner.x, inner.y, inner.w, inner.h)
    pen.fill('evenodd')
    pen.strokeStyle = 'rgb(255 255 255 / 0.8)'
    pen.setLineDash([5 * line, 4 * line])
    pen.strokeRect(inner.x, inner.y, inner.w, inner.h)
    pen.setLineDash([])
  }
  for (const b of safe.buttons) {
    const bad = hit.has(b), shape = SIGNS[b.sign]
    pen.fillStyle = bad ? 'rgb(200 40 40 / 0.55)' : 'rgb(255 255 255 / 0.3)'
    pen.strokeStyle = bad ? 'rgb(120 10 10 / 0.9)' : 'rgb(0 0 0 / 0.5)'
    pen.fillRect(b.x, b.y, b.w, b.h)
    pen.strokeRect(b.x, b.y, b.w, b.h)
    pen.fillStyle = pen.strokeStyle
    if (shape) {
      pen.beginPath()
      shape.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](b.x + x * b.w, b.y + y * b.h))
      pen.fill()
      if (b.sign === 'jump' || b.sign === 'sneak') pen.fillRect(b.x + 0.3 * b.w, b.y + 0.7 * b.h, 0.4 * b.w, 0.05 * b.h)
    } else if (b.sign === 'more') for (const x of [0.25, 0.44, 0.63]) pen.fillRect(b.x + x * b.w, b.y + 0.45 * b.h, 0.12 * b.w, 0.12 * b.w)
    else if (b.sign === 'menu') for (const y of [0.3, 0.48, 0.66]) pen.fillRect(b.x + 0.28 * b.w, b.y + y * b.h, 0.44 * b.w, 0.07 * b.h)
  }
  pen.restore()
}
