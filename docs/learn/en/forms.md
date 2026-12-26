A server cannot draw anything on the screen of a player. It can only send a form: a title, a text and some buttons. The game draws it as a gray window.

A resource pack can draw the same form in another way. Sponge menus do it when the title begins with a mark:

```
ui:games:Choose a game
```

`ui:games:` chooses the menu. The rest is the title that players see. Forms without a mark stay as they are, and players without the pack see an ordinary form that still works.

{{live menu}}

## What happens when somebody opens a menu

1. A player does something: a command, a click with an item, a word in the chat.
2. The server sends a form.
3. The pack sees the mark and draws its menu.
4. The player presses a button.
5. The server hears the number of the button and decides what happens. The first one is number 0.

The pack never decides anything. It cannot run commands, and it knows only what the form says. If a button should open another menu, the server sends the next form.

## Three kinds of forms

| Kind | For | Script API | PocketMine and others |
|---|---|---|---|
| Buttons | Most menus | `ActionFormData` | Simple form |
| Fields | Text, switches, sliders, lists | `ModalFormData` | Custom form |
| Two buttons | Yes or no | `MessageFormData` | Modal form |

The button with the server sign above the preview writes the code for your server. This is a menu with three buttons:

{{code menu}}

{{support buttons fields question}}

## References

- [Microsoft: Forms in the Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui)
- [Geyser: Forms](https://geysermc.org/wiki/geyser/forms/)
- [FormAPI for PocketMine](https://github.com/jojoe77777/FormAPI)
- [Bedrock Wiki: Changing server forms](https://wiki.bedrock.dev/json-ui/modifying-server-forms) shows how to do it by hand
