import { crc32 } from '../pixel/png.ts'
import { join } from './zip.ts'

/**
 * A plugin for PocketMine that opens a menu with "/menu", for people who have a server and have never written a plugin. It is a .phar,
 * because a folder only runs with one more plugin.
 */
const OPENER = /^function (\w+)\(Player \$player\)/m
/** Whether the code stands for itself. A real chest needs a library that nobody has yet. */
export const canPlug = (code: string): boolean => OPENER.test(code) && !code.includes('InvMenu')

/** {@link code}: as Sponge writes it for PocketMine. The first function in it opens the menu. */
export function pluginFiles(pack: string, code: string): { name: string; files: Map<string, string> } {
  const own = pack.replace(/§./g, '').normalize('NFD').replace(/\p{M}+/gu, '').replace(/[^A-Za-z\d]+/g, ' ').trim().replace(/(?:^| )(\w)/g, (_, c: string) => c.toUpperCase()).replace(/^\d+/, ''), name = `${own || 'Sponge'}Menus`, space = `sponge\\${name.toLowerCase()}`
  return { name, files: new Map([
    ['plugin.yml', `name: ${name}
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
`],
    ['src/Main.php', `<?php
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
		if($sender instanceof Player) ${OPENER.exec(code)![1]}($sender);
		else $sender->sendMessage("Join the game and type /menu there");
		return true;
	}
}
`],
    ['src/menus.php', code.slice(code.indexOf('<?php')).replace('<?php\n', `<?php\nnamespace ${space};\n\n`)],
  ]) }
}

/** The files as a .phar with a SHA-256 signature, which PHP asks for. */
export async function phar(files: ReadonlyMap<string, string>): Promise<Uint8Array<ArrayBuffer>> {
  const text = (s: string): Uint8Array => new TextEncoder().encode(s), n = (v: number, size = 4): Uint8Array => Uint8Array.from({ length: size }, (_, i) => (v >>> (8 * i)) & 255)
  const all = [...files].map(([path, s]) => [text(path), text(s)] as const), alias = new Uint8Array(0)
  const list = join([n(all.length), Uint8Array.of(0x11, 0), n(0x10000), n(alias.length), alias, n(0), ...all.flatMap(([path, b]) => [n(path.length), path, n(b.length), n(0), n(b.length), n(crc32(b)), n(0o644), n(0)])])
  const body = join([text('<?php __HALT_COMPILER(); ?>\r\n'), n(list.length), list, ...all.map(([, b]) => b)])
  return join([body, new Uint8Array(await crypto.subtle.digest('SHA-256', body)), n(3), text('GBMB')])
}
