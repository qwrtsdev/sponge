# Changes

The number has three parts. The last one goes up when mistakes are fixed, the middle one when something new is added, and the first one when old packs or habits stop working. It is set in `package.json`, and Sponge shows it in the settings under **Help**.

## 1.12.0 (2026-12-30)

It is easier to begin:

- **New pack** has nothing in it but its name and icon. Until now the library lay over it, as if a menu had to be chosen
- **Blank menu** is an empty window to draw into, also in the library
- An empty pack says how to begin, and the steps beside the preview go from the first button to your server
- **Code for the server** can download a ready plugin for PocketMine, Endstone and LeviLamina, and an add-on for worlds and Mojang's own server. Then `/menu` opens your menu. For every other server it leads to the page that says where the code goes
- **Test in Minecraft**, in the menu of the logo, makes a file that opens your menus in a world of your own, with a compass. Until now a pack showed nothing there, because only a server or a script can open a menu
- Pictures and sounds are dropped onto Sponge, pasted with `Ctrl V`, or taken from **Import files** in the plus above the files. Dropped on a menu, a picture is in it at once

Pages:

- **Flow** renames, copies and deletes menus, and **On press** can make the menu that a button opens
- A copy of a free menu is a menu of its own. Until now both had the same buttons
- The window of a menu is one thing. A click takes all of it, so it can be moved and made bigger. Until now a drag tore off the background, in every menu of the pack
- The title of a menu is without its mark, which chooses the design and was easy to delete. **Design** has it
- `Ctrl K` finds menus too, and **Open your menus** leads back when their file was closed
- Adding a menu is one step for **Undo**, together with its example

Nothing that you typed or made gets lost:

- An exported `.mcpack` brings everything back when it is opened again: the words, all menus, the arrows between them and the layers of drawings. Until now only the design was in it. They are in `sponge.json`, which Minecraft does not read. A copy of a pack keeps its layers too
- A pack that was made with a newer Sponge says so when it is opened, because an older one cannot know all that is in it
- A pack from somebody else shows all of its menus in **Flow**, and not only the first one. Codes in a title that only choose a color are no menus
- Keys change nothing under **Flow**, and letters in **Try it** are no tools. Until now `Del` could take a button away that nobody saw
- In the pixel editor, what is pasted moves as a whole, `Ctrl Z` after a move brings the frame back, and a copy of a picture has its layers
- An animation keeps its speed
- **Rename** reaches the bindings of an element that a form puts in by itself. Until now all menus of such a pack lay on top of each other afterwards
- What is added to a part that several menus share says so
- A click with the right button has **Select inside**, which leads to the text and the pictures of a button. **Ungroup** is no longer there for a button, which is one element and no group
- With many buttons selected, **From your server** lists them by picture and name, and all of them. Until now it ended after twelve fields
- **Write my own** and `Del` count for one button or row. Until now they reached every one of its kind
- A name in a small window counts when you click beside it. Until now only `Enter` kept it
- A button that is copied to another menu takes its words, picture and action along
- `Delete` takes what is selected and nothing after that. A second press took everything around it
- `Ctrl Z` works right after a switch
- After a reload the pack is there again, and not the start page
- What you undo is not unsaved any more, and the arrows for **Undo** and **Redo** are gray when there is nothing to go back to

Writing and drawing:

