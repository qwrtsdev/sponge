These are the designs of Sponge. Minecraft has only [three gray default forms](#form-kinds), which have no mark. Each design is one of them, and its mark stands at the beginning of the title. Some have a fixed number of places, and the server has to send that many buttons. Empty ones stay invisible.

| Title begins with | Menu | Buttons |
|---|---|---|
| `ui:free:` | Blank menu, or Free menu with five buttons: draw, copy and delete them where you like | As many as you draw |
| `ui:grid:` | Nine tiles with pictures | 9 |
| `ui:games:` | Game selector with big pictures | 12 |
| `ui:maps:` | Map vote | 4 |
| `ui:overview:` | One big, one wide and two small pictures | 4 |
| `ui:shop:` | Five categories, a line of text, twelve wares | 17 |
| `ui:rewards:` | Seven days | 7 |
| `ui:chest:` | Chest with 27 places | 27 |
| `ui:large_chest:` | Large chest | 54 |
| `ui:real_chest:` | A real chest with items | 27 |
| `ui:list:` | List with a text beside it | Any number |
| `ui:wide:` | Friends, party and other wide rows | Any number |
| `ui:quests:` | Rows with a bar | Any number |
| `ui:profile:` | The player, a text and buttons | Any number |
| `ui:question:` | A text and up to three answers | 3 |
| `ui:confirm:` | Yes or no | Form with two buttons |
| `ui:input:` | Text fields, switches, sliders, lists | Form with fields |
| `ui:store:` | Store over the whole screen, with categories and cards | 38 |
| `ui:pass:` | Battle pass over the whole screen | 9 |
| `ui:reward:` | A reward that appears with light | 2 |
| `ui:featured:` | One big game above, others below | 9 |
| `ui:news:` | News with a picture and a big button | 2 |
| `ui:stats:` | Statistics in lines beside the player | 26 |

{{live gallery}}

## Which one to take

A new one comes from the plus above the files, **Menu or form**. Some of them look alike. This is what each one is best at:

| You want to | Take |
|---|---|
| Sell blocks and weapons during a match | Item shop |
| Sell outfits, ranks and bundles in the lobby | Store |
| Show up to twelve games with big pictures | Game selector |
| Put one game first and the others below | Featured games |
| Offer new games and running ones together | New and open games |
| Vote for the next map | Map vote |
| Travel to a place | Places on a map |
| Show who somebody is, with buttons beside it | Profile |
| Show many numbers | Statistics |
| Give a present every day | Daily rewards |
| Show one thing that somebody has won | Reward reveal |
| Tell something new | News |
| Ask before something is deleted | Yes or no |

Menus made of [cards](#cards) can show more in one button. The others need less code, because the server sends only a plain text.

## A menu of your own

**Free menu** is the first one in the library. Its buttons stand anywhere:

- Drag one to move it, pull its corners to change its size. `Ctrl D` copies it, `Del` takes it away.
- `F2` gives it another name, such as `play` instead of `button1`. Names are for you and for the pack: the server does not see them.
- `B` draws another one.
- **Button layout** in the panel on the right puts the picture above, beside or behind the text. A button without one is only its text, and a picture that you choose gets the place that fits.

A server knows buttons only by their number. Sponge counts them after every change and keeps your texts at the right buttons, so **Code for the server** always fits the menu. Copy the code again after you added or took away a button.

## Headings between the buttons

Menus with any number of buttons can also have headings, texts and lines between them. They are not counted, so the first button stays number 0. Geyser cannot send them.

## The bar of a quest

A quest carries its progress in front of the text, hidden in color codes:

```
§0§6§5§rWin 3 matches
```

The three digits are the percentage: `065` is 65 percent, `100` is all of it. `§r` takes the colors away again, so players without the pack notice nothing. In Sponge you set it with a slider in the example.

## A chest that is a form

The chest looks like one of the game, but the server sends an ordinary form with 27 or 54 buttons. That makes it work on computers and phones alike, on every server, without a library. Empty buttons are empty places. The text of a button is the note at the pointer, and the picture is the item: `textures/items/apple_golden`.

How many there are stands in front of the text, in the same way as the bar of a quest: `§0§6§4§rWool` shows 64.

Nothing can be taken out or put in, because there are no real items. Touch screens have no pointer. The notes did show on an iPad, but do not rely on them: what counts must be clear from the picture.

## A chest with real items

This one is not a form. The server opens a chest, and what lies in it are real items: players can take them out or put some in, if the server lets them. Its window has the same look as your menus, for every chest whose name begins with `ui:real_chest:`. All other chests stay as they are.

Click a place in the preview to choose the item, its name and how many there are. The game has one chest screen for computers and one for phones, and the pack changes both.

## Two looks

**Sponge** brings its own pictures into your pack. **Like Minecraft** looks like the menus of the game and uses the pictures that every player already has. You choose it in the library of menus and above the library of pieces. Packs from the start page begin with **Sponge**.

{{support buttons headings question fields chest}}

## References

- [How a server menu works](#forms)
- [What your server can send](#servers)
