Sounds are `.ogg`, `.wav` or `.mp3` files in `sounds/`. The list `sounds/sound_definitions.json` gives them names:

```json
{
  "format_version": "1.20.20",
  "sound_definitions": {
    "shop.buy": { "category": "ui", "sounds": ["sounds/shop/buy"] }
  }
}
```

Drop the file onto Sponge, or take **Import files** from the plus above the files. Both do it at once.

{{sounds}}

## Play them

- **In a menu:** `"sound_name": "shop.buy"` at a button. **Try it** plays it.
- **From the server:** by its name, if the server can do that, see below. The command is `/playsound shop.buy @s`

## Good to know

- Short sounds below one second fit menus best.
- The same name as a sound of the game replaces that one.
- OGG files are small and work on every device.

{{support sound}}

## References

- [Microsoft: Sounds](https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomsounds)
