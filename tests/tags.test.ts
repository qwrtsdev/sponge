import { expect, test } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import { alpha, toHex } from '../src/core/pixel/image.ts'
import { addTag, tagBitmap, tagTop, WIDEST, type Tag } from '../src/core/pixel/tags.ts'
import { letterTop } from '../src/core/ui/font.ts'

const RED: Tag = { text: 'Owner', fill: '#c8102e', end: null, ink: '#ffffff', capitals: true }

test('a tag is a plate with a word, as high as a line of text', () => {
  const b = tagBitmap(RED)!
  expect([b.height, b.width <= WIDEST, alpha(b.px[0]!), toHex(b.px[2 * b.width]!)]).toEqual([9, true, 0, '#c8102e'])
  expect(tagBitmap({ ...RED, text: 'demigods!!' })).not.toBeNull()
  expect([tagBitmap({ ...RED, text: 'A very long rank' }), tagBitmap({ ...RED, text: ' ' })]).toEqual([null, null])
  const two = tagBitmap({ ...RED, end: '#0000ff' })!
  expect(toHex(two.px[3 * two.width - 1]!)).toBe('#0000ff')
})

test('tags fill one sheet, and leave the sheets of others alone', () => {
  const p = createPack('A', '', () => 'x')
  p.writeBitmap('font/glyph_E2.png', tagBitmap(RED)!)
  const chars = [1, 2, 3].map(() => addTag(p, tagBitmap(RED)!))
  expect(chars).toEqual(['\ue300', '\ue301', '\ue302'])
  expect(p.bitmap('font/glyph_E3.png')!.width).toBe(1024)
  // the game puts the middle of a field on the middle of the line. In a photo of the game the first row of a 64 field is 28 pixels above the letters
  const sheet = p.bitmap('font/glyph_E3.png')!, rows = Array.from({ length: WIDEST }, (_, y) => y).filter((y) => alpha(sheet.px[y * sheet.width + 5]!))
  expect([letterTop(64), rows[0], rows.at(-1)]).toEqual([28, 27, 35])
  p.undo()
  expect(addTag(p, tagBitmap(RED)!)).toBe('\ue302')
})

test('fits into fields that are wide and high enough', () => {
  const small = tagBitmap({ ...RED, text: 'A' })!
  expect([tagTop(small, 8), tagTop(small, 16), tagTop(tagBitmap({ ...RED, text: 'OWNER' })!, 16)]).toEqual([null, 3, null])
  expect(tagTop(small, WIDEST)).toBe(27)
})
