Data-driven forms are the newer forms of the game (Mojang calls the system DDUI, data-driven UI). They stay open while the player uses them, and their texts can change at any moment. In return the game draws them itself: a pack cannot change how they look.

## Which one to use

| | Menus of a pack | Data-driven forms |
|---|---|---|
| Look | All yours | Always the gray form of the game |
| While it is open | Stays as it was sent | Texts, values and rows can change |
| After a press | Closes, and the server sends the next one | Stays open until the server closes it |
| Buttons beside switches and sliders | No | Yes |
| What the player entered | Comes with the send button | Counts at once |
| Needs a resource pack | Yes | No |

Both can be in one pack, and one can open the other. A game selector is better as a menu, settings and shops with numbers are good as a data-driven form.

## Build one

Choose **Data-driven forms** on the start page, or the plus above the files, **Menu or form**, **Minecraft forms**. **Add** gives you rows:

- **Buttons:** a button, or up to three in a row
- **Inputs:** toggle, slider, dropdown, text field
- **Content:** header, text, picture, divider, spacer

Drag a row to sort it. A click shows its fields on the right. **Try it** lets you use the form like a player.

A **message box** is the small one for a question, with two or three buttons.

{{shot forms}}

## Texts that change by themselves

Every input has a name, such as `volume`. Write `{volume}` into a text, and it shows the value while the player drags the slider. All other names in braces are live values from your server, such as `{coins}`.

## From one form to the next

**Flow** shows all forms of the pack on one table. Drag from the circle beside a button to the form that it opens. A click on the circle offers the same as a list, with **Stays open** and **Closes the form**. **Try it** and the code for the server follow the arrows.

## Names for buttons

The game has no names for buttons: it runs a function when one is pressed. Give a button a **Name in the code**, such as `buy`, and the code gets a function `onBuy` for it, together with everything the player entered. Buttons without a name only send a message, as an example.

## Rows with a condition

Under **Conditions**, a row can depend on a toggle: a slider for the volume that is only there while the music is on. Hidden rows take no space. Rows cannot be added while the form is open, so make them all and hide some.

## Things the game does differently

- Colors such as `§e` work in the title, headers and texts. On buttons and inputs the code itself would be seen. Some of them are lighter than in other menus.
- A tooltip needs a mouse. On a tablet none appears, so nothing important belongs in it.
- Glyphs show as empty boxes.
- Pictures must be in your own pack, with the ending `.png`. The ones of the game do not show. Sponge writes the id of your pack into the code.
- A message box answers 1, 2 or 3. The older question with two buttons answers 0 or 1.
- The player can always close the form. Then nothing more happens, so save what matters right away.

## Which servers can open them

| Server | |
|---|---|
| Script API (Bedrock Dedicated Server, Realms, worlds) | Yes, `@minecraft/server-ui` 2.4.0 with game 26.70 |
| Nukkit-MOT | Yes, versions from 23 December 2026 on |
| PowerNukkitX | Has it, but it does not open on game 26.70 yet |
| PocketMine, Endstone, LeviLamina with scripts, Dragonfly, Geyser | No call for it yet |

For the last group Sponge writes the closest classic form instead, so that your plan is not lost.

## References

- [Microsoft: Introduction to data-driven UI](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/intro-to-ddui?view=minecraft-bedrock-stable)
- [Microsoft: CustomForm](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/customform) and [MessageBox](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/messagebox)
- [Bedrock Wiki: Server forms](https://wiki.bedrock.dev/scripting/server-forms), about the classic ones
- [MCBE Dev Wiki](https://github.com/mcbe-dev/wiki), with measurements of what the game really does
- [What your server can send](#servers)
