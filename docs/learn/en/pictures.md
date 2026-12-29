Pictures of a pack are PNG files in `textures/`. A menu names them by their path without the ending: `textures/ui/icons/crown`.

## From your computer

Drop a picture onto Sponge. Over a menu it is added there too, where you let it go. Over a folder in the list of files it goes into that folder, and anywhere else into `textures/ui`. `Ctrl V` pastes a picture that you copied in another program.

**Import files**, in the plus above the files, does the same with a list to choose from. JPG, WebP and GIF become PNG, because Minecraft reads few kinds.

## Which size?

One pixel of the picture should be one pixel of the menu, or a whole number of them. A picture of 16 x 16 looks sharp at 16, 32 or 48, and uneven at 20.

| For | Good size |
|---|---|
| Icon in a list | 16 x 16 or 32 x 32 |
| Game selector | 64 x 64 |
| Map vote | 96 x 54, or another picture that is almost twice as wide as high |

## Frames that fit every size

A window or button should not blur when it grows. Give its picture **borders**: the corners keep their size, only the middle is stretched. In the pixel editor, switch on **Nine-slice borders**. Sponge writes the file beside the picture:

```json
{ "nineslice_size": 4, "base_size": [12, 12] }
```

{{live slice}}

## A picture of the game

Double click it in the preview. Sponge asks whether your version is only for your menus or for the whole game. For the whole game, it gets the same path as the original.

## Moving pictures

Put the frames below each other into one picture. The pixel editor does that with **Add frames**, and shows how it moves.

{{support pack}}

## References

- [Bedrock Wiki: Names of all textures](https://wiki.bedrock.dev/concepts/textures-list)
- [Microsoft: Resource packs](https://learn.microsoft.com/en-us/minecraft/creator/documents/resourcepack)
- [Bedrock Wiki: Animations from Aseprite](https://wiki.bedrock.dev/json-ui/aseprite-animations)
