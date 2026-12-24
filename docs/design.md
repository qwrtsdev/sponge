# Design

Calm like a professional tool, with a hint of blocks: square corners, a thick lower edge on what can be pressed, pixel icons, a pixel font for the two largest sizes only. One accent color, the yellow of a sponge.

Tokens are at the top of `src/app/styles.css`. Colors are OKLCH with one hue each, both themes in one value with `light-dark()`.

## Checklist

Checked on the start page, both editors, the search, the settings and the dialogs, in both themes, at 1500 and 390 pixels.

| Rule | State |
|---|---|
| Ease out, under 200 ms, exits not slower than entrances | Done |
| Nothing moves for keyboard actions and reduced motion | Done |
| Things that open grow from what opened them, from 0.95 | Done |
| Press feedback | Done. What has a thick lower edge sinks onto it, flat buttons shrink to 0.97 |
| Hover styles only with a real pointer | Done |
| Text contrast at least 4.5 | Done, measured |
| Every control has a name, focus is visible | Done, measured |
| Targets of 44 px on touch | Done for buttons, menus and tools. Small tools in lists have 36 px, palette colors 40 by 36 |
| Nothing out of reach at 390 px | Done, tested |
| Tabular numbers, sentence case, curly quotes | Done |
| Grain on large fills | Not used: it would falsify colors beside a drawing |
| Staggered lists, rolling numbers, shared elements | Not used: a tool that is used all day should not perform |
| Skeletons | Not needed: everything is local and shows in under 0.1 s |

## The landing page

A dig through a world: sky, grass, dirt, stone, deep stone and, at the end, bedrock. The sky follows day and night of the system. The one thing to remember is the menu in the sky, which is real: the page opens with the plain form a server sends and then puts the pack on. Everything else stays quiet.

Here large areas do have grain, in blocks of 4 pixels, because nobody judges colors beside it. Pictures of the editor are in `public/landing/`, taken at 1200 x 780 in both themes.
