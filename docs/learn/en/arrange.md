A good menu is tidy: equal gaps, straight edges, and it still fits when a text gets longer. Sponge has the same helpers as design programs, and writes them as something the game understands.

## Groups

A group moves and grows as one. `Ctrl G` makes one from what you have selected, `Ctrl Shift G` takes it apart. Buttons, and everything from **Add**, are groups from the start.

- A click takes the whole group.
- A double click goes one level in. From there, a click takes the parts.
- `Ctrl` and a click take exactly what is under the pointer.
- `Esc` goes out again.

## Line up

Select several with `Shift`. The signs at the top of the right panel put them on one edge, in the middle, or at equal distances. The one you selected last stays, and the others follow it.

## Auto layout

`Shift A` turns a selection into a row or column that keeps itself tidy: add something and the rest makes room, delete something and it closes up.

| Setting | What it does |
|---|---|
| **Gap** | Free pixels between the elements |
| **Padding** | Free pixels between them and the edge |
| Direction | Beside each other or below each other |
| Alignment | Where they stand if there is more room than they need |

Drag the whole by any of its parts. To sort, double click one and drag it past the others. You can also drag it out, or into another auto layout.

In the pack this is a `stack_panel`, the game's own row and column, with empty panels as gaps. That is why it works on every screen.

{{clip autolayout}}

## Which numbers

- **Pixels** stay the same: `120px` is always 120 menu pixels.
- **Percent** is a part of the element around it: `50%`.
- Both together: `100% - 8px` is everything but 8 pixels.

[All about size and place](#layout)

## All screens

**View**, **Screen size**, **All screen sizes** shows phones, tablets and computers side by side. What reaches over an edge is marked. A window up to 310 x 206 pixels fits everywhere.

{{shot screens}}

## References

- [Size and place](#layout)
- [Microsoft: Design for different devices](https://learn.microsoft.com/en-us/minecraft/creator/documents/designinggameplayforvariousdevices)
