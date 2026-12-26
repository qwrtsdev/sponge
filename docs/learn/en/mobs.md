A mob is written in two files with the same name: the behavior pack says how it lives, the resource pack says how it looks. This page makes a guide: somebody who stands in the lobby, cannot be hurt, and opens a menu.

## How it lives

{{file addon/behavior/entities/guide.json}}

Everything with `behavior` in its name is a wish, such as looking at players, walking around or attacking. The one with the lowest `priority` wins when two want something at once. This guide has only one wish, so it stays where it is.

## How it looks

{{file addon/resource/entity/guide.entity.json}}

It connects a picture with a model. `spawn_egg` gives it an egg in the creative inventory. Its name goes into `texts/en_US.lang`:

```lang texts/en_US.lang
entity.my:guide.name=Guide
item.spawn_egg.entity.my:guide.name=Spawn guide
```

## A model

The shape is drawn in **Blockbench**, which is free and also runs in the browser.

1. **New**, **Bedrock Entity**. As identifier write `guide`: the file then says `geometry.guide`.
2. Build it from boxes. A player is 32 pixels high.
3. Put boxes that move together into one group, such as an arm. Groups are the bones for animations.
4. Paint the picture there, or in the [pixel editor](#pixel-editor) of Sponge.
5. **File**, **Export**, **Bedrock Geometry**, into `models/entity/guide.geo.json`. The picture goes to `textures/entity/guide.png`.

Blockbench also makes the animations. They go into `animations/`, and the file above names them.

## A menu when somebody clicks

{{file addon/behavior/scripts/guide.js}}

Place it with `/summon my:guide` or its egg, and give it a name with `/summon my:guide "§eMira" ~ ~ ~`.

## Without a behavior pack

On servers such as PocketMine, PowerNukkitX or Nukkit, a plugin makes the NPC, often with the skin of a player. There are ready ones for that. [What a click is called](#server-code/what-opens-a-menu) there

## References

- [Bedrock Wiki: Your first entity](https://wiki.bedrock.dev/guide/custom-entity)
- [Bedrock Wiki: Entities in the resource pack](https://wiki.bedrock.dev/entities/entity-intro-rp)
- [Blockbench](https://www.blockbench.net/)
- [Microsoft: Models and animations for entities](https://learn.microsoft.com/en-us/minecraft/creator/documents/entitymodelingandanimation)
