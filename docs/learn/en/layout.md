Every element has a size, a place and a layer. Sponge writes them when you drag. This page helps when you type them.

## Size

| Written | Means |
|---|---|
| `120` | 120 pixels of the menu |
| `"50%"` | Half of what is around it |
| `"100% - 8px"` | All of it, less 8 pixels |
| `"100%c"` | As big as everything in it together |
| `"100%cm"` | As big as the biggest thing in it |
| `"fill"` | What is left over. Works only in a stack |
| `"default"` | For a text: as big as the text |

Never forget the unit. In `"100% - 8"` the game ignores the 8.

## Place

`anchor_from` is a point on the element around it, `anchor_to` the point of this element that goes there. For the bottom right corner, set both to `bottom_right`. `offset` moves it from there: `[-6, -6]` is 6 pixels to the left and up.

In a **stack** the elements follow each other, and `offset` and anchors do nothing. Put an element into a panel to move it.

{{live anchor}}

## Layer

A higher `layer` lies in front. The number is added to the one of the element around it, so small numbers are enough. [Change it with a key or in a list](#arrange/what-lies-in-front) instead of typing.

## How big is a menu pixel?

The game enlarges everything by a whole number. A computer with 1920 x 1080 usually shows 480 x 270 menu pixels, a small phone about 320 x 210. A window up to 310 x 206 fits everywhere.

{{support pack}}

## Auto layout

Select some elements that stand beside each other, then **Arrange**, **Auto layout**. They go into a stack, and the panel on the right has **Gap**, **Padding**, the direction and the alignment. Drag one to another place, and the others make room.

The game's stacks know no gap and no padding. Sponge puts empty panels in between and keeps them right after every change.

## References

- [Bedrock Wiki: JSON UI from the beginning](https://wiki.bedrock.dev/json-ui/json-ui-intro)
- [Bedrock Wiki: All properties](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
