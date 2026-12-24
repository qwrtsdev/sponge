import { describe, expect, it } from 'vitest'
import { PLAIN, readCodes, restyle, retype, writeCodes } from '../src/core/ui/codes.ts'

describe('codes for colored text', () => {
  const round = (raw: string) => writeCodes(readCodes(raw))
  it('reads and writes what servers send', () => {
    expect(readCodes('§lBed\n§r§e24').text).toBe('Bed\n24')
    for (const raw of ['§lBed Wars\n§r§e24 playing', 'plain', '§aStay', '§6§lGold §rand §bblue', '§k???§r!', '']) expect(round(raw)).toBe(raw)
  })
  it('leaves out codes that change nothing', () => {
    expect(round('§a§b§cx')).toBe('§cx')
    expect(round('§ax§a y§ §r')).toBe('§ax y')
    expect(round('§lx§r§ly')).toBe('§lxy')
  })
  it('ends a format without losing the color', () => {
    expect(writeCodes(restyle(readCodes('§aabc'), 1, 2, { bold: true }))).toBe('§aa§lb§r§ac')
    expect(writeCodes(restyle(readCodes('§aabc'), 0, 3, PLAIN))).toBe('abc')
    expect(writeCodes(restyle(readCodes('one two'), 4, 7, { color: 'e' }))).toBe('one §etwo')
  })
  it('keeps the looks while typing', () => {
    const s = readCodes('§aab§cde'), red = { ...PLAIN, color: 'c' }
    expect(writeCodes(retype(s, 'abXde', red))).toBe('§aab§cXde')
    expect(writeCodes(retype(s, 'ae', red))).toBe('§aa§ce')
    expect(writeCodes(retype(s, '', red))).toBe('')
    expect(writeCodes(retype(readCodes('aaa'), 'aaaa', red)).replace(/§./g, '')).toBe('aaaa')
  })
})
