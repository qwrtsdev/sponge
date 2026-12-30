Bedrock Dedicated Server (BDS) is the server by Mojang. It plays exactly like the game, and scripts in a behavior pack add what you want: the **Script API**. The same scripts run in your own worlds and on Realms.

## Start a server

1. Download it from [minecraft.net](https://www.minecraft.net/en-us/download/server/bedrock) and unpack it into an empty folder. It runs on Windows and Ubuntu.
2. Start `bedrock_server`. On Linux: `LD_LIBRARY_PATH=. ./bedrock_server`
3. In the game: **Play**, **Servers**, **Add server**, with the address of the computer and port 19132.

On the same Windows computer the game cannot reach the server at first. Microsoft's page below has the command that allows it.

## Add your resource pack

1. Unpack the `.mcpack` into its own folder in `resource_packs`. It is a zip file.
2. Tell the world about it, in `worlds/<name of the world>/world_resource_packs.json`:

{{file bds/world_resource_packs.json}}

3. Write `texturepack-required=true` into `server.properties`, or players can say no.
4. Start the server again.

In a world of your own none of this is needed: turn both packs on in its settings.

## A behavior pack with a script

Sponge makes one for you: **Code for the server** above the preview, then **Script API** and **Download add-on**. For a world of your own, open the file. For a server, unpack it into its own folder in `behavior_packs` and add the uuid from its `manifest.json` to `world_behavior_packs.json`. Then type `/menu` in the game. By hand, it looks like this:

```tree
bedrock_server/  the server
  server.properties  its settings
  resource_packs/
    MyPack/  your unpacked .mcpack
  behavior_packs/
    MyMenus/
      manifest.json  names the script
      scripts/
        main.js  when a menu opens
        menu.js  the code from Sponge
  worlds/
    Bedrock level/  the world
      world_resource_packs.json  which packs it uses
      world_behavior_packs.json
```

A script lives in a behavior pack. Three files are enough: the manifest, `main.js`, and `menu.js` with the code from Sponge. Put its folder into `behavior_packs`, and its uuid into `world_behavior_packs.json`, just like above.

{{file bds/manifest.json}}

{{file bds/scripts/main.js}}

## The menu

This is what **Code for the server** writes. Save it as `scripts/menu.js`:

{{code menu js}}

## Texts on the screen

{{code screen js}}

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- After a change in a script, type `/reload`. Changes in a manifest need a restart.
- Mistakes appear in the console. In the game: Settings, Creator, content log.
- `answer.canceled` is true if the player closed the form. With `cancelationReason` `UserBusy` something else was open, for example the chat. [Try again a moment later](#server-code).
- Modules without "beta" in their version need no experiment.
- `CustomForm` and `MessageBox` are [data-driven forms](#data-forms), which a pack cannot change.

## References

- [Microsoft: Start a Bedrock Dedicated Server](https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/getting-started)
- [Microsoft: All settings of server.properties](https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/server-properties)
- [Bedrock Wiki: Introduction to scripts](https://wiki.bedrock.dev/scripting/scripting-intro)
- [Bedrock Wiki: Commands of your own](https://wiki.bedrock.dev/scripting/custom-commands)
