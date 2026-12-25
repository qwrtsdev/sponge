An animation is written like an element, but with `anim_type`. The element names it in `anims`:

```json
"window": { "type": "panel", "anims": ["@menus.fade_in"] },
"fade_in": { "anim_type": "alpha", "easing": "out_cubic", "duration": 0.2, "from": 0, "to": 1 }
```

{{animations}}

## One after the other

`"next": "@menus.wait"` plays another one afterwards. A message comes in, waits, and leaves: `offset`, `wait`, `offset`. If the last one leads back to the first, it never stops.

`"destroy_at_end": "hud_title_text"` removes the element when it is over.

## Pictures that move

`flip_book` shows one frame after the other from a strip, with `fps` and `frame_count`. In the pixel editor, **Add frames** makes the strip.

## Good motion

- Short: 0.15 to 0.25 seconds. Longer feels slow when a menu is opened often.
- `out_cubic` for what comes in, `in_cubic` for what leaves.
- Move and fade, but let the text of a menu stand still.

In Sponge, **Animation** in the panel on the right makes and plays them.

## All courses

{{easings}}

{{support pack}}

## References

- [Bedrock Wiki: Animations](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
- [Bedrock Wiki: Animations from Aseprite](https://wiki.bedrock.dev/json-ui/aseprite-animations)
- [Easings](https://easings.net/) shows the courses as curves
