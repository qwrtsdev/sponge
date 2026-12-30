Big servers have no secret tools. Their server sends plain forms and titles, and their resource pack draws something else. Everything on this page can be made in Sponge.

## Who does what

| What players see | The server sends | The pack |
|---|---|---|
| A menu with its own look | A form with a mark in its title | Shows its layout instead of the one of the game |
| Cards with a price and a tag | One text for each button | Cuts the text apart, see [Cards](#cards) |
| Tabs at the top | A new form for each tab | Gives the chosen one another color |
| Money in a corner | A title with a mark | Keeps the last value |
| A rank before a name | One character | Has a picture for it |
| A pause menu with a logo | Nothing | Changes a file of the game |

## Your colors everywhere

**Menu theme** stands in the menu of the logo. Choose three colors, the corners and your own logo, and all menus follow, also those that you add later.

For a single box or button use **Add**, **Draw a frame**. It draws all states of a button at once.

## Tabs that feel quick

Each tab is a form of its own. It feels like one menu when the forms come and go without a movement:

1. Make one menu for each tab, with the same tabs at the top. Give the state **Chosen** to the one that is open.
2. Connect them in **Flow**.
3. The three dots above the preview, **Opening transition**, **No transition**.

Tabs without the server are possible too: **Add**, **Tabs**. Then all their contents are sent together, which is good for a few texts.

## Values that stay on the screen

**Add** has parts for the screen while playing. Each listens to a mark at the beginning of a title:

| Part | The server sends |
|---|---|
| Status box | `status:Searching for a match` |
| Row of values | `money:10K`, `gems:25`, `kills:3` |
| Small map | `map:062038Forest` |
| Tap hint | `tap:Tap here` |
| Side notification | `alert:You got a key` |

The numbers of the map are three digits across and three down, from 000 to 100. A mark alone takes a part away again. The normal big title stays hidden for all of them.

## Rank tags

1. The plus above the files, **Glyph sheet**. Begin with **Rank tags**.
2. **Rank tag** beside the sheet. Type a word and choose the colors.
3. **Save and copy**. The whole tag is now one character on your clipboard.
4. Paste it into the chat format of your rank plugin, into a name or into the scoreboard.

## The pause menu

**Add**, **Pause menu** asks for the address of your Discord. The menu then has your logo, buttons in your colors, and a button that opens a small window with the address and a QR code.

> The game only opens web addresses from a list of its own, such as those of Minecraft and Xbox. No pack can add another one. That is why players scan the code or type the address.

A pack cannot add a button to the pause menu that tells your server something either.

## Not possible with a pack

- A live figure of somebody else, or of a skin that is on sale. Use a picture. Only the player who looks at the menu can be a live figure
- A map of the world around the player. The small map is a picture of yours with a dot
- New items in the hotbar. They come from the server or an [add-on](#custom-items)

{{support pack}}

## References

- [Bedrock Wiki: Change server forms](https://wiki.bedrock.dev/json-ui/modifying-server-forms)
- [Bedrock Wiki: Titles that stay](https://wiki.bedrock.dev/json-ui/preserve-title-texts)
- [Bedrock Wiki: Characters of your own](https://wiki.bedrock.dev/text/custom-emojis)
- [Bedrock Wiki: Web addresses that the game opens](https://wiki.bedrock.dev/json-ui/json-ui-documentation#hardcoded-hyperlinks)
