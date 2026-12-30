PowerNukkitX is written in Java. It began as a version of Nukkit and has grown far beyond it: mobs, worlds and commands like in the game, items and blocks of your own, and the most complete calls for menus of all servers here.

## Start a server

1. Install Java 21 or newer.
2. Download PowerNukkitX and put the file into an empty folder.
3. Start it in a terminal: `java -jar powernukkitx.jar`. The name of the file may be another one.
4. Join with the address of the computer and port 19132.

## Add your resource pack

1. Put the `.mcpack` file into `resource_packs`.
2. Switch on `forceResources` in the settings of the server, or players can say no.
3. Start the server again.

## A plugin that opens a menu

```tree
my-server/
  powernukkitx.jar  the server
  resource_packs/
    my-pack.mcpack  your pack
  plugins/
    MyMenus.jar  your built plugin
MyMenus/  the project it is built from
  src/main/resources/plugin.yml  name and commands
  src/main/java/me/menus/Main.java  the plugin
```

{{file powernukkitx/plugin.yml}}

{{file powernukkitx/src/me/menus/Main.java}}

Build it to a `.jar` and put that into `plugins`. The documentation has an example project for Maven that you can copy.

## The menu

{{code menu java}}

## Several menus, numbers and conditions

When buttons lead to other menus in the [flow](#flow), the code has a function for each menu, and what your server knows stands at the top of it:

{{code flow java}}

## Texts on the screen

{{code screen java}}

## Real chests

{{code chest java}}

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- `form.onClose(player -> …)` runs when the player closes a form.
- All names begin with `org.powernukkitx`. Plugins for the old version 2 or for Nukkit begin with `cn.nukkit` and need a change.
- Do slow things, such as asking a database, in an `AsyncTask`, and come back for the menu.

## References

- [PowerNukkitX: Documentation](https://powernukkitx.org/docs/)
- [PowerNukkitX: Forms](https://powernukkitx.org/docs/development/forms)
- [PowerNukkitX on GitHub](https://github.com/PowerNukkitX/PowerNukkitX)
