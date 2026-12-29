PocketMine-MP is written in PHP, and so are its plugins. It has the oldest and largest collection of plugins, and it is made for minigames and lobbies rather than for survival like in the game.

> The original project was archived in July 2026. Its followers continue it: **Axolotl-PM** supports the current game and keeps the same names, so old plugins and all code on this page work there.

## Start a server

1. Download the server with its PHP from the page of the project you chose.
2. Start `start.cmd` on Windows or `./start.sh` on Linux and macOS. The first start asks a few questions.
3. Join with the address of the computer and port 19132.

## Add your resource pack

1. Put the `.mcpack` file into `resource_packs`.
2. Write its name into `resource_packs/resource_packs.yml`:

```yaml resource_packs/resource_packs.yml
force_resources: true
resource_stack:
  - my-pack.mcpack
```

3. Start the server again.

## A plugin that opens a menu

Sponge makes one for you: **Code for the server** above the preview, then **PocketMine** and **Download plugin**. Put the `.phar` file into `plugins`, start the server again, and type `/menu` in the game. For a plugin of your own, the files look like this:

```tree
PocketMine-MP/
  resource_packs/
    my-pack.mcpack  your pack
    resource_packs.yml  which packs players get
  plugins/
    MyMenus/
      plugin.yml  name, commands, permissions
      src/
        Main.php  the plugin
  plugin_data/  what plugins save
```

{{file pocketmine/plugin.yml}}

{{file pocketmine/src/Main.php}}

A folder with these files only runs with the plugin DevTools, which also packs it into a `.phar` for others. Put the folder into `plugins`.

## The menu

{{code menu php}}

There is no library in it. Many plugins use one, such as FormAPI or pmforms, and Sponge can read their code. Some old libraries stumble over forms with a label in them, because the game no longer answers for those.

## Texts on the screen

PocketMine has no calls for the scoreboard and the boss bar, so this code sends the packets itself.

{{code screen php}}

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- Write texts with `\n` or `§` in double quotes. In them, `\$` stands for a dollar sign.
- `handleResponse` gets `null` if the player closed the form.
- Never use `sleep` or wait for a website in a plugin: the whole server stands still. Use an `AsyncTask`.
- After a change, restart the server. There is no safe way to reload plugins.

## References

- [PocketMine: Handbook](https://doc.pmmp.io/en/rtfd/)
- [Axolotl-PM](https://github.com/axolotl-pm/PocketMine-MP)
- [Poggit](https://poggit.pmmp.io/plugins), plugins for PocketMine
- [InvMenu](https://github.com/Muqsit/InvMenu), a library for real chests
