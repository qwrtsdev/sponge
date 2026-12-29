import { describe, expect, it } from 'vitest'
import { around, arrange } from '../src/core/ui/arrange.ts'

const box = (x: number, y: number, w = 10, h = 10) => ({ x, y, w, h })
describe('arrange', () => {
  const some = [box(0, 5), box(40, 0, 20, 30), box(90, 7)]
  it('lines boxes up with one of them', () => {
    expect(arrange(some, 'x-start', some[1]!).map((m) => m.x)).toEqual([40, 0, -50])
    expect(arrange(some, 'x-end', some[1]!).map((m) => m.x)).toEqual([50, 0, -40])
    expect(arrange(some, 'y-middle', some[1]!)).toEqual([{ x: 0, y: 5 }, { x: 0, y: 0 }, { x: 0, y: 3 }])
    expect(arrange([box(3, 3)], 'x-middle', box(0, 0, 100, 100))).toEqual([{ x: 42, y: 0 }])
  })
  it('lines them up with the outermost one', () => {
    expect(around(some)).toEqual(box(0, 0, 100, 30))
    expect(arrange(some, 'x-end', around(some)).map((m) => m.x)).toEqual([90, 40, 0])
  })
  it('makes the gaps the same, in any order', () => {
    // from 0 to 100 with 40 in boxes: two gaps of 30
    expect(arrange([some[2]!, some[0]!, some[1]!], 'x-spread', some[0]!).map((m) => m.x)).toEqual([0, 0, 0])
    expect(arrange([box(0, 0), box(12, 0), box(17, 0), box(90, 0)], 'x-spread', box(0, 0)).map((m) => m.x)).toEqual([0, 18, 43, 0])
    // boxes that overlap keep the same overlap
    expect(arrange([box(0, 0, 30), box(2, 0, 30), box(20, 0, 30)], 'x-spread', box(0, 0)).map((m) => m.x)).toEqual([0, 8, 0])
  })
})
