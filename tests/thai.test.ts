import { expect, it } from 'vitest'
import { textBitmap } from '../src/core/pixel/letters.ts'
import { tagBitmap, tagTop, WIDEST } from '../src/core/pixel/tags.ts'
import { thaiLetter } from '../src/core/pixel/thai.ts'

const draw = (text: string) => { const { bitmap: b, missing, above } = textBitmap({ text, color: 0xffffffff, bold: false, shadow: false, scale: 1 }); return { missing, above, rows: Array.from({ length: b!.height }, (_, y) => Array.from({ length: b!.width }, (_, x) => (b!.px[y * b!.width + x] ? '#' : '.')).join('')) } }

it('stacks what stands above and below a Thai letter', () => {
  // a tone is lower without a vowel, and aside from a tall letter
  const ys = (text: string) => thaiLetter([...text]).pieces.map((p) => p.y), xs = (text: string) => thaiLetter([...text]).pieces.map((p) => p.x)
  expect([ys('ก่'), ys('กี่'), ys('กู่')]).toEqual([[2, -2], [2, -2, -5], [2, 8, -2]])
  expect(xs('ป้')[1]).toBe(xs('ก้')[1]! - 2)
  // น้ำ is one letter with a ring, a tone above that, and what follows them
  expect(thaiLetter([...'น้ำ'])).toMatchObject({ count: 3, width: 9, pieces: [{ y: 2 }, { y: -2 }, { y: -5 }, { x: 6, y: 2 }] })
  // ญ loses its tail for a vowel below
  expect(thaiLetter([...'ญ']).pieces[0]!.rows).not.toEqual(thaiLetter([...'ญุ']).pieces[0]!.rows)
})
it('writes Thai on the line of the other letters', () => {
  const { missing, above, rows } = draw('Hที่')
  expect([missing, above]).toEqual([[], 5])
  expect(rows).toEqual([
    '..........#',
    '..........#',
    '...........',
    '..........#',
    '........##.',
    '#...#..#...',
    '#...#......',
    '#####.##..#',
    '#...#.##..#',
    '#...#..#.##',
    '#...#..##.#',
    '#...#..#..#',
    '...........',
  ])
  expect(draw('漢').missing).toEqual(['漢'])
})
it('makes a tag as high as its words, and its letters stay on the line', () => {
  const tag = (text: string) => tagBitmap({ text, fill: '#c8102e', end: null, ink: '#ffffff', capitals: true })!
  expect([tag('VIP').height, tag('ที่ปรึกษา').height > 12]).toEqual([9, true])
  expect(tagTop(tag('ที่ปรึกษา'), WIDEST)).toBe(tagTop(tag('VIP'), WIDEST)! - 5)
})
