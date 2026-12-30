A server can send only one text and one picture for each button. A card puts several values into that one text, and the pack cuts them apart again. So a button can have a name, a price and a tag, each at its own place.

## Fill a card

1. Choose **Full screen** on the start page. Or open a pack and add the menu **Store**.
2. Click a card. The panel on the right has a field for every value.
3. **Code for the server** has your words in it, and a function called `card` that puts them together.

| Value | Good for | Room in bytes |
|---|---|---|
| Name | The big line | 58 |
| Second line | A kind, a number of players | 58 |
| Price | Coins, or any number on the right | 22 |
| Tag | New!, Free, -33% | 22 |
| Count | x3, or 1 / 4 | 16 |
| Note at the pointer | Several lines, only seen under the mouse or a finger | As long as you like |

Letters from A to Z have one byte, `§` has two, letters of Thai and your own icons have three. Sponge tells you when a value is too long.

## What the server sends

{{code cards}}

Rarity goes from 0 to 5, and each number has its own frame. The state is 0 for normal, 1 for locked, 2 for chosen and 3 for done. A locked card cannot be pressed.

> Use the function for every button of such a menu, also for tabs. Without it the pack cuts at the wrong places.

## Values from your server

Write `{price}` into a field instead of a number. The code then has a variable for it. **Repeat per item** makes one card for every entry of a list, such as all things in your store.

## A card of your own

All cards share their parts, so a change shows on every one of them.

- Click a text until only this text is chosen. Move it, color it, or delete it.
- **Add**, **Card values** has each value as a part. Put it anywhere into a card.
- **Add**, **Draw a frame** draws a box in your colors.
- The frames of the rarities are pictures: `rare_0.png` to `rare_5.png` in `textures/ui/menus`. Double click one to draw it anew.

## Good to know

- Players without your pack see the values one after the other, and every button still works
- What is too long is cut at its end, and nothing else moves
- An empty place is a button without text

{{support buttons}}

## References

- [Bedrock Wiki: Cutting texts in JSON UI](https://wiki.bedrock.dev/json-ui/json-ui-intro)
- [Chest-UI, which hides values in the text too](https://github.com/Herobrine643928/Chest-UI)
