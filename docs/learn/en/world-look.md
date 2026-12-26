The first thing players see is not your lobby but the start screen, and the largest thing on the screen is the sky. A resource pack changes both.

## Sky

| File | What it is |
|---|---|
| `textures/environment/sun.png` | The sun |
| `textures/environment/moon_phases.png` | The moon, eight times in one picture |
| `textures/environment/clouds.png` | The clouds, seen from above |
| `textures/environment/end_sky.png` | The sky of the End |

## Fog

Fog gives a place its mood: orange in the evening, green in a swamp. It is a file in `fogs/`:

{{file addon/resource/fogs/evening.json}}

`render` counts in parts of the distance that a player can see, and `fixed` in blocks. A server turns it on for one player or a whole arena:

- `/fog @a push my:evening arena`
- `/fog @a remove arena`

## The start screen

These only show when somebody has your pack on everywhere, in Global Resources. A server cannot change them.

| File | What it is |
|---|---|
| `textures/ui/title.png` | The big logo |
| `textures/ui/panorama_0.png` to `panorama_5.png` | The turning landscape behind it: four sides, up and down |
| `splashes.json` | The yellow words |

```json splashes.json
{
  "canMerge": true,
  "splashes": ["Also try the lobby!", "§bBuilt with a sponge"]
}
```

`canMerge` keeps the ones of the game as well.

## The loading screen

What players see while they join can get a look of your own: **Add**, **Vanilla HUD styles**, **Loading screen**. [More on the screens of the game](#game-screens)

## References

- [Microsoft: Fog in resource packs](https://learn.microsoft.com/en-us/minecraft/creator/documents/foginresourcepacks)
- [Bedrock Wiki: Splashes](https://wiki.bedrock.dev/text/splashes)
- [Mojang: The files of the game](https://github.com/Mojang/bedrock-samples/tree/main/resource_pack)
