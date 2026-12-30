import { describe, expect, it } from 'vitest'
import { newScene, nextScene, played, type Scene } from '../src/editor/ui/scenes.ts'
import { sortRow } from '../src/editor/ui/sent.ts'
import { expand, flowCode, needsFlow, reached, valuesIn, withValues } from '../src/core/templates/flow.ts'
import { ENGINES, serverCode } from '../src/core/templates/servers.ts'

const b = (text: string, more: object = {}) => ({ text, picture: '', ...more })
const main = newScene({ name: 'Main', title: 'ui:games:Vote', text: '{votes} players voted this', values: { votes: '12', map: 'Forest' }, flags: { vip: false }, buttons: [b('Shop {map}', { to: 'Shop' }), b('VIP', { when: 'vip', to: 'Sure' }), b('Set', { to: 'Settings' })] })
const shop = newScene({ name: 'Shop', title: 'ui:list:Shop', lists: { friends: [{ name: 'Alex' }, { name: 'Sam' }] }, buttons: [b('Head', { kind: 'header' }), b('{name}', { each: 'friends' }), b('Back', { to: '<' })] })
const sure = newScene({ name: 'Sure', kind: 'confirm', title: 'ui:confirm:Sure?', buttons: [b('Yes', { to: 'Main' }), b('No', { to: '<' })] })
const set = newScene({ name: 'Settings', kind: 'input', title: 'ui:input:Set', inputs: [{ kind: 'toggle', text: 'Sound', value: 'true' }] })
const all: Scene[] = [main, shop, sure, set]

describe('values, conditions and lists', () => {
  it('stand in the preview as a player would see them', () => {
    expect(valuesIn('{votes} of {max}, {votes}', '{0} {} { x }')).toEqual(['votes', 'max'])
    expect(played(main).text).toBe('12 players voted this')
    // a menu with fixed places keeps the place of a hidden button
    expect(played(main).buttons.map((x) => x.text)).toEqual(['Shop Forest', '', 'Set'])
    expect(played({ ...main, flags: { vip: true } }).buttons.map((x) => x.text)).toEqual(['Shop Forest', 'VIP', 'Set'])
    expect(played(shop).buttons.map((x) => x.text)).toEqual(['Head', 'Alex', 'Sam', 'Back'])
    // a list has no fixed places, so the others move up
    expect(played({ ...main, title: 'ui:list:Vote' }).buttons.map((x) => x.text)).toEqual(['Shop Forest', 'Set'])
    // an unknown name stays as it is
    expect(played({ ...main, values: {} }).text).toBe('{votes} players voted this')
  })
  it('a press is a press on the button it was made from', () => {
    expect(expand(shop).map((x) => x.from)).toEqual([0, 1, 1, 2])
    expect(nextScene(all, 0, [], expand(main)[0]!.from)).toBe(1)
    expect(sortRow(shop, { list: 'buttons', index: 1 }, 0).buttons.map((x) => x.text)).toEqual(['{name}', 'Head', 'Back'])
  })
})

