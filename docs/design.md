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

A dig through a world: a landscape of blocks, then dirt, stone, deep stone, a lake of lava and, at the end, bedrock. It opens in the morning, or in the evening for whoever has a dark system, and then the day goes by. The text changes its ink with the sky and stays readable at every hour (at least 4.5 to 1). The one thing to remember is the menu in front of the landscape, which is real: the page opens with the plain form a server sends and then puts the pack on. The flick switch for that, from vanilla to yours, sits on top of the menu, the four menus below it like the hotbar of the game.

Every block is drawn by our own code (`src/site/blocks.ts`). Nothing comes from the game's files, and logo, lettering and creatures of the game are not imitated: Mojang's usage guidelines protect them too.

`node tools/readme-art.ts` makes the pictures of the README and the code picture. `node tools/video.ts` makes the videos: it plays the real editor frame by frame, in both languages, and adds pointer, camera and landscape. Run it again when the editor looks different.

### Motion

three.js (MIT) draws the landscape. It is loaded after everything else, and the page is complete without it. The rest is own code: several popular libraries (GSAP, React Bits, Animate UI) have terms that do not fit the AGPL.

| Effect | How | Without support, or with reduced motion |
|---|---|---|
| Clouds pass and a day goes by in three minutes: sun, sunset, moon, stars, light in the windows. The viewer stands still | WebGL, 30 pictures a second, stops out of sight | One still picture. A device that is too slow gets a coarser one, then a still one. Without WebGL a plain sky |
| Things far away scroll slower, near ones faster: landscape, cave walls, pictures | CSS, tied to scrolling | Everything scrolls alike |
| Torches and lava | CSS, a few pictures one after another | Stand still |
| One menu turns into the next block by block, 0.4 s | Canvas, 8 pixel blocks in random order. The new menu can be used at once | Changes at once |
| Depth, from Y 64 down to Y -59 | CSS, tied to scrolling | Not shown without support. Stays with reduced motion, since only a number changes |
| The logo travels into the editor and back | View transition between both pages | Normal page change |
| Two videos of the editor, 11 and 12 s | Run while they are seen, with a button to pause | Wait to be started |

### Checklist

Measured at 1500, 820 and 390 pixels in both themes, by script where possible.

| Rule | State |
|---|---|
| Contrast 4.5, focus visible, touch targets 44 px, lines under 78 characters | Done, measured |
| No layout shift | Done, measured. The menu keeps its place, the text font is preloaded |
| Ease out, no bounce, press feedback, hover only with a pointer | Done |
| One hue per color, text tinted like its ground, alpha borders, layered shadows | Done |
| Grain on large areas | Done, as blocks of 4 pixels |
| Headline 1.12, trimmed text boxes, balanced and hyphenated text, sentence case | Done |
| Safe areas, scrollable code fades out at its edge | Done |
| Nothing said twice, no hype words | Done. Price and privacy stand only at the top |
| Nothing from the list of banned patterns | Done |
| Small caps for acronyms | Not used: the font has none, and faked ones are harder to read |
| Dynamic viewport height | Not needed: nothing is as high as the screen |
| Popovers, tables, dragging, long lists, skeletons, optimistic updates | Not needed: the page has none |
| Pressing the tiles in the menu with the keyboard | Not offered: it is a picture of a game. Its switches and the code beside it work with the keyboard |
