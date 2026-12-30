The server decides how many buttons a form has. A list repeats one element for each of them.

## As long as the server likes

```json
"buttons": {
  "type": "stack_panel",
  "size": ["100%", "100%c"],
  "collection_name": "form_buttons",
  "factory": { "name": "buttons", "control_ids": { "button": "@menus.line" } },
  "bindings": [{ "binding_name": "#form_button_contents", "binding_name_override": "#collection_length" }]
}
```

`collection_name` is the list with the values, `factory` says which element is made for an entry, and `#collection_length` how many. `control_ids` can also have elements for `header`, `label` and `divider`.

## Fixed places

To put button 3 at a certain place, give the element its number. It must stand inside an element with `collection_name`:

```json
{ "third@menus.tile": { "collection_index": 2 } }
```

The numbers begin with 0. The server must then always send all buttons, or the wrong ones stand in the places.

## Rows and columns

A `grid` repeats `grid_item_template` in `grid_dimensions`, such as `[9, 3]` for a chest.

## Scrolling

`common.scrolling_panel` of the game cuts off what does not fit, and scrolls it with wheel, finger and bar:

```json
{ "list@common.scrolling_panel": { "$scrolling_content": "menus.buttons", "size": ["100%", 120] } }
```

The content needs the height `"100%c"`. In the library it is called **Scroll area**.

{{support buttons headings}}

## References

- [Bedrock Wiki: Collections and factories](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
- [Values from the server](#values)
