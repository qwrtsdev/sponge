# Using Sponge

Sponge edits Minecraft Bedrock resource packs in the browser: menus (JSON UI), textures, icons and glyphs. There is no server and no account. Packs stay on your device.

This page describes the editor. To learn how menus work, what every property does and what your server can send, open **Learn**: the book at the top right of the editor, or `/learn/` on the site.

## Start

    npm install
    npm run dev

Vite prints the address. `/` is the landing page (`/th/` in Thai), the editor is at `/app/`.

To put it online, build once with `npm run build` and serve the folder `dist/` from any web server, also from a subfolder of a site. Links to the page show a picture in chats when the build knows the address: Cloudflare Pages and Vercel tell it by themselves, for a domain of your own set `SITE_URL=https://example.com` for the build. Nothing has to run on the server. After the first visit the editor also opens without a network.

## Three ways to open a pack

| Way | Where changes go | Browser |
|---|---|---|
| Open .mcpack or .zip | Into this browser. Export the pack when you are done | All |
| Open pack folder | Straight into the folder | Chrome, Edge, and the [program](desktop.md). Brave after switching on `brave://flags/#file-system-access-api` |
| Bridge | Straight into the folder, and to your server | All |

Unsaved work survives a closed tab in all three. A pack opens where you left it, with the same tabs, zoom and selection. In Settings, Storage, Sponge can also save by itself a moment after each change.

## The bridge, with your server

    npm run build
    npm run bridge -- ../mineclaude/pack --deploy "./dev deploy pack" --in ../mineclaude

Open the printed address. Save writes into the pack folder and changes only the lines you changed. **Send to server** saves and then runs the command given with `--deploy`. Changes that other programs make in the folder appear in Sponge at once.

The address contains a secret, so do not share it. The bridge only answers this computer, only reaches the one folder, and the page can start that command but never choose another one.

Minecraft downloads a pack again only when its version is higher. If a build script fills in the version, nothing is needed. Otherwise use **Export new version**, or change it in Settings, Pack.

## Menus

Bedrock servers can only send plain forms. A pack can draw a form differently when its title begins with a mark. Sponge brings 26 layouts that work this way:

| Title begins with | Layout | Buttons to send |
|---|---|---|
| `ui:free:` | A free menu: buttons stand where you put them, and Sponge counts them | As many as you draw |
| `ui:grid:` | Tiles with pictures | 9 |
| `ui:games:` | Big pictures from edge to edge, four in a row | 12 |
| `ui:maps:` | Four wide pictures, for a vote | 4 |
| `ui:overview:` | One big, one wide and two small pictures | 4 |
| `ui:shop:` | Five categories, a line of text, twelve wares | 17 |
| `ui:rewards:` | Seven days, the last one is wider | 7 |
| `ui:chest:` | A chest with three rows. The text is the note at the pointer | 27 |
| `ui:real_chest:` | A real chest with items. The name of the chest chooses it | 27 |
| `ui:large_chest:` | A chest with six rows | 54 |
| `ui:list:` | Scrolling list with a text beside it | Any number |
| `ui:wide:` | Wide rows with a framed picture, and a line of text above them | Any number |
| `ui:quests:` | Rows with a bar for the progress | Any number |
| `ui:profile:` | The model of the player with a text, and a list of buttons | Any number |
| `ui:question:` | A text and up to three answers | 3 |
| `ui:confirm:` | A question with two buttons | None, it is a question form |
| `ui:input:` | Text fields, switches, sliders and lists | None, it is a form with fields |
| `ui:store:` | Cards over the whole screen, with categories at the side | 38 |
| `ui:pass:` | Battle pass over the whole screen: five steps, a bar, two wide buttons | 9 |
| `ui:reward:` | A reward that appears with light | 2 |
| `ui:featured:` | One wide picture, below it cards in rows of two | 9 |
| `ui:news:` | A picture, a text that scrolls, and two buttons | 2 |
| `ui:stats:` | The model of the player, two tabs, and lines with numbers | 26 |