describe('code for a whole flow', () => {
  it('is only written when it is needed', () => {
    expect(needsFlow(all, main)).toBe(true)
    expect(needsFlow(all, { ...shop, buttons: [b('One')] })).toBe(false)
    expect(needsFlow(all, { ...shop, buttons: [b('{one}')] })).toBe(true)
    expect(needsFlow(all, set)).toBe(false)
    expect(reached(all, main).map((m) => m.name)).toEqual(['Main', 'Shop', 'Sure', 'Settings'])
    expect(reached(all, shop).map((m) => m.name)).toEqual(['Shop'])
  })
  it.each(ENGINES.map(([e]) => e))('%s opens every menu, with values, a condition and a list', (e) => {
    const code = flowCode(all, main, e), open = (n: string) => (e === 'python' ? `open_${n.toLowerCase()}` : e === 'go' ? `Open${n}` : `open${n}`)
    // each one is written once, and called
    for (const n of ['Main', 'Shop', 'Sure', 'Settings']) expect(code.match(new RegExp(`(void|function|def|func) ${open(n)}\\(`, 'g')), n).toHaveLength(1)
    for (const n of ['Main', 'Shop', 'Sure', 'Settings']) expect(code.split(open(n)).length, n).toBeGreaterThan(2)
    // values are written down once and not left in a text
    expect(code).not.toMatch(/\{(votes|map|name)\}/)
    expect(code).toMatch(/votes\b.*= 12/)
    expect(code).toMatch(/vip\b.*= ([Ff]alse)/)
    expect(code).toContain('Alex')
    expect(code).toMatch(/for ?(each)? ?\(|for .*(in|range)/)
    expect(code).toContain('12')
    // no import is there twice
    const imports = code.split('\n').filter((l) => /^(import|use|from) /.test(l))
    expect(new Set(imports).size).toBe(imports.length)
  })
  it.each(['js', 'lse'] as const)('%s: a press does what the button says, also after hidden and repeated ones', async (e) => {
    // forms that remember what was sent and press what they are told
    const sent: { title: string; buttons: string[] }[] = [], said: string[] = []
    let presses: (number | null)[] = []
    const form = (title = '') => { const f = { title, buttons: [] as string[] }; return { f, show: () => { sent.push(f); const p = presses.shift() ?? null; return p } } }
    const make = () => {
      const { f, show } = form(), self: Record<string, unknown> = {}
      for (const k of ['title', 'setTitle']) self[k] = (t: string) => ((f.title = t), self)
      for (const k of ['body', 'setContent', 'header', 'label', 'divider', 'addHeader', 'addLabel', 'addDivider', 'toggle', 'addSwitch']) self[k] = () => self
      for (const k of ['button', 'addButton', 'button1', 'button2']) self[k] = (t: string) => (f.buttons.push(t), self)
      self.show = async () => { const p = show(); return { canceled: p === null, selection: p, formValues: [true] } }
      self.press = show
      return self
    }
    const player = { sendMessage: (t: string) => said.push(t), tell: (t: string) => said.push(t), sendForm: (f: { press: () => number | null }, done: (p: unknown, b: unknown) => void) => done(player, f.press()), sendModalForm: (title: string, _: string, a: string, c: string, done: (p: unknown, b: unknown) => void) => { sent.push({ title, buttons: [a, c] }); const p = presses.shift() ?? null; done(player, p === null ? null : p === 0) } }
    const run = async (start: Scene, press: (number | null)[]) => {
      sent.length = said.length = 0
      presses = press
      const code = flowCode(all, start, e).replace(/^import .*$/gm, '').replace(/^export /gm, '')
      class F { constructor() { return make() } }
      new Function('ActionFormData', 'MessageFormData', 'ModalFormData', 'mc', 'player', `${code}\nopenX(player)`.replace('openX', `open${start.name}`))(F, F, F, { newSimpleForm: make, newCustomForm: make }, player)
      for (let i = 0; i < 30; i++) await Promise.resolve()
      return sent.map((f) => f.title)
    }
    // twelve places, the hidden one is empty, and the third one still opens the settings
    expect(await run(main, [2])).toEqual(['ui:games:Vote', 'ui:input:Set'])
    expect(sent[0]!.buttons.slice(0, 4)).toEqual(['Shop Forest', '', 'Set', ''])
    expect(sent[0]!.buttons).toHaveLength(12)
    // the friends are 0 and 1, so "Back" is 2
    expect(await run(main, [0, 2])).toEqual(['ui:games:Vote', 'ui:list:Shop', 'ui:games:Vote'])
    await run(shop, [1])
    expect(said).toEqual(['You chose Sam'])
    // what is shown leads where it is shown to lead
    expect(await run({ ...main, flags: { vip: true } }, [1, 0])).toEqual(['ui:games:Vote', 'ui:confirm:Sure?', 'ui:games:Vote'])
    expect(await run(main, [null])).toHaveLength(1)
  })
  it('two menus with names that cannot be used in code get names of their own', () => {
    const code = flowCode([{ ...main, name: 'ร้าน', buttons: [b('x', { to: 'ตลาด' })] }, { ...shop, name: 'ตลาด' }], { ...main, name: 'ร้าน', buttons: [b('x', { to: 'ตลาด' })] }, 'js')
    expect(code).toContain('function openMenu(')
    expect(code).toContain('function openMenu2(')
  })
  it('puts values into the simple code of a screen, too', () => {
    const code = (e: (typeof ENGINES)[number][0]) => withValues(serverCode({ title: 'coins:{coins}', text: "It's {who}", buttons: [] }, e), { coins: '340', who: 'Al"ex' }, e)
    expect(code('js')).toContain(`.title('coins:' + coins).body('It\\'s ' + who)`)
    expect(code('java')).toContain('int coins = 340;')
    expect(code('java')).toContain('String who = "Al\\"ex";')
    expect(code('php')).toContain('$coins = 340;')
    expect(code('go')).toContain('"fmt"')
    expect(code('python')).toContain('"coins:" + str(coins)')
  })
})
