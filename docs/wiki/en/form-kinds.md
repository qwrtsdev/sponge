Two things make a menu. The **form** is what a server can send, and Minecraft has fixed kinds of it. The **design** is how it looks, and that is yours.

## Is it from Minecraft or from Sponge

Look at the title that the server sends:

| Title | Who draws it | Players see |
|---|---|---|
| `Games` | Minecraft | A default form: the gray window that everybody knows |
| `ui:shop:Games` | Your pack | The Sponge design **Item shop** |

A default form has no code of its own. Everything that begins with `ui:` was made by Sponge, and Minecraft knows none of it. Without your pack, `ui:shop:Games` is a gray window too.

## The three default forms of Minecraft

| Form | What the server puts into it | Good for |
|---|---|---|
| Buttons | A title, a text and any number of buttons | Most menus |
| Fields | Text fields, switches, sliders, lists, and one button to send them | Settings, names, amounts |
| Two buttons | A title, a text and two answers | Yes or no |

These three are all that Minecraft has for a menu, apart from the newer [data-driven forms](#data-forms). They cannot be mixed. A form with buttons has no slider, and a form with fields has no second button.

Each one twice, on the left as Minecraft draws it, on the right with a design of Sponge. The title that the server sends stands below:

{{live kinds}}

## A design changes the look

Every menu in Sponge is one of these three forms. The server sends the same title, texts and buttons, and the pack on the device of the player draws them in another way. Think of a letter: the server writes the words, the pack chooses the paper.

| Who decides | What |
|---|---|
| Your pack | Place, size, pictures, colors, animations |
| The form | What can be pressed or filled in |
| Your server | What happens after a press |

Players without the pack see the gray form, and its buttons still work. [How a server menu works](#forms) shows how the pack knows which design to draw.

## Data-driven forms are another family

They are newer. There is a form that can have buttons beside sliders, and a small message box. Their texts can change while they are open. Minecraft always draws them itself, so they have no design. [Data-driven forms](#data-forms) tells more, also which servers can open them.

## Which one to take

| You want | Take |
|---|---|
| Your own look | A Sponge design |
| Something that works without a pack | A Minecraft form |
| Text fields or sliders in your own look | The design **Form with fields** |
| Buttons and sliders in one window | A data-driven form |
| Numbers that change while the player looks at them | A data-driven form |

## Things that people say

- **“It must have 6 buttons.”** That is a rule of one design, not of Minecraft. A design with six places wants six buttons. **Map vote** has 4 places, **Tiles** has 9, and lists such as **Friends** take any number. Send empty buttons for places that you do not need: they stay invisible.
- **“Forms can have sliders.”** Two can: the form with fields and the data-driven form.
- **“Use a custom form.”** Ask which one is meant. In PocketMine it is the form with fields. In the Script API, `CustomForm` is the data-driven one. Neither means a design of your own.
- **“Use a modal form.”** In PocketMine it has two buttons. In the Script API, `ModalFormData` is the form with fields.

## The names in code

| Form | Script API | PocketMine and others |
|---|---|---|
| Buttons | `ActionFormData` | Simple form |
| Fields | `ModalFormData` | Custom form |
| Two buttons | `MessageFormData` | Modal form |
| Data-driven | `CustomForm`, `MessageBox` | |

## In Sponge

- The plus above the files, **Menu or form**, shows everything with a picture. **Sponge’s Designs** need your pack, **Minecraft forms** do not. The line below a name says which form it is and how many places it has.
- A Minecraft form becomes a menu of your own with **Choose a design** in the panel on the right. Your texts stay.
- The name of the example above the preview opens its settings. **Design** changes between the designs of your pack and none.

## References

- [Microsoft: Forms in the Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui)
- [FormAPI for PocketMine](https://github.com/jojoe77777/FormAPI)
- [The ready menus](#menus)
