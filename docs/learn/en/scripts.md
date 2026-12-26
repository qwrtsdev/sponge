With the Script API you write programs in JavaScript inside a behavior pack. They run in your own worlds, on Realms, and on [Bedrock Dedicated Server](#bds) with everything built on it. This is also how a world of your own can open menus.

## What a script needs

A behavior pack with a manifest that names the script and the modules it uses, and the script itself. Both are on the page of [Bedrock Dedicated Server](#bds/a-behavior-pack-with-a-script), ready to copy.

## Three ways to act

Nearly every script is made of these: something happens, something repeats, and something is remembered.

{{file addon/behavior/scripts/coins.js}}

- `afterEvents` tell you what has happened. `beforeEvents` come earlier and can forbid it with `cancel = true`, but nothing may change in the world until they are over: put that into `system.run`.
- `system.runInterval` counts in ticks: 20 are a second.
- `getDynamicProperty` keeps numbers, texts and yes or no in the world itself. No database is needed.

## Buy something

The example of [From a press to an action](#server-code), as a script:

```js scripts/shop.js
import { ItemStack } from '@minecraft/server'
import { addCoins, coinsOf } from './coins.js'

export function buy(player, item, count, price) {
  if (coinsOf(player) < price) return player.sendMessage('§cNot enough coins')
  const left = player.getComponent('minecraft:inventory').container.addItem(new ItemStack(item, count))
  if (left) player.dimension.spawnItem(left, player.location) // no room: it falls to the ground
  addCoins(player, -price)
  player.playSound('random.orb')
}
```

## When it does not work

- Settings, Creator, content log: there stands the line with the mistake.
- `console.warn('here', value)` writes into that log too.
- `/reload` loads the scripts again without leaving the world.
- "Native object bound to prototype does not exist" or "not a function" often means that the module in the manifest is older than what you call.

## Write with help

Visual Studio Code knows all calls after `npm install @minecraft/server @minecraft/server-ui` in your folder. Take the versions that stand in your manifest.

## References

- [Bedrock Wiki: Introduction to scripts](https://wiki.bedrock.dev/scripting/scripting-intro)
- [Microsoft: Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/)
- [Microsoft: Examples of scripts](https://github.com/microsoft/minecraft-scripting-samples)
