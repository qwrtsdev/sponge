`type` says what an element is. These are all types that the game knows:

{{types}}

## The four you need most

- **panel** groups things and gives them a place.
- **stack_panel** puts them in a row or column, so you do not count pixels.
- **image** shows a picture. With `"texture": "textures/ui/White"` and a `color` it is a plain area.
- **label** shows a text.

## Drawn by the game

A `custom` element has a `renderer`, and the game draws something into it that no picture can show:

| Renderer | Shows |
|---|---|
| `live_player_renderer` | The player who looks at the menu |
| `inventory_item_renderer` | An item or block |
| `gradient_renderer` | From one color to another |
| `hover_text_renderer` | A note beside the pointer |

They are in the library, ready to use.

{{support pack}}

## References

- [Bedrock Wiki: Element types](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
