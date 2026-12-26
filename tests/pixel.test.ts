import { deflateSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bytesOf, createBitmap, cut, fromHsv, over, parseHex, rgba, toHex, toHsv } from '../src/core/pixel/image.ts'
import { decodePng, decodeTga, encodePicture, encodePng, isPng } from '../src/core/pixel/png.ts'
import { ellipse, lasso, line, pixelPerfect, rectangle, similar, type Plot } from '../src/core/pixel/shapes.ts'
import { flipX, outline, rotate, rotate90, scale2x, scaleTo, toPalette, wrap } from '../src/core/pixel/transform.ts'
import { PixelDoc } from '../src/core/pixel/doc.ts'
import { PALETTES, readPalette, writeHex } from '../src/core/pixel/palette.ts'

const RED = rgba(255, 0, 0), BLUE = rgba(0, 0, 255)

/** Draws with "#" and returns the rows, so that a failing test shows the picture. */
function picture(w: number, h: number, draw: (plot: Plot) => void): string[] {
  const rows = Array.from({ length: h }, () => Array<string>(w).fill('.'))
  draw((x, y) => {
    if (rows[y]?.[x] === undefined) throw new Error(`outside: ${x}, ${y}`)
    rows[y]![x] = '#'
  })
  return rows.map((r) => r.join(''))
}

const bitmap = (rows: string[]) => createBitmap(rows[0]!.length, rows.length, Uint32Array.from(rows.join(''), (c) => (c === '#' ? RED : c === 'b' ? BLUE : 0)))
const rows = (b: { width: number; height: number; px: Uint32Array }) =>
  Array.from({ length: b.height }, (_, y) => Array.from(b.px.subarray(y * b.width, (y + 1) * b.width), (c) => (c === RED ? '#' : c === BLUE ? 'b' : c ? '?' : '.')).join(''))

describe('colors', () => {
  it('reads and writes hex', () => {
    expect(toHex(parseHex('#f0a')!)).toBe('#ff00aa')
    expect(toHex(parseHex('12345678')!)).toBe('#12345678')
    expect(parseHex('red')).toBeNull()
  })
  it('goes to HSV and back without loss', () => {
    for (const c of [RED, BLUE, rgba(12, 200, 77), rgba(128, 128, 128), rgba(1, 2, 3)]) expect(fromHsv(...toHsv(c))).toBe(c)
  })
  it('blends', () => {
    expect(over(BLUE, RED)).toBe(RED)
    expect(over(BLUE, RED, 0.5)).toBe(rgba(128, 0, 128))
    expect(over(0, rgba(255, 0, 0, 100))).toBe(rgba(255, 0, 0, 100))
  })
})

describe('png', () => {
  it('keeps every bit, also colors under transparent pixels', () => {
    const b = createBitmap(37, 11)
    const bytes = bytesOf(b)
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 73 + (i >> 3)) & 255
    expect(decodePng(encodePng(b)).px).toEqual(b.px)
  })
  it('writes what other programs can read', () => {
    const file = encodePng(bitmap(['#.', '.b']))
    expect([...file.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    expect(new TextDecoder('latin1').decode(file.subarray(-8, -4))).toBe('IEND')
  })
  it('reads palettes with two bits per pixel', () => {
    const chunk = (name: string, body: number[] | Uint8Array) => [0, 0, body.length >> 8, body.length & 255, ...Buffer.from(name), ...body, 0, 0, 0, 0]
    const file = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...chunk('IHDR', [0, 0, 0, 3, 0, 0, 0, 1, 2, 3, 0, 0, 0]), ...chunk('PLTE', [0, 0, 0, 255, 0, 0, 0, 0, 255]), ...chunk('tRNS', [0]), ...chunk('IDAT', deflateSync(Uint8Array.from([0, 0b00_01_10_00]))), ...chunk('IEND', [])])
    expect([...decodePng(file).px]).toEqual([0, RED, BLUE])
  })
  it('refuses broken files', () => {
    expect(() => decodePng(new Uint8Array(50))).toThrow('not a PNG')
    expect(() => decodePng(encodePng(bitmap(['#'])).subarray(0, 50))).toThrow()
  })
  it('reads TGA from bottom to top', () => {
    const file = new Uint8Array(18 + 8)
    file.set([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 2, 0, 32, 8, /* first row = lowest, b g r a */ 255, 0, 0, 255, 0, 0, 255, 255])
    expect(rows(decodeTga(file))).toEqual(['#', 'b'])
  })
})

