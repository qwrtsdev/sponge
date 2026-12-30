A pack does not know what your server will send. So Sponge pretends to be the server: an **example** holds a title, a text, buttons with pictures, and values. The preview draws the menu with it.

## What an example is

The name above the preview opens it. Everything in it comes from the server later: change it, and only the example changes, not the pack. That is also why a text in the preview can be written directly, and still does not stand in any file.

| Kind | Pretends |
|---|---|
| Form with buttons, fields, question | That the server opens a form |
| Chest | That a chest with items is opened |
| Screen texts | Title, action bar, scoreboard, boss bar, chat |
| Toast | A notification at the top |
| NPC dialog | That somebody talks to an NPC |
| Loading screen | That the player is joining |
| One element | Nothing. It shows a single part of a file |

A pack can have as many examples as you like, also several for the same menu.

## Test the hard cases

Menus look good with short texts. Make an example for each of these, and you find what breaks before players do:

- The longest text you can think of, and a big number such as 1,000,000
- No buttons at all, and very many
- Another language. Thai and Russian are longer than English
- A player without permission

## Try it

`P`, or **Try it**, turns the preview into the game: point, press, scroll, type. A button leads to the menu that you have connected in the [flow](#flow). `P` again goes back to editing.

{{clip tryit}}

## Code out, code in

- **Code for the server** writes the program that sends exactly this example, for [every server software](#servers).
- **Examples from server code** does the opposite. Paste a plugin or a script, and Sponge makes an example of every form in it. It only reads the code and never runs it.

## References

- [Connect menus, show numbers](#flow)
- [How a server menu works](#forms)
