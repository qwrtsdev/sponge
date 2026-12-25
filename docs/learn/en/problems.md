## The gray form of the game appears instead of my menu

- Is the pack on? Look in the settings of the world or of the game.
- Does the title begin with the mark, for example `ui:games:`? Capital letters and spaces count.
- With the Script API: `ActionFormData`, `ModalFormData` and `MessageFormData` work. The newer `CustomForm` and `MessageBox` are [data-driven forms](#data-forms). The game draws them itself, so packs cannot change them.
- Does Sponge show mistakes at the bottom left? One wrong entry can make the game ignore a whole file without a word.

## The old version is still there

Minecraft keeps packs. Raise the version with **Export new version**. If that does not help, delete the pack in Settings, Storage and join again.

## Buttons are in the wrong place or missing

Menus with fixed places need all their buttons, empty ones too. A game selector needs 12, a shop 17. **Code for the server** fills them up. [All numbers](#menus)

## A picture is black and purple

The game did not find it. Write the path from the folder of the pack, without `.png`: `textures/ui/icons/crown`. On some devices capital letters make a difference.

## A bar stays empty or jumps

The game cuts a picture only between its whole pixels, and `textures/ui/White` has just two. Write `"clip_pixelperfect": false` beside `clip_direction`. Sponge finds such bars and fixes them with a click. Bars from Sponge before 1.3.0 have this mistake.

## It looks different on a phone

The screen is smaller there. **View**, **Screen size**, **All screen sizes** shows them side by side, and **Safe areas** shows what the game's own buttons cover. The inventory and chests have other files for phones, so a change made for computers does not count there.

## Nothing helps

Turn off all other packs: the upper ones win. Then switch on the content log in Settings, Creator. It names some mistakes that Sponge cannot know.

## References

- [Bedrock Wiki: Troubleshooting](https://wiki.bedrock.dev/guide/troubleshooting)
