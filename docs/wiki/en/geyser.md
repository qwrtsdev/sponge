Geyser is no server. It is a translator that lets players of Bedrock Edition join a server of Java Edition, such as Paper. **Floodgate** beside it lets them join without an account for Java Edition, and gives your plugins the forms.

## Install it

1. Have a server for Java Edition, for example Paper.
2. Put Geyser and Floodgate, both in the version for your server, into `plugins`.
3. Start the server. In the config of Geyser, `auth-type` should be `floodgate`.
4. Open the UDP port 19132. That is the one Bedrock players join with.

## Add your resource pack

Put the `.mcpack` file into the folder `packs` of Geyser: `plugins/Geyser-Spigot/packs`. Then type `/geyser reload`, which sends all Bedrock players away for a moment, or restart. Players must accept it as long as `force-resource-packs` is on, which is how it begins.

A pack for Java Edition does not work here, and Geyser does not turn one into the other. Players of Java Edition never see your Bedrock pack.

## A plugin that opens a menu

```tree
paper/  the server for Java Edition
  plugins/
    Geyser-Spigot.jar
    floodgate-spigot.jar
    MyMenus.jar  your built plugin
    Geyser-Spigot/
      config.yml
      packs/
        my-pack.mcpack  your pack
```

{{file geyser/plugin.yml}}

{{file geyser/src/me/menus/Main.java}}

## The menu

{{code menu geyser}}

## Texts on the screen

These are the usual calls of Paper. Geyser translates them for Bedrock players.

{{code screen geyser}}

## Real chests

A chest that a plugin opens stays a chest for Bedrock players. Give it a title that begins with `ui:real_chest:`, and your pack draws its window:

{{code chest geyser}}

Players of Java Edition would see the mark in the title, so use it only for Bedrock players: ask `isFloodgatePlayer`.

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- Bedrock players cannot click on words in the chat. Send them a form instead.
- Headings and lines between buttons, and toasts, do not get through.
- Dialogs of Java Edition 1.21.6 and later become forms by themselves and keep their title. One whose title begins with a mark should open a menu of your pack, without any code for Bedrock. We read this in the code of Geyser and have not tried it in the game.
- Geyser brings a small pack of its own along. Both work side by side.

## References

- [Geyser: Setup](https://geysermc.org/wiki/geyser/setup/)
- [Geyser: Resource packs](https://geysermc.org/wiki/geyser/packs/)
- [Geyser: Forms](https://geysermc.org/wiki/geyser/forms/)
- [Geyser: What does not work](https://geysermc.org/wiki/geyser/current-limitations/)
