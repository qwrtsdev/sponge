A menu gets its texts from the server through bindings. A binding takes a value and puts it into a property of the element.

## The title of a form

```json
"title": {
  "type": "label",
  "text": "#title_text",
  "bindings": [{ "binding_name": "#title_text" }]
}
```

`#title_text` is the title, `#form_text` the text of the form.

## The text of a button

Buttons are a list, called `form_buttons`. An element inside of an entry reads the value of that entry:

```json
{ "binding_type": "collection", "binding_collection_name": "form_buttons", "binding_name": "#form_button_text" }
```

The button itself also needs this, or the server does not hear which one was pressed:

```json
{ "binding_type": "collection_details", "binding_collection_name": "form_buttons" }
```

## Show something only sometimes

A `view` binding calculates with values. This one hides an element without text:

```json
{ "binding_type": "view", "source_property_name": "(not (#form_button_text = ''))", "target_property_name": "#visible" }
```

More about brackets, texts and numbers: [Calculating](#calculating).

## How often a value is asked for

`binding_condition` decides it. Without it, the game asks when the server sends something.

| Written | Asks |
|---|---|
| `once` | Only the first time |
| `always` | All the time. Costs the most |
| `visible` | While the element is visible |
| `visibility_changed` | When it appears or disappears. This keeps a value |

## All parts of a binding

{{bindings}}

## Names that you need often

{{names}}

The right panel suggests the names that fit. The ones of other screens stand in the files of the game.

{{support pack}}

## References

- [Bedrock Wiki: All bindings](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
- [Bedrock Wiki: Texts and numbers](https://wiki.bedrock.dev/json-ui/type-conversion)
- [MCBE Dev Wiki](https://wiki.mcbe.dev/en/) measures how the game really behaves
