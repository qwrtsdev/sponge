Sponge is a free editor for resource packs of Minecraft: Bedrock Edition, above all for the menus of servers. It runs in the browser or as an app for your computer, and you see the menu while you build it.

## What it is for

A Bedrock server can only send plain forms: a title, a text and some buttons in a gray window. A resource pack can draw the same form as a menu of your own. Turn **With your pack** off and on to see the difference:

{{live menu}}

Without an editor, such a pack is written by hand in a format called JSON UI, and you join the server again to see every change. In Sponge you move things with the mouse and see the result at once.

| You want | In Sponge |
|---|---|
| A menu for your server | Change one of the [ready menus](#menus), or begin with an empty one |
| Something on the screen while playing | Add [HUD elements](#screen), such as coins or a quest |
| Pictures and icons | [Draw them](#pixel-editor), also as [characters for the chat](#glyphs) |
| Another look for the game | Change its [screens](#game-screens), [items](#item-textures) and [sounds](#sounds) |
| The code that opens a menu | Copy it for [your server software](#servers) |

You can design a menu without writing code. To open it on a server, you need the code from the last row.

## How it works

1. **Open.** You begin with an example, a new pack, or one that you already have. Sponge reads its files on your device.
2. **Draw.** It works out the size and place of every element by the rules of the game, and draws the menu.
3. **Change.** When you drag a button, Sponge writes the new numbers into the file. Preview and code show the same file, so you can work in both. Lines that you did not touch stay as they were.
4. **Check.** It looks for mistakes that the game would not tell you about, and can repair many of them.
5. **Try.** You press and scroll like a player, without starting the game.
6. **Export.** You get an `.mcpack` for Minecraft or your server. It is an ordinary pack that no longer needs Sponge.

{{shot code}}

## Who does what in the game

| Part | What it does |
|---|---|
| Your server | Sends the form, and decides what happens after a press |
| Your pack | Draws the form on the device of the player |
| Sponge | Makes the pack, and writes the code for the server. It is not there while people play |

[How a server menu works](#forms) follows one press from beginning to end.

## Where your work is

Your packs are stored on your device, in the browser or in the app. There is no account, and nothing is uploaded. In a browser they are gone if you clear the data of the page, so [export a copy](#packs) now and then.

The game's own pictures are not part of Sponge. If you agree, Sponge loads them from Mojang, only for the preview.

## What it does not do

- **Run a server.** You need [server software](#servers), or a world with a script.
- **Make new items, blocks or mobs.** It opens their files as text. This wiki explains [how they are made](#addons) and which programs help.
- **Make packs for Java Edition.** A Java server with [Geyser](#geyser) can show your menus to its Bedrock players.
- **Replace the last look.** The preview is a rebuild of the game, so [test a finished menu](#testing) once in Minecraft.

## Who makes it

Sponge is made by qwrtsdev. Its source code is public under the license AGPL-3.0. It is not an official Minecraft product, and Mojang and Microsoft have nothing to do with it.

## References

- [Sponge on GitHub](https://github.com/qwrtsdev/sponge): source code, changes, and the place to report a mistake
- [How Sponge is built](https://github.com/qwrtsdev/sponge/blob/main/docs/architecture.md), for people who write code
- [Credits](https://github.com/qwrtsdev/sponge/blob/main/docs/credits.md): fonts, icons and libraries in it
