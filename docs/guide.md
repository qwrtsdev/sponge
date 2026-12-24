# Using Sponge

Sponge edits Minecraft Bedrock resource packs in the browser: menus (JSON UI), textures, icons and glyphs. There is no server and no account. Packs stay on your device.

## Start

    npm install
    npm run dev

Vite prints the address. `/` is the landing page (`/th/` in Thai), the editor is at `/app/`.

To put it online, build once with `npm run build` and serve the folder `dist/` from any web server, also from a subfolder of a site. Nothing has to run on the server. After the first visit the editor also opens without a network.

## Three ways to open a pack

| Way | Where changes go | Browser |
|---|---|---|
| Open .mcpack or .zip | Into this browser. Export the pack when you are done | All |
| Open pack folder | Straight into the folder | Chrome, Edge. Brave after switching on `brave://flags/#file-system-access-api` |
| Bridge | Straight into the folder, and to your server | All |

Unsaved work survives a closed tab in all three.

## The bridge, with your server

    npm run build
    npm run bridge -- ../mineclaude/pack --deploy "./dev deploy pack" --in ../mineclaude

Open the printed address. Save writes into the pack folder and changes only the lines you changed. **Send to server** saves and then runs the command given with `--deploy`. Changes that other programs make in the folder appear in Sponge at once.

The address contains a secret, so do not share it. The bridge only answers this computer, only reaches the one folder, and the page can start that command but never choose another one.

Minecraft downloads a pack again only when its version is higher. If a build script fills in the version, nothing is needed. Otherwise use **Export with a higher version**, or change it in Settings, Pack.

## Menus

Bedrock servers can only send plain forms. A pack can draw a form differently when its title begins with a mark. Sponge brings four layouts that work this way:

| Title begins with | Layout | Buttons to send |
|---|---|---|
| `ui:grid:` | Tiles with pictures | 9 |
| `ui:list:` | Scrolling list with a text beside it | Any number |
| `ui:shop:` | Five categories, a line of text, twelve wares | 17 |
| `ui:question:` | A text and up to three answers | 3 |

Layouts with a fixed number of places need that many buttons. Fill up with empty ones, which stay invisible. **Code for the server** writes this for PowerNukkitX or the Script API, with the title and buttons of the preview. Players without the pack see an ordinary form that still works.

Add layouts with a new pack, or later with the plus above the files. They are ordinary files in `ui/menus.json` and `textures/ui/menus/`, so change anything.

In the preview:

- Click an element to select it, click again to select what is inside it. Drag to move, pull the handles to resize. Percentages stay percentages.
- **Try it** behaves like the game: hover, press, scroll.
- The name in the toolbar opens the scene: title, text, buttons and values the server would send.
- **Settings, Storage** loads the game's own menus. Then the preview also shows what your pack changes in them, such as the scoreboard and the texts on the screen.

## Drawing

Open any picture. Besides the usual tools there are layers, palettes, dithering, mirrored drawing and a repeated view for seamless textures.

- **Borders keep their size** writes the nine-slice file for panels and buttons.
- **Add frames** makes an animation. **Use in a menu** writes the matching `ui/animations.json`.
- `font/glyph_E1.png` and similar sheets show a grid. Sponge names the character that belongs to a cell, for use in chat or item names.

All shortcuts are listed in Settings.

## What the preview cannot promise

The preview is a rebuild of Minecraft's layout rules, not Minecraft. Look at a finished menu once in the game. Not drawn: the player model, item models that the game renders itself, and full-screen effects such as the vignette. Forms made with the newer `CustomForm` of the Script API do not use JSON UI, so packs cannot change them.
