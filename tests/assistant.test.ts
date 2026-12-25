import { describe, expect, it } from 'vitest'
import { factsOf } from '../src/app/facts.ts'
import { HUD, sceneFor } from '../src/app/kits.ts'
import { blocksIn, complain, planAnswer } from '../src/core/assistant/answer.ts'
import { buildPrompt } from '../src/core/assistant/prompt.ts'
import { addSamples } from '../src/core/forms/samples.ts'
import { readForm } from '../src/core/forms/form.ts'
import { parse } from '../src/core/json.ts'
import { createPack } from '../src/core/pack/create.ts'
import type { Pack } from '../src/core/pack/pack.ts'
import { addMenu, type LayoutId } from '../src/core/templates/menus.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, packSources } from '../src/core/ui/screen.ts'

const ids: LayoutId[] = ['grid', 'shop', 'quests', 'confirm', 'input'], scenes = [...ids.map((id) => sceneFor(id)), HUD]
const start = (): Pack => { const p = createPack('My pack', ''); for (const id of ids) addMenu(p, id); addSamples(p); return p }
const library = (p: Pack): Library => new Library(packSources(p), builtinLibrary())
const prompt = (open: { menu?: number; form?: string } | null, code = false, request = '', language: 'en' | 'th' = 'en'): string => {
  const pack = start(), lib = library(pack)
  return buildPrompt({ language, request, pack: { name: 'My pack', description: 'For my lobby', version: '1.0.2', id: 'aaaa-bbbb' }, ...factsOf(pack, lib, scenes, open && { scenes: open.menu === undefined ? [] : [scenes[open.menu]!], form: open.form ?? null }, code ? { findings: checkPack(pack, lib, isVanillaFile, false) } : null) })
}

