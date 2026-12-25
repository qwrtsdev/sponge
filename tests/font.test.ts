import { expect, it } from 'vitest'
import { LETTERS, letter } from '../src/core/ui/font.ts'
import { layoutText } from '../src/core/ui/text.ts'

const write = (text: string): string[] => Array.from({ length: 8 }, (_, y) => [...text].map((c) => { const l = letter(c)!; return Array.from({ length: l.width + 1 }, (_, x) => ((l.rows[y]! >> x) & 1 ? '#' : '.')).join('') }).join('').slice(0, -1))

it('writes as the game does', () => {
  // read out of a screenshot of the game on an iPad, 4 pixels of the screen for one of the menu. The space after the last letter counts for the width
  expect(write('Daily rewards')).toMatchInlineSnapshot(`
    [
      "####........#.#..............................................#......",
      "#...#.........#..............................................#......",
      "#...#..###..#.#..#...#.....#.##...###..#...#..###..#.##...##.#..####",
      "#...#.....#.#.#..#...#.....##..#.#...#.#...#.....#.##..#.#..##.#....",
      "#...#..####.#.#..#...#.....#.....#####.#.#.#..####.#.....#...#..###.",
      "#...#.#...#.#.#...####.....#.....#.....#.#.#.#...#.#.....#...#.....#",
      "####...####.#..#.....#.....#......####..####..####.#......####.####.",
      ".................####...............................................",
    ]
  `)
  expect([layoutText('Daily rewards', Infinity, { ten: false })[0]!.width, layoutText('27/28 Message that slides in', Infinity, { ten: false })[0]!.width]).toEqual([69, 145])
})

it('knows the letters of a keyboard and those with accents', () => {
  for (let c = 33; c < 127; c++) expect(letter(String.fromCharCode(c)), String.fromCharCode(c)).not.toBeNull()
  expect(letter('É')!.top.some(Boolean)).toBe(true)
  expect([letter('E')!.top, letter('ก')]).toEqual([[0, 0, 0], null])
  expect(new Set(LETTERS).size).toBe(LETTERS.length)
})
