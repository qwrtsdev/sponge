import { stringify, type JsonObject } from '../json.ts'
import { spongeIcon } from './create.ts'
import { manifestOf, type Pack } from './pack.ts'

/**
 * A pack to look at the menus in a world of one's own. Only a server or a script can open a menu, so a second, small pack comes along:
 * its script opens them with a compass, by the very code that the editor writes for a server.
 */
export interface Shown { name: string; /** Script API code. The first function in it opens the menu. */ code: string }

const OPENER = /^export (?:async )?function (\w+)\(player\b/m
/** Whether a script can show it at all. */
export const canShow = (code: string): boolean => OPENER.test(code)

/** {@link forms}: data-driven ones need a newer game, and their code the number of the pack. {@link stamp} tells one test from the next, because Minecraft takes no pack twice. */
export function trialFiles(pack: Pack, menus: readonly Shown[], forms: { names: string[]; code: (packId: string) => string } | null, stamp: string, uuid: () => string = () => crypto.randomUUID()): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>(), put = (path: string, text: string) => out.set(path, new TextEncoder().encode(text))
  const manifest = structuredClone(pack.json('manifest.json')) as JsonObject, header = manifest.header as JsonObject, name = `${manifestOf(pack)?.name || String(header.name)}, test ${stamp}`, version = [1, 0, 0]
  // numbers of its own, so that the real pack stays untouched beside it
  Object.assign(header, { name, uuid: uuid(), version })
  for (const m of (manifest.modules ?? []) as JsonObject[]) m.uuid = uuid()
  for (const [path, bytes] of pack.entries()) out.set(`resources/${path}`, bytes)
  put('resources/manifest.json', `${stringify(manifest)}\n`)
  put('script/manifest.json', `${stringify({
    format_version: 2,
    header: { name: `${name}, script`, description: 'Use the compass to open your menus. Made with Sponge, only for testing', uuid: uuid(), version, min_engine_version: forms ? [1, 26, 70] : [1, 21, 90] },
    modules: [{ type: 'data', uuid: uuid(), version }, { type: 'script', language: 'javascript', entry: 'scripts/main.js', uuid: uuid(), version }],
    dependencies: [{ module_name: '@minecraft/server', version: '2.0.0' }, { module_name: '@minecraft/server-ui', version: forms ? '2.4.0' : '2.0.0' }, { uuid: header.uuid!, version }],
  })}\n`)
  out.set('script/pack_icon.png', spongeIcon())
  menus.forEach((m, i) => put(`script/scripts/menu${i}.js`, m.code))
  const formCode = forms?.code(String(header.uuid)) ?? ''
  if (forms) put('script/scripts/forms.js', formCode)
  const all = [...menus.map((m, i) => [m.name, `menu${i}.${OPENER.exec(m.code)![1]}`]), ...(forms ? [...formCode.matchAll(new RegExp(OPENER, 'gm'))].slice(0, forms.names.length).map((m, i) => [forms.names[i]!, `forms.${m[1]}`]) : [])]
  put('script/scripts/main.js', `import { ItemStack, system, world } from '@minecraft/server'
import { ActionFormData } from '@minecraft/server-ui'
${[...menus.map((_, i) => `menu${i}`), ...(forms ? ['forms'] : [])].map((n) => `import * as ${n} from './${n}.js'\n`).join('')}
const MENUS = [
${all.map(([name, open]) => `  [${JSON.stringify(name)}, ${open}],\n`).join('')}]

async function open(player, i) {
  try {
    await MENUS[i][1](player)
  } catch (e) {
    player.sendMessage(\`§cThe game refused it: \${e}\`)
  }
}
async function choose(player) {
  if (MENUS.length === 1) return open(player, 0)
  const list = new ActionFormData().title('Sponge test').body('What do you want to see?')
  for (const [name] of MENUS) list.button(name)
  const answer = await list.show(player)
  // the list has to be gone before the next form comes
  if (!answer.canceled) system.runTimeout(() => open(player, answer.selection), 5)
}

world.afterEvents.itemUse.subscribe(({ source, itemStack }) => itemStack.typeId === 'minecraft:compass' && system.run(() => choose(source)))
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn) return
  player.getComponent('minecraft:inventory')?.container?.addItem(new ItemStack('minecraft:compass'))
  player.sendMessage('§eSponge test: hold the compass and use it')
})
`)
  return out
}
