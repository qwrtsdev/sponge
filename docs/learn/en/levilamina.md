LeviLamina loads mods into Mojang's own server. Mods are written in C++. With **LegacyScriptEngine** (LSE) on top you can write plugins in JavaScript, Lua or Python, and that is what this page does.

## Start a server

1. Install **lip**, the installer of the project. For Windows there is a program, for Linux and macOS a command on its page.
2. Start `lip` in a terminal and let it create a server. It also downloads Mojang's server.
3. Add the script engine, in the folder of the server: `lip install LegacyScriptEngine#quickjs`
4. Join with the address of the computer and port 19132.

It is a Windows program. On Linux and macOS lip runs it with Wine, which it installs itself.

## Add your resource pack

It is Mojang's server underneath, so a pack is added [as there](#bds/add-your-resource-pack): unpack it into `resource_packs`, list it in `world_resource_packs.json`, and set `texturepack-required=true`.

## A plugin that opens a menu

Sponge makes one for you: **Code for the server** above the preview, then **LeviLamina** and **Download plugin**. Unpack the `.zip` into `plugins`, start the server again, and type `/menu` in the game. By hand, it looks like this:

Make a folder in `plugins`, such as `plugins/MyMenus`, with two files:

{{file levilamina/manifest.json}}

{{file levilamina/main.js}}

Start the server again. The console says which plugins it has loaded.

## The menu

{{code menu lse}}

## Texts on the screen

{{code screen lse}}

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- `button` is `null` if the player closed the form, so ask for that first.
- A line of the scoreboard is known by its number. Two lines with the same number become one.
- `addHeader` in a form with buttons makes a text, not a big heading.
- There is no call that opens a chest without a block. Use the menu **Chest**, which is a form.

## References

- [LeviLamina: Your first server](https://levimc.org/tutorials/server/first-server/)
- [LegacyScriptEngine: Documentation](https://levimc.org/LegacyScriptEngine/)
- [LegacyScriptEngine: Forms](https://levimc.org/LegacyScriptEngine/guides/forms/)
