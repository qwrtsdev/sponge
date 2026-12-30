The files in `texts/` hold texts in several languages. A menu then shows the one of the player.

`texts/en_US.lang`:

```
shop.title=Item shop
shop.buy=Buy
```

`texts/th_TH.lang` has the same names with Thai texts. A label with `"text": "shop.title"` shows the right one.

`texts/languages.json` lists the languages: `["en_US", "th_TH"]`. If one is missing in it, the game does not read its file.

## In Sponge

A language file opens as a table with one column for each language. Missing texts are marked, and **Language** adds another one.

{{shot languages}}

## Good to know

- Texts from the server are not translated by the pack. The server sends each player their language itself.
- `"localize": false` shows a text exactly as it is. Good for what players write, and needed for a percent sign: without it, `50% off` becomes `50 off`.
- `%1$s` in a text is a place for a value that the game fills in.
- The names `pack.name` and `pack.description` translate the name of the pack in the settings.
- Texts of the game can be changed as well: write the same name with your text.

{{support pack}}

## References

- [Texts of the game](https://github.com/Mojang/bedrock-samples/tree/main/resource_pack/texts), by Mojang
