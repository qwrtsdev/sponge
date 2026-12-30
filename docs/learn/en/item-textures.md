The easiest pack of all: a picture that takes the place of one from the game. No code, no server, no behavior pack. It works in every world and on every server.

## Another picture

A file with the same path as one of the game wins. So a diamond sword of your own is this file and nothing more:

```tree
MyPack/
  manifest.json
  textures/
    items/
      diamond_sword.png  every diamond sword looks like this now
    blocks/
      stone.png  and every stone like this
    entity/
      creeper/
        creeper.png
```

1. In Sponge: the plus above the files, **Picture**, then **Item** or **Block**. Find it in the list. Sponge writes the file, such as `textures/items/diamond_sword.png`.
2. Draw it. 16 x 16 pixels look like the game, 32 or 64 are finer.
3. Export the pack and turn it on.

Without Sponge, the names of all pictures are in Mojang's own files, linked below. Some surprise: the pickaxe of gold is `gold_pickaxe`, and planks are `planks_oak`.

## A block with six sides

Blocks such as the crafting table have a picture for each side: `crafting_table_top`, `crafting_table_side`, `crafting_table_front`. Change them one by one.

## Pictures side by side

The ground repeats the same picture a thousand times, and an edge that does not fit makes a grid. **Tile preview** in the [pixel editor](#pixel-editor) shows it nine times while you draw.

A block can also choose among several pictures, so that nothing looks repeated. In `textures/terrain_texture.json`, `weight` says how often:

```json textures/terrain_texture.json
{
  "resource_pack_name": "my",
  "texture_name": "atlas.terrain",
  "texture_data": {
    "stone": {
      "textures": {
        "variations": [
          { "path": "textures/blocks/stone", "weight": 8 },
          { "path": "textures/blocks/stone_crack", "weight": 1 }
        ]
      }
    }
  }
}
```

## Many at once

A right click on a folder, **Recolor pictures**, changes one family of colors in all of them: every gold tool becomes red, with its shading.

## Good to know

- Leaves, grass and water are gray in the files. The game colors them after the landscape.
- Items that are drawn with a model, such as shields and chests, have their picture in `textures/entity`.
- For light, metal and depth in Vibrant Visuals a picture gets a `.texture_set.json` beside it.

## References

- [Mojang: All pictures and their names](https://github.com/Mojang/bedrock-samples/tree/main/resource_pack/textures)
- [Bedrock Wiki: Replace files of the game](https://wiki.bedrock.dev/concepts/overwriting-assets)
- [Bedrock Wiki: Blocks with several pictures](https://wiki.bedrock.dev/blocks/block-texture-variation)