**Lobby**, **New and open games** and **Places on a map** are free menus too, made of cards.

- **Cards** have several values in one button: name, second line, price, count, tag, a note at the pointer, a rarity and a state. Click one, and the panel has a field for each. The code for the server has a function that packs them.
- **Menu theme**, in the menu of the logo, colors all menus of the Sponge starter and puts your logo into them. **Draw a frame** in the Add library makes single boxes and buttons.
- **Rank tag**, in an open glyph sheet, makes a word on a colored plate into one character for chat, names and the scoreboard.
- **Pause menu** in the Add library changes the menu that comes with Esc, with a button for your Discord.

Layouts with a fixed number of places need that many buttons. Fill up with empty ones, which stay invisible. **Code for the server** writes this for PowerNukkitX, the Script API, PocketMine, Nukkit, Endstone, LeviLamina, Dragonfly or Geyser (Bedrock players on Java servers), with the title and buttons of the preview. Players without the pack see an ordinary form that still works.

The pictures of the games and maps in the examples are our own, 64 x 64 and 96 x 54 pixels. Replace them, or name others in the example. Bigger ones work too; those with the shape of their place are not stretched.

In `ui:quests:` the progress stands in front of the text, as color codes that nobody sees: `§0§6§5§r` is 65 percent, `§1§0§0§r` is all of it. Without them there is no bar. In the example you set it with **Bar** below the text.

In `ui:list:`, `ui:wide:`, `ui:quests:`, `ui:profile:`, and in forms without a mark, headings, texts and lines can stand between the buttons. Servers do not count them, so the first button is always number 0. Geyser cannot send them. A list menu made with an older version of Sponge does not know them yet: delete `list_content` in `ui/menus.json` and add the menu again.

For `ui:input:` the server sends a form with fields (custom form, or modal form in the Script API). The rows are the game's own, because only they can send answers back; the window around them and, in the Sponge look, the switches are drawn by the pack. Choose, order and fill the rows in the examples above the preview; **Code for the server** then writes the form and reads every answer.

For `ui:confirm:` the server sends the form that has exactly two buttons (`MessageFormData` in the Script API, modal form elsewhere). The game draws it in the window that it also uses for its own questions, `ui/popup_dialog.json`. Those have no mark in their title and stay as they are. There is no close button, as in the game: a player answers, or leaves with the back key. `ui:question:` is an ordinary menu instead, with up to three answers.

Menus and pieces come in two looks. **Sponge** has pictures of its own, which go into your pack. **Minecraft** looks like the normal menus of the game, to the pixel: it uses the game's pictures by their name, so nothing is copied. For the real pictures in the preview, load the game's files in **Settings**, **Storage**. Double click such a picture to make your own version of it, for your menus only or for the whole game.

Add layouts with a new pack, or later with the plus above the files. They are ordinary files in `ui/menus.json` and `textures/ui/menus/`, so change anything.

In the preview:

