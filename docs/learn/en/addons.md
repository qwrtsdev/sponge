An add-on is two packs that belong together. The **resource pack** says how something looks and sounds. The **behavior pack** says what it does. A ruby needs both: one that knows its picture, and one that knows that it exists.

| | Resource pack | Behavior pack |
|---|---|---|
| Runs on | The device of each player | The server, or whoever has opened the world |
| Has | Menus, pictures, models, sounds, texts | Items, blocks, mobs, recipes, loot, commands, scripts |
| Sponge | Is made for it | Edits its files as text, without tools of their own |

## The two folders

```tree
MyAddon behavior/
  manifest.json  "type": "data", and "script" if it has scripts
  items/
  blocks/
  entities/  mobs: how they behave
  recipes/
  loot_tables/  what falls out
  functions/  lists of commands
  scripts/
MyAddon resource/
  manifest.json  "type": "resources"
  textures/
    item_texture.json  short names for pictures of items
    terrain_texture.json  the same for blocks
  entity/  mobs: how they look
  models/
  texts/  names of everything
  sounds/
  ui/  your menus
```

## Names

Everything of your own gets a name with your own beginning, such as `my:ruby`. The part before the colon is the namespace. Choose one that nobody else has, for example the name of your project, and never `minecraft`.

## Connect the two

The behavior pack can name the resource pack in its manifest. Then the game turns both on together:

```json
"dependencies": [
  { "uuid": "the uuid from the header of the resource pack", "version": [1, 0, 0] }
]
```

## On which servers it works

- :script: Bedrock Dedicated Server, :endstone: Endstone and :levilamina: LeviLamina run add-ons like the game does.
- The others know no behavior packs. There, your items and blocks are written in the plugin, and the resource pack stays the same.

## Then go on

1. [Items](#custom-items)
2. [Blocks](#custom-blocks)
3. [Mobs and NPCs](#mobs)
4. [Recipes and loot](#recipes)
5. [Commands](#commands) and [scripts](#scripts)
6. [Testing](#testing) and [sharing](#share)

## References

- [Bedrock Wiki: Set up a project](https://wiki.bedrock.dev/guide/project-setup)
- [Bedrock Wiki: Every file of a pack](https://wiki.bedrock.dev/documentation/pack-structure)
- [Microsoft: Getting started with add-ons](https://learn.microsoft.com/en-us/minecraft/creator/documents/gettingstarted)
