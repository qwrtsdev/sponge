import { describe, expect, it } from 'vitest'
import { factsOf } from '../src/app/assistant/facts.ts'
import { HUD, sceneFor } from '../src/app/start/kits.ts'
import { blocksIn, complain, planAnswer } from '../src/core/assistant/answer.ts'
import { buildPrompt, requestIn, withRequest } from '../src/core/assistant/prompt.ts'
import { addSamples } from '../src/core/forms/samples.ts'
import { readForm } from '../src/core/forms/form.ts'
import { parse } from '../src/core/json.ts'
import { createPack } from '../src/core/pack/create.ts'
import type { Pack } from '../src/core/pack/pack.ts'
import { addSound } from '../src/core/pack/sounds.ts'
import { newSheet } from '../src/core/pixel/glyphs.ts'
import { encodePng } from '../src/core/pixel/png.ts'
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
  return buildPrompt({ language, request, pack: { name: 'My pack', description: 'For my lobby', version: '1.0.2', id: 'aaaa-bbbb' }, ...factsOf(pack, lib, scenes, code ? { findings: checkPack(pack, lib, isVanillaFile, false), open: open && { scenes: open.menu === undefined ? [] : [scenes[open.menu]!], form: open.form ?? null } } : null) })
}

describe('a prompt for an assistant', () => {
  it('tells how several values get into one button', () => {
    const pack = createPack('My pack', '')
    addMenu(pack, 'store')
    const scene = sceneFor('store'), text = (language: 'en' | 'th') => buildPrompt({ language, request: '', pack: { name: 'A', description: '', version: '1.0.0', id: 'x' }, ...factsOf(pack, library(pack), [scene], null) })
    expect(text('en')).toContain('with exactly 61, 61, 25, 25, 19 bytes')
    expect(text('en')).toContain('Button 8 shows `Crown of kings` with the picture `textures/ui/icons/crown`, second line `Hat`, price `§e1080`, tag `New!`, note `§6Crown of kings\\n§7Only this week\\n\\n§fTap to buy`, rarity 4.')
    expect(text('en')).toContain('state 7 (locked)')
    expect(text('th')).toContain('ยาว 61, 61, 25, 25, 19 ไบต์พอดี')
  })
  it('says of every part what it does', () => {
    const p = prompt(null)
    for (const part of [
      '`manifest.json`: names the pack', '`menus_root` reads the title and shows the one with that mark: `ui:grid:` is drawn by grid_body', '`button` makes a place pressable and sends its number', '`ui/popup_dialog.json`: hides the normal question', '# Workflow\n1. ',
      '## Menu `Shop`\nIt shows five categories at the top (buttons 0 to 4)', 'with the title `ui:shop:Item shop`', 'The server always sends 17 buttons.',
      '- Button 5 shows `Wool x16\\n§f4 Iron` with the picture `textures/blocks/wool_colored_white`.', '- Buttons 13 to 16 have no text, so their places stay empty.',
      '(type `modal`)', '- The first button shows `§cDelete`.', '- The second button shows `Keep`. Pressing it brings back the menu before.',
      '(type `custom_form`)', 'is the text field `Nickname`. The player types something, and the answer is the text.', 'is the switch `Show other players`. The player turns it on or off, and the answer is true or false. It begins on.',
      'The line above the hotbar shows `§ePress jump twice to fly`.', 'A boss bar at the top says `Round 2 of 3` and is 60 percent full.',
      '- Slider `volume` says `Volume`. The player picks a number from 0 to 100 in steps of 5, and the code reads it. It begins at 60. It is only there while `music` is on.',
      'It changes at once when the player changes `volume`, `particles`.', '- Button `Buy`. Pressing it opens `confirm`.', 'It is opened by button `Buy` in `shop`.', '- A big button at the bottom closes the form.',
    ]) expect(p).toContain(part)
  })
  it('tells what every button leads to, as it was drawn in the flow', () => {
    const pack = createPack('A', ''), b = (text: string, more = {}) => ({ text, picture: '', ...more })
    const all = [
      { ...sceneFor('grid'), name: 'Lobby', buttons: [b('§lShop\n§rCheap', { to: 'Wares' }), b('Staff', { to: 'Tools', when: 'is_admin' }), b('{friend}', { each: 'friends' }), b('News', { kind: 'header' }), b('Rules')] },
      { ...sceneFor('shop'), name: 'Wares', buttons: [b('Back', { to: '<' })] }, { ...sceneFor('shop'), name: 'Alone', buttons: [b('x')] },
    ]
    const make = (language: 'en' | 'th' = 'en') => buildPrompt({ language, request: '', pack: { name: 'A', description: '', version: '1', id: 'i' }, ...factsOf(pack, library(pack), all, null) })
    const p = make()
    for (const line of [
      'No button leads here, so a command, an item or an NPC opens it.\n- Button 0 shows `§lShop\\n§rCheap`. Pressing it opens `Wares`.', '- Button 1 shows `Staff`. Pressing it should open `Tools`, but the pack does not have that. It is only there if `is_admin` is true.',
      '- Button 2 shows `{friend}`. There is one for every entry of `friends`.', '- `News` stands between the buttons. It cannot be pressed and has no number.', '- Button 3 shows `Rules`.', '- What buttons 2, 3 should do is not decided yet.',
      'It is opened by button 0 `Shop` in `Lobby`.\n- Button 0 shows `Back`. Pressing it brings back the menu before.',
    ]) expect(p).toContain(line)
    // the same as a tree, from what opens from outside
    expect(p).toContain('- `Lobby`\n  - `Shop` opens `Wares`\n    - `Back` goes back to the menu before\n  - `Staff` should open `Tools`, which is missing\n- `Alone`')
    expect(make('th')).toContain('- ปุ่ม 0 แสดง `§lShop\\n§rCheap` กดแล้วเปิด `Wares`')
  })
  it('is about the whole project, also with the code of one menu or form', () => {
    for (const p of [prompt(null), prompt({ menu: 1 }, true), prompt({ form: 'shop' }, true)]) for (const part of ['- Menus and texts on the screen: `', '- Data-driven forms: `confirm`, `settings`, `shop`', '## Menu `Shop`', '## Form `settings`']) expect(p).toContain(part)
    expect(prompt({ form: 'shop' }, true)).toContain('`forms/shop.json`:')
    expect(prompt({ form: 'shop' }, true)).not.toContain('`forms/settings.json`:')
    // forms that all lead to each other begin with the first one, and end
    expect(prompt(null)).toMatch(/- `confirm`\n {2}- `Buy` opens `shop`\n {4}- `Buy` opens `confirm`, told above/)
  })
  it('names what the server can use: sounds, own characters, effects, and translations', () => {
    const pack = start(), bytes = new Uint8Array(8)
    addSound(pack, 'Win.ogg', bytes)
    const sheet = newSheet(16, false)
    sheet.px[1 * 16 + 3] = 0xffffffff
    pack.editTexts('x', [['font/glyph_E2.png', encodePng(sheet)], ['font/glyph_E3.png', encodePng(newSheet(8, true))], ['texts/en_US.lang', 'pack.name=A\nshop.title=Shop\n'], ['texts/th_TH.lang', 'shop.title=ร้าน\n'], ['particles/spark.json', '{ "particle_effect": { "description": { "identifier": "my:spark" } } }']])
    const p = buildPrompt({ language: 'en', request: '', pack: { name: 'A', description: '', version: '1', id: 'i' }, ...factsOf(pack, library(pack), scenes, null) })
    for (const part of ['Sounds: `ui.win`.', 'any text can show: `\\uE201`.', 'so `\\uE341` is A', 'Translations into `en_US`, `th_TH`.', '`shop.title` is `Shop`', 'Effects: `my:spark`.']) expect(p).toContain(part)
    expect(p).not.toContain('`pack.name`')
  })
  it('takes another request, and leaves alone what somebody wrote into it', () => {
    for (const language of ['en', 'th'] as const) {
      const p = prompt(null, false, '', language), own = p.replace('My pack', 'Our pack')
      expect(requestIn(p)).toBe('')
      const asked = withRequest(own, 'Make it blue')
      expect(asked).toContain('Our pack')
      expect(requestIn(asked)).toBe('Make it blue')
      expect(withRequest(asked, '')).toBe(own)
      expect(asked).toBe(prompt(null, false, 'Make it blue', language).replace('My pack', 'Our pack'))
      // also if the last part was taken out
      expect(withRequest(asked.slice(0, asked.lastIndexOf('\n# ')), 'Red')).toBe(withRequest(own, 'Red'))
    }
  })
  it('names server software only in the links, and the request comes last', () => {
    const p = prompt(null, true, 'Make it blue')
    expect(p.slice(0, p.indexOf('# Read more'))).not.toMatch(/PowerNukkit|PocketMine|Geyser|Script API/)
    expect(p.slice(p.indexOf('# Read more'))).toMatch(/spge\.qwrts\.dev\/learn[^]*wiki\.bedrock\.dev[^]*bedrock-samples[^]*intro-to-ddui/)
    expect(p.trimEnd().endsWith('# My request\nMake it blue')).toBe(true)
  })
  it('lets the assistant connect the pack with the server and sum it up', () => {
    const p = prompt(null)
    expect(p).toMatch(/has the id `aaaa-bbbb`/)
    expect(p).toMatch(/Search the code for `ui:grid:`, `ui:shop:`/)
    for (const part of ['cannot open files: ask me', 'Put both sides into one table', 'Find what does not fit', 'short summary in plain words']) expect(p).toContain(part)
  })
  it('in Thai everything around the pack is Thai, and its own words stay', () => {
    const p = prompt(null, true, '', 'th'), en = prompt(null, true), lines = (t: string) => t.slice(0, t.indexOf(t === p ? '# โค้ดของแพ็ก' : '# Code of the pack')).split('\n').filter((l) => /^(# |## |- |\d\. )/.test(l))
    expect(lines(p)).toHaveLength(lines(en).length)
    // without what stands in quotes there is no English sentence left
    expect(lines(p).filter((l) => !/[\u0E00-\u0E7F]/.test(l.replace(/`[^`]*`/g, '')) && !/^- `?textures|^- id: |^- `[^`]*`$/.test(l))).toEqual([])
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
    expect(prompt(null)).not.toContain('"shop_body": {')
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
