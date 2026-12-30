An item of your own needs one file in the behavior pack, a picture, and a name. Here it is a ruby, and then a sword made of it.

## The item

{{file addon/behavior/items/ruby.json}}

`components` is a list of abilities. The item has exactly what stands there and nothing else.

## Its picture

1. Draw a picture of 16 x 16 pixels in Sponge and save it as `textures/items/ruby.png` in the resource pack.
2. Give it the short name that `minecraft:icon` uses:

{{file addon/resource/textures/item_texture.json}}

## Its name

Without a name players read `item.my:ruby`. Write it into `texts/en_US.lang` of the resource pack:

```lang texts/en_US.lang
item.my:ruby=Ruby
item.my:ruby_sword=Ruby sword
```

Try it: `/give @s my:ruby`

## A sword

{{file addon/behavior/items/ruby_sword.json}}

## More abilities

| Component | What it does |
|---|---|
| `minecraft:food` | Can be eaten. Also needs `minecraft:use_modifiers` with a time |
| `minecraft:wearable` | Can be worn, in the slot that you name |
| `minecraft:cooldown` | A pause before it can be used again |
| `minecraft:throwable` and `minecraft:projectile` | Can be thrown |
| `minecraft:block_placer` | Places a block |
| `minecraft:repairable` | What repairs it on an anvil |

What no component can do, a [script](#scripts) does: hear of the click and act.

## References

- [Bedrock Wiki: Your first item](https://wiki.bedrock.dev/guide/custom-item)
- [Bedrock Wiki: All components of items](https://wiki.bedrock.dev/items/item-components)
- [Microsoft: Add custom items](https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomitems)
