Commands are the quickest way to make something happen, without a program. A **function** is a list of them in a file, and it runs with one command.

## Who is meant

| Sign | Means |
|---|---|
| `@s` | Whoever runs the command |
| `@p` | The nearest player |
| `@a` | All players |
| `@r` | A random player |
| `@e` | Every entity, also mobs and items on the ground |

In square brackets you narrow it down: `@a[r=10]` are players within 10 blocks, `@a[tag=vip]` those with a tag, `@e[type=cow,c=1]` the nearest cow, `@a[scores={coins=100..}]` everybody with 100 coins or more.

## Remember something

- **Tags** are notes on a player: `/tag @s add vip`, `/tag @s remove vip`
- **Scores** are numbers: `/scoreboard objectives add coins dummy`, then `/scoreboard players add @s coins 10`
- `/scoreboard objectives setdisplay sidebar coins` shows them at the right edge.

## If and where

`/execute` runs another command under a condition or at another place:

```mcfunction
execute as @a at @s if block ~ ~-1 ~ gold_block run effect @s speed 2 1 true
execute as @a if score @s coins matches 100.. run tag @s add rich
```

Read it from left to right: as every player, at their place, if there is gold below, give them speed.

## A function

A file in `functions/` of the behavior pack. The commands stand in it without a slash.

{{file addon/behavior/functions/my/kit.mcfunction}}

`/function my/kit` runs it. What stands in `tick.json` runs by itself in every tick, 20 times a second, so keep it short:

{{file addon/behavior/functions/tick.json}}

## Your pack hears commands too

- `/title @a title coins:120` fills a [piece on the screen](#screen).
- `/playsound shop.buy @a` plays a [sound of your pack](#sounds).
- `/particle my:spark ~ ~1 ~` shows an [effect](#particles).
- `/dialogue open @e[type=npc,c=1] @p` opens the dialog of an NPC.

A menu cannot be opened by a command: forms come from a [script](#scripts) or a plugin.

## References

- [Bedrock Wiki: Functions](https://wiki.bedrock.dev/commands/mcfunctions)
- [Bedrock Wiki: Selectors](https://wiki.bedrock.dev/commands/selectors)
- [Microsoft: All commands](https://learn.microsoft.com/en-us/minecraft/creator/commands/commands)
