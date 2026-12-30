The pack shows, the server decides. This page has what every server software needs on its side: what opens a menu, what comes back, and what to look out for before you give somebody a sword.

## What opens a menu

A menu needs a reason to open. These are the usual ones, with their names in each software:

| Server | Click with an item | Click on an NPC | Somebody joins |
|---|---|---|---|
| :script: Script API | `world.afterEvents.itemUse` | `playerInteractWithEntity` | `playerSpawn` with `initialSpawn` |
| :pocketmine: PocketMine | `PlayerItemUseEvent` | `PlayerEntityInteractEvent` | `PlayerJoinEvent` |
| :powernukkitx: PowerNukkitX, :nukkit: Nukkit | `PlayerInteractEvent` | `PlayerInteractEntityEvent` | `PlayerJoinEvent` |
| :endstone: Endstone | `PlayerInteractEvent` | `PlayerInteractActorEvent` | `PlayerJoinEvent` |
| :levilamina: LeviLamina | `onUseItem` | `onPlayerInteractEntity` | `onJoin` |
| :dragonfly: Dragonfly | `HandleItemUse` | `HandleItemUseOnEntity` | The loop with `srv.Accept()` |
| :geyser: Geyser on Paper | `PlayerInteractEvent` | `PlayerInteractEntityEvent` | `PlayerJoinEvent` |

A command is on the page of each server. After joining, wait two or three seconds: while the world still loads, the game does not show a form.

## What comes back

| Kind of form | The answer |
|---|---|
| Buttons | The number of the button. The first one is 0, and empty places count too |
| Fields | A list with one value for each row, in the same order |
| Question | Which of the two buttons |
| Closed with the X or the back key | Nothing: `null`, `canceled`, or a function of its own |

A press closes the form. If the player should stay in the menu, for example in a shop, send it again.

## More than one menu

Give every menu a function of its own, and let a button call the next one. **Back** is a button too: it calls the function of the menu before. The code that Sponge writes from the [flow](#flow) does exactly that. Here the lobby knows how many coins the player has, only staff sees one of its buttons, and the shop leads back:

{{code flow}}

## Check again after the press

Between opening and pressing lies time. A player can leave a menu open for ten minutes, spend all coins with a friend, and then press **Buy**. So the function that sells does everything itself, in this order:

1. Is the player still there, and in the right world or match?
2. May the player do this?
3. Is there enough money, and room in the inventory?
4. Take the money.
5. Give the item, and say so.

> Never believe a menu. A changed game can send any number, also of a button that your pack hides. What somebody must not do has to be refused by the server.

## When a form does not open

- **Something else is open**, such as the chat or the inventory. The Script API says `UserBusy`; others just get no answer. Try again after half a second, a few times at most.
- **Two forms in the same moment:** only one is seen. Send the second one from the answer of the first.
- **From a command:** the chat has to close first. A short delay of a few ticks helps.

## Slow things

Asking a database or a website takes longer than a tick, which is a 20th of a second. Fetch the numbers first, in the background, and open the menu when they are there. While it waits, a line above the hotbar such as "Loading …" shows that something is happening.

## References

- [What your server can send](#servers)
- [How a server menu works](#forms)
- [Microsoft: Answers of forms](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/formresponse)
