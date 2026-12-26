import { describe, expect, it } from 'vitest'
import { putText, readTable, withLanguage } from '../src/core/pack/lang.ts'
import { Pack } from '../src/core/pack/pack.ts'

const bytes = (s: string) => new TextEncoder().encode(s)
describe('language table', () => {
  const en = '## Texts\nmenu.title=Games\t\t## the big one\nmenu.back=Back\n\nmenu.sum=1 + 1 = 2\n'
  it('puts all languages side by side', () => {
    const t = readTable(new Pack([['texts/th_TH.lang', bytes('menu.back=กลับ\nonly.thai=x\n')], ['texts/en_US.lang', bytes(en)], ['texts/languages.json', bytes('[]')]]))
    expect(t.languages).toEqual(['en_US', 'th_TH'])
    expect(t.rows).toEqual([{ key: 'menu.title', texts: { en_US: 'Games' } }, { key: 'menu.back', texts: { en_US: 'Back', th_TH: 'กลับ' } }, { key: 'menu.sum', texts: { en_US: '1 + 1 = 2' } }, { key: 'only.thai', texts: { th_TH: 'x' } }])
  })
  it('changes one line and keeps comments, order and line ends', () => {
    expect(putText(en, 'menu.title', 'Play')).toBe(en.replace('=Games', '=Play'))
    expect(putText(en, 'new', 'a')).toBe(`${en}new=a\n`)
    expect(putText('a=1', 'b', '2')).toBe('a=1\nb=2\n')
    expect(putText('', 'b', '2')).toBe('b=2\n')
    expect(putText(en, 'menu.back', null)).not.toContain('Back')
    expect(putText('a=1\r\nb=2\r\n', 'a', '3')).toBe('a=3\r\nb=2\r\n')
  })
  it('names new languages for the game', () => {
    expect(JSON.parse(withLanguage('["en_US"]', 'th_TH'))).toEqual(['en_US', 'th_TH'])
    expect(JSON.parse(withLanguage(undefined, 'en_US'))).toEqual(['en_US'])
  })
})

it('a key that is there twice changes in both lines, so that the game shows the new text', () => {
  expect(putText('a=1\nb=2\na=3\t#note\n', 'a', 'x')).toBe('a=x\nb=2\na=x\t#note\n')
  expect(putText('a=1\nb=2\na=3\n', 'a', null)).toBe('b=2\n')
})
