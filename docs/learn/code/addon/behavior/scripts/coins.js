import { system, world } from '@minecraft/server'

// A number that a player keeps, also after leaving
export const coinsOf = (player) => player.getDynamicProperty('coins') ?? 0
export function addCoins(player, count) {
  player.setDynamicProperty('coins', coinsOf(player) + count)
}

// Something happens: a coin for every stone
world.afterEvents.playerBreakBlock.subscribe(({ player, brokenBlockPermutation }) => {
  if (brokenBlockPermutation.type.id === 'minecraft:stone') addCoins(player, 1)
})

// Something repeats: every second, the box on the screen gets the new number
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    player.onScreenDisplay.setTitle(`coins:§e${coinsOf(player)} coins`, { fadeInDuration: 0, stayDuration: 40, fadeOutDuration: 0 })
  }
}, 20)
