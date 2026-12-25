import { describe, expect, it } from 'vitest'
import { alpha, createBitmap, parseHex, toHex, toHsv } from '../src/core/pixel/image.ts'
import { textBitmap } from '../src/core/pixel/letters.ts'
import { recolor, shades } from '../src/core/pixel/palette.ts'

const hex = (s: string) => parseHex(s)!
describe('shades', () => {
  it('go from dark to light with the color in the middle', () => {
    for (const c of ['f2cb4e', '2a4f9a', '808080', 'd94a3d']) {
      const all = shades(hex(c)), light = all.map((x) => { const [, s, v] = toHsv(x); return v * (1 - s / 2) })
      expect(all).toHaveLength(9)
      expect(all[4]).toBe(hex(c))
      expect(light).toEqual([...light].sort((a, b) => a - b))
    }
    expect(shades(hex('808080')).every((x) => toHsv(x)[1] === 0)).toBe(true) // gray stays gray
    expect(shades(0x80_00_00_ff).every((x) => alpha(x) === 0x80)).toBe(true)
  })
})
describe('recoloring', () => {
  const gold = ['6b4020', 'd69a3a', 'f2cb4e', 'fdf0a0'].map(hex), others = ['2a4f9a', '17141f', '9691a1'].map(hex)
  it('changes one family of colors and keeps its shading', () => {
    const out = recolor(createBitmap(8, 1, new Uint32Array([...gold, ...others, 0])), hex('f2cb4e'), hex('55dcd3'), 40)
    const after = [...out.px.slice(0, 4)]
    for (const c of after) expect(Math.abs(toHsv(c)[0] - 176)).toBeLessThan(25)
    expect(after.map((c) => toHsv(c)[2])).toEqual([...after.map((c) => toHsv(c)[2])].sort((a, b) => a - b))
    expect([...out.px.slice(4)].map(toHex)).toEqual([...others, 0].map(toHex))
    expect(toHex(out.px[2]!)).toBe('#55dcd3') // the chosen color becomes exactly the new one
  })
  it('can color gray things too', () => {
    const out = recolor(createBitmap(2, 1, new Uint32Array([hex('929292'), hex('2a4f9a')])), hex('929292'), hex('5aa54a'), 40)
    expect([...out.px].map(toHex)).toEqual(['#5aa54a', '#2a4f9a'])
  })
})
describe('lettering', () => {
  const draw = (more: object) => textBitmap({ text: 'Hi', color: hex('ffffff'), bold: false, shadow: false, scale: 1, ...more })
  const rows = (b: { width: number; height: number; px: Uint32Array }) => Array.from({ length: b.height }, (_, y) => [...b.px.slice(y * b.width, (y + 1) * b.width)].map((c) => (c ? '#' : '.')).join(''))
  it('draws the letters of the game', () => {
    expect(rows(draw({}).bitmap!)).toEqual(['#...#.#', '#...#..', '#####.#', '#...#.#', '#...#.#', '#...#.#', '#...#.#', '.......'])
    expect(draw({ scale: 3 }).bitmap).toMatchObject({ width: 21, height: 24 })
  })
  it('knows shadows, colors and new lines', () => {
    const b = draw({ text: '§ca\nb', shadow: true }).bitmap!
    expect([b.width, b.height]).toEqual([6, 19])
    expect(new Set([...b.px].filter(Boolean).map(toHex))).toEqual(new Set(['#ff5555', '#3f1515']))
    expect(draw({ text: 'aกb' }).missing).toEqual(['ก'])
    expect(draw({ text: '' }).bitmap).toBe(null)
  })
})
