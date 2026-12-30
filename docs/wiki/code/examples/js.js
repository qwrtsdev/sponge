import { ItemStack, system, world } from '@minecraft/server'
import { MessageFormData, ModalFormData } from '@minecraft/server-ui'

// #value
export function openProfile(player) {
  const health = player.getComponent('minecraft:health')
  const text = `Coins: §e${coinsOf(player)}§r\n`
    + `Health: §c${Math.ceil(health.currentValue)} of ${health.effectiveMax}§r\n`
    + `Players online: §a${world.getAllPlayers().length}`
  const menu = new Menu('ui:list:Hello ' + player.name, text, 0)
  menu.button('Blocks', 'textures/ui/icons/chest', () => openShop(player, SHOPS.blocks))
  menu.button('Tools', 'textures/ui/icons/duels', () => openShop(player, SHOPS.tools))
  menu.show(player)
}

// #save
// kept with the player, also after a restart
export const coinsOf = (player) => player.getDynamicProperty('my:coins') ?? 0
export const setCoins = (player, coins) => player.setDynamicProperty('my:coins', coins)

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

export function openShop(player, shop) {
  const menu = new Menu('ui:list:' + shop.title, `You have §e${coinsOf(player)}§r coins.`, 0)
  for (const ware of shop.wares) menu.button(`${ware.name}  §e${ware.price}`, ware.picture, () => buy(player, shop, ware))
  menu.show(player)
}

// #buy
export async function buy(player, shop, ware) {
  const question = new MessageFormData().title('ui:confirm:Buy this?').body(`${ware.name} for §e${ware.price}§r coins`).button1('Buy').button2('Back')
  const answer = await question.show(player)
  if (answer.canceled || answer.selection !== 0) return openShop(player, shop)
  // look again: the menu may have been open for minutes
  if (coinsOf(player) < ware.price) return player.sendMessage('§cNot enough coins')
  const bag = player.getComponent('minecraft:inventory').container
  if (bag.emptySlotsCount === 0) return player.sendMessage('§cYour inventory is full')
  setCoins(player, coinsOf(player) - ware.price)
  bag.addItem(new ItemStack(ware.item, ware.count))
  player.sendMessage('§aYou bought ' + ware.name)
}

// #players
export function openPlayers(player) {
  const others = world.getAllPlayers().filter((other) => other.id !== player.id)
  const menu = new Menu('ui:list:Players', others.length ? 'Who do you want to greet?' : 'Nobody else is here.', 0)
  for (const other of others) {
    menu.button(other.name, '', () => {
      if (other.isValid) other.sendMessage(`§e${player.name}§r says hello`)
      else player.sendMessage('This player has left')
    })
  }
  menu.show(player)
}

// #warps
const WARPS = [
  { name: 'Spawn', picture: 'textures/ui/icons/lobby', x: 0, y: 70, z: 0 },
  { name: 'Arena', picture: 'textures/ui/icons/duels', x: 250, y: 64, z: -40 },
]

export function openWarps(player) {
  const menu = new Menu('ui:list:Travel', 'Where do you want to go?', 0)
  for (const { name, picture, x, y, z } of WARPS) {
    menu.button(name, picture, () => player.teleport({ x, y, z }, { dimension: world.getDimension('overworld') }))
  }
  menu.show(player)
}

// #settings
export async function openSettings(player) {
  const colors = ['Red', 'Green', 'Blue']
  const form = new ModalFormData().title('ui:input:Settings')
  // what was chosen last time is chosen again
  form.toggle('Music', { defaultValue: player.getDynamicProperty('my:music') ?? true })
  form.dropdown('Color', colors, { defaultValueIndex: player.getDynamicProperty('my:color') ?? 0 })
  const answer = await form.show(player)
  if (answer.canceled) return
  const [music, color] = answer.formValues
  player.setDynamicProperty('my:music', music)
  player.setDynamicProperty('my:color', color)
  player.sendMessage('Saved. Your color is ' + colors[color])
}

// #hud
// once, when the script starts: 20 ticks are one second
system.runInterval(() => {
  for (const player of world.getAllPlayers()) player.onScreenDisplay.setActionBar(`§e${coinsOf(player)} coins`)
}, 20)
