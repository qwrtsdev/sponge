import { expect, it } from 'vitest'
import { onPixels, stretch } from '../src/core/ui/paint.ts'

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
