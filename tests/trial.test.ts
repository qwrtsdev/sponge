import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createPack } from '../src/core/pack/create.ts'
import { canShow, trialFiles } from '../src/core/pack/trial.ts'
import { flowCode, type FlowMenu } from '../src/core/templates/flow.ts'
import { screenCode } from '../src/core/templates/screens.ts'
import { formCode } from '../src/core/templates/servers.ts'

type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const dir = mkdtempSync(join(tmpdir(), 'sponge-trial-')), read = (b: Uint8Array | undefined) => new TextDecoder().decode(b)
afterAll(() => rmSync(dir, { recursive: true }))
/** What the game gives a script, as far as these need it. */
beforeAll(() => {
  for (const [name, text] of [
    ['server', 'const on = (n) => ({ subscribe: (f) => (globalThis.heard[n] = f) })\nexport class ItemStack { constructor(id) { this.typeId = id } }\nexport const system = { run: (f) => f(), runTimeout: (f) => f() }\nexport const world = { afterEvents: { itemUse: on("itemUse"), playerSpawn: on("playerSpawn") } }\nexport const DisplaySlotId = {}, ObjectiveSortOrder = {}'],
    ['server-ui', 'class Form { constructor() { this.buttons = [] } title(t) { this.name = t; return this } body() { return this } button(t) { this.buttons.push(t); return this } textField(t) { this.buttons.push(t); return this } show() { globalThis.shown.push([this.name, ...this.buttons]); return Promise.resolve(globalThis.answers.shift() ?? { canceled: true }) } }\nexport { Form as ActionFormData, Form as MessageFormData, Form as ModalFormData }'],
  ] as const) {
    const at = join(dir, 'node_modules/@minecraft', name)
    mkdirSync(at, { recursive: true })
    writeFileSync(join(at, 'package.json'), JSON.stringify({ name: `@minecraft/${name}`, type: 'module', exports: './index.js' }))
    writeFileSync(join(at, 'index.js'), text)
  }
})

const button = (text: string, to = '') => ({ text, picture: '', ...(to ? { to } : {}) }), menu = (name: string, title: string, buttons: FlowMenu['buttons']): FlowMenu => ({ name, kind: 'form', title, text: '', buttons })

it('the script opens every menu with a compass, by the code for a server, and a button leads to the next one', async () => {
  const all = [menu('Lobby', 'ui:free:Lobby', [button('Shop', 'Shop')]), menu('Shop', 'ui:free2:Shop', [button('Back', '<')])], pack = createPack('My "pack"', ''), real = pack.text('manifest.json')
  const files = trialFiles(pack, [...all.map((m) => ({ name: m.name, code: flowCode(all, m, 'js') })), { name: 'Name', code: formCode('Name', [{ kind: 'input', text: 'Yours' }], 'js') }], null, '14:32')
  const rp = JSON.parse(read(files.get('resources/manifest.json'))), bp = JSON.parse(read(files.get('script/manifest.json')))
  expect([rp.header.name, bp.header.name]).toEqual(['My "pack", test 14:32', 'My "pack", test 14:32, script'])
  // the game takes the menus along with the script, and the real pack is another one
  expect(bp.dependencies.at(-1)).toEqual({ uuid: rp.header.uuid, version: rp.header.version })
  expect(rp.header.uuid).not.toBe(JSON.parse(real!).header.uuid)
  expect(pack.text('manifest.json')).toBe(real)
  for (const [path, bytes] of files) if (path.startsWith('script/scripts/')) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), bytes)
  }
  writeFileSync(join(dir, 'script/package.json'), '{ "type": "module" }')
  const g = globalThis as Any, said: string[] = [], player = { sendMessage: (t: string) => said.push(t), getComponent: () => ({ container: { addItem: (i: Any) => said.push(i.typeId) } }) }
  Object.assign(g, { heard: {}, shown: [], answers: [{ selection: 0 }, { selection: 0 }, { selection: 0 }] })
  await import(/* @vite-ignore */ pathToFileURL(join(dir, 'script/scripts/main.js')).href)
  g.heard.playerSpawn({ player, initialSpawn: true })
  g.heard.itemUse({ source: player, itemStack: { typeId: 'minecraft:apple' } })
  g.heard.itemUse({ source: player, itemStack: { typeId: 'minecraft:compass' } })
  await new Promise((r) => setTimeout(r, 50))
  expect(said).toEqual(['minecraft:compass', '§eSponge test: hold the compass and use it'])
  expect(g.shown).toEqual([['Sponge test', 'Lobby', 'Shop', 'Name'], ['ui:free:Lobby', 'Shop'], ['ui:free2:Shop', 'Back'], ['ui:free:Lobby', 'Shop']])
})

it('is called like the pack, also when its name stands in the texts', () => {
  const pack = createPack('pack.name', '')
  pack.editText('texts/en_US.lang', 'x', 'pack.name=Lobby\n')
  expect(JSON.parse(read(trialFiles(pack, [], null, '9:05').get('script/manifest.json'))).header.name).toBe('Lobby, test 9:05, script')
})

it('knows what a script cannot show', () => {
  expect(canShow(screenCode({ title: 'A', subtitle: '', actionbar: '', sidebar: { title: '', lines: [] }, chat: [], boss: { text: '', fill: 60, color: 0 } } as Any, 'js'))).toBe(true)
  expect(canShow('// This server software has no call for it')).toBe(false)
})
