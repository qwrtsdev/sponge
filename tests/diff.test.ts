import { describe, expect, it } from 'vitest'
import { diffLines, takeBack } from '../src/core/diff.ts'

const lines = (s: string) => [...s]
const show = (a: string, b: string) => diffLines(lines(a), lines(b)).map((h) => `${a.slice(h.a, h.b)}>${b.slice(h.c, h.d)}`)
describe('differences between lines', () => {
  it('are as small as possible', () => {
    expect(show('abc', 'abc')).toEqual([])
    expect(show('abcdef', 'abXdef')).toEqual(['c>X'])
    expect(show('abcdef', 'acdeZf')).toEqual(['b>', '>Z'])
    expect(show('', 'ab')).toEqual(['>ab'])
    expect(show('{a{b{c', '{a{x{b{c')).toEqual(['>x{']) // blocks that look alike do not confuse it
  })
  it('can be taken back one by one, in any order', () => {
    const letters = 'abcdefg'
    let seed = 7
    const next = (n: number) => (seed = (seed * 16807) % 2147483647) % n
    for (let k = 0; k < 200; k++) {
      const make = () => Array.from({ length: next(14) }, () => letters[next(4)]!), a = make()
      let b = make()
      for (let hunks = diffLines(a, b); hunks.length; hunks = diffLines(a, b)) {
        const before = hunks.length
        b = takeBack(a, b, hunks[next(hunks.length)]!)
        expect(diffLines(a, b).length).toBeLessThan(before)
      }
      expect(b).toEqual(a)
    }
  })
  it('stays fast for big files', () => {
    const a = Array.from({ length: 6_000 }, (_, i) => `line ${i % 900}`), b = a.map((l, i) => (i % 1_000 === 500 ? 'other' : l)), start = performance.now()
    expect(diffLines(a, b)).toHaveLength(6)
    expect(performance.now() - start).toBeLessThan(1_500)
  })
})
