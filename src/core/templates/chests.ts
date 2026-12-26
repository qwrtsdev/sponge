import { insert, nodeAt, parse, set, stringify, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { js, php, q, type Engine } from './servers.ts'
import { skinOf } from './art.ts'
import type { SkinId } from './skins.ts'
import { listFile, progressOf, putArt, withoutProgress } from './menus.ts'

/**
 * A real chest with a window of its own. Other than a form it holds items: players can take them if the server lets them. The game
 * has one screen for computers and one for phones, so ours is put into both. It is shown for chests whose name begins with
 * "ui:real_chest:", and all others stay as they are.
 */
const NS = 'chests', FILE = 'ui/chests.json', MARK = 'ui:real_chest:'
const place = (at: string, x = 0, y = 0): JsonObject => ({ anchor_from: at, anchor_to: at, offset: [x, y] })
const LISTS = ['container_items', 'inventory_items', 'hotbar_items']

export function addChest(pack: Pack, style: SkinId): void {
  const skin = skinOf(pack, style), label = 'Add menu', ours = `(('%.${MARK.length}s' * $t) = '${MARK}')`
  const grid = (list: string, rows: number, more: JsonObject): JsonObject => ({ [list]: { type: 'grid', size: [162, rows * 18], grid_dimensions: [9, rows], grid_item_template: `${NS}.${list}_slot`, collection_name: list, layer: 5, ...more } })
  const own: JsonObject = {
    namespace: NS,
    cell: { ...skin.cell.field, size: [18, 18] },
    ...Object.fromEntries(LISTS.map((l) => [`${l}_slot@common.container_item`, { $item_collection_name: l, $background_images: `${NS}.cell` }])),
    'window@common.root_panel': { size: [186, 188], controls: [
      ...skin.window({ text: `($t - '${MARK}')` }),
      skin.close,
      grid('container_items', 3, place('top_middle', 0, 28)), grid('inventory_items', 3, place('bottom_middle', 0, -31)), grid('hotbar_items', 1, place('bottom_middle', 0, -9)),
      // what the game needs so that items can be carried
      { 'held@common.inventory_take_progress_icon_button': {} }, { 'flying@common.flying_item_renderer': { layer: 15 } }, { 'selected@common.inventory_selected_icon_button': {} }, { 'cursor@common.gamepad_cursor_button': {} },
    ] },
    // "ignored" is asked for around an element, so the copy of the name stands one step further out
    gate: { type: 'panel', size: ['100%', '100%'], ignored: `(not ${ours})`, controls: [{ [`window@${NS}.window`]: {} }] },
    overlay: { type: 'panel', size: ['100%', '100%'], layer: 30, $t: '$container_title', controls: [{ [`gate@${NS}.gate`]: {} }] },
  }
  if (!pack.has(FILE)) pack.editText(FILE, label, `${stringify(own)}\n`)
  listFile(pack, FILE, label)
  for (const [file, namespace, panel, parts] of [['ui/chest_screen.json', 'chest', 'small_chest_panel', ['root_panel']], ['ui/pocket_containers.json', 'pocket_containers', 'panel', ['header', 'bg', 'inventory', 'container']]] as const) {
    let text = pack.text(file) ?? `{\n  "namespace": "${namespace}"\n}\n`
    if (text.includes(`@${NS}.overlay`)) continue
    text = set(text, [panel, '$t'], '$container_title')
    text = insert(text, [panel, 'modifications'], nodeAt(parse(text).root, [panel, 'modifications'])?.children?.length ?? 0, { array_name: 'controls', operation: 'insert_back', value: [{ [`sponge@${NS}.overlay`]: {} }] })
    // the window of the game makes room for ours
    for (const p of parts) text = set(text, [`${panel}/${p}`, 'ignored'], ours)
    pack.editText(file, label, text)
  }
  if (style === 'sponge') putArt(pack, label)
}

/** What lies in a chest: its text is the name of the item, with the count hidden in front of it, and its picture is the item. */
export interface Lying { slot: number; item: string; name: string; count: number }
export const lying = (buttons: readonly { text: string; picture: string }[]): Lying[] => buttons.flatMap((b, slot) => (b.picture ? [{ slot, item: b.picture.replace(/^minecraft:/, ''), name: withoutProgress(b.text), count: progressOf(b.text) ?? 1 }] : []))

const REMARK = 'without this line players can take the items'
const NONE: Partial<Record<Engine, string>> = {
  nukkit: '// Nukkit has no call of its own that opens a chest without a block. Use the menu "Chest" instead: it is a form and works everywhere',
  lse: '// LegacyScriptEngine has no call that opens a chest without a block. Use the menu "Chest" instead: it is a form and works everywhere',
  python: '# Endstone has no call that opens a chest without a block. Use the menu "Chest" instead: it is a form and works everywhere',
  go: '// Dragonfly has no call that opens a chest without a block. Use the menu "Chest" instead: it is a form and works everywhere',
}

/** Opens the chest with everything in it. */
export function chestCode(title: string, buttons: readonly { text: string; picture: string }[], engine: Engine): string {
  const all = lying(buttons)
  const lines: string[] = NONE[engine] ? [NONE[engine]] : engine === 'java' ? [
    '// PowerNukkitX', 'import org.powernukkitx.Player;', 'import org.powernukkitx.inventory.fake.FakeInventory;', 'import org.powernukkitx.inventory.fake.FakeInventoryType;', 'import org.powernukkitx.item.Item;', '',
    'void openChest(Player player) {', `    FakeInventory chest = new FakeInventory(FakeInventoryType.CHEST, ${q(title)});`,
    ...all.map((x) => `    chest.setItem(${x.slot}, Item.get(${q(`minecraft:${x.item}`)}, 0, ${x.count})${x.name ? `.setCustomName(${q(x.name)})` : ''});`),
    '    chest.setDefaultItemHandler((inventory, slot, before, after, event) -> {', `        event.setCancelled(); // ${REMARK}`, '        event.getPlayer().sendMessage("Place " + slot);', '    });', '    player.addWindow(chest);', '}',
  ] : engine === 'geyser' ? [
    '// Paper. Geyser passes the chest on to Bedrock players. The items have the names of Java Edition here', 'import org.bukkit.Bukkit;', 'import org.bukkit.Material;', 'import org.bukkit.entity.Player;', 'import org.bukkit.event.EventHandler;', 'import org.bukkit.event.Listener;', 'import org.bukkit.event.inventory.InventoryClickEvent;', 'import org.bukkit.inventory.Inventory;', 'import org.bukkit.inventory.InventoryHolder;', 'import org.bukkit.inventory.ItemStack;', 'import org.bukkit.inventory.meta.ItemMeta;', '',
    '/** Register it once: getServer().getPluginManager().registerEvents(new Chest(), this) */', 'class Chest implements Listener, InventoryHolder {', `    private final Inventory inventory = Bukkit.createInventory(this, 27, ${q(title)});`, '', '    Chest() {',
    ...all.map((x) => `        put(${x.slot}, Material.${x.item.toUpperCase().replace(/\W/g, '_')}, ${x.count}, ${q(x.name)});`), '    }', '',
    '    private void put(int slot, Material item, int count, String name) {', '        ItemStack stack = new ItemStack(item, count);', '        ItemMeta meta = stack.getItemMeta();', '        if (!name.isEmpty()) meta.setDisplayName(name);', '        stack.setItemMeta(meta);', '        inventory.setItem(slot, stack);', '    }', '',
    '    void open(Player player) { player.openInventory(inventory); }', '    @Override', '    public Inventory getInventory() { return inventory; }', '',
    '    @EventHandler', '    public void clicked(InventoryClickEvent event) {', '        if (!(event.getInventory().getHolder() instanceof Chest)) return;', `        event.setCancelled(true); // ${REMARK}`, '        event.getWhoClicked().sendMessage("Place " + event.getRawSlot());', '    }', '}',
  ] : engine === 'php' ? [
    '<?php', '// PocketMine-MP with the library InvMenu, https://github.com/Muqsit/InvMenu. Call InvMenuHandler::register($plugin) once', 'use muqsit\\invmenu\\InvMenu;', 'use muqsit\\invmenu\\transaction\\DeterministicInvMenuTransaction;', 'use pocketmine\\item\\StringToItemParser;', 'use pocketmine\\player\\Player;', '',
    'function openChest(Player $player) : void{', '\t$menu = InvMenu::create(InvMenu::TYPE_CHEST);', `\t$menu->setName(${php(title)});`, '\t$items = [', ...all.map((x) => `\t\t[${x.slot}, ${php(x.item)}, ${x.count}, ${php(x.name)}],`), '\t];',
    '\tforeach($items as [$slot, $id, $count, $name]){', '\t\t$item = StringToItemParser::getInstance()->parse($id)?->setCount($count);', '\t\tif($item === null) continue; // PocketMine does not know it', '\t\tif($name !== "") $item->setCustomName($name);', '\t\t$menu->getInventory()->setItem($slot, $item);', '\t}',
    '\t// "readonly" keeps players from taking the items', '\t$menu->setListener(InvMenu::readonly(function(DeterministicInvMenuTransaction $transaction) : void{', '\t\t$transaction->getPlayer()->sendMessage("Place " . $transaction->getAction()->getSlot());', '\t}));', '\t$menu->send($player);', '}',
  ] : [
    '// Script API. No call opens a chest, so a minecart with one appears in front of the player, who opens it', "import { ItemStack } from '@minecraft/server'", '',
    'export function placeChest(player) {', '  const at = player.location, to = player.getViewDirection()', "  const cart = player.dimension.spawnEntity('minecraft:chest_minecart', { x: at.x + to.x * 2.5, y: at.y + 0.5, z: at.z + to.z * 2.5 })", `  cart.nameTag = ${js(title)}`, "  const chest = cart.getComponent('minecraft:inventory').container",
    '  const put = (slot, id, count, name) => {', "    const item = new ItemStack('minecraft:' + id, count)", '    if (name) item.nameTag = name', '    chest.setItem(slot, item)', '  }', ...all.map((x) => `  put(${x.slot}, ${js(x.item)}, ${x.count}, ${js(x.name)})`), '  return cart // cart.remove() takes it away again', '}',
  ]
  return `${lines.join('\n')}\n`
}
