import { describe, expect, it } from 'vitest'
import { parse } from '../src/core/json.ts'
import { createPack } from '../src/core/pack/create.ts'
import { suggest } from '../src/core/suggest.ts'
import { addMenu } from '../src/core/templates/menus.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, packSources } from '../src/core/ui/screen.ts'

/** What is offered where the ¦ stands. */
const at = (file: string, marked: string) => {
  const pack = createPack('T', ''), text = marked.replace('¦', '')
  pack.editText('ui/_ui_defs.json', 'x', '{"ui_defs": ["ui/a.json"]}')
  pack.editText(file, 'x', text)
  const groups = suggest(file, text, marked.indexOf('¦'), pack, new Library(packSources(pack), builtinLibrary()))
  return { text, groups, names: groups.map((g) => g.title), of: (title: string) => groups.find((g) => g.title.includes(title))?.items.map((i) => i.label) ?? [], take: (title: string, label: string) => parse(groups.find((g) => g.title.includes(title))!.items.find((i) => i.label === label)!.write(text)).value as any }
}

describe('what fits on the current line', () => {
  const LABEL = '{\n  "namespace": "a",\n  "x": {\n    "type": "label",\n    "text": "Hi"¦\n  }\n}'
  it('offers what the element does not have yet, its own kind first', () => {
    const s = at('ui/a.json', LABEL)
    expect(s.of('Add to "x"').slice(0, 3)).toEqual(['color', 'text_alignment', 'font_type'])
    expect(s.of('Add to "x"')).not.toContain('text')
    expect(s.of('Add to "x"')).not.toContain('texture')
    expect(s.take('Add to "x"', 'shadow').x).toEqual({ type: 'label', text: 'Hi', shadow: true })
  })
  it('knows the kind through what it is based on', () => {
    expect(at('ui/a.json', '{"namespace": "a", "x@a.y": {¦}, "y": {"type": "image", "texture": ""}}').of('Add to "x"')).toContain('keep_ratio')
  })
  it('offers values, but not the one that stands there', () => {
    const s = at('ui/a.json', '{"namespace": "a", "x": {"type": "panel", "anchor_from": "cen¦ter"}}')
    expect(s.names[0]).toBe('Values for "anchor_from"')
    expect(s.of('Values')).toContain('top_left')
    expect(s.of('Values')).not.toContain('center')
    expect(s.take('Values', 'top_left').x.anchor_from).toBe('top_left')
    expect(at('ui/a.json', '{"namespace": "a", "x": {"type": "panel", "size": [¦1, 1]}}').take('Values', '["100%", "100%c"]').x.size).toEqual(['100%', '100%c'])
  })
  it('puts children into elements, with a free name', () => {
    const s = at('ui/a.json', '{"namespace": "a", "x": {"type": "panel", "controls": [{"text": {"type": "label", "text": ""}}]¦}}')
    const v = s.take('Put into "x"', 'text')
    expect(v.x.controls.map((c: object) => Object.keys(c)[0])).toEqual(['text', 'text2'])
  })
  it('helps with bindings', () => {
    const s = at('ui/a.json', '{"namespace": "a", "x": {"type": "panel", "bindings": [{"binding_type": "view"¦}]}}')
    expect(s.of('Add to the binding')).toContain('source_property_name')
    expect(s.take('Ready-made', 'Tell the server which button was pressed').x.bindings).toHaveLength(2)
  })
  it('knows other files too', () => {
    expect(at('manifest.json', '{"format_version": 2, "header": {"name": "A"¦}, "modules": []}').of('Add to "header"')).toEqual(['description', 'uuid', 'version', 'min_engine_version', 'pack_scope'])
    expect(at('sounds/sound_definitions.json', '{"sound_definitions": {"a": {"category": "u¦i"}}}').of('Values')).toContain('music')
    expect(at('textures/flipbook_textures.json', '[{¦}]').of('Add')).toContain('atlas_tile')
  })
  it('everything it can write in a real menu is right', () => {
    const pack = createPack('T', '')
    addMenu(pack, 'shop')
    const file = 'ui/menus.json', text = pack.text(file)!, check = () => checkPack(pack, new Library(packSources(pack), builtinLibrary()), isVanillaFile, false).filter((f) => f.level === 'error').map((f) => f.message)
    let n = 0
    for (const spot of [text.indexOf('"menu_title"'), text.indexOf('"shop_body"') + 20, text.indexOf('"title": {') + 12, text.indexOf('"icon": {') + 12, text.indexOf('"bindings"') + 14]) for (const g of suggest(file, text, spot, pack, new Library(packSources(pack), builtinLibrary()))) for (const i of g.items) {
      pack.editText(file, 'x', i.write(text))
      expect(parse(pack.text(file)!).problems, `${g.title}: ${i.label}`).toEqual([])
      // a file that needs a name or a path to be filled in may complain about exactly that
      expect(check().filter((m) => !/no child named|no animation|no element|reads no value|The binding needs|entry of "controls"/.test(m)), `${g.title}: ${i.label}`).toEqual([])
      n++
    }
    expect(n).toBeGreaterThan(150)
  })
})
