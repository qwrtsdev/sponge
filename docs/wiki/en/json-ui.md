JSON UI is the format in which Minecraft Bedrock describes its menus. A file is a list of elements. Each has a name and properties, and elements stand inside other elements.

```json
{
  "namespace": "shop",
  "window": {
    "type": "panel",
    "size": [200, 100],
    "controls": [
      { "title": { "type": "label", "text": "Shop", "anchor_from": "top_middle", "anchor_to": "top_middle" } }
    ]
  }
}
```

`namespace` is the name of the file for others. Outside of it, the window is called `shop.window`. `controls` holds what is inside, from the back to the front.

A new file must be listed in `ui/_ui_defs.json`, or the game never reads it. Sponge does that.

## Use something again

`@` takes over everything of another element. What you write yourself wins:

```json
"big_window@shop.window": { "size": [300, 200] }
```

## Variables

A name with `$` is a value that you can choose anew at each use:

```json
"row": { "type": "panel", "$height|default": 20, "size": ["100%", "$height"] },
"high_row@shop.row": { "$height": 40 }
```

`|default` is the value for when nobody chooses another one. Elements inside can read the variables of those around them.

## Leave something out

`"ignored": true` removes an element. With a variable, it depends on the device: `"ignored": "$pocket_screen"` is gone on phones, `"ignored": "$desktop_screen"` on computers.

## What it cannot do

JSON UI only shows things. It has no loops and no memory, and it cannot ask the server. Newer screens of the game are made in another way, called Ore UI, and packs cannot change those. For servers there is one kind of them that can be filled freely: [data-driven forms](#data-forms).

{{support pack}}

## References

- [Bedrock Wiki: JSON UI from the beginning](https://wiki.bedrock.dev/json-ui/json-ui-intro)
- [Bedrock Wiki: Good habits](https://wiki.bedrock.dev/json-ui/best-practices)
- [MCBE Dev Wiki](https://wiki.mcbe.dev/en/), with rules measured in the game
