import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { canPlug, phar, pluginOf } from '../src/core/pack/plugin.ts'
import { unzip } from '../src/core/pack/zip.ts'
import { flowCode } from '../src/core/templates/flow.ts'
import { chestCode } from '../src/core/templates/chests.ts'
import { formCode } from '../src/core/templates/servers.ts'

const lobby = { name: 'Lobby', kind: 'form', title: 'ui:free:Lobby', text: 'Hi', buttons: [{ text: 'Shop', picture: '', to: 'Shop' }] }, shop = { name: 'Shop', kind: 'form', title: 'ui:free2:Shop', text: '', buttons: [{ text: 'Back', picture: '', to: '<' }] }

const NUMBER = '3b1f6c0e-0b56-4a0e-9d0d-0f3f3f3f3f3f', pack = '§aToms Würfel-Lobby เมนู', read = async (bytes: Uint8Array) => new Map([...(await unzip(bytes))].map(([p, b]) => [p, new TextDecoder().decode(b)]))

describe('A plugin that opens the menu', () => {
  const php = flowCode([lobby, shop], lobby, 'php')
  it('has names of its own, and opens the first menu', async () => {
    const { file, bytes } = await pluginOf('php', pack, NUMBER, php), text = new TextDecoder().decode(bytes)
    expect(file).toBe('TomsWurfelLobbyMenus.phar')
    for (const s of ['main: sponge\\tomswurfellobbymenus\\Main\n', 'openLobby($sender)', '<?php\nnamespace sponge\\tomswurfellobbymenus;\n\n// PocketMine']) expect(text).toContain(s)
    expect((await pluginOf('php', 'เมนู 1', NUMBER, php)).file).toBe('SpongeMenus.phar')
  })
  it('is only offered for code that needs nothing else, and for servers that need no compiler', () => {
    expect(canPlug('php', php)).toBe(true)
    for (const e of ['php', 'js', 'lse', 'python'] as const) expect(canPlug(e, formCode('t', [{ kind: 'input', text: 'Name' }], e)), e).toBe(true)
    for (const e of ['java', 'nukkit', 'go', 'geyser'] as const) expect(canPlug(e, flowCode([lobby, shop], lobby, e)), e).toBe(false)
    expect(canPlug('php', chestCode('Kits', [], 'php'))).toBe(false)
  })
  it('is an add-on for the server of Mojang, with the same numbers each time', async () => {
    const make = (id = NUMBER) => pluginOf('js', pack, id, flowCode([lobby, shop], lobby, 'js')), { file, bytes } = await make(), files = await read(bytes), manifest = JSON.parse(files.get('manifest.json')!)
    expect([file, [...files.keys()].sort()]).toEqual(['TomsWurfelLobbyMenus-script.mcpack', ['manifest.json', 'pack_icon.png', 'scripts/main.js', 'scripts/menu.js']])
    expect(manifest.header.uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(new Set([NUMBER, manifest.header.uuid, manifest.modules[0].uuid]).size).toBe(3)
    expect((await read((await make()).bytes)).get('manifest.json')).toBe(files.get('manifest.json'))
    expect((await read((await make('other')).bytes)).get('manifest.json')).not.toBe(files.get('manifest.json'))
    expect(files.get('scripts/main.js')).toContain("import { openLobby } from './menu.js'")
  })
  it('is a folder for LeviLamina, whose command sends the form', async () => {
    const { file, bytes } = await pluginOf('lse', pack, NUMBER, flowCode([lobby, shop], lobby, 'lse')), files = await read(bytes), sent: string[] = []
    expect([file, JSON.parse(files.get('TomsWurfelLobbyMenus/manifest.json')!).entry]).toEqual(['TomsWurfelLobbyMenus.zip', 'main.js'])
    let run = (_: unknown, __: unknown): void => {}
    const form = { setTitle: (t: string) => (sent.push(t), form), setContent: () => form, addButton: (t: string) => (sent.push(t), form) }
    runInNewContext(files.get('TomsWurfelLobbyMenus/main.js')!, { PermType: {}, mc: { listen: (_: string, f: () => void) => f(), newSimpleForm: () => form, newCommand: () => ({ overload() {}, setup() {}, setCallback: (f: typeof run) => void (run = f) }) } })
    run(null, { player: { sendForm: () => sent.push('sent') } })
    expect(sent).toEqual(['ui:free:Lobby', 'Shop', 'sent'])
  })
  it('is a wheel for Endstone, with the sum of every file', async () => {
    const { file, bytes } = await pluginOf('python', pack, NUMBER, flowCode([lobby, shop], lobby, 'python')), all = await unzip(bytes), files = await read(bytes), id = 'endstone_tomswurfellobbymenus', record = files.get(`${id}-1.0.0.dist-info/RECORD`)!.trim().split('\n')
    expect(file).toBe(`${id}-1.0.0-py3-none-any.whl`)
    expect(files.get(`${id}-1.0.0.dist-info/entry_points.txt`)).toBe(`[endstone]\ntomswurfellobbymenus = ${id}:TomsWurfelLobbyMenus\n`)
    expect(record).toHaveLength(all.size)
    for (const [path, sum] of record.slice(0, -1).map((l) => l.split(','))) expect(sum).toBe(`sha256=${Buffer.from(await crypto.subtle.digest('SHA-256', new Uint8Array(all.get(path!)!))).toString('base64url')}`)
  })
  it('is a .phar with a signature of everything in it', async () => {
    const bytes = await phar(new Map([['a.txt', 'Hello']])), text = new TextDecoder('latin1').decode(bytes), signed = bytes.slice(0, -40)
    expect(text.endsWith('GBMB')).toBe(true)
    expect(Buffer.from(bytes.slice(-40, -8)).toString('hex')).toBe(Buffer.from(await crypto.subtle.digest('SHA-256', signed)).toString('hex'))
    // 0xf7d18982 is the CRC-32 of "Hello"
    expect(text).toContain('a.txt')
    expect(Buffer.from(bytes).includes(Buffer.from([0x82, 0x89, 0xd1, 0xf7]))).toBe(true)
  })
})