describe('a prompt for an assistant', () => {
  it('says which files there are, what to send, and what each button is called', () => {
    const p = prompt(null)
    for (const part of ['`ui/menus.json`: look of the menus', '`manifest.json`: name, id and version', '# Workflow\n1. ', 'title `ui:shop:Item shop`', 'Always send 17 buttons', '- 5: `Wool x16\\n§f4 Iron`, picture `textures/blocks/wool_colored_white`', '- 13 to 16: empty text', '(type `modal`)', '- first: `§cDelete`', '(type `custom_form`)', '- 1: input "Nickname"', 'Line above the hotbar: §ePress jump twice to fly', '- slider `volume`: `Volume`, 0 to 100, step 5', 'button `Buy`, opens confirm']) expect(p).toContain(part)
  })
  it('stays short, and shorter for one menu', () => {
    expect(prompt(null).length).toBeLessThan(8500)
    expect(prompt({ menu: 1 }).length).toBeLessThan(5200)
    expect(prompt({ menu: 1 })).not.toContain('# Data-driven forms')
    expect(prompt({ form: 'shop' })).not.toMatch(/ui:shop:Item|settings`/)
  })
  it('names no server software, and the request comes last', () => {
    const p = prompt(null, true, 'Make it blue')
    expect(p).not.toMatch(/PowerNukkit|PocketMine|Geyser|Script API/)
    expect(p.trimEnd().endsWith('# My request\nMake it blue')).toBe(true)
    expect(p.indexOf('# My request\nMake it blue')).toBeGreaterThan(p.indexOf('# How to change the pack'))
  })
  it('lets the assistant connect the pack with the server and sum it up', () => {
    const p = prompt(null)
    expect(p).toMatch(/has the id `aaaa-bbbb`/)
    expect(p).toMatch(/Search the code for `ui:grid:`, `ui:shop:`/)
    for (const part of ['cannot open files: ask me', 'Put both sides into one table', 'Find what does not fit', 'short summary in plain words']) expect(p).toContain(part)
  })
  it('in Thai everything around the pack is Thai, and its own words stay', () => {
    const p = prompt(null, true, '', 'th'), en = prompt(null, true)
    expect(p.match(/^# /gm)).toHaveLength(en.match(/^# /gm)!.length)
    expect(p.split('\n').filter((l) => /^(# |\d\. )/.test(l)).every((l) => /[\u0E00-\u0E7F]/.test(l))).toBe(true)
    expect(p).toContain('`ui:shop:Item shop`')
    expect(p).toContain('ตอบเป็นภาษาไทย')
  })
  it('with the code it has what the menu is made of, and says what others share', () => {
    const p = prompt({ menu: 1 }, true)
    expect(p).toContain('"shop_body": {')
    expect(p).not.toContain('"grid_body": {')
    expect(p).toMatch(/Other menus use these entries too: [^\n]*`window`/)
    expect(p).toMatch(/you can build on `common\.button`/)
    expect(p).toContain('# How to change the pack')
    expect(prompt({ menu: 1 })).not.toContain('"shop_body": {')
  })
})

describe('the answer of an assistant', () => {
  const answer = `The price is green now.

\`\`\`json
// ui/menus.json
{
  "price@menus.button_text": { "color": [0.4, 0.9, 0.4], "anchor_from": "bottom_right", "anchor_to": "bottom_right", "offset": [-4, -3] },
  "button_text": { "type": "label", "text": "#form_button_text", "color": [1, 1, 0.8] },
  "quest_line": null
}
\`\`\`

\`\`\`json
// forms/shop.json
{ "kind": "custom", "title": "Shop", "rows": [{ "kind": "button", "text": "Buy", "name": "buy", "to": "" }], "close": true }
\`\`\`

On the server nothing changes:

\`\`\`java
void open() { }
\`\`\`
`
  it('changes, adds and removes whole entries, and leaves the rest as it was', () => {
    const p = start(), before = p.json('ui/menus.json') as Record<string, unknown>, plan = planAnswer(p, answer)
    expect(plan.problems).toEqual([])
    expect(plan.changes).toEqual([
      { path: 'ui/menus.json', isNew: false, added: ['price'], changed: ['button_text'], removed: ['quest_line'] },
      { path: 'forms/shop.json', isNew: false, added: [], changed: ['shop'], removed: [] },
    ])
    const { button_text: _, quest_line: __, ...rest } = before, after = parse(plan.edits.get('ui/menus.json')!).value as Record<string, any>
    expect(after).toMatchObject(rest)
    expect([after.button_text.color, 'quest_line' in after, Object.keys(after).at(-1)]).toEqual([[1, 1, 0.8], false, 'price@menus.button_text'])
    expect(readForm(plan.edits.get('forms/shop.json')!).rows[0]).toMatchObject({ text: 'Buy', name: 'buy' })
  })
  it('a new file is listed for the game', () => {
    const plan = planAnswer(start(), '```json\n// ui/extra.json\n{ "namespace": "extra", "a": { "type": "panel" } }\n```')
    expect(plan.changes[0]).toMatchObject({ path: 'ui/extra.json', isNew: true, added: ['a'] })
    expect(JSON.parse(plan.edits.get('ui/_ui_defs.json')!).ui_defs).toContain('ui/extra.json')
  })
  it.each([
    ['nothing to read', 'Sure, I will help you!', /no code block/],
    ['no file', '```json\n{ "a": {} }\n```', /which file/],
    ['something left out', '```json\n// ui/menus.json\n{ "window": { "type": "panel",\n    // rest unchanged\n } }\n```', /left out/],
    ['dots', '```json\n// ui/menus.json\n{ "window": {\n ...\n } }\n```', /left out/],
    ['dots in one line', '```json\n// ui/menus.json\n{ "window": { ... } }\n```', /left out/],
    ['broken', '```json\n// ui/menus.json\n{ "window": { "type": "panel" }\n```', /not valid JSON/],
    ['a way out of the pack', '```json\n// ui/../../secret.json\n{ "a": {} }\n```', /not a file|which file/],
  ])('%s: says so and changes nothing', (_, text, message) => {
    const plan = planAnswer(start(), text)
    expect(plan.problems.join()).toMatch(message)
    expect(plan.edits.size).toBe(0)
    expect(complain(plan.problems)).toContain('complete entries')
  })
  it('dots inside of a text are only a text', () => {
    expect(planAnswer(start(), '```json\n// ui/menus.json\n{ "wait": { "type": "label", "text": "Loading..." } }\n```').problems).toEqual([])
  })
  it('only menus and forms can be reached', () => {
    for (const f of ['manifest.json', 'textures/ui/a.json', 'scripts/main.js']) expect(planAnswer(start(), `\`\`\`json\n// ${f}\n{ "a": {} }\n\`\`\``).edits.size).toBe(0)
  })
  it('reads one block without its fence, and the path beside or above it', () => {
    expect(blocksIn('// ui/menus.json\n{ "a": {} }')).toEqual([{ path: 'ui/menus.json', body: expect.stringContaining('"a"') }])
    expect(blocksIn('```json ui/menus.json\n{}\n```')[0]!.path).toBe('ui/menus.json')
    expect(blocksIn('**`ui/menus.json`**\n```json\n{}\n```')[0]!.path).toBe('ui/menus.json')
  })
  it('the example in the prompt can be read by the reader', () => {
    const example = /```json\n\/\/ ui\/example[^]*?```/.exec(prompt({ menu: 1 }, true))![0].replace('ui/example.json', 'ui/menus.json'), pack = start(), plan = planAnswer(pack, example)
    expect(plan.problems).toEqual([])
    expect(plan.changes[0]).toMatchObject({ added: ['price'], removed: [] })
    pack.editTexts('x', [...plan.edits])
    expect(checkPack(pack, library(pack), isVanillaFile, false).filter((f) => f.level !== 'info').map((f) => f.message)).toEqual([])
  })
})
