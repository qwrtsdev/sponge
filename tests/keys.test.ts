import { expect, it } from 'vitest'
import { keyOf, zoomBy } from '../src/core/keys.ts'

const press = (key: string, code: string, shiftKey = false): string => keyOf({ key, code, shiftKey })

it('shortcuts are the same keys on every keyboard', () => {
  expect([press('z', 'KeyZ'), press('Z', 'KeyZ', true), press('[', 'BracketLeft'), press('Escape', 'Escape'), press('0', 'Digit0')]).toEqual(['z', 'Z', '[', 'Escape', '0'])
  // Thai
  expect([press('ผ', 'KeyZ'), press('(', 'KeyZ', true), press('ห', 'KeyS'), press('ล', 'BracketRight'), press('จ', 'Digit0'), press('ม', 'Comma')]).toEqual(['z', 'Z', 's', ']', '0', ','])
  // French: the comma stands where M is on an English one, and A where Q is
  expect([press('a', 'KeyQ'), press(',', 'KeyM')]).toEqual(['a', ','])
})
it('Caps Lock is not Shift', () => {
  expect([press('L', 'KeyL'), press('h', 'KeyH', true)]).toEqual(['l', 'H'])
})

it('Ctrl with plus and minus zooms, on every keyboard and also without Shift', () => {
  const by = (key: string, code: string, more = {}) => zoomBy({ key, code, shiftKey: false, ctrlKey: true, metaKey: false, altKey: false, ...more })
  expect([by('=', 'Equal'), by('+', 'Equal', { shiftKey: true }), by('+', 'NumpadAdd'), by('ช', 'Equal')]).toEqual([1.25, 1.25, 1.25, 1.25])
  expect([by('-', 'Minus'), by('-', 'NumpadSubtract'), by('ข', 'Minus')]).toEqual([0.8, 0.8, 0.8])
  expect([by('0', 'Digit0'), by('=', 'Equal', { ctrlKey: false })]).toEqual([null, null])
})
