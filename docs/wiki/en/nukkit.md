Nukkit is the first Bedrock server in Java, and many others grew out of it. **Nukkit-MOT** is the lively one of them: it lets old and new versions of the game join the same server and also has [data-driven forms](#data-forms). The code on this page is for both.

## Start a server

1. Install Java. Nukkit-MOT needs version 21 or newer.
2. Download the `.jar` and put it into an empty folder.
3. Start it in a terminal, with the name of your file: `java -jar Nukkit-MOT-SNAPSHOT.jar`
4. Join with the address of the computer and port 19132.

## Add your resource pack

1. Put the `.mcpack` file into `resource_packs`.
2. Write `force-resources=true` into `server.properties`, or players can say no.
3. Start the server again.

Nukkit-MOT also reads `resource_packs/packs.yml`. There a pack can get an address on the web, from which players load it faster.

## A plugin that opens a menu

```tree
my-server/
  Nukkit-MOT-SNAPSHOT.jar  the server
  resource_packs/
    my-pack.mcpack  your pack
  plugins/
    MyMenus.jar  your built plugin
MyMenus/  the project it is built from
  src/main/resources/plugin.yml  name and commands
  src/main/java/me/menus/Main.java  the plugin
```

{{file nukkit/plugin.yml}}

{{file nukkit/src/me/menus/Main.java}}

Build it to a `.jar` and put that into `plugins`.

## The menu

{{code menu nukkit}}

Older plugins listen to `PlayerFormRespondedEvent` instead of using `addHandler`. Both work.

## Texts on the screen

{{code screen nukkit}}

The scoreboard is the one thing that differs: Nukkit-MOT has the classes of PowerNukkitX for it, in `cn.nukkit.scoreboard`.

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- `form.wasClosed()` tells whether the player closed the form without a choice.
- There is no call that opens a chest without a block. Use the menu **Chest**, which is a form, or a plugin such as FakeInventories.
- Game versions from 1.26.60 on join in a new way, called NetherNet. If they cannot find the server, look whether your software supports it and has it switched on.

## References

- [Nukkit-MOT](https://github.com/MemoriesOfTime/Nukkit-MOT)
- [Nukkit](https://github.com/CloudburstMC/Nukkit)
- [Plugins for Nukkit](https://cloudburstmc.org/resources/categories/nukkit-plugins.1/)
