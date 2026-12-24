import { describe, expect, it } from 'vitest'
import { FIELDS, inSheet, isAlphabet, newSheet, PAGES, pageOf, sheetPath, usedFields } from '../src/core/pixel/glyphs.ts'
import { alpha } from '../src/core/pixel/image.ts'
import { letter } from '../src/core/ui/font.ts'

describe('glyph sheets', () => {
  it('begin empty or with letters, in every size', () => {
    for (const f of FIELDS) {
      expect(usedFields(newSheet(f, false)).some(Boolean)).toBe(false)
      const b = newSheet(f, true), used = usedFields(b)
      expect([b.width, b.height]).toEqual([f * 16, f * 16])
      expect([...'AZaz09!~'].every((c) => used[c.charCodeAt(0)])).toBe(true)
      expect([0, 0x20, 0x7f, 0x80, 0xff].some((c) => used[c])).toBe(false)
      expect(isAlphabet(used)).toBe(true)
      // the letter A, pixel by pixel, at its place
      const l = letter('A')!, k = f / 8, at = (x: number, y: number) => !!alpha(b.px[(4 * f + y) * b.width + f + x]!)
      for (let y = 0; y < f; y++) for (let x = 0; x < f; x++) expect(at(x, y)).toBe(!!((l.rows[Math.floor(y / k)]! >> Math.floor(x / k)) & 1))
    }
  })
  it('know their place, and there are 25 of them', () => {
    expect(PAGES).toHaveLength(25)
    expect(new Set(PAGES).size).toBe(25)
    expect(PAGES.map((p) => pageOf(sheetPath(p)))).toEqual(PAGES)
    expect(sheetPath(PAGES[0]!)).toBe('font/glyph_E2.png')
  })
  it('write texts with their letters and leave the rest', () => {
    const used = usedFields(newSheet(8, true))
    expect(inSheet('Go ไป!', 0xe2, used)).toBe('\ue247\ue26f ไป\ue221')
    expect(inSheet('Go', 0xe2, used.map(() => false))).toBe('Go')
  })
})
