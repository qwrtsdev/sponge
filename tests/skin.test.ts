import { expect, test } from 'vitest'
import { drawSkin, FIGURE, plainSkin } from '../src/core/ui/skin.ts'

test('the figure fits its box, and the head is drawn last', () => {
  const corners: [number, number][] = [], parts: number[][] = [], at: [number, number, number, number, number, number][] = []
  const pen = { save() {}, restore() {}, translate() {}, scale() {}, imageSmoothingEnabled: true, transform: (...m: [number, number, number, number, number, number]) => void at.push(m), drawImage: (_: unknown, ...n: number[]) => { const [a, b, c, d, e, f] = at.at(-1)!, w = n[2]!, h = n[3]!; parts.push(n.slice(0, 4)); for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]] as const) corners.push([a * x + c * y + e, b * x + d * y + f]) } }
  drawSkin(pen as never, [null, null] as never, 64, { x: 0, y: 0, w: 40, h: 80 })
  const xs = corners.map(([x]) => x), ys = corners.map(([, y]) => y)
  expect([Math.min(...xs) >= FIGURE.left, Math.max(...xs) <= FIGURE.left + FIGURE.width, Math.min(...ys) >= FIGURE.top, Math.max(...ys) <= FIGURE.top + FIGURE.height]).toEqual([true, true, true, true])
  // six boxes with two layers and three sides each; the last one is the front of the hat
  expect([parts.length, parts.at(-1), parts.at(-4)]).toEqual([36, [40, 8, 8, 8], [8, 8, 8, 8]])
})

test('our own skin covers every side that can be seen', () => {
  const b = plainSkin()
  expect([b.width, b.height]).toEqual([64, 64])
  for (const [x, y] of [[8, 8], [8, 0], [16, 8], [20, 20], [44, 20], [36, 52], [4, 20], [20, 52], [28, 24]] as const) expect(b.px[y * 64 + x]! >>> 24).toBe(255)
})
