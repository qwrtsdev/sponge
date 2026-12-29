import { describe, expect, it } from 'vitest'
import { canPlug, phar, pluginFiles } from '../src/core/pack/plugin.ts'
import { flowCode } from '../src/core/templates/flow.ts'
import { chestCode } from '../src/core/templates/chests.ts'
import { formCode } from '../src/core/templates/servers.ts'

const lobby = { name: 'Lobby', kind: 'form', title: 'ui:free:Lobby', text: 'Hi', buttons: [{ text: 'Shop', picture: '', to: 'Shop' }] }, shop = { name: 'Shop', kind: 'form', title: 'ui:free2:Shop', text: '', buttons: [{ text: 'Back', picture: '', to: '<' }] }

describe('A plugin for PocketMine', () => {
  const code = flowCode([lobby, shop], lobby, 'php')
  it('opens the menu with a command, under names of its own', () => {
    const { name, files } = pluginFiles('§aToms Würfel-Lobby เมนู', code)
    expect(name).toBe('TomsWurfelLobbyMenus')
    expect(files.get('plugin.yml')).toContain('main: sponge\\tomswurfellobbymenus\\Main\n')
    expect(files.get('src/Main.php')).toContain('openLobby($sender)')
    expect(files.get('src/menus.php')!.startsWith('<?php\nnamespace sponge\\tomswurfellobbymenus;\n\n// PocketMine')).toBe(true)
    expect(pluginFiles('เมนู 1', code).name).toBe('SpongeMenus')
  })
  it('is only offered for code that needs nothing else', () => {
    expect(canPlug(code)).toBe(true)
    expect(canPlug(formCode('t', [{ kind: 'input', text: 'Name' }], 'php'))).toBe(true)
    expect(canPlug(chestCode('Kits', [], 'php'))).toBe(false)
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
