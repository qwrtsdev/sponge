How do players get your items? By crafting, by breaking and killing, or by trading. Each of these is a small file in the behavior pack.

## Craft it

Nine rubies become a block. Each sign in `pattern` stands for one place in the crafting table, and `key` says what it means. A space is an empty place.

{{file addon/behavior/recipes/ruby_block.json}}

`unlock` is needed: it says which item makes the recipe appear in the recipe book.

| Kind | For |
|---|---|
| `minecraft:recipe_shaped` | A pattern, as above |
| `minecraft:recipe_shapeless` | Any order, with a list of `ingredients` |
| `minecraft:recipe_furnace` | Furnace, smoker, blast furnace, campfire: `input` and `output` |
| `minecraft:recipe_brewing_mix` | Potions |
| `minecraft:recipe_smithing_transform` | Smithing table |

The station is chosen by `tags`, for example `crafting_table`, `furnace` or `stonecutter`.

## Find it

A loot table is a bag to draw from. `rolls` says how often somebody draws, and `weight` how many of these tickets are in the bag. Here one ticket is a ruby and four are blanks, so there is one in every fifth draw.

{{file addon/behavior/loot_tables/ruby.json}}

Name the table where it should count:

- A block: `"minecraft:loot": "loot_tables/ruby.json"` in its components
- A mob: `"minecraft:loot": { "table": "loot_tables/ruby.json" }`
- A command: `/loot give @s loot "ruby"`

A table with the same path as one of the game takes its place, such as `loot_tables/entities/zombie.json`.

## Trade it

Villagers read tables in `trading/`. For a server, a [shop as a menu](#menus) is easier to use and shows prices, pictures and how much money there is.

## References

- [Bedrock Wiki: Recipes](https://wiki.bedrock.dev/loot/recipes)
- [Bedrock Wiki: Loot tables](https://wiki.bedrock.dev/loot/loot-tables)
- [Bedrock Wiki: Trade tables](https://wiki.bedrock.dev/loot/trade-tables)
