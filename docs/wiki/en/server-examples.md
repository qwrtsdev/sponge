Small parts that nearly every server needs, written for each software. Choose yours above one of the boxes, and all others follow.

## Before you copy

- The examples use `Menu`, the class at the top of the code that Sponge writes for [several menus](#server-code/more-than-one-menu). Put them below it.
- `coinsOf` and the table of shops are in [Your own values](#real-values).
- To open a menu, call its function from a command or a click. The page of each server has both, for example `openProfile` instead of `openMenu`.
- In Java, functions belong into the class of your plugin.

## Sell something

A press on a thing in the shop asks first, and only then takes the coins:

{{code buy}}

## Settings that stay

{{code settings}}

Ask for the value wherever you need it: play music only if it is on, or give the team its color.

## Travel

{{code warps}}

## More of them

| You want | It is here |
|---|---|
| A profile with real numbers | [Values in a text](#real-values/values-in-a-text) |
| Everybody who is online, as buttons | [As many buttons as there are](#real-values/as-many-buttons-as-there-are) |
| Coins that are always on the screen | [A number that is always on the screen](#real-values/a-number-that-is-always-on-the-screen) |
| A menu that opens another and leads back | [More than one menu](#server-code/more-than-one-menu) |
| Cards with prices, tags and rarity | [Cards with many values](#cards) |
| A title, a scoreboard, a boss bar | [HUD elements](#screen) |
| A chest with real items | [The ready menus](#menus) |

## How they were checked

Every example was compiled against the real library of its server, or played through with stand-ins for the server. We did not start all eight servers for it. If one of them says no, the calls have changed in a newer version.

## Good to know

- **Two presses at once.** A player with a bad connection may press twice. The check for the coins is behind the press, so the second one finds too few
- **Give and take together.** Never take the coins now and give the item a second later. If the player leaves in between, one of the two is lost
- **Write little.** Saving a file at every step of a player is too much. After a purchase is fine
- **Teleport to a safe place.** Check once that the spot is not inside of a block

## References

- [From a press to an action](#server-code)
- [What your server can send](#servers)
- [Microsoft: Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/)
