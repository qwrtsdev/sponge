Every server software has its own abilities. The pack is the same for all of them, but not each one can fill every part of it.

## Which one is right for you

| You want | Take |
|---|---|
| The game as it is, with a few things of your own | :script: [Bedrock Dedicated Server](#bds) with scripts |
| The game as it is, with plugins | :endstone: [Endstone](#endstone) or :levilamina: [LeviLamina](#levilamina) |
| Minigames, lobbies, everything of your own | :powernukkitx: [PowerNukkitX](#powernukkitx), :pocketmine: [PocketMine](#pocketmine) or :nukkit: [Nukkit](#nukkit) |
| Old and new versions of the game together | :nukkit: [Nukkit-MOT](#nukkit) |
| One game, as fast as possible, in your own program | :dragonfly: [Dragonfly](#dragonfly) |
| Players of Java Edition and Bedrock Edition on one server | :geyser: [Geyser](#geyser) |

Each of these pages shows how to start the server, add your pack, open a menu, and react to it.

## How they behave

Those on top of Mojang's server play exactly like the game. The others are written from nothing: faster and freer, but not everything of the game is there.

| Server | What it is | You write in | After a change | From the game |
|---|---|---|---|---|
| :script: Bedrock Dedicated Server | Mojang's own | JavaScript | `/reload` | Everything |
| :endstone: Endstone | On top of Mojang's | Python, C++ | `/reload` | Everything |
| :levilamina: LeviLamina | On top of Mojang's | JavaScript, Lua, Python, C++ | Restart | Everything |
| :powernukkitx: PowerNukkitX | Written from nothing | Java | Restart | Most of it, also mobs and the world |
| :nukkit: Nukkit-MOT | Written from nothing | Java | Restart | A lot, also mobs |
| :pocketmine: PocketMine | Written from nothing | PHP | Restart | Blocks and items. No mobs that think, no redstone |
| :dragonfly: Dragonfly | Written from nothing | Go | Build and restart | Blocks and items. No mobs that think |
| :geyser: Geyser on Paper | Translates Java Edition | Java | Restart | Java Edition with its rules |

**What players notice**

- **A form that is open** stays open on all of them, also when the numbers in it are old. Only [data-driven forms](#data-forms) change by themselves.
- **Where a click is decided:** always on the server. With a slow connection a press takes a moment, whatever you use.
- **A new version of the game:** Mojang's server is ready the same day. The others need days or weeks, and until then players with the new version cannot join. Nukkit-MOT and Geyser let several versions in.
- **When your code has a mistake:** Mojang's server stops the script and goes on. In a plugin, a mistake in one event is written to the console, and an endless loop stops everybody.
- **The pack** is loaded before the first step into the world. A big one makes joining slow, on every server.

{{support}}

## The code for it

You do not have to know the calls. The button with the server sign above the preview writes them for the example you see, and you copy them.

**The other way round** works too: **From server code** below an example reads code that you have already, and fills the example with what it sends. The code is only read, never run.

{{shot servercode}}

## References

- [Geyser](https://geysermc.org/wiki/geyser/) and its [limits](https://geysermc.org/wiki/geyser/current-limitations/)
- [Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui)
- [PocketMine](https://doc.pmmp.io/en/rtfd/)
- [PowerNukkitX](https://github.com/PowerNukkitX/PowerNukkitX)
- [Nukkit](https://github.com/CloudburstMC/Nukkit)
- [Endstone](https://endstone.dev/latest/)
- [LeviLamina with LegacyScriptEngine](https://github.com/LiteLDev/LegacyScriptEngine)
- [Dragonfly](https://github.com/df-mc/dragonfly)
