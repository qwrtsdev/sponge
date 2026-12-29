A resource pack changes how Minecraft looks: menus, pictures, texts and sounds. It does not change how the game plays. That is the job of a server or a behavior pack.

1. On the start screen, choose **New blank pack**, then **Blank menu**. To change something that is there already, choose a card such as **Server menus** instead.
2. Draw a button, a text or a picture with the tools above the preview. Click it, and the panel on the right shows what it is made of. Drag it, or type other numbers.
3. Click the name of the menu above the preview. There you write what a server would send: the title, the buttons and their pictures.
4. Each menu is a page. In **Flow**, **Add menu** makes the next one, of [any kind](#form-kinds). Drag from the circle beside a button to the menu that it opens.
5. Press **Try it**. The menu now behaves as in the game: point at buttons, press them, scroll.
6. **Save** keeps the pack in Sponge. The sponge at the top left has **Export .mcpack**, which gives you the file for Minecraft.
7. The pack is only the look. **Code for the server** gives you what opens the menu on [your server](#servers).

| In Figma | In Sponge |
|---|---|
| Frame | A menu |
| Canvas with all frames | **Flow** |
| New frame | **Add menu** in Flow |
| Prototype arrow | The line from a button to a menu |
| Present | **Try it** |

## What is in a pack

| File or folder | What it does |
|---|---|
| `manifest.json` | Name, version and number of the pack |
| `ui/` | Menus, in a format called JSON UI |
| `textures/` | Pictures |
| `font/` | Icons that can stand in any text |
| `texts/` | Translations |
| `sounds/` | Sounds |
| `particles/` | Effects such as sparks and smoke. Sponge keeps these files but has no editor for them |

Sponge creates what a menu needs. You only have to open these files if you want to.

## References

- [Bedrock Wiki: Introduction to add-ons](https://wiki.bedrock.dev/guide/introduction) explains packs from the beginning
- [Snowstorm](https://snowstorm.app/) is a free editor for particles that runs in the browser
- [Bedrock Wiki: Contents of packs](https://wiki.bedrock.dev/concepts/contents) lists every folder a pack can have
