While somebody plays, a server can send titles, a line above the hotbar, a scoreboard, a boss bar and toasts. Sponge uses them in two ways.

## Pieces of your own

They are in **Add**, under **HUD elements**. Each one waits for a title that begins with its mark:

```
coins:§e120 coins
```

The pack shows `120 coins` in a small box and hides the big title. Other titles stay as they are.

| Piece | Stays | Example |
|---|---|---|
| Persistent value | Until the next value | `coins:120` |
| Coin counter | Until the next value | `gold:340` |
| Quest tracker | Until the next one | `quest:Gather wood` |
| Value bar | Until the next value, 0 to 100 | `bar:65` |
| Top notification | Three seconds | `note:Quest done` |
| Countdown bar | As long as the title | `time:The round begins` |
| Status box | Until the next one | `status:Searching for a match` |
| Row of values | Until the next values | `money:10K` |
| Small map | Until the next place | `map:062038Forest` |
| Tap hint | Until you take it away | `tap:Tap here` |
| Side notification | Three seconds | `alert:You got a key` |
| Logo | Always | Needs no title |

Send only the mark, such as `coins:`, and the box goes away.

Some of them look alike:

- One number: **Persistent value**. With a picture: **Coin counter**. Several beside each other: **Row of values**
- Several lines at the left: **Quest tracker**. Two lines at the top: **Status box**
- Short news: **Top notification** or **Side notification**. The toast of the game looks the same everywhere, but not every server can send it

A new part goes below the ones that stand at the same edge. At the top left a computer also shows the chat, so look at **View** with the size of a computer too.

**The limits.** The game shows one title at a time. Two titles in the same moment: only the last one arrives, so wait a moment between them. A new title also ends a message or a time bar.

{{live piece}}

## Room for fingers

On phones and tablets the game has buttons of its own above everything: for walking at the bottom left, for jumping at the bottom right, three at the top in the middle, and the hotbar. **View**, **Safe areas** shows them, and one that covers something of yours turns red. The game also moves everything in from the edges a little.

The best places are the left and right side above the middle. Players can move the buttons, so leave some room.

## Another look for what the game has

**Vanilla HUD styles**, also in **Add**, changes the scoreboard, the line above the hotbar, the boss bar, the chat and the toasts. The server sends them as always.

{{support title actionbar sidebar boss toast}}

## References

- [Microsoft: Titles in the Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/screendisplay)
- [Bedrock Wiki: Keep the text of a title](https://wiki.bedrock.dev/json-ui/preserve-title-texts)
- [What your server can send](#servers)