- A text is typed as soon as it is drawn, and a name is ready to be written over
- A new button has its text in the middle. A picture that you choose gets its place: beside the text in a wide button, above it in others
- **Align** goes to the outermost of the selected ones, as in other programs
- An arrow in **Flow** that ends beside the menus asks where it should lead, and can make a new menu
- **Try it** says in words what the server hears
- The name of the pack stands above its files, and its icon can be changed in **Settings**, **Pack**
- **Menu theme** has blue, pink and gray, and the button of a form with fields has its colors
- A copy lies a little beside its original, so that it can be seen
- An arrow in **Flow** goes away with `Del`
- **New picture** asks what it is for: a menu, an item, a block or an icon in the chat. Pick “Diamond sword” from the list, and the file gets the right name and folder
- Texts for players show their real colors instead of codes. A switch below them shows `§l` and `§7` again
- A small question mark explains words such as **Live value** and **Repeat per item**
- With a finger: hold a file or a tab for a moment, then drag it. Hold and let go to open the menu of a file
- In the desktop app for Linux, lists look like the rest of Sponge
- The wiki is at `/wiki/`. Links to `/learn/` lead there
- Three pictures on the start page show the way from an empty pack to your server. **I understand** takes them away
- A pack that is in Sponge already can be replaced by the file that is opened, or both are kept
- Deleting a picture or sound says which menus use it
- **One comma too many** has a button that removes it, mistakes in code name their line, and saving a file that Minecraft cannot read says so
- The desktop app says that your work is kept when it closes
- **Licenses of fonts and libraries** on the start page. Noto Sans, the logos of the chats and the libraries inside the desktop app were missing in that list
- The text tool and **Rank tag** write Thai, with every vowel and tone in its place, in a font of your choice: Makham by Salahuddin Benno, Noto Sans, or a font file of yours
- **Rank tag** is where the characters are: beside an open glyph sheet, and no longer in the menu of the logo. The new tag is selected there, so its character can be seen
- A picture with frames plays in a menu, from **Use in a menu** or dragged from the files. Until now all frames stood below each other
- What is copied in the pixel editor is pasted into a menu, and the other way round
- **New menu** has the scoreboard, the boss bar and the chat too
- **Replace color** takes the new color in its window
- The bar of a quest has a slider where the quest is written
- Menus are found by what people call them, such as "report", also from **Add**
- The icon of a pack does not have to be square

Files:

- The same picture from the computer is not brought in twice
- The preview shows the file that is opened. **JSON UI file**, which was **UI file**, now shows itself. Until now the gray form of the game was beside it, and whoever changed that changed all forms
- A drawn picture asks at once which one it should be
- A pack opens with something to see, and not with its list of variables
- **Your packs** show the icon of each pack
- **Your packs** have a menu: rename, duplicate, delete. The list has the name that is in the pack, and says when it was open
- Names of files keep the letters of every language
- The tabs of open files can be dragged into another order, and the pack keeps it. The open one is always in sight
- A double click on the name above the files renames the pack
- Files and folders are dragged into other folders. Menus and sounds that name them follow, and `Ctrl Z` brings all of it back. That works for **Rename** now too
- A file in the wrong folder has a red sign that says where it belongs

The program updates itself:

