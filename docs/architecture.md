# How Sponge is built

React and Vite for the page, plain TypeScript for everything else, no state library. The text of the files is the truth: every visual edit is a small change to the JSON text, so comments, order and formatting survive, and one undo gives back the exact old file.

    src/core/       No browser, no React. Runs in Node, so it is tested there
      json.ts         edits JSON with comments: set, insert, remove, rename, move
      pack/           a pack in memory with undo, zip, new packs, manifest, and the file for a test in Minecraft
      pixel/          bitmaps, PNG, shapes, layers and history
      ui/             the engine for JSON UI, see below
      forms/          data-driven forms and their code
      templates/      ready-made menus and the code for the server
      assistant/      builds the prompt and reads the answer
    src/storage/    IndexedDB, folders, the bridge, the game's files
    src/pages/      every page of the website, a folder is an address. tools/pages.ts makes the Thai ones under /th/ from the same files
      index.html      the landing page
      app/            the editor
      wiki/           its texts are docs/wiki/<language>/<page>.md, put in while the page is built
      privacy/, code-signing/   their texts are in docs
    src/i18n/       tr.ts finds a text in the language of the person, th.ts is Thai for the editor, pages.th.ts for the pages
    src/landing/    the code of the landing page. Its menu is drawn by the same engine, without React
      world.ts        the landscape (three.js), cave.ts the rock below it, blocks.ts the textures of both
    src/editor/     the editor's code
      App.tsx         the frame around all editors, kit.tsx the controls that they share
      workspace.ts    the open pack and everything derived from it, one object
      prefs.ts        choices of the person, shared by toolbar and settings
      start/          the start page, new packs, ready-made examples (kits.ts)
      files/          the list of files, what comes from the computer, the code editor, search, history, languages, sounds
      ui/             menu editor: stage (canvas), tree, inspector, scenes, flow
      forms/          editor for data-driven forms
      pixel/          pixel editor, glyph sheets, recoloring
      assistant/      the prompt for an AI, and its answer
      wiki/           the wiki inside the editor, and the lessons
    src/wiki/       the wiki as pages
      topics.ts       the list of pages, and the ways of the overview
      render.ts       turns the texts into HTML
      explain.ts      what parts of a code do, and the steps below it
      code.ts         examples for each server, written by the same functions as in the editor
      live.ts         menus to play with
    tools/          bridge.ts is a small local server for folders and deploying, pages.ts gives the pages their addresses, and the rest
                    makes pictures, videos and lists for the project
    desktop/        the program for Windows, macOS and Linux, see desktop.md. Its other half is src/storage/desktop.ts
    tests/          Vitest for core and tools, tests/browser for Playwright

## From files to a picture

1. `library.ts` merges all UI files into definitions: inheritance with `@`, changes to the game's files, path keys.
2. `build.ts` turns one screen into elements: variables, conditions, factories, collections. Every element remembers which text it came from, which is how an edit finds its line.
3. `layout.ts` and `size.ts` compute boxes.
4. `paint.ts` sorts by layer and draws on a canvas.
5. `check.ts` looks for mistakes: unknown names, missing pictures, wrong types. A finding can carry a fix, which returns the new text of every file it changes. `safe` ones have only one meaning and may run together. `pack/check.ts` does the same for all files that are not menus.
6. `suggest.ts` knows what can be written at a place of a file. Autocompletion and the panel below the code both ask it.

Dragging only repeats what changed. Measured on a laptop with the game's files loaded: a menu of 973 elements builds in 13 ms, the HUD with 1,758 elements in 21 ms, painting takes under 1 ms, and dragging, zooming and drawing stay at 60 frames per second.

## Rules

- A new version: raise the number in `package.json` and `package-lock.json` (`npm version minor --no-git-tag-version`), and write what changed at the top of `CHANGELOG.md`. A test compares the two.
- Mojang's files are never in this repository and never in an export. The browser of the user loads them from Mojang's GitHub page after agreeing to the EULA, at a fixed commit (`src/storage/vanilla.ts`).
- Packs come from strangers. Paths are checked in one place (`checkPath`), zips have limits, and the built page has a content policy that allows no foreign scripts.
- The bridge listens on 127.0.0.1, compares the `Host` header, needs the secret for every call, refuses links that leave the folder, and only starts the command it was given.

## Languages

`tr('Save')` in `src/i18n/tr.ts` gives the text in the language of the person. The English text is the key, `src/i18n/th.ts` holds the Thai. `mix()` does the same for sentences with links in them. A test fails when a text has no Thai or a translation is no longer used. The pages of the website are written once, in English. The build makes a second one under `/th/` with the texts of `src/i18n/pages.th.ts`, so that each language has an address that can be sent and found.

## The wiki

`src/wiki/topics.ts` is the list of pages. Each has a text in `docs/wiki/en` and `docs/wiki/th`, and a test compares both: headings, tables, links. `{{properties}}` and other names in double braces become tables from the data that the editor itself uses, so they cannot differ. `{{support title boss}}` becomes the table of servers, from `src/wiki/support.ts`; `{{support pack}}` says that every server will do.

More of these: `{{code menu}}` is an example for all servers behind tabs, `{{code menu js}}` for one. `{{file bds/manifest.json}}` shows a file of `docs/wiki/code`. The examples with real values, such as `{{code buy}}`, are parts of the files in `docs/wiki/code/examples`, one file for each server, and `src/wiki/explain.ts` has the steps below them. `{{shot flow}}` and `{{clip connect}}` are made by `tools/wiki-media.ts`, the icons by `tools/wiki-icons.ts`. `{{live menu}}` is a part of `live.ts`. A code block with the language `tree` becomes folders and files, a quote becomes a note, and `:geyser:` the logo of a server.

## Checks

    npm run check          types
    npm test               core and bridge
    node tools/game-test.ts   an addon that shows every menu and piece in the real game
    npm run test:browser   real browser. BROWSER=/path/to/brave uses an installed one

GitHub runs the types and `npm test` on every push, and all of them but the addon on every pull request, see `.github/workflows/test.yml`. The ones in a browser take about half an hour.
