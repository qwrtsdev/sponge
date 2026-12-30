import { newSurface, type Surface } from '../../core/ui/paint.ts'

/** A small landscape of blocks. */
export function drawWorld(w: number, h: number): Surface {
  const s = newSurface(w, h), p = s.getContext('2d') as OffscreenCanvasRenderingContext2D, block = 12
  const noise = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43_758.5453
    return n - Math.floor(n)
  }
  const tone = (c: readonly number[], k: number) => `rgb(${c.map((v) => Math.round(v * k)).join(' ')})`
  for (let y = 0; y < h; y += 4) {
    p.fillStyle = tone([124, 171, 232], 0.86 + (0.22 * y) / h)
    p.fillRect(0, y, w, 4)
  }
  p.fillStyle = 'rgb(255 255 255 / 0.75)'
  for (const [cx, cy, cw] of [[0.1, 0.14, 7], [0.55, 0.08, 9], [0.82, 0.22, 5]] as const) for (let i = 0; i < cw; i++) p.fillRect(Math.round(cx * w) + i * 8, Math.round(cy * h) - (noise(i, cw) > 0.5 ? 4 : 0), 8, 8)
  const GRASS = [104, 158, 66], DIRT = [134, 96, 67], STONE = [126, 126, 126]
  for (let bx = 0; bx < w / block + 1; bx++) {
    const top = Math.round((h * (0.6 + 0.09 * Math.sin(bx * 0.42) + 0.05 * Math.sin(bx * 0.17 + 2))) / block)
    for (let by = top; by < h / block + 1; by++) {
      const c = by === top ? GRASS : by < top + 3 ? DIRT : STONE
      for (let i = 0; i < 9; i++) {
        p.fillStyle = tone(by === top && Math.floor(i / 3) === 2 ? DIRT : c, 0.86 + noise(bx * 9 + i, by) * 0.24)
        p.fillRect(bx * block + (i % 3) * 4, by * block + Math.floor(i / 3) * 4, 4, 4)
      }
    }
  }
  return s
}
