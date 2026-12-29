A real menu is more than one window: a button opens the next one, numbers change, and some players see more than others. All of that is decided by the server. In Sponge you try it out, and then copy the code.

{{clip connect}}

## One menu opens another

Press **Flow** above the preview. Every menu lies on the table as a picture, with its buttons below.

- Drag from the circle beside a button to the menu that it opens. A click on the circle shows the same as a list, with **Previous menu**.
- Click an arrow and press `Del` to take it away.
- Drag a menu by its name to put it somewhere else. The triangle beside the name tries the way from there.
- A click on the picture leads back to editing.

**Code for the server** then opens all of these menus, not only the first one.

{{shot flow}}

## Numbers that change

Write a name in braces into any text: `{votes} players voted this`. In the panel on the right you give it an example, such as 12, and the preview shows `12 players voted this`. **Live value** writes one for you.

In the code it is a variable at the top of the menu. There your server puts in the real number: [Your own values](#real-values) shows how, for every server.

A menu that is open does not change by itself. The server sends it again when the numbers should be new. Pieces on the screen while playing change with each new title.

## Buttons that not everybody sees

Click a button and switch on **Conditional visibility**. The condition gets a name, such as `is_member`, and a switch in the same panel says how it is in the preview.

In a list, the others move up when it is hidden. A menu with [fixed places](#menus) keeps the place empty.

## As many buttons as there are

**Repeat per item** makes one button out of every entry of a list: friends, homes, players who are online. Write `{name}` into its text, and every entry gets its own. The entries in the panel are examples.

Lists take any number. Menus with fixed places show as many as they have room for.

## References

- [The ready menus](#menus), and how many buttons they have
- [What your server can send](#servers)
- [Microsoft: Forms in the Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/actionformdata)
