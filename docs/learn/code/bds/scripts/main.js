import { CommandPermissionLevel, Player, system, world } from '@minecraft/server'
import { openMenu } from './menu.js' // the code from Sponge

// The command /menu. Its full name is /my:menu
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
  const command = { name: 'my:menu', description: 'Opens the menu', permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false }
  customCommandRegistry.registerCommand(command, ({ sourceEntity }) => {
    // a command must not open a form itself, so it opens right afterwards
    if (sourceEntity instanceof Player) system.run(() => openMenu(sourceEntity))
  })
})

// A click with a compass
world.afterEvents.itemUse.subscribe(({ itemStack, source }) => {
  if (itemStack.typeId === 'minecraft:compass') openMenu(source)
})