describe('shapes', () => {
  it('draws lines', () => {
    expect(picture(5, 3, (p) => line(0, 0, 4, 2, p))).toEqual(['#....', '.##..', '...##'])
    expect(picture(3, 3, (p) => line(2, 2, 0, 0, p))).toEqual(['#..', '.#.', '..#'])
  })
  it('draws boxes', () => expect(picture(4, 3, (p) => rectangle(3, 2, 0, 0, false, p))).toEqual(['####', '#..#', '####']))
  it('draws round shapes that touch all sides and are symmetric', () => {
    for (const [w, h] of [[8, 8], [7, 7], [16, 9], [5, 12], [1, 6], [2, 2], [24, 24]] as const) {
      for (const filled of [true, false]) {
        const p = picture(w, h, (plot) => ellipse(0, 0, w - 1, h - 1, filled, plot))
        expect(p.at(0)).toContain('#')
        expect(p.at(-1)).toContain('#')
        expect(p.some((r) => r[0] === '#') && p.some((r) => r.at(-1) === '#')).toBe(true)
        expect(p.map((r) => [...r].reverse().join(''))).toEqual(p)
        expect([...p].reverse()).toEqual(p)
      }
    }
    expect(picture(8, 8, (p) => ellipse(0, 0, 7, 7, false, p))).toEqual(['..####..', '.#....#.', '#......#', '#......#', '#......#', '#......#', '.#....#.', '..####..'])
  })
  it('removes corners from hand-drawn lines', () => {
    const path = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }]
    expect(pixelPerfect(path)).toEqual([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 1 }])
    const straight = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }]
    expect(pixelPerfect(straight)).toEqual(straight)
  })
  it('fills up to the border and stays inside the area', () => {
    const b = bitmap(['..#..', '..#..', '.##..', '#....'])
    const all = { x: 0, y: 0, w: 5, h: 4 }
    expect([...similar(b, 0, 0, all, 0, true)].join('')).toBe('11000' + '11000' + '10000' + '00000')
    expect([...similar(b, 4, 0, all, 0, true)].join('')).toBe('00011' + '00011' + '00011' + '01111')
    expect([...similar(b, 0, 0, all, 0, false)].filter(Boolean)).toHaveLength(15)
    expect([...similar(b, 0, 0, { x: 0, y: 0, w: 2, h: 2 }, 0, true)].filter(Boolean)).toHaveLength(4)
  })
  it('selects with the lasso', () => {
    const m = lasso([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }], 6, 6)
    expect([...m].filter(Boolean)).toHaveLength(25)
  })
})

describe('transforms', () => {
  const b = bitmap(['##.', 'b..'])
  it('turns and mirrors', () => {
    expect(rows(flipX(b))).toEqual(['.##', '..b'])
    expect(rows(rotate90(b))).toEqual(['b#', '.#', '..'])
    expect(rows(rotate(b, 360))).toEqual(rows(b))
    expect(rows(rotate(b, 180))).toEqual(['..b', '.##'])
    expect(rows(wrap(b, 1, 1))).toEqual(['.b.', '.##'])
  })
  it('scales without new colors', () => {
    expect(rows(scaleTo(bitmap(['#b']), 4, 2))).toEqual(['##bb', '##bb'])
    expect(new Set(scale2x(bitmap(['#b.', '.#b', '..#'])).px)).toEqual(new Set([RED, BLUE, 0]))
    expect(new Set(rotate(bitmap(['###', '#b#', '###']), 30).px)).toEqual(new Set([RED, BLUE, 0]))
  })
  it('outlines', () => expect(rows(outline(bitmap(['...', '.#.', '...']), BLUE, false))).toEqual(['.b.', 'b#b', '.b.']))
  it('maps to a palette and keeps transparency', () => expect([...toPalette(createBitmap(2, 1, Uint32Array.of(rgba(250, 10, 10, 90), 0)), [RED, BLUE]).px]).toEqual([rgba(255, 0, 0, 90), 0]))
})

