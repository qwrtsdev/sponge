import { describe, expect, it } from 'vitest'
import { insert, move, nodeAt, parse, pathAt, remove, rename, set, stringify } from '../src/core/json.ts'

const FILE = `{
  // the main screen
  "namespace": "a",
  "panel": {
    "type": "panel", // a box
    "size": [100, 20],
    "controls": [
      { "one@a.x": { "layer": 1 } },
      // about two
      { "two": { "type": "image" } }
    ]
  }
}
`
const ok = (text: string) => {
  expect(parse(text).problems).toEqual([])
  return parse(text).value as never
}

describe('json with comments', () => {
  it('reads comments, trailing commas and reports mistakes', () => {
    expect(parse('{"a": [1, 2,], /* x */ }').problems).toEqual([])
    expect(parse('{"a" 1}').problems[0]!.message).toContain('colon')
    expect(parse('{"a": 1 "b": 2}').problems[0]!.message).toContain('comma')
    expect(parse('').problems).toEqual([])
  })
  it('is not fooled by special keys', () => {
    const v = parse('{"__proto__": {"x": 1}, "constructor": 2}').value as Record<string, unknown>
    expect(Object.keys(v)).toEqual(['__proto__', 'constructor'])
    expect(({} as { x?: number }).x).toBeUndefined()
  })
  it('changes one value and nothing else', () => {
    expect(set(FILE, ['panel', 'size'], [90, '100% - 4px'])).toBe(FILE.replace('[100, 20]', '[90, "100% - 4px"]'))
    expect(set(FILE, ['panel', 'controls', 0, 'one@a.x', 'layer'], 5)).toBe(FILE.replace('"layer": 1', '"layer": 5'))
  })
  it('adds properties where they fit', () => {
    expect(set(FILE, ['panel', 'controls', 0, 'one@a.x', 'alpha'], 0.5)).toBe(FILE.replace('"layer": 1', '"layer": 1, "alpha": 0.5'))
    expect(set(FILE, ['panel', 'alpha'], 0.5)).toBe(FILE.replace('    ]\n  }', '    ],\n    "alpha": 0.5\n  }'))
    expect(set('{}', ['a', 'b'], 1)).toBe('{\n  "a": { "b": 1 }\n}')
    expect(ok(set('{\n  "a": 1, // one\n}', ['b'], 2))).toEqual({ a: 1, b: 2 })
    expect(set('{\n  "a": 1 // one\n}', ['b'], 2)).toBe('{\n  "a": 1, // one\n  "b": 2\n}')
  })
  it('removes with comma and line', () => {
    expect(remove(FILE, ['panel', 'size'])).toBe(FILE.replace('    "size": [100, 20],\n', ''))
    expect(remove(FILE, ['panel', 'type'])).toBe(FILE.replace('    "type": "panel", // a box\n', ''))
    expect(ok(remove(FILE, ['panel', 'controls', 1]))).toMatchObject({ panel: { controls: [{ 'one@a.x': { layer: 1 } }] } })
    expect(remove('{ "a": 1, "b": 2 }', ['a'])).toBe('{ "b": 2 }')
    expect(remove('{ "a": 1, "b": 2 }', ['b'])).toBe('{ "a": 1 }')
    expect(remove('{ "a": 1 }', ['a'])).toBe('{}')
    expect(remove(FILE, ['nothing', 'here'])).toBe(FILE)
  })
  it('inserts items in order', () => {
    for (const [at, names] of [[0, ['x', 'one@a.x', 'two']], [1, ['one@a.x', 'x', 'two']], [2, ['one@a.x', 'two', 'x']], [99, ['one@a.x', 'two', 'x']]] as const) {
      const v = ok(insert(FILE, ['panel', 'controls'], at, { x: {} })) as { panel: { controls: object[] } }
      expect(v.panel.controls.map((c) => Object.keys(c)[0])).toEqual(names)
    }
    expect(insert(FILE, ['panel', 'controls'], 1, { x: {} })).toContain('// about two')
    expect(ok(insert('{ "a": {} }', ['a', 'controls'], 0, { x: {} }))).toEqual({ a: { controls: [{ x: {} }] } })
  })
  it('breaks a line that gets too long', () => {
    const text = `{\n  "a": [${Array(20).fill('"long"').join(', ')}]\n}`
    const v = insert(text, ['a'], 3, 'x'.repeat(20))
    expect(v.split('\n').length).toBeGreaterThan(20)
    expect((ok(v) as { a: string[] }).a).toHaveLength(21)
  })
  it('renames in place', () => expect(rename(FILE, ['panel', 'controls', 0, 'one@a.x'], 'uno@a.x')).toBe(FILE.replace('one@a.x', 'uno@a.x')))
  it('moves items inside one list and into others', () => {
    const names = (t: string) => (ok(t) as { panel: { controls: object[] } }).panel.controls.map((c) => Object.keys(c)[0])
    expect(names(move(FILE, ['panel', 'controls', 0], ['panel', 'controls'], 2))).toEqual(['two', 'one@a.x'])
    expect(names(move(FILE, ['panel', 'controls', 1], ['panel', 'controls'], 0))).toEqual(['two', 'one@a.x'])
    expect(move(FILE, ['panel', 'controls', 0], ['panel', 'controls'], 1)).toBe(FILE)
    // into its next sibling, whose index changes meanwhile
    const inner = ok(move(FILE, ['panel', 'controls', 0], ['panel', 'controls', 1, 'two', 'controls'], 0))
    expect(inner).toMatchObject({ panel: { controls: [{ two: { type: 'image', controls: [{ 'one@a.x': { layer: 1 } }] } }] } })
    expect(() => move(FILE, ['panel', 'controls', 0], ['panel', 'controls', 0, 'one@a.x', 'controls'], 0)).toThrow('itself')
  })
  it('finds the value at the cursor', () => {
    expect(pathAt(parse(FILE).root, FILE.indexOf('"image"') + 2)).toEqual(['panel', 'controls', 1, 'two', 'type'])
    expect(nodeAt(parse(FILE).root, ['panel', 'size', 1])!.value).toBe(20)
  })
  it('writes like a person', () => {
    expect(stringify({ size: [1, 2], a: { b: true } })).toBe('{ "size": [1, 2], "a": { "b": true } }')
    expect(stringify({ type: 'panel', controls: [{ x: {} }] })).toBe('{\n  "type": "panel",\n  "controls": [{ "x": {} }]\n}')
    expect(stringify(0.1 + 0.2)).toBe('0.3')
  })
})

it('a comment ends at its own end, and not at that of a later one', () => {
  const text = '{ "a": [1, 2 /* two */ ] /* list */ , "b": 3 }'
  expect(parse(remove(text, ['a', 1])).value).toEqual({ a: [1], b: 3 })
  expect(parse(insert(text, ['a'], 2, 9)).value).toEqual({ a: [1, 2, 9], b: 3 })
  expect(parse(move(text, ['a', 1], ['a'], 0)).value).toEqual({ a: [2, 1], b: 3 })
})
