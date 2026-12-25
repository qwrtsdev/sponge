import { expect, it } from 'vitest'
import { left, onPixels, stretch } from '../src/core/ui/paint.ts'

it('parts of a picture meet on whole pixels at every zoom, without a gap', () => {
  for (const zoom of [0.4, 1.3, 3.37, 9.43, 17.29]) {
    const m = { a: zoom, d: zoom, e: 13, f: -7 }, screen = (v: number, move: number) => v * zoom + move
    // the three columns and rows of a stretched picture: border, middle, border
    const parts = [[100, 3], [103, 74], [177, 3]].map(([at, size]) => onPixels(m, at!, at!, size!, size!))
    for (const [x, y, w, h] of parts) for (const edge of [screen(x, 13), screen(x + w, 13), screen(y, -7), screen(y + h, -7)]) expect(edge).toBeCloseTo(Math.round(edge), 6)
    if (zoom > 1) for (const i of [0, 1]) expect(parts[i]![0] + parts[i]![2]).toBeCloseTo(parts[i + 1]![0], 6)
    // nothing disappears, however small
    expect(Math.min(...parts.map((p) => p[2] * zoom))).toBeGreaterThan(0.99)
  }
})

it('a picture that is nothing but borders still fills its middle', () => {
  // textures/ui/control of the game, the dark sheet of every form: 2 x 2 pixels with borders of 1
  expect([[0, 1], [1, 1], [1, 2]].map(([a, b]) => stretch(a!, b!, 2))).toEqual([[0, 1], [0, 1], [1, 1]])
  expect(stretch(3, 9, 12)).toEqual([3, 6])
  expect(stretch(0, 0, 4)).toEqual([0, 1])
})

it('a bar is cut like in the game', () => {
  const bar = { x: 10, y: 5, w: 100, h: 8 }
  // measured in the game with a white picture of 2 x 2: half from 1 to 50 percent, all of it at 75 and 99
  expect([1, 50, 75, 99].map((v) => left(bar, 'left', (100 - v) * 0.01, null, [2, 2])[2])).toEqual([50, 50, 100, 100])
  // "White" is only borders: one line on the side that stays, whatever the value
  expect(left(bar, 'left', 0.35, [1, 1, 1, 1], null)).toEqual([10, 5, 1, 8])
  expect(left(bar, 'down', 0.5, [1, 1, 1, 1], null)).toEqual([10, 12, 100, 1])
  expect(left(bar, 'center', 0.5, [1, 1, 1, 1], null).slice(2)).toEqual([0, 0])
  // with "clip_pixelperfect": false it follows the value
  expect(left(bar, 'left', 0.35, null, null)).toEqual([10, 5, 65, 8])
  expect(left(bar, 'right', 0.25, null, null)).toEqual([35, 5, 75, 8])
  expect(left(bar, 'up', 0.5, null, null)).toEqual([10, 5, 100, 4])
})
