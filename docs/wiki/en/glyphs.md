A pack can add its own characters to the font of the game. They look like small pictures and work wherever text stands: in the chat, in names, on the scoreboard, in menus, even on signs.

## Make a sheet

1. The plus above the files, **Glyph sheet**.
2. Each field is one character. A field of 8 pixels is as high as a letter, one of 16 is twice as high.
3. Draw, or use **Add pictures** to fill several fields at once.
4. **Copy this character for texts** puts it on the clipboard. Paste it into the text that your server sends.

In a text editor the character is an empty box or nothing at all. That is right: only the game with your pack knows its picture.

## A rank or a word on a plate

Do not draw it by hand: **Rank tag**, beside the open sheet, writes a word on a colored plate and saves it as one character. See [Build like a big server](#big-servers).

## Numbers

A sheet has 256 characters and is called `font/glyph_E2.png`, `glyph_E3.png` and so on. The characters of `glyph_E2.png` are U+E200 to U+E2FF. The game has pictures of its own in E0 and E1, such as the buttons of controllers. If you change those, they change everywhere. **More characters** makes the next sheet, and there can be 25.

## Good to know

- The game puts the middle of the field on the middle of the line. Draw a small picture in the middle of a big field, not at its top. The lines in the pixel editor show where the letters stand
- White pixels take the color of the text. For a picture in its own colors, put `§r` or `§f` in front of it
- Players without the pack see an empty box
- One icon as the title of the scoreboard makes a logo

{{support pack}}

## References

- [Minecraft Wiki: Color codes](https://minecraft.wiki/w/Formatting_codes)
