A block of your own is written like an [item](#custom-items): one file with components in the behavior pack, a picture with a short name, and a line with its name.

## The block

{{file addon/behavior/blocks/ruby_block.json}}

- `minecraft:geometry` is its shape. `minecraft:geometry.full_block` is an ordinary cube. Others are drawn as a [model](#mobs/a-model) in Blockbench.
- `minecraft:material_instances` says which picture lies on which side. `*` means all of them. `up`, `down`, `north`, `east`, `south` and `west` are single ones.

## Its picture and name

The picture goes into `textures/blocks/ruby_block.png` of the resource pack, and its short name into this list:

{{file addon/resource/textures/terrain_texture.json}}

```lang texts/en_US.lang
tile.my:ruby_block.name=Ruby block
```

Try it: `/give @s my:ruby_block`

## A picture that moves

Draw the frames below each other in one picture, 16 x 32 for two of them. **Add frames** in the [pixel editor](#pixel-editor) does that. Then write into `textures/flipbook_textures.json`:

```json textures/flipbook_textures.json
[
  {
    "flipbook_texture": "textures/blocks/ruby_block",
    "atlas_tile": "my:ruby_block",
    "ticks_per_frame": 10
  }
]
```

## Good to know

- Blocks of the game cannot be changed in what they do, only in how they [look](#item-textures).
- See-through pictures need `"render_method": "alpha_test"` beside `texture`, or `"blend"` for colored glass.
- A block that you take out of the pack leaves holes in worlds where it was built.

## References

- [Bedrock Wiki: Introduction to blocks](https://wiki.bedrock.dev/blocks/blocks-intro)
- [Bedrock Wiki: All components of blocks](https://wiki.bedrock.dev/blocks/block-components)
- [Microsoft: Add a custom die block](https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomdieblock)
