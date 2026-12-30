import { system, world } from '@minecraft/server'
import { openMenu } from './menu.js' // the code from Sponge

// A click on the guide opens the menu
world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
  if (event.target.typeId !== 'my:guide') return
  event.cancel = true
  const { player } = event
  system.run(() => openMenu(player)) // nothing may change before the event is over
})
