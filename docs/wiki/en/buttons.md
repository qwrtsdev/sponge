## Buttons

The easiest way is to build on the button of the game:

```json
"buy@common.button": {
  "size": [90, 26],
  "$pressed_button_name": "button.form_button_click",
  "bindings": [{ "binding_type": "collection_details", "binding_collection_name": "form_buttons" }],
  "controls": [
    { "default": { "type": "image", "texture": "textures/ui/menus/button" } },
    { "hover": { "type": "image", "texture": "textures/ui/menus/button_hover" } },
    { "pressed": { "type": "image", "texture": "textures/ui/menus/button_pressed" } }
  ]
}
```

It shows one of the three children: `default`, `hover` below the pointer, and `pressed`. Phones have no pointer, so nothing important may stand only in `hover`.

| Name of the action | Does |
|---|---|
| `button.form_button_click` | Tells the server which button it was |
| `button.submit_custom_form` | Sends a form with fields |
| `button.menu_exit` | Closes the menu |

## Switches and tabs

A `toggle` is on or off. Other elements can read that and appear only when it is on. This makes tabs and popups that need no server:

```json
"bindings": [{
  "binding_type": "view",
  "source_control_name": "first_tab",
  "source_property_name": "#toggle_state",
  "target_property_name": "#visible"
}]
```

With `"radio_toggle_group": true` only one of a group is on. A toggle has eight looks, and the game shows nothing for one that is missing. **Tabs**, **Switch** and **Popup** in the library have all of them.

The server does not hear about these switches. For answers, use a form with fields.

## Sounds

`"sound_name": "random.click"` plays a sound with the press. [Your own sounds](#sounds)

{{support pack}}

## References

- [Bedrock Wiki: Buttons and toggles](https://wiki.bedrock.dev/json-ui/buttons-and-toggles)
