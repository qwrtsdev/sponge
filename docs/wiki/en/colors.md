Texts of the game take their color from codes: the sign `§` and one more character. They work in forms, titles, the chat, names and on signs.

{{colors}}

| Code | Does |
|---|---|
| `§l` | Bold |
| `§o` | Slanted |
| `§k` | Characters that change all the time |
| `§r` | Back to normal |

```
§l§6Gold shop§r §7open
```

{{live colors}}

## Good to know

- A code counts until the next color, `§r` or the end of the text.
- `§l` stays when the color changes. Write `§r` first to end it.
- Bedrock Edition has no codes for underlined and crossed out. It has more colors than Java Edition: `§g`, `§h` and the ones after them are named after materials.
- `§` is hard to type. In Sponge, the colored sign beside a text sets the codes for you.

## Colors of elements

Elements take three numbers from 0 to 1 for red, green and blue: `"color": [1, 0.8, 0.2]`. A picture is multiplied with it, so white parts take the color and black ones stay black.

{{support pack}}

## References

- [Minecraft Wiki: Formatting codes](https://minecraft.wiki/w/Formatting_codes)
