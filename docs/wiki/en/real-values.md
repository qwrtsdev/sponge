The preview in Sponge shows example words. In the game every word comes from your server, in the moment it sends the form. So one design can say something else to every player, and something new every time.

{{live values}}

## Who does what

| The pack, always the same | The server, new every time |
|---|---|
| Where everything stands, sizes, frames, colors | The title, the text, the words on the buttons |
| What happens under the mouse, movements | How many buttons there are |
| The pictures themselves | Which picture a button has, as a path |

The pack does not know whose coins it shows, and the server does not know what the menu looks like. That is why you can change one without touching the other.

## From an example to a real value

1. In the editor, write a name in braces into a text: `You have {coins} coins`. Give it an example, such as 340.
2. **Code for the server** has a line for it: `coins = 340`.
3. Put your own value there: `coins = coinsOf(player)`.

A condition such as `is_staff`, and the list behind **Repeat per item**, stand there too. More about both: [Connect menus, show numbers](#flow).

## Values in a text

A profile with the name, the coins and the health of whoever opens it:

{{code value}}

The examples of this page use `Menu`. That is the small class at the top of the code that Sponge writes for [several menus](#server-code/more-than-one-menu), so put them below it. Sponge only writes what you see in the editor; these you copy and change.

## Where the values come from

| Server | Name | Health | Item in the hand | World | May the player do it? |
|---|---|---|---|---|---|
| :script: Script API | `player.name` | `getComponent('minecraft:health')` | `getComponent('minecraft:equippable')` | `player.dimension.id` | `player.hasTag('vip')` |
| :pocketmine: PocketMine | `getName()` | `getHealth()` | `getInventory()->getItemInHand()` | `getWorld()->getFolderName()` | `hasPermission("my.vip")` |
| :powernukkitx: PowerNukkitX | `getName()` | `getHealthCurrent()` | `getInventory().getItemInMainHand()` | `getLevel().getName()` | `hasPermission("my.vip")` |
| :nukkit: Nukkit | `getName()` | `getHealth()` | `getInventory().getItemInHand()` | `getLevel().getName()` | `hasPermission("my.vip")` |
| :endstone: Endstone | `player.name` | `player.health` | `player.inventory.item_in_main_hand` | `player.dimension.name` | `player.has_permission("my.vip")` |
| :levilamina: LeviLamina | `player.realName` | `player.health` | `player.getHand()` | `player.pos.dim` | `player.hasTag('vip')` |
| :dragonfly: Dragonfly | `p.Name()` | `p.Health()` | `p.HeldItems()` | `p.Tx().World().Name()` | A list of your own |
| :geyser: Paper with Geyser | `getName()` | `getHealth()` | `getInventory().getItemInMainHand()` | `getWorld().getName()` | `hasPermission("my.vip")` |

Coins, ranks and levels are nothing that the game knows. They come from another plugin, or you keep them yourself.

## Values of your own

This is all it takes to keep a number for every player:

{{code save}}

## One design, many contents

Both shops here are the same design with the same mark. Only the table differs, and a third shop is one more entry:

{{code shops}}

What happens after the press is in [Examples for your server](#server-examples).

## As many buttons as there are

{{code players}}

A list grows with its buttons. Menus with fixed places show as many as they have room for, see [The ready menus](#menus).

## A number that is always on the screen

{{code hud}}

For a box in your own look, take a part from **Add**, **HUD elements** and put its mark in front of the text. [HUD elements](#screen) has the code.

## Good to know

- A form that is open does not change any more. Send it again after a press, or take a [data-driven form](#data-forms)
- Words from players can have `§` and line breaks in them. Remove them before they get into a title, or they color the rest
- Too long for its place? The pack cuts a text at the end. Try the longest name you can think of in the preview
- Numbers read better with separators: 12,500 instead of 12500

{{support buttons fields actionbar}}

## References

- [What your server can send](#servers)
- [Microsoft: Everything a script knows about a player](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/player)
- [PocketMine: All classes](https://apidoc.pmmp.io/)
- [Endstone](https://endstone.dev/latest/)
- [Paper: Values kept with a player](https://docs.papermc.io/paper/dev/pdc/)
