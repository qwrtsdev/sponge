import { expect, it } from 'vitest'
import { readCodes, typeInto, writeCodes, type Look, type Styled } from '../src/core/ui/codes.ts'

/** Types letter by letter at a place, as a person does. */
function type(raw: string, at: number, letters: string): string {
  let s: Styled = readCodes(raw), caret = at, next: Look | null = null
  for (const c of letters) ({ caret, next, ...s } = typeInto(s, s.text.slice(0, caret) + c + s.text.slice(caret), caret + 1, next))
  return writeCodes(s)
}

it('a code typed by hand takes no letter behind it', () => {
  // the "§" waits for "c", and does not eat the "i"
  expect(type('§e54 online', 5, '§c')).toBe('§e54 online')
  expect(type('§e54 online', 5, '§cX')).toBe('§e54 on§cX§eline')
  expect(type('Hello all', 0, '§e')).toBe('Hello all')
  expect(type('Hello', 0, '§eA')).toBe('§eA§rHello')
  expect(type('§lPlay\n§r54', 5, '§6')).toBe('§lPlay\n§r54')
  expect(type('Hi', 2, ' §l§cnow')).toBe('Hi §c§lnow')
  expect(readCodes(type('Hi', 2, ' §')).text).toBe('Hi §')
})
it('pasting and deleting keep the looks around them', () => {
  const s = readCodes('§lBed Wars\n§r§e24 playing')
  const pasted = typeInto(s, 'Bed §cHot§r Wars\n24 playing', 11)
  expect([pasted.caret, writeCodes(pasted)]).toEqual([7, '§lBed §cHot §r§lWars\n§r§e24 playing'])
  const cut = typeInto(s, 'Bed\n24 playing', 3)
  expect(writeCodes(cut)).toBe('§lBed\n§r§e24 playing')
  // the same letters on both sides of the caret
  expect(writeCodes(typeInto(readCodes('a§ca'), 'aaa', 2))).toBe('aa§ca')
})
