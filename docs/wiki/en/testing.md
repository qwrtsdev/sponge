Changing a file, exporting, importing, starting the game: that is too slow for the twentieth time. There are shorter ways.

## Your menus without a server

A menu opens only when a server or a script asks for it. So a pack alone shows nothing in your own world. **Test in Minecraft**, in the menu of the logo, makes a file with both: your pack, and a small script that opens your menus.

1. Save the file and open it with Minecraft. Two packs are imported.
2. Create a world. Under **Behavior packs**, activate the one that ends with **script**. It brings your pack along.
3. Join the world, hold the compass and use it. Buttons lead to the other menus, as in your [flow](#flow).

The script runs the same code that **Code for the server** shows for the Script API. Every file you save is a new test with the time in its name, so you can delete the old ones in the settings of Minecraft.

> Screen texts and chests are in the list too. An NPC dialog and a toast are not, because a script alone cannot open them.

## Work in the folder of the game

Minecraft has two folders for packs that are still being made. What lies in them is read again each time you enter a world, without a higher version and without importing.

| Device | Where `com.mojang` is |
|---|---|
| Windows | `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang` |
| Android | `Android/data/com.mojang.minecraftpe/files/games/com.mojang` |
| iPhone, iPad | In the app Files: On my device, Minecraft, `games/com.mojang` |

```tree
com.mojang/
  development_resource_packs/
    MyPack/  your resource pack, unpacked
  development_behavior_packs/
    MyAddon/  your behavior pack
```

In Sponge, **Open pack folder** opens the pack right there, in the app, Chrome and Edge. **Save** then writes into it, and nothing has to be exported.

## See the change

- `/reload` loads functions and scripts again.
- `/reload all` also loads the packs again. Everybody leaves the world for a moment.
- Menus change after you left the world and came back.

## Read what the game says

Settings, Creator: switch on the **content log** for the screen and for a file. It names files with mistakes, and what scripts write with `console.warn`. About menus it says little. That is what the [list of mistakes](#checks) in Sponge is for.

## A server on your own computer

[Bedrock Dedicated Server](#bds) on the same computer is the best test before others see it: players join there exactly as they will later. The [bridge](#bridge) sends your pack to it with one click.

## Before you show it to others

- A phone, a computer, and if you can a console. **All screen sizes** in Sponge shows the menus, but not how fingers feel.
- A second player: does everybody see their own numbers?
- The longest name, the biggest number, an empty list.
- Somebody without the pack.
- Another language in the game.

## References

- [Bedrock Wiki: Troubleshooting](https://wiki.bedrock.dev/guide/troubleshooting)
- [Bedrock Wiki: The folder com.mojang](https://wiki.bedrock.dev/guide/project-setup)
- [Microsoft: The content log](https://learn.microsoft.com/en-us/minecraft/creator/documents/contenterrorlog)
