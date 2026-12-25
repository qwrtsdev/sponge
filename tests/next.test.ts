import { expect, it } from 'vitest'
import { changesIn } from '../src/storage/next.ts'

it('names what the pack changes and the next version has different', () => {
  const now = JSON.stringify({ namespace: 'hud', 'a@common.x': { size: [1, 2] }, b: { controls: [] }, c: {}, d: {} })
  const next = JSON.stringify({ namespace: 'hud', 'a@common.y': { size: [1, 2] }, b: { controls: [] }, d: { x: 1 } })
  expect(changesIn('ui/hud_screen.json', { namespace: 'hud', a: {}, b: {}, 'c/inside': {}, mine: {} }, now, next)).toEqual([
    { file: 'ui/hud_screen.json', name: 'a', gone: false },
    { file: 'ui/hud_screen.json', name: 'c', gone: true },
  ])
  expect(changesIn('ui/hud_screen.json', { a: {} }, now, null)).toEqual([{ file: 'ui/hud_screen.json', gone: true }])
  expect(changesIn('ui/my_menu.json', { a: {} }, null, null)).toEqual([])
})
