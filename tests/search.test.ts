import { describe, expect, it } from 'vitest'
import { Pack } from '../src/core/pack/pack.ts'
import { hitsIn, replaceIn, searcher, searchPack } from '../src/core/search.ts'

const plain = { exact: false, word: false, pattern: false }, bytes = (s: string) => new TextEncoder().encode(s)
const text = '{\n  "title": "#title_text",\n  "Title2": "(title * 2)"\n}\n'
describe('search in all files', () => {
  it('finds with line and place', () => {
    const hits = hitsIn(text, searcher('title', plain))
    expect(hits.map((h) => [h.line, text.slice(h.from, h.to), h.around.slice(h.at, h.at + 5)])).toEqual([[2, 'title', 'title'], [2, 'title', 'title'], [3, 'Title', 'Title'], [3, 'title', 'title']])
    expect(hits[0]!.around).toBe('"title": "#title_text",')
    expect(hitsIn(text, searcher('title', { ...plain, exact: true }))).toHaveLength(3)
    expect(hitsIn(text, searcher('title', { ...plain, word: true })).map((h) => h.line)).toEqual([2, 3])
    expect(hitsIn(text, searcher('(title * 2)', plain))).toHaveLength(1) // signs mean themselves
    expect(hitsIn('"100% - 4px/2"', searcher('100% - 4px/2', plain))).toHaveLength(1)
  })
  it('understands patterns and says when one is wrong', () => {
    expect(hitsIn(text, searcher('"(\\w+)":', { ...plain, pattern: true }))).toHaveLength(2)
    expect(hitsIn(text, searcher('z*', { ...plain, pattern: true }))).toEqual([])
    expect(() => searcher('(', { ...plain, pattern: true })).toThrow(/pattern/)
  })
  it('replaces all or one', () => {
    const o = { ...plain, pattern: true }, find = searcher('"(\\w+)":', o)
    expect(replaceIn(text, find, '"my_$1":', o)).toContain('"my_title": "#title_text",\n  "my_Title2":')
    expect(replaceIn(text, find, '"my_$1":', o, hitsIn(text, find)[1])).toContain('"title": "#title_text",\n  "my_Title2":')
    expect(replaceIn('a a', searcher('a', plain), '$1 $&', plain)).toBe('$1 $& $1 $&') // no surprises without patterns
  })
  it('leaves pictures alone', () => {
    const pack = new Pack([['ui/a.json', bytes(text)], ['b.png', bytes('title')], ['texts/en_US.lang', bytes('pack.name=Title')]])
    expect(searchPack(pack, searcher('title', plain)).map((f) => [f.path, f.hits.length])).toEqual([['texts/en_US.lang', 1], ['ui/a.json', 4]])
  })
})

it('replaces one hit of a pattern that looks at what stands around it', () => {
  const o = { exact: true, word: false, pattern: true }, find = searcher('(\\w+)(?= two)', o), text = 'one one two', hit = hitsIn(text, find)[0]!
  expect(replaceIn(text, find, '<$1>', o, hit)).toBe('one <one> two')
})