describe('document', () => {
  const dot = (doc: PixelDoc, x: number, y: number, c = RED, join = false) => doc.edit('Pencil', { x, y, w: 1, h: 1 }, (b) => (b.px[y * b.width + x] = c), join)
  it('undoes and redoes strokes and layers in any mix', () => {
    const doc = new PixelDoc(createBitmap(3, 2))
    dot(doc, 0, 0)
    doc.addLayer()
    dot(doc, 1, 0, BLUE)
    doc.transformAll('Flip', flipX)
    dot(doc, 0, 1)
    const end = rows(doc.flatten())
    expect(end).toEqual(['.b#', '#..'])
    const seen = [end]
    while (doc.canUndo) {
      doc.undo()
      seen.push(rows(doc.flatten()))
    }
    expect(seen.map((s) => s[0])).toEqual(['.b#', '.b#', '#b.', '#..', '#..', '...'])
    while (doc.canRedo) doc.redo()
    expect(rows(doc.flatten())).toEqual(end)
  })
  it('joins the pieces of one stroke into one step', () => {
    const doc = new PixelDoc(createBitmap(4, 4))
    dot(doc, 0, 0)
    dot(doc, 3, 3, RED, true)
    dot(doc, 0, 0, BLUE, true)
    expect(doc.history.steps.map((s) => s.label)).toEqual(['Pencil'])
    doc.undo()
    expect(doc.flatten().px.every((c) => c === 0)).toBe(true)
    doc.redo()
    expect(rows(doc.flatten())).toEqual(['b...', '....', '....', '...#'])
  })
  it('changes only what is selected', () => {
    const doc = new PixelDoc(createBitmap(3, 1))
    doc.setSelection(Uint8Array.of(0, 1, 0))
    doc.edit('Fill', doc.bounds, (b) => b.px.fill(RED))
    expect(rows(doc.flatten())).toEqual(['.#.'])
    expect(doc.copySelection()).toMatchObject({ x: 1, y: 0, bitmap: { width: 1 } })
  })
  it('keeps the flat picture right after partial changes', () => {
    const doc = new PixelDoc(createBitmap(8, 8))
    doc.flatten()
    doc.addLayer()
    doc.setLayer(doc.active, { opacity: 0.5 })
    dot(doc, 2, 2)
    dot(doc, 5, 5, BLUE)
    const kept = doc.flatten().px.slice()
    const fresh = new PixelDoc(createBitmap(1, 1))
    fresh.restructure('copy', () => Object.assign(fresh, { width: 8, height: 8, layers: doc.layers }))
    expect(kept).toEqual(fresh.flatten().px)
  })
  it('does not draw on locked layers', () => {
    const doc = new PixelDoc(createBitmap(1, 1))
    doc.setLayer(doc.active, { locked: true })
    expect(dot(doc, 0, 0)).toBe(false)
  })
  it('handles frames', () => {
    const doc = new PixelDoc(bitmap(['#', 'b']))
    doc.setCells({ kind: 'frames', w: 1, h: 1 })
    doc.addFrame(0, true)
    expect(rows(doc.flatten())).toEqual(['#', '#', 'b'])
    doc.moveFrame(2, 0)
    doc.removeFrame(1)
    expect(rows(doc.flatten())).toEqual(['b', '#'])
    expect(doc.cellRect(1)).toEqual({ x: 0, y: 1, w: 1, h: 1 })
    doc.undo()
    expect(doc.cellCount).toBe(3)
  })
  it('merges layers to the same picture', () => {
    const doc = new PixelDoc(bitmap(['#b']))
    doc.addLayer('top', bitmap(['.#']))
    doc.setLayer(doc.active, { opacity: 0.4 })
    const before = doc.flatten().px.slice()
    doc.mergeDown(doc.active)
    expect(doc.layers).toHaveLength(1)
    expect(doc.flatten().px).toEqual(before)
  })
})

describe('palettes', () => {
  it('reads the common formats', () => {
    expect(readPalette('a.hex', 'ff0000\n0000ff\n').colors).toEqual([RED, BLUE])
    expect(readPalette('a.gpl', 'GIMP Palette\nName: Two\nColumns: 2\n#\n255 0 0\tred\n  0   0 255 blue')).toEqual({ name: 'Two', colors: [RED, BLUE] })
    expect(readPalette('a.pal', 'JASC-PAL\n0100\n2\n255 0 0\n0 0 255').colors).toEqual([RED, BLUE])
    expect(() => readPalette('x.hex', 'hello')).toThrow('no colors')
  })
  it('has valid built-in ones', () => {
    for (const p of PALETTES) expect(readPalette('x', writeHex(p)).colors).toEqual(p.colors)
    expect(PALETTES[0]!.colors).toHaveLength(32)
  })
})

it('opens and saves a real icon without changing a pixel', () => {
  const file = readFileSync(new URL('./fixtures/panel.png', import.meta.url))
  const b = decodePng(file)
  expect([b.width, b.height]).toEqual([16, 16])
  expect(decodePng(encodePng(b)).px).toEqual(b.px)
  expect(cut(b, { x: 0, y: 0, w: 16, h: 16 }).px).toEqual(b.px)
})

it('a TGA picture stays one when it is written, with every color and transparency', () => {
  const b = createBitmap(3, 2)
  b.px.set([0xff0000ff, 0x80123456, 0, 0x01ffffff, 0xff00ff00, 0x7f7f7f7f])
  const file = encodePicture('textures/items/a.tga', b), again = decodeTga(file)
  expect([isPng(file), again.width, again.height, [...again.px]]).toEqual([false, 3, 2, [...b.px]])
  expect(isPng(encodePicture('textures/items/a.png', b))).toBe(true)
})
