// The command /menu
mc.listen('onServerStarted', () => {
  const command = mc.newCommand('menu', 'Opens the menu', PermType.Any)
  command.overload([])
  command.setCallback((_command, origin) => {
    if (origin.player) openMenu(origin.player)
  })
  command.setup()
})

// A click with a compass
mc.listen('onUseItem', (player, item) => {
  if (item.type === 'minecraft:compass') openMenu(player)
})

// … and below it the code from Sponge