- When it opens, it looks for a newer version. **Update** loads and installs it, with a bar that shows how far it is, **What’s new** shows what it brings, and **Later** puts it off until the next time. Your packs stay
- **Settings**, **Help** has **Check for updates**, and a switch for the look at the start. [Privacy](https://spge.qwrts.dev/privacy/) says what is asked
- Versions before this one cannot do it yet. This one has to be installed by hand once more, over the old one

Zooming:

- Two fingers on a touchpad zoom the preview in the program for Linux, and no longer the whole window. For Safari and the program for macOS the same is built in, but not tried on a Mac yet
- `Ctrl +` and `Ctrl -` zoom the preview, a picture and **Flow**

In the program, a file is saved beside the last one, or in the downloads, and the message says where. Until now the AppImage began in a temporary folder.

On the website, buttons on a dark bar had the colors of a light page.

On Linux, the packages bring the icon to a second place, where some launchers look for it.

## 1.11.0 (2026-12-29)

The program shows on Discord what you are doing, such as **Drawing pixels**. The settings have a switch for it under **Discord**, and a second one for the name of the pack, which stays private until you turn it on. The first window tells about it, and nothing is sent before that. The website cannot do this. [Privacy](https://spge.qwrts.dev/privacy/) says what leaves your computer.

The program:

- On Linux links open in the browser again. The AppImage gave its own libraries along, and no browser starts with them
- The wiki no longer stops the AppImage, and its videos play
- **Learn** opens the whole wiki in a second window, also without a network. A lesson begins in the editor, and afterwards the pack from before is there again
- It behaves like a program: the window has the name of the pack, closing asks about changes that are not in the folder yet, an export says where it went, and the right mouse button and F5 no longer act as on a web page
- Nothing in it speaks of a browser any more, and the wiki has words for both

The website has a **Download** part: the right file for the computer of the visitor, a list of all systems, and always the newest release on GitHub. Its picture shows the status as friends see it on Discord. Two of eight servers can be compared there: their code lies on top of each other, with a divider to drag. The bar at the top has four names instead of eight.

Nothing gets lost any more in two rare moments: a change while Sponge is saving, and a new pack whose window is closed at once.

In the wiki, the note of a word also stays for people who come to it with the keyboard.

There is a Discord server for people who make menus. The way there is on the website, on the start page, and in the menu of the editor.

The start page on phones and small tablets is half as long:

- **Learn**, **Settings** and **Discord** are signs at the top, and the buttons to begin come right below
- Your packs and the first templates are there without scrolling, two templates side by side
- The note about folders, the makers and the license stand at the end

## 1.10.0 (2026-12-29)

What Minecraft draws and what your pack draws stand apart now:

- The plus above the files opens a library with a picture of every menu: **Sponge designs** and **Minecraft forms**. The line below each says which form it is and how many places it has. **Flow** uses it too
- The three forms of the game can be made without a design, for players without a pack
- **Choose a design** turns such a form into a menu of your own. Its texts stay
- The settings of an example have **Design**, to change between the designs of the pack and none
- The start page has the same two groups. **New pack** no longer asks for a type, because one pack can hold everything: it opens the library instead. The look is chosen there too. **More options** has the icon, version, authors, website and license, which are also in the settings under **Pack** now
- The panel on the right has two halves with names: **From your server** are the example words, **In your pack** is the design. Values that nobody has to touch lie in **Connections**, which is closed
- **Add** keeps parts for menus apart from the screens of the game, such as the scoreboard, the pause menu and the NPC dialog
- The two looks are called **Sponge** and **Like Minecraft**
- New in the wiki: **Forms and designs**, with every form gray and with a design side by side

## 1.9.0 (2026-12-27)

New in the wiki, both with code for all eight kinds of server and an explanation of every step:

- **Your own values**: how coins, names and lists get into a menu, so that one design shows something else to every player. With a menu to try it on
- **Examples for your server**: a shop that sells, settings that stay, a travel menu
- **Code for the server** in the editor leads there

Sponge as a program, for Windows, macOS and Linux: [how it is built and released](docs/desktop.md). Pack folders open there on every system.

The wiki is easier to use:

- One field above a code box chooses the server, in place of eight tabs in two rows
- The search shows where a word stands, understands the arrow keys, and leaves out the bare tables of yes and no
- Phones and tablets have **On this page** below the first lines, every heading has an address, and the overview knows where you stopped
- What goes on sideways fades out at the edge, and everything to press is big enough for a finger

As in the game:

- Headings have the letters of the game, in menus with `MinecraftTen` and in the titles and headers of data-driven forms. A few signs such as `=` and `_` are still ours, until we have seen them
- Data-driven forms are laid over photos of the game: the room around buttons and dividers, buttons side by side, the size of pictures and of texts on buttons, the colors of `§1`, `§4`, `§5`, `§8`, `§g`, `§i`, `§j`, `§m` and `§q`, and Thai letters
- Own characters and rank tags stand one pixel further right, and a line break at the end of a text adds no empty line
- `smooth` letters are Noto Sans, the font that the game uses
- Code for the Script API says which game version it needs
- Data-driven forms: the ring of a switch that is off, and the colors of a locked text field

Mistakes that are found now, because the game passes over them without a word:

- A box and its contents that measure each other, so that both stay empty
- A `%` in a text that the game may translate. It is left out, `50% off` becomes `50 off`
- Items and players from layer 100 on, bindings that ask each other in a circle, and a chest title that is compared directly
- Pictures that need more memory than small devices have, paths that are too long, light and metal without `pbr` in the manifest

Menus:

- **Same width** and **Same height** for several elements
- An element cannot get the name of a gap in an auto layout any more, which made it disappear

## 1.8.1 (2026-12-27)

Found in the real game, on an iPad:

- **Rank tags** stand on the line of the text. Before, they floated 27 pixels above it. Tags that you made with an older version stay as they are, so make those again
- The background of the **Loading screen** reaches the edges of tablets and televisions. Add it once more to a pack that has it already
- A picture that is missing from a folder of your pack is an error in **Problems** now, because players see a pink and black square there
- The preview shows headings (`MinecraftTen`) and `smooth` letters as big as the game does, and own characters one pixel lower
- With the size of a tablet or television, the preview always moves menus in from the edges, as the game does. Before, only **Safe areas** did that

## 1.8.0 (2026-12-26)

New:

- **Sort by layer**, the sign above the list of elements: what lies in front stands on top, and dragging a row changes only that, never the place in the file. If something else of the menu gets covered by it, Sponge says so and offers Undo
- **Bring forward** and **Send backward**, one step at a time, with `Ctrl ]` and `Ctrl [`. `]` and `[` go all the way
- What is Sponge, a page in the wiki: what it is for, how it works, where your work is kept, and what it does not do

Work that could get lost:

- What was drawn or changed a moment before the tab closed. It is written at once now
- Layers of a picture that got a new name
- Elements beside a removed one, in files with `/* comments */`
- Files of a pack on the bridge, when the bridge stopped for a moment
- A full browser storage and the same pack in two tabs are told now. An error while drawing shows a way to export the pack, and no empty page

Menus:

- Boxes and groups around something move nothing any more, also where the part is used in another size. The states of a button stay in their button. If a change moves something anyway, Sponge says so and offers Undo
- **Bring to front** also passes what lies inside the other elements, and **Send to back** no longer puts something behind the window itself
- A new name for an element reaches every binding that reads from it
- A saved component brings the values that came from around it, so it is no longer empty in another pack
- Two examples cannot have the same name, which mixed up their arrows

Everything else:

- Keys work with a Thai or any other keyboard, and with Caps Lock
- A drawn `.tga` picture is changed itself. Before, a `.png` appeared beside it, which the game ignores
- Undo with a full history, a language key that is there twice, form files with wrong values, and replacing one hit of a pattern
- Five lessons opened the wrong example: flow, changing values, forms, chests, and what is on the screen
- The editor opens without a network again

Faster:

- Clicking in a menu no longer builds it again, and building takes a third less. The picture is the same on 632 compared screens
- Packs with thousands of files: a change took seconds with 5,000 files

## 1.7.0 (2026-12-26)

- **Cards**: a button can have several values, each with a field of its own: name, second line, price, count, tag, a note at the pointer, a rarity and a state such as locked. The code for all eight kinds of servers has a function that puts them together, and the prompt for an AI explains them
- Nine menus made of cards. Four fill the whole screen: lobby, store, battle pass and reward. The others are featured games, news, statistics, new and open games, and places on a map. Everything in them can be moved, copied and deleted
- **Card values** in the Add library: every value as a part, for cards of your own
- **Menu theme**, in the menu of the logo: three colors, a gradient, four kinds of corners and your logo, for all menus at once and for those that come later. The logo also goes into the loading screen, the scoreboard and the pause menu. Pictures that you have drawn on stay as they are
- **Draw a frame**, in the Add library: buttons in all their states, panels, title bars and slots, drawn from a few settings
- **Rank tag**: type a word, choose the colors, and paste the tag as one character into the chat, a name or the scoreboard
- **Pause menu** in the Add library: your logo, buttons in your theme, and a button with the address of your Discord and a QR code
- For the screen while playing: status box, row of values, small map with a dot, tap hint and side notification. A new part goes below the ones that are there
- More for the Add library: side drawer, speech bubble, ribbon, page dots, moving arrow and light rays
- Players in the preview look like Steve, in three dimensions. His skin comes from Mojang’s own files once they are loaded
- Two pages in the wiki: cards, and how to build like a big server. Two tables say which menu and which part of the HUD to take, where several look alike
- Clearer names for things that were easy to mix up: Item shop beside Store, Reward reveal beside Daily rewards, Quest tracker beside Quests, Top and Side notification
- Compared on top of Mojang’s own files: every new menu stands at the same place as in the preview, and the normal forms of the game do not move

## 1.6.0 (2026-12-26)

- **Learn** is a new place: 62 pages instead of 30, an overview with ways for four goals, topics that fold, the parts of each page at its side, and a search that finds single paragraphs. Pages that you have read are ticked off
- A page for each server software (Bedrock Dedicated Server, PocketMine, PowerNukkitX, Nukkit, Endstone, LeviLamina, Dragonfly, Geyser), with its logo: how to start it, where the pack goes, a complete plugin that opens a menu, and how it behaves. The server that you choose there counts for all code in the wiki and in the editor
- Code explains itself: point at a marked part to read what it does, or at a step below the code to see its lines. Hard words in the texts do the same
- The wiki has three parts: what you make in Sponge, what your server does, and what lies beyond Sponge. Pages of the last part say so and name programs for it
- Pages about everything else one can make: items, blocks, mobs and NPCs, recipes, commands, scripts, particles, sky and fog, testing and sharing
- Menus to play with inside the wiki, drawn by the engine of the editor, and pictures and short films of the editor
- Eight more lessons, 25 in all: groups, borders, data-driven forms, NPCs, server code, icons in texts, history, and AI. A finished lesson gives an achievement, as in the game
- **Connect with AI** shows its whole prompt, which can be edited, and it is about the whole project. The headline and the menu entry have new names
- Tables and code in the wiki no longer hold the wheel of the mouse
- In **Try it**, a press opens the next menu also after other buttons were pointed at
- A new pack is called "My pack" also when Sponge is in Thai

## 1.5.0 (2026-12-25)

- Data-driven forms: an editor for the newer forms of the game (`CustomForm` and `MessageBox`). They stay open, their texts follow what the player enters, and rows can depend on a toggle. The preview has the fixed look of the game and can be used like in the game. With code for the Script API, Nukkit-MOT and PowerNukkitX, and the closest classic form for all others
- New elements, rows and buttons start with English words, also when Sponge itself is in Thai: they go into the pack, and players read them
- Names: every element shows its own at the top of the panel, and `F2` or a double click on it in the list changes it, together with everything that uses it. Buttons of data-driven forms can have one too: the code gets a function for each
- **Connect with AI**, in the menu of the logo: a text in English or Thai that explains your whole project to ChatGPT, Gemini, Claude or a coding tool. All of it is shown and can be edited. It says of every part what it does: what each file is for, what each menu shows and what opens it, what each button and input does and where a press leads, as drawn in the flow, which sounds, characters and translations there are. It asks the AI to connect that with the code of your server and to sum it up in plain words, and ends with links to read up. With the code of a menu it can change the design too, and Sponge reads the answer, shows what changes, finds mistakes and applies it as one step
- **Flow** for data-driven forms: all forms on one table, and an arrow is dragged from a button to the form that it opens
- In data-driven forms a dragged row goes with the pointer and the others make room, the knob of a slider moves without jumps, and the scroll bar floats over the rows: a faint strip while editing, the one of the game in Try it
- Groups: `Ctrl G` makes one of several elements and `Ctrl Shift G` takes it apart. A click picks the whole group, a double click goes into it, and `Ctrl` with a click picks exactly what is under the pointer. Buttons, and everything from the Add library, are groups from the start
- Auto layout works on any selection: one element, a whole box, or elements from different boxes. It moves as one, and its elements can be dragged out of it, into it and into another one
- The preview was compared with screenshots of the game, pixel by pixel, and corrected: where texts stand, sliders, switches, windows, and lists that the game fills. Four whole menus now have no wrong pixel. Tablets have the layout of a computer, as an iPad does
- The preview has the letters of the game, pixel by pixel. Compared with screenshots of the game, not one pixel differs. They are a free recreation, drawn by Idrees Hassan
- Labels have the usual names of design tools, such as Distribute, Flip horizontal, Lasso and Merge down
- Animated objects in the Add library: loading spinner, shine effect, animated pattern, news ticker, pulsing border, sparkles and typewriter text
- More effects for any element: shake, color cycle, fill, wipe in, and a staggered fade for everything in a box
- **Opening transition**, under the three dots: slide as in the game, fade only, or none
- **New pack** asks for the type of the project: menus with a look of their own, data-driven forms, or a blank pack. All forms of a pack can be exported as one code file
- The preview asks once whether it may use the real files of the game, from Mojang’s own page. Settings, Storage has the choice between the stable version and the preview
- The stand-ins for the forms, the question, the chest and the texts of the HUD were measured against Mojang’s own files and stand on the same pixels now
- The checks were run over all of Mojang’s own menus, and what those do is not called a mistake any more
- The preview shows what the game takes from variables (the contents of dropdowns and tooltips), draws the hotbar, and says the game’s own texts in English
- Settings, Pack: compare what your pack changes in the game with Mojang’s preview, which becomes the next version
- The checks tell about screens that the game does not show any more, and about calculations that can freeze it
- The checks find movements that look right here and wrong in the game, such as chains in a grid that run too fast
- The preview has the timing of the game: a movement without a duration takes one second, and an element that waits first shows as it is written
- Choose from more than 500 pictures of the game: frames, buttons, bars, icons, items and blocks, by group or by word. A pack only needs their names, so they cost no space
- The small characters of the game, such as the heart and the buttons of controllers, can be put into every text and show in the preview
- Sounds of the game in groups, such as click, success, error, open and close, and countdown
- **Wrap in** a panel, a scroll area or a button, and **Unwrap**, in the menu of an element
- NPC dialog and loading screen in a design of your own, among the vanilla styles in the Add library. The code for the dialog is there for the Script API, PowerNukkitX, Nukkit-MOT and Dragonfly
- Scoreboard with a logo, among the parts of the game in the Add library

## 1.4.0 (2026-12-25)

- Click a text or picture of a menu and write another one in the panel on the right, also when the server sends it. The preview follows every letter. A double click on a text begins to write
- Rows that the server sends are sorted by dragging
- Undo and redo count for the examples too
- With nothing selected, the panel shows the steps to a menu that works in the game
- Lessons: 17 short ones that are done in the editor itself, with a pack for practice that is not saved. A card says what to do, and then why Minecraft works that way. They are the first page of Learn
- Free menu: put buttons anywhere, copy, draw and delete them. They are counted for you, and every text stays at its button. A new pack begins with one
- Chest with real items: a window of your own for real chests, on computers and phones, with the code for Paper with Geyser, PowerNukkitX, PocketMine and the Script API. The checks say when a chest is changed only for one kind of device
- Flow: all menus on one table. Drag from a button to the menu that it opens, and try the way from any of them. The code for the server opens all of them, for all eight kinds of servers
- Texts with values that change, such as `{votes} players voted this`, buttons that are only there under a condition, and buttons that repeat for every entry of a list
- Auto layout: elements in a row or column with gap, padding and alignment. They are sorted by dragging, and the others make room. Two elements can swap places
- The toolbar shows the tools for drawing elements, and **Arrange** has everything for placing them
- The example says how many buttons a menu has room for, or that it takes any number
- The start screen has six packs to begin with, one for each kind of menu, instead of 18 cards. Single menus are in **New file**, **Menu**
- The tour is only practice as well: its example pack is not saved, and the pack that was open before comes back
- The left side of the start screen fits on an iPad without scrolling
- A pattern that is chosen in the pixel editor is written on its button
- Lines and outlines in the pixel editor have no holes when a pattern is chosen, and a pattern is not kept for the next visit
- The window for finding anything shows its title and the names of files once

## 1.3.0 (2026-12-25)

- Safe areas: the preview shows the edges and the buttons that the game keeps for itself on phones, tablets and TVs. A button that covers something of the pack turns red
- The tablet in the preview has the size and the margins of an iPad, measured in the game
- Bars fill up in the game. They stayed almost empty, because the game cuts pictures only between whole pixels. The preview now does the same, and the checks find bars from older versions and fix them with a click
- The message that slides in stays below the buttons at the top of phones, and the logo below the hunger bar

## 1.2.0 (2026-12-25)

- Learn: a wiki with 27 pages in English and Thai, from the first pack to every property, with tables that say which server software can do what. The book in the editor opens it in a window beside the work, and it can be read without a network
- Seven more menus: game selector, map vote, overview, daily rewards, friends, quests with bars, and profile, with example pictures of our own
- Chest and large chest: forms that look like chests, with counts and notes at the pointer. They work on computers and phones alike
- Yes or no: a menu for questions with two buttons, in both looks, with the code for all eight kinds of servers. Such questions are also read from code
- Boss bar, chat and toasts in the preview, and a new look for them, the scoreboard and the line above the hotbar
- Four more pieces for the screen while playing: coins with a picture, quest, time bar and logo. A value that stays is hidden until it is sent, and goes away when the server sends only its mark
- Code for the server for the whole screen: title, line above the hotbar, scoreboard, boss bar and toasts
- Popup: a button that opens a small window over the menu, without the server
- On the start screen only the right side scrolls, and packs stand in rows of three
- Links to the page show a picture, a title and a text in chats

## 1.1.0 (2026-12-25)

- Form with fields: a menu with text fields, switches, sliders and lists, in both looks. Its rows can be changed in the example, and the code for the server is written for all eight kinds
- Headings, texts and lines between the buttons of a list, in the preview, in the code for the server and when code is read
- Panels that can be put away, code beside or below the preview, and gestures for iPad and phone

## 1.0.0 (2026-12-25)

The first numbered version.

- Menu editor that shows server forms, screen texts and the scoreboard as the game does, on phone, tablet and computer sizes
- Four ready-made menus in two looks: Sponge, and Minecraft, the same as the game to the pixel
- Library of pieces: windows, scroll areas, tabs, switches, buttons, bars, items, and pieces for the screen while playing
- Code for the server for Geyser, the Script API, PocketMine, PowerNukkitX, Endstone, Nukkit, LeviLamina and Dragonfly, and a reader for pasted code
- Pixel editor with layers, animations, stretchable borders and glyph sheets with up to 6,400 characters
- Code editor with suggestions, checks and fixes, and a table for texts in all languages
- History, drafts, comparison with the last save, and search in all files
- English and Thai, works offline, and nothing leaves the device
