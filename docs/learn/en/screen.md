While somebody plays, a server can send titles, a line above the hotbar, a scoreboard, a boss bar and toasts. Sponge uses them in two ways.

## Pieces of your own

They are in **Add**, under **On the screen while playing**. Each one waits for a title that begins with its mark:

```
coins:§e120 coins
```

The pack shows `120 coins` in a small box and hides the big title. Other titles stay as they are.

| Piece | Stays | Example |
|---|---|---|
| Value | Until the next value | `coins:120` |
| Coins with a picture | Until the next value | `gold:340` |
| Quest | Until the next one | `quest:Gather wood` |
| Bar | Until the next value, 0 to 100 | `bar:65` |
| Message | Three seconds | `note:Quest done` |
| Time bar | As long as the title | `time:The round begins` |
| Logo | Always | Needs no title |

Send only the mark, such as `coins:`, and the box goes away.

**The limits.** The game shows one title at a time. Two titles in the same moment: only the last one arrives, so wait a moment between them. A new title also ends a message or a time bar.

## Room for fingers

On phones and tablets the game has buttons of its own above everything: for walking at the bottom left, for jumping at the bottom right, three at the top in the middle, and the hotbar. **View**, **Safe areas** shows them, and one that covers something of yours turns red. The game also moves everything in from the edges a little.

The best places are the left and right side above the middle. Players can move the buttons, so leave some room.

## Another look for what the game has

**Parts of the game**, also in **Add**, changes the scoreboard, the line above the hotbar, the boss bar, the chat and the toasts. The server sends them as always.

{{support title actionbar sidebar boss toast}}

## References

- [Microsoft: Titles in the Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/screendisplay)
- [Bedrock Wiki: Keep the text of a title](https://wiki.bedrock.dev/json-ui/preserve-title-texts)
- [What your server can send](#servers)
