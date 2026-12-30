<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.webp">
    <img src="docs/images/banner-light.webp" width="100%" alt="Sponge: bring your Minecraft: Bedrock Edition server to life, menu by menu">
  </picture>
</p>

<p align="center"><strong>A JSON UI editor for Minecraft: Bedrock Edition servers</strong></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-d9c24a?style=flat-square&labelColor=2b2a24" alt="License: AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Minecraft-Bedrock_Edition-5a9e42?style=flat-square&labelColor=2b2a24" alt="For Minecraft: Bedrock Edition">
  <img src="https://img.shields.io/badge/language-English_%7C_ไทย-a3872b?style=flat-square&labelColor=2b2a24" alt="Languages: English and Thai">
</p>

<p align="center">
  <a href="#start">Start</a> &nbsp;&nbsp;
  <a href="#features">Features</a> &nbsp;&nbsp;
  <a href="#use-it-with-your-server">With your server</a> &nbsp;&nbsp;
  <a href="docs/guide.md">Guide</a> &nbsp;&nbsp;
  <a href="docs/wiki/en/first-pack.md">Learn</a>
</p>

A Bedrock server can only send plain forms. A resource pack can turn them into real menus, but that means writing JSON UI by hand and rejoining the server to see every change.

Sponge shows the menu while you build it. Drag it into place, paint its pictures, and export the pack.

| Vanilla | Yours |
| :---: | :---: |
| <img src="docs/images/form.png" alt="A plain gray form with a list of buttons"> | <img src="docs/images/menu.png" alt="The same form as a menu with nine tiles and icons"> |

## See it work

Drag a title, and one line of the file changes:

<p>
  <img src="docs/images/menus.webp" width="100%" alt="A title is dragged to the middle of a menu while its line in the code changes, then the menu is used like in the game">
</p>

Double click a picture, paint it, and the menu has it:

<p>
  <img src="docs/images/textures.webp" width="100%" alt="The crown of a menu is opened, painted from gold to diamond, and the menu shows it">
</p>

## Features

- **Visual menu editor.** Move, resize, align and sort elements. Sponge writes only the lines you changed and keeps your comments.
- **Pieces to drag in.** Windows, scroll areas, tabs, switches, buttons, progress bars, gradients, items and the player model.
- **26 ready-made server menus.** Lobby, store, battle pass, game selector, chests, questions and more, in Sponge's look, in your own colors or in the normal look of Minecraft, with the code for your server.
- **Helpers for a style of your own.** A theme for all menus, a frame maker, rank tags, and buttons that hold several values.
- **Try it like a player.** Hover, press and scroll without starting the game, on phone, tablet and PC sizes.
- **Read your server code.** Paste code for any of eight server types, and the preview shows the forms that it sends.
- **Pixel editor.** Layers, palettes, animation frames, stretchable borders and glyph sheets, in the same pack.
- **Code editor that knows JSON UI.** It shows what fits on the current line, tells you what the game would silently ignore, and solves many mistakes with a click.
- **Texts and sounds.** All languages side by side with missing texts marked, and sounds you can hear and set on buttons.
- **Hard to lose work.** History of every step, drafts that survive a closed tab, and a comparison with the last save.
- **Checks the whole pack.** Manifest, language files, texture and sound lists.
- **Your files stay on your device.** No account, no upload, and it works offline after the first visit.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/code-dark.webp">
        <img src="docs/images/code-light.webp" alt="The code editor offers to change a wrong type to label">
      </picture>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/textures-dark.webp">
        <img src="docs/images/textures-light.webp" alt="The pixel editor with an icon of a bed, its palette and its layers">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center">Mistakes come with their solution</td>
    <td align="center">Pictures are painted in the same place</td>
  </tr>
</table>

## Start

You need [Node.js](https://nodejs.org) 24 or newer.

```sh
git clone https://github.com/qwrtsdev/sponge.git
cd sponge
npm install
npm run dev
```

Open <http://localhost:5173/app/>, then:

1. Take the short tour, or choose **Server menus** to begin with a working pack.
2. Change what you like. Double click a picture to paint it.
3. Choose **Export .mcpack** in the menu behind the logo, and open the file with Minecraft.

To make a program for Windows, macOS or Linux out of it, see [Sponge as a program](docs/desktop.md).

To put Sponge on a website, run `npm run build` and upload the folder `dist`. Nothing has to run on the server.

## Use it with your server

The pack looks at the title of a form. One that begins with a mark gets your layout, and every other form stays as it is:

```js
import { ActionFormData } from '@minecraft/server-ui'

const form = new ActionFormData()
  .title('ui:question:Leave the match?')
  .body('Your team keeps playing without you.')
  .button('Stay')
  .button('Leave')
  .button('') // this layout has three places, empty ones stay hidden
```

You do not have to write this yourself. **Code for the server** makes it from your menu, for PowerNukkitX, the Script API, PocketMine, Nukkit, Endstone, LeviLamina, Dragonfly and Geyser.

| Mark | Layout | Buttons to send |
| :--- | :--- | :--- |
| `ui:grid:` | Tiles with pictures | 9 |
| `ui:list:` | Scrolling list with a text | Any number |
| `ui:shop:` | Categories and wares | 17 |
| `ui:question:` | Text and up to three answers | 3 |

**Working on a live server?** The bridge saves straight into your pack folder and can run your own deploy command:

```sh
npm run build
npm run bridge -- ../my-server/pack --deploy "./deploy.sh" --in ../my-server
```

It only answers your own computer, and only with the secret in the address it prints.

> [!NOTE]
> Sponge is young, and its preview is a rebuild of the game’s layout rules. Look at a finished menu once in Minecraft. Forms made with the newer `CustomForm` do not use JSON UI, so no pack can change them.

## Documentation

- [Guide](docs/guide.md): everything the editor can do
- [Changes](CHANGELOG.md): what is new in each version
- [Architecture](docs/architecture.md): how it is built, for people who want to change it

<details>
<summary>Shortcuts worth knowing</summary>

| Keys | What they do |
| :--- | :--- |
| Double click | Paint a picture |
| <kbd>Shift</kbd> and drag | Select everything in a box |
| <kbd>P</kbd> | Try the menu like a player |
| <kbd>Ctrl</kbd> <kbd>K</kbd> | Find a file, an element or a command |
| <kbd>Ctrl</kbd> and click | Go to what a name in the code means |
| <kbd>F8</kbd> | Next mistake |

All of them are in the settings, under **Help**.

</details>

## Contributing

Found something that looks different in the game? Please [open an issue](https://github.com/qwrtsdev/sponge/issues) with the menu file and a screenshot from Minecraft. That helps the most.

To change the code, start with [the architecture](docs/architecture.md) and run the checks before you send it:

```sh
npm run check
npm test
```

For another language, take the Thai texts in [`src/i18n/th.ts`](src/i18n/th.ts) as a pattern.

## Credits

Sponge is made by [qwrtsdev](https://github.com/qwrtsdev). The libraries and fonts it uses are in [the credits](docs/credits.md), with their licenses.

## License

[AGPL-3.0](LICENSE). You may use, change and sell Sponge. If you give out a changed version or run one as a website, share its code under the same license.

**The packs you make are yours**, including the ready-made menus, icons and server code in them. See [NOTICE](NOTICE.md).

<sub>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</sub>
