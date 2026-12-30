A pack can also change the screens that the game has already: the hearts, the scoreboard, the pause menu. The files are the same as in the game, in the same place, but only with your changes.

Sponge asks once whether it may load the files of the game. They come from Mojang’s own page and stay on your device. With them the preview is built from the real menus and pictures, and shows which elements come from the game. You can load or remove them later in **Settings**, **Storage**.

The usual parts are ready in **Add**, **Vanilla HUD styles**: scoreboard, boss bar, chat, toast, NPC dialog and loading screen.

## Change a property

`ui/hud_screen.json` of your pack:

```json
{
  "namespace": "hud",
  "hud_actionbar_text": { "size": ["100%c + 16px", "100%c + 8px"] }
}
```

Everything else about the element stays as it is. For an element inside another one, write the way to it: `"scoreboard_sidebar/main": { … }`.

## Add something

Lists such as `controls` would be replaced as a whole. To only add an entry, use `modifications`:

```json
"root_panel": {
  "modifications": [
    { "array_name": "controls", "operation": "insert_back", "value": [{ "logo@pieces.logo": {} }] }
  ]
}
```

## Be ready for the next version

**Settings**, **Storage** has the choice between the stable game and the preview, which becomes the next version. **Settings**, **Pack**, **Compare** lists what your pack changes and Mojang has changed too.

## Be careful

- One mistake in `modifications`, and the game ignores your whole file. It does not say so, but Sponge does.
- Copy no whole files of the game. They change with every version, and an old copy breaks screens.
- Some screens are not JSON UI any more, such as the start screen and the settings. Packs cannot change them.

{{support pack}}

## References

- [The files of the game, by Mojang](https://github.com/Mojang/bedrock-samples)
- [Bedrock Wiki: Good habits](https://wiki.bedrock.dev/json-ui/best-practices)
- [Bedrock Wiki: Add to the screen](https://wiki.bedrock.dev/json-ui/add-hud-elements)
