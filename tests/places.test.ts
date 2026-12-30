import { expect, it } from 'vitest'
import { Pack } from '../src/core/pack/pack.ts'
import { misplaced, moving, namedIn } from '../src/core/pack/places.ts'

const bytes = (s: string) => new TextEncoder().encode(s)
const pack = (files: Record<string, string>) => new Pack(Object.entries({ 'manifest.json': '{}', ...files }).map(([p, t]) => [p, bytes(t)]))
const menu = '{"namespace":"m","root":{"type":"image","texture":"textures/ui/crown"}}'

it('says which files lie where nobody looks for them', () => {
  const p = pack({
    'pack_icon.png': '', 'textures/ui/crown.png': '', 'textures/item_texture.json': '{}', 'font/glyph_E1.png': '', 'texts/en_US.lang': '', 'texts/ja_JP/font/glyph_2E.png': '', 'sounds/a.ogg': '', 'ui/m.json': menu, 'ui/_ui_defs.json': '{}', 'forms/f.json': '{"kind":"custom","rows":[]}', 'README.txt': '',
    'subpacks/low/textures/ui/crown.png': '', 'subpacks/low/ui/m.json': menu, 'entity/pig.json': '{"namespace":"x"}',
  })
  expect([...misplaced(p)]).toEqual([])
  const wrong = pack({ 'ui/pack_icon.png': '', 'ui/crown.png': '', 'crown.png': '', 'textures/m.json': menu, 'textures/_ui_defs.json': '{}', 'en_US.lang': '', 'textures/a.ogg': '', 'ui/glyph_E1.png': '', 'ui/f.json': '{"kind":"custom","title":"","rows":[]}', 'item_texture.json': '{}' })
  expect(Object.fromEntries(misplaced(wrong))).toEqual({
    'ui/pack_icon.png': 'pack_icon.png belongs outside of all folders',
    'ui/crown.png': 'Pictures belong in the folder textures',
    'crown.png': 'Pictures belong in the folder textures',
    'textures/m.json': 'Menus belong in the folder ui',
    'textures/_ui_defs.json': '_ui_defs.json belongs in the folder ui',
    'en_US.lang': 'en_US.lang belongs in the folder texts',
    'textures/a.ogg': 'Sounds belong in the folder sounds',
    'ui/glyph_E1.png': 'glyph_E1.png belongs in the folder font',
    'ui/f.json': 'Forms belong in the folder forms',
    'item_texture.json': 'item_texture.json belongs in the folder textures',
  })
  // a folder of their own, which their menus name, is how some big packs do it
  expect(misplaced(pack({ 'assets/a.png': '', 'ui/m.json': '{"namespace":"m","a":{"texture":"assets/a"}}' })).size).toBe(0)
  expect(misplaced(pack({ 'assets/a.png': '', 'ui/m.json': '{"\\u006eamespace":"m","a":{"texture":"\\u0061ssets/a"}}' })).size).toBe(0)
  expect(misplaced(pack({ 'assets/a.png': '', 'ui/m.json': '{"namespace":"m","a":{"texture":"textures/assets/a"}}' })).size).toBe(1)
})

it('moving files takes along what names them, and what belongs to them', () => {
  const p = pack({ 'textures/ui/crown.png': '', 'textures/ui/crown.json': '{"nineslice_size":2}', 'ui/m.json': menu, 'ui/_ui_defs.json': '{"ui_defs":["ui/m.json"]}', 'sounds/ui/a.ogg': '', 'sounds/sound_definitions.json': '{"x":{"sounds":[{"name":"sounds/ui/a"}]}}' })
  const move = (...m: [string, string][]) => { const r = moving(p, m); p.editTexts('x', r.edits); return r.places }
  expect(move(['textures/ui/crown.png', 'textures/icons/crown.png'], ['ui/m.json', 'ui/own/m.json'], ['sounds/ui/a.ogg', 'sounds/b.ogg'])).toBe(3)
  expect(p.paths()).toEqual(['manifest.json', 'sounds/b.ogg', 'sounds/sound_definitions.json', 'textures/icons/crown.json', 'textures/icons/crown.png', 'ui/_ui_defs.json', 'ui/own/m.json'])
  expect([p.text('ui/own/m.json'), p.text('ui/_ui_defs.json'), p.text('sounds/sound_definitions.json')]).toEqual([menu.replace('ui/crown', 'icons/crown'), '{"ui_defs":["ui/own/m.json"]}', '{"x":{"sounds":[{"name":"sounds/b"}]}}'])
  // out of all folders and back: only what asks for a picture is one
  p.editText('ui/k.json', 'x', '{"crown":{"text":"crown","texture":"textures/icons/crown"}}')
  move(['textures/icons/crown.png', 'crown.png'])
  expect(p.text('ui/k.json')).toBe('{"crown":{"text":"crown","texture":"crown"}}')
  move(['crown.png', 'textures/ui/crown.png'])
  expect([p.text('ui/k.json'), p.text('ui/own/m.json'), p.has('textures/ui/crown.json')]).toEqual(['{"crown":{"text":"crown","texture":"textures/ui/crown"}}', menu, true])
  p.undo()
  expect([p.has('crown.png'), p.has('textures/ui/crown.png')]).toEqual([true, false])
  // a name that a menu puts together
  const q = pack({ 'textures/a/s_1.png': '', 'textures/a/s_2.png': '', 'ui/m.json': `{"x":"('textures/a/s_' + #n)"}` })
  expect(moving(q, [['textures/a/s_1.png', 'textures/b/s_1.png']])).toMatchObject({ places: 0, lost: 'textures/a/s_1.png' })
  const both = moving(q, [1, 2].map((n) => [`textures/a/s_${n}.png`, `textures/b/s_${n}.png`] as const))
  expect([both.places, both.lost, both.edits.get('ui/m.json')]).toEqual([1, null, `{"x":"('textures/b/s_' + #n)"}`])
  expect(() => moving(p, [['manifest.json', 'ui/manifest.json']])).toThrow('manifest.json')
  expect(() => moving(p, [['crown.png', 'ui/k.json']])).toThrow('exists already')
})

it('says who would miss a picture', () => {
  const p = pack({ 'textures/ui/crown.png': '', 'textures/ui/n/1.png': '', 'ui/m.json': menu, 'ui/n.json': `{"namespace":"n","a":{"texture":"('textures/ui/n/' + #n)"}}`, 'ui/o.json': '{"namespace":"o","a":{"texture":"textures/ui/crown2"}}' })
  expect(namedIn(p, 'textures/ui/crown.png')).toEqual(['ui/m.json'])
  expect(namedIn(p, 'textures/ui/n/1.png')).toEqual(['ui/n.json'])
})