- Click an element to select it, click again to select what is inside it. Drag to move, pull the handles to resize. Percentages stay percentages.
- Double click a picture to open it in the pixel editor, or select it and press `Enter`. If the picture belongs to the game, Sponge offers to make your own in its place.
- Hold `Shift` and draw a box to select everything in it, or `Shift` and click to add single elements. Then move, copy or delete them together, or line them up on any side and give them the same gaps with the signs at the top of the right panel. They follow the element that was selected last. A single element is placed in what is around it.
- The list of elements scrolls sideways too. Pull the edge of the left or right panel to change its width, double click it to go back.
- The small colored sign beside a text opens an editor for it: colors, bold, slanted, and the icons of your glyph sheets, without writing `§` codes. Codes that you type or paste work too.
- A glyph sheet gives you 256 characters of your own for any text of the server. It begins blank or with letters that you can redraw. A field of 8 pixels is as high as a letter, one of 16 is twice as high. Letters stand beside each glyph for comparison, and **In the game** shows it in a line. **Add pictures** fills free fields with several icons at once. **More characters** makes the next sheet: there are 25.
- The panels on both sides can be put away: tap the small grip on their edge, or pull the edge together. On a phone or an upright iPad the right panel is at the bottom. The code can stand beside the preview or below it.
- On an iPad or phone, two fingers zoom and move the view. A short tap with two fingers takes the last step back, with three it does it again. A finger that stays on an element opens its menu. In the pixel editor, once you have drawn with a pencil, a finger only moves the picture.
- `H` takes the hand: drag anywhere to move the view, and nothing is selected or changed. `H` again or `V` puts it away. The pixel editor has it too.
- Lock an element with `L`, and clicks in the preview go through it, which helps with big backgrounds. `Shift` and `H` hides one while you edit. Both also have a sign in the list of elements, and neither changes the pack.
- **Add** holds everything you can put into a menu: simple elements, windows, scroll areas, tabs, switches, bars, items and more. Search it, click a piece to put it into the selected element, or drag it onto the preview, where a dashed box shows its new place. **Contents**, in the panel on the right, then lists its texts and pictures. A text that a button has for each of its looks is there only once. Tabs get more pages with **Add a tab**.
- **HUD elements**, in **Add**, has pieces that a server fills with ordinary titles: a value that stays, coins with a picture, a quest with several lines, a bar, a message that slides in and a bar that empties while its title stays. Each looks for its own beginning of the title, such as `coins:`, and hides the big title for it. Only that beginning, without a value, takes the piece away again. A new title ends a time bar, because the game shows one title at a time. The logo is always there and needs no title. The server button shows the code that sends it.
- **Vanilla HUD styles**, below them, gives the scoreboard, the line above the hotbar, the boss bar, the chat and the toasts a new look. A pack has one look for each, and it counts on every server and in every world while the pack is on. In the examples you can write what stands in them, how full the boss bar is and which color it has. The size of a toast is decided by the game, so the one in the preview is only close. **Code for the server** then sends the whole example: title, line, scoreboard and boss bar, or the toast. Scripts of the Script API cannot send boss bars or toasts, and Geyser passes no toasts on; the code says so.
- Right click an element and choose **Reuse**, **Save as component** to keep it with everything it is made from. It is then in **Add**, under **My components**, in any pack.
- To rebuild a menu you have seen, choose **More**, **Reference picture** and take a screenshot in the shape of the screen. The bar below sets how strong it is, or shows only what differs. The picture stays in your browser and never goes into the pack.
- **View**, **Screen size**, **All screen sizes** shows the menu on phones, tablets and computers side by side, and says where something reaches over the edge.
- Everything you see can be written where it is: click a text and type in the panel on the right, or click it twice. When the server sends it, this changes your example, and **Code for the server** has your words in it.
- **Learn** begins with lessons that are done in the editor itself, with a pack for practice.
- **Flow** shows all menus on one table. Drag from a button to the menu that it opens. **Try it** and **Code for the server** follow the arrows.
- `{votes}` in a text is a value that changes. A button can be there only under a condition, or once for every entry of a list. All three are in the panel on the right when a button is selected, with examples for the preview, and in the code they are variables, conditions and loops.
- **Arrange**, **Auto layout** (`Shift A`) puts the selected elements into a row or column. **Gap**, **Padding** and the alignment are in the panel on the right. Drag an element in it to sort. Whatever you add, copy or delete, the rest closes up. In the pack it is an ordinary stack of the game with empty panels as gaps.
- **View**, **Safe areas** shows what the game keeps for itself. On phones and tablets it moves everything in from the edges, and its own buttons for walking, jumping, the hotbar and the pause menu lie above yours: one that covers something of your pack turns red. On a TV, players can shrink the picture by a tenth. For menus the dashed line is the smallest screen: what is inside fits everywhere. The tablet was measured on an iPad. Phones are calculated from it, and players can move these buttons, so leave some room.
- **More**, **Save as picture** saves the whole screen in the size of the chosen device, or only the menu without anything behind it. **Copy picture** copies it for a chat.
- **Examples from server code**, below the examples, takes pasted code and fills in the forms that it sends. It knows the same servers and the usual form libraries for PocketMine.
- A button gets a sound with the property `sound_name`: choose one of the game or add an `.ogg`, `.wav` or `.mp3` file, which also makes it known to the game. **Try it** plays the ones of your pack; the game's own can only be heard in the game.
- In the examples (the name of the menu above the preview), every button can open another example or go back. **Try it** then leads through your menus like the server would.
- **Try it** behaves like the game: hover, press, scroll with the wheel, the bar or a finger. While editing, hold `Alt` to scroll a list, or choose an element further down in the list of elements.
- The name in the toolbar opens the scene: title, text, buttons and values the server would send.
- **Settings, Storage** loads the game's own menus. Then the preview also shows what your pack changes in them, such as the scoreboard and the texts on the screen.

