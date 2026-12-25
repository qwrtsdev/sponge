A pack can also change the screens that the game has already: the hearts, the scoreboard, the pause menu. The files are the same as in the game, in the same place, but only with your changes.

Load the files of the game first: **Settings**, **Storage**. Sponge then shows them in the preview, and marks which elements come from the game.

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

## Be careful

- One mistake in `modifications`, and the game ignores your whole file. It does not say so, but Sponge does.
- Copy no whole files of the game. They change with every version, and an old copy breaks screens.
- Some screens are not JSON UI any more, such as the start screen and the settings. Packs cannot change them.

{{support pack}}

## References

- [The files of the game, by Mojang](https://github.com/Mojang/bedrock-samples)
- [Bedrock Wiki: Good habits](https://wiki.bedrock.dev/json-ui/best-practices)
- [Bedrock Wiki: Add to the screen](https://wiki.bedrock.dev/json-ui/add-hud-elements)
