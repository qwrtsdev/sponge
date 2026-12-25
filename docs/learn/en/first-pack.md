A resource pack changes how Minecraft looks: menus, pictures, texts and sounds. It does not change how the game plays. That is the job of a server or a behavior pack.

1. On the start screen, choose **Server menus** or another card, then **Create pack**. **New pack** begins with less and asks for the type: menus with a look of your own, [data-driven forms](#data-forms), or a blank pack. One pack can hold all of them later.
2. Click something in the preview. The panel on the right shows what it is made of. Drag it, or type other numbers.
3. Click the name of the menu above the preview. There you write what a server would send: the title, the buttons and their pictures.
4. Press **Try it**. The menu now behaves as in the game: point at buttons, press them, scroll.
5. **Save** keeps the pack in this browser. The sponge at the top left has **Export .mcpack**, which gives you the file for Minecraft.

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
