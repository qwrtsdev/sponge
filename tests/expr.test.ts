import { describe, expect, it } from 'vitest'
import { evaluate, namesIn, parseExpr, type Value } from '../src/core/ui/expr.ts'
import { parseLength } from '../src/core/ui/size.ts'

const data: Record<string, Value> = { '#title_text': 'nr|g|p|LOBBIES', '#n': 5, '#empty': '', '$layout': 'nr|g|', '#yes': true }
const run = (text: string) => evaluate(parseExpr(text), (n) => data[n])

describe('expressions', () => {
  it('finds markers in a title, as server menus do', () => {
    expect(run('(not ((#title_text - $layout) = #title_text))')).toBe(true)
    expect(run("(not ((#title_text - 'nr|s|') = #title_text))")).toBe(false)
    expect(run("((#title_text - 'nr|g|') - 'p|')")).toBe('LOBBIES')
    expect(run("(not (#empty = ''))")).toBe(false)
  })
  it('calculates', () => {
    expect(run('(#n * 2 + 1)')).toBe(11)
    expect(run('(#n * 1.5)')).toBe(5) // 1.5 counts as 1
    expect(run('(#n * .5)')).toBe(2.5)
    expect(run("('35' - 0)")).toBe(35)
    expect(run("('042' + '')")).toBe(42)
    expect(run("('a/b/c' / '/')")).toBe(2)
    expect(run('(7 / 2)')).toBe(3)
    expect(run('(not #n = 6)')).toBe(false) // reads as ((not #n) = 6)
    expect(run('(#n > 4 and not (#n = 6))')).toBe(true)
    expect(run('(-#n)')).toBe(-5)
    expect(run('(#n / 0)')).toBe(5)
    expect(run("('Level ' + #n)")).toBe('Level 5')
  })
  it('cuts text', () => {
    expect(run("('%.2s' * #title_text)")).toBe('nr')
    expect(run("('%.4s' * 'äöü')")).toBe('äö')
  })
  it('explains mistakes', () => {
    expect(() => parseExpr('(#a = 1')).toThrow('closing )')
    expect(() => parseExpr('(#a = 1))')).toThrow('too many')
    expect(() => parseExpr("(#a = 'x)")).toThrow('closing \'')
    expect(() => parseExpr('(#a #b)')).toThrow('operator')
    expect(() => parseExpr('')).toThrow('empty')
    expect(() => parseExpr('(#a >= 1)')).toThrow('(not (a < b))')
  })
  it('lists the names it uses', () => expect([...namesIn(parseExpr("(#a and ($b = 'x'))"))]).toEqual(['#a', '$b']))
})

describe('sizes', () => {
  it('reads every unit', () => {
    expect(parseLength(12)).toMatchObject({ px: 12, parent: 0 })
    expect(parseLength('100% - 4px')).toMatchObject({ px: -4, parent: 1 })
    expect(parseLength('100%c + 10%cm')).toMatchObject({ children: 1, biggestChild: 1, parent: 0 })
    expect(parseLength('50%y-2PX')).toMatchObject({ height: 0.5, px: -2 })
    expect(parseLength('100% - 10')).toMatchObject({ parent: 1, px: 0, loose: true })
    expect(parseLength('-5px')).toMatchObject({ px: -5 })
    expect(parseLength('default')).toMatchObject({ special: 'default' })
    expect(parseLength('100%sm')).toMatchObject({ sibling: 1 })
  })
  it('refuses nonsense', () => {
    for (const v of ['', 'big', '10 20', '5em', true, null]) expect(parseLength(v)).toBeNull()
  })
})
