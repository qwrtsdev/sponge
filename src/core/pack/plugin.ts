import type { Engine } from '../templates/servers.ts'
import { crc32 } from '../pixel/png.ts'
import { spongeIcon } from './create.ts'
import { join, zipFiles } from './zip.ts'

/**
 * A plugin that opens a menu with "/menu", for people who have a server and have never written one. Each kind of server gets the file that
 * it takes without another tool: a .phar for PocketMine, an add-on for Mojang's own server and for worlds, a .whl for Endstone, and a
 * folder for LeviLamina. Plugins in Java and Go have to be compiled, so there are none.
 */
export interface Plugin { file: string; bytes: Uint8Array<ArrayBuffer> }

/** The first function in the code opens the menu. */
const OPENER: Partial<Record<Engine, RegExp>> = { php: /^function (\w+)\(Player \$player\)/m, js: /^export (?:async )?function (\w+)\(player\b/m, lse: /^function (\w+)\(player\b/m, python: /^def (\w+)\(player: Player\)/m }
/** Whether the code stands for itself. A real chest needs a library that nobody has yet. */
export const canPlug = (engine: Engine, code: string): boolean => !!OPENER[engine]?.test(code) && !code.includes('InvMenu')

/** A name for files and code, from the name of a pack. */
function nameOf(pack: string): string {
  const own = pack.replace(/§./g, '').normalize('NFD').replace(/\p{M}+/gu, '').replace(/[^A-Za-z\d]+/g, ' ').trim().replace(/(?:^| )(\w)/g, (_, c: string) => c.toUpperCase()).replace(/^\d+/, '')
  return `${own || 'Sponge'}Menus`
}
const text = (s: string): Uint8Array => new TextEncoder().encode(s)
const sha = async (b: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(b)))

/** {@link id}: the number of the pack. The add-on has the same numbers each time, so that a server finds the new one under the old name. */
export async function pluginOf(engine: Engine, pack: string, id: string, code: string): Promise<Plugin> {
  const name = nameOf(pack), files = new Map(Object.entries(await FILES[engine]!(name, OPENER[engine]!.exec(code)![1]!, code, id)))
  if (engine === 'php') return { file: `${name}.phar`, bytes: await phar(files) }
  const all = [...files].map(([path, s]): [string, Uint8Array] => [path, text(s)])
  if (engine === 'js') return { file: `${name}-script.mcpack`, bytes: await zipFiles([...all, ['pack_icon.png', spongeIcon()]]) }
  if (engine === 'lse') return { file: `${name}.zip`, bytes: await zipFiles(all) }
  // Python installs a file only if this list has the sum of each one
  const info = `endstone_${name.toLowerCase()}-1.0.0`, sums = await Promise.all(all.map(async ([path, b]) => `${path},sha256=${btoa(String.fromCharCode(...(await sha(b)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')},${b.length}\n`))
  return { file: `${info}-py3-none-any.whl`, bytes: await zipFiles([...all, [`${info}.dist-info/RECORD`, text(`${sums.join('')}${info}.dist-info/RECORD,,\n`)]]) }
}

type Files = Record<string, string>
const FILES: Partial<Record<Engine, (name: string, open: string, code: string, id: string) => Files | Promise<Files>>> = {
  php: phpFiles,
  js: async (name, open, code, id) => {
    const uuid = async (what: string): Promise<string> => {
      const b = (await sha(text(`${id} ${what}`))).slice(0, 16)
      b[6] = (b[6]! & 15) | 0x80
      b[8] = (b[8]! & 63) | 0x80
      return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
    }
    return {
      'manifest.json': `${JSON.stringify({
        format_version: 2,
        header: { name: `${name}, script`, description: 'Opens the menu with /menu', uuid: await uuid('header'), version: [1, 0, 0], min_engine_version: [1, 21, 100] },
        modules: [{ type: 'script', language: 'javascript', entry: 'scripts/main.js', uuid: await uuid('script'), version: [1, 0, 0] }],
        dependencies: [{ module_name: '@minecraft/server', version: '2.1.0' }, { module_name: '@minecraft/server-ui', version: '2.0.0' }],
      }, null, 2)}\n`,
      'scripts/main.js': `import { CommandPermissionLevel, Player, system } from '@minecraft/server'
import { ${open} } from './menu.js'

// The command /menu. Its full name is /${name.toLowerCase()}:menu
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  const command = { name: '${name.toLowerCase()}:menu', description: 'Opens the menu', permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false }
  customCommandRegistry.registerCommand(command, ({ sourceEntity }) => {
    // a command must not open a form itself, so it opens right afterwards
    if (sourceEntity instanceof Player) system.run(() => ${open}(sourceEntity))
  })
})
`,
      'scripts/menu.js': code,
    }
  },
  lse: (name, open, code) => ({
    [`${name}/manifest.json`]: `${JSON.stringify({ name, entry: 'main.js', type: 'lse-quickjs', dependencies: [{ name: 'legacy-script-engine-quickjs' }] }, null, 2)}\n`,
    [`${name}/main.js`]: `// The command /menu
mc.listen('onServerStarted', () => {
  const command = mc.newCommand('menu', 'Opens the menu', PermType.Any)
  command.overload([])
  command.setCallback((_command, origin) => {
    if (origin.player) ${open}(origin.player)
  })
  command.setup()
})

${code}`,
  }),
  python: (name, open, code) => {
    const id = name.toLowerCase(), info = `endstone_${id}-1.0.0.dist-info`
    return {
      [`endstone_${id}/__init__.py`]: `from endstone import Player
from endstone.command import Command, CommandSender
from endstone.plugin import Plugin

from .menu import ${open}


class ${name}(Plugin):
    api_version = "0.11"
    commands = {"menu": {"description": "Opens the menu", "usages": ["/menu"], "permissions": ["${id}.open"]}}
    permissions = {"${id}.open": {"description": "Use /menu", "default": True}}

    def on_command(self, sender: CommandSender, command: Command, args: list[str]) -> bool:
        if isinstance(sender, Player):
            ${open}(sender)
        else:
            sender.send_message("Join the game and type /menu there")
        return True
`,
      [`endstone_${id}/menu.py`]: code,
      [`${info}/METADATA`]: `Metadata-Version: 2.1\nName: endstone-${id}\nVersion: 1.0.0\nSummary: Opens the menu with /menu\n`,
      [`${info}/WHEEL`]: 'Wheel-Version: 1.0\nGenerator: Sponge\nRoot-Is-Purelib: true\nTag: py3-none-any\n',
      [`${info}/entry_points.txt`]: `[endstone]\n${id} = endstone_${id}:${name}\n`,
    }
  },
}

function phpFiles(name: string, open: string, code: string): Files {
  const space = `sponge\\${name.toLowerCase()}`
  return {
    'plugin.yml': `name: ${name}
version: 1.0.0
main: ${space}\\Main
src-namespace-prefix: ${space}
api: 5.0.0
commands:
  menu:
    description: Opens the menu
    permission: ${name.toLowerCase()}.open
permissions:
  ${name.toLowerCase()}.open:
    default: true
`,
    'src/Main.php': `<?php
declare(strict_types=1);

namespace ${space};

use pocketmine\\command\\Command;
use pocketmine\\command\\CommandSender;
use pocketmine\\player\\Player;
use pocketmine\\plugin\\PluginBase;

final class Main extends PluginBase{
	protected function onEnable() : void{
		require_once __DIR__ . "/menus.php";
	}

	public function onCommand(CommandSender $sender, Command $command, string $label, array $args) : bool{
		if($sender instanceof Player) ${open}($sender);
		else $sender->sendMessage("Join the game and type /menu there");
		return true;
	}
}
`,
    'src/menus.php': code.slice(code.indexOf('<?php')).replace('<?php\n', `<?php\nnamespace ${space};\n\n`),
  }
}

/** The files as a .phar with a SHA-256 signature, which PHP asks for. It is this and not a folder, because a folder only runs with one more plugin. */
export async function phar(files: ReadonlyMap<string, string>): Promise<Uint8Array<ArrayBuffer>> {
  const n = (v: number, size = 4): Uint8Array => Uint8Array.from({ length: size }, (_, i) => (v >>> (8 * i)) & 255)
  const all = [...files].map(([path, s]) => [text(path), text(s)] as const), alias = new Uint8Array(0)
  const list = join([n(all.length), Uint8Array.of(0x11, 0), n(0x10000), n(alias.length), alias, n(0), ...all.flatMap(([path, b]) => [n(path.length), path, n(b.length), n(0), n(b.length), n(crc32(b)), n(0o644), n(0)])])
  const body = join([text('<?php __HALT_COMPILER(); ?>\r\n'), n(list.length), list, ...all.map(([, b]) => b)])
  return join([body, await sha(body), n(3), text('GBMB')])
}
