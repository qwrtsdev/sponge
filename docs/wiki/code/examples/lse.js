// #value
function openProfile(player) {
  const text = `Coins: §e${coinsOf(player)}§r\n`
    + `Health: §c${Math.ceil(player.health)} of ${player.maxHealth}§r\n`
    + `Players online: §a${mc.getOnlinePlayers().length}`
  const menu = new Menu('ui:list:Hello ' + player.realName, text, 0)
  menu.button('Blocks', 'textures/ui/icons/chest', () => openShop(player, SHOPS.blocks))
  menu.button('Tools', 'textures/ui/icons/duels', () => openShop(player, SHOPS.tools))
  menu.show(player)
}

// #save
// a file, so it is still there after a restart
const saved = new JsonConfigFile('plugins/MyMenus/coins.json', '{}')
const coinsOf = (player) => saved.get(player.xuid, 0)
const setCoins = (player, coins) => saved.set(player.xuid, coins)

// #shops
const SHOPS = {
  blocks: { title: 'Blocks', wares: [
    { name: 'White wool', price: 8, picture: 'textures/blocks/wool_colored_white', item: 'minecraft:white_wool', count: 16 },
    { name: 'Oak planks', price: 12, picture: 'textures/blocks/planks_oak', item: 'minecraft:oak_planks', count: 16 },
  ] },
  tools: { title: 'Tools', wares: [
    { name: 'Stone pickaxe', price: 20, picture: 'textures/items/stone_pickaxe', item: 'minecraft:stone_pickaxe', count: 1 },
  ] },
}

function openShop(player, shop) {
  const menu = new Menu('ui:list:' + shop.title, `You have §e${coinsOf(player)}§r coins.`, 0)
  for (const ware of shop.wares) menu.button(`${ware.name}  §e${ware.price}`, ware.picture, () => buy(player, shop, ware))
  menu.show(player)
}

// #buy
function buy(player, shop, ware) {
  player.sendModalForm('ui:confirm:Buy this?', `${ware.name} for §e${ware.price}§r coins`, 'Buy', 'Back', (player, yes) => {
    if (!yes) return openShop(player, shop)
    // look again: the menu may have been open for minutes
    if (coinsOf(player) < ware.price) return player.tell('§cNot enough coins')
    const item = mc.newItem(ware.item, ware.count)
    if (!player.getInventory().hasRoomFor(item)) return player.tell('§cYour inventory is full')
    setCoins(player, coinsOf(player) - ware.price)
    player.giveItem(item)
    player.refreshItems()
    player.tell('§aYou bought ' + ware.name)
  })
}

// #players
function openPlayers(player) {
  const others = mc.getOnlinePlayers().filter((other) => other.xuid !== player.xuid)
  const menu = new Menu('ui:list:Players', others.length ? 'Who do you want to greet?' : 'Nobody else is here.', 0)
  for (const { realName, xuid } of others) {
    menu.button(realName, '', () => {
      const other = mc.getPlayer(xuid)
      if (other) other.tell(`§e${player.realName}§r says hello`)
      else player.tell('This player has left')
    })
  }
  menu.show(player)
}

// #warps
const WARPS = [
  { name: 'Spawn', picture: 'textures/ui/icons/lobby', x: 0, y: 70, z: 0 },
  { name: 'Arena', picture: 'textures/ui/icons/duels', x: 250, y: 64, z: -40 },
]

function openWarps(player) {
  const menu = new Menu('ui:list:Travel', 'Where do you want to go?', 0)
  // the last number is the dimension: 0 is the overworld
  for (const { name, picture, x, y, z } of WARPS) menu.button(name, picture, () => player.teleport(x, y, z, 0))
  menu.show(player)
}

// #settings
const settings = new JsonConfigFile('plugins/MyMenus/settings.json', '{}')

function openSettings(player) {
  const colors = ['Red', 'Green', 'Blue'], last = settings.get(player.xuid, { music: true, color: 0 })
  const form = mc.newCustomForm().setTitle('ui:input:Settings')
  // what was chosen last time is chosen again
  form.addSwitch('Music', last.music)
  form.addDropdown('Color', colors, last.color)
  player.sendForm(form, (player, data) => {
    if (data == null) return // closed
    const [music, color] = data
    settings.set(player.xuid, { music, color })
    player.tell('Saved. Your color is ' + colors[color])
  })
}

// #hud
// once, when the plugin starts: every 1000 milliseconds. 4 is the line above the hotbar
setInterval(() => {
  for (const player of mc.getOnlinePlayers()) player.setTitle(`§e${coinsOf(player)} coins`, 4, 0, 40, 0)
}, 1000)