## Code

Every file of the pack can be edited as text. Sponge knows what belongs where:

- **Fits here**, below the code, shows what can be written on the current line: properties the element does not have yet, values for the property the cursor is in, new children, ready-made bindings. A click writes it. It also knows the manifest and the lists for textures and sounds. Switch it off with its cross, or in Settings, Editors.
- The element that is selected in the preview is highlighted, and the code scrolls to it. When it is out of sight, a button leads back to its line.
- Mistakes are underlined. Point at one to read what the game does with it, and to solve it with a click. `F8` goes to the next one. The list at the bottom left solves all clear cases at once, and undo takes every step back.
- A language file opens as a table with all languages side by side. Missing texts are marked, and **Language** adds another one. **Text** shows the file itself.
- `Ctrl Shift F` searches all files, also with regular expressions. Hits are replaced one by one, in one file, or everywhere, and undo takes it back at once.
- The clock beside undo opens the history: every step with its time, and a mark at the one that is saved. A click goes back or forward to it. A drawing has a history of its own.
- **Files not saved**, at the bottom right, shows what is different from the last save, line by line and with both pictures. Every difference can be taken back alone.
- Point at a name to read what it means, or to see a picture. `Ctrl` and click, or `F12`, goes to the element or picture behind it.
- Colors have a small field in front of their numbers.

What is checked: the menus with everything the game would silently ignore, the manifest (uuids, versions, modules), language files, texture and sound lists, texture sets, glyph sheets and picture sizes. Rules come from the [Bedrock Wiki](https://wiki.bedrock.dev) and [Microsoft's documentation](https://learn.microsoft.com/minecraft/creator/). Notes such as “fine if it is one of the game” appear only in the list.

## Drawing

Open any picture. Besides the usual tools there are layers, palettes, dithering, mirrored drawing and a repeated view for seamless textures.

- Below the color are darker and lighter steps of it, and the colors you drew with lately. The right mouse button takes one as second color.
- The text tool (`T`) writes with the letters of the game: type in the bar above, see it under the pointer, click to place it. `\n` begins a new line, `§c` colors what follows. It knows Latin letters only.
- To recolor many pictures, right click a folder and choose **Recolor pictures**. Pick a color that is in them and what it becomes, such as gold to diamond. Shading stays, pictures can be left out, and undo takes the whole folder back.

- **Nine-slice borders** writes the nine-slice file for panels and buttons.
- **Add frames** makes an animation. **Use in a menu** writes the matching `ui/animations.json`.
- `font/glyph_E1.png` and similar sheets show a grid. Sponge names the character that belongs to a cell, for use in chat or item names.

All shortcuts are listed in Settings.

## What the preview cannot promise

The preview is a rebuild of Minecraft's layout rules, not Minecraft. Look at a finished menu once in the game. Not drawn: the player model, item models that the game renders itself, and full-screen effects such as the vignette. Forms made with the newer `CustomForm` of the Script API do not use JSON UI, so packs cannot change their look. Sponge has an editor of its own for them, see **Data-driven forms** on the start page.
