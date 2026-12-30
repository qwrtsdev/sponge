Endstone puts plugins on top of Mojang's own server. Players get the real game with everything in it, and you write plugins in Python or C++, much as others do for Paper.

## Start a server

1. Install Python 3.11 or newer.
2. In a terminal: `pip install endstone`
3. Go to an empty folder and type `endstone`. The first time it downloads Mojang's server; answer `y`.
4. Join with the address of the computer and port 19132.

With Docker instead: the image is called `endstone/endstone`.

## Add your resource pack

It is Mojang's server underneath, so a pack is added [as there](#bds/add-your-resource-pack): unpack it into `resource_packs`, list it in `world_resource_packs.json`, and set `texturepack-required=true`. Scripts in behavior packs work too, beside the plugins.

## A plugin that opens a menu

Sponge makes one for you: **Code for the server** above the preview, then **Endstone** and **Download plugin**. Put the `.whl` file into `plugins`, start the server again, and type `/menu` in the game. For a plugin of your own, these are the files:

```tree
endstone-my-menus/  your project
  pyproject.toml  name, version, where the plugin is
  src/
    endstone_my_menus/
      __init__.py  the plugin
      menu.py  the code from Sponge
bedrock_server/  made by the command endstone
  resource_packs/
  plugins/
    endstone_my_menus-0.1.0-py3-none-any.whl  your built plugin
```

A plugin is a Python package. Its name has to begin with `endstone-`.

{{file endstone/pyproject.toml}}

{{file endstone/src/endstone_my_menus/__init__.py}}

Two ways to run it:

- **While you write:** `pip install --editable .` in its folder. After a change, `/reload` is enough.
- **When it is done:** `pipx run build --wheel`, and the `.whl` file goes into `plugins` of the server.

## The menu

Save the code from Sponge as `menu.py` beside `__init__.py`:

{{code menu python}}

## Texts on the screen

{{code screen python}}

## Real numbers, shops and more

[Your own values](#real-values) puts coins, names and lists into your menus. [Examples for your server](#server-examples) has a shop, settings that stay and a travel menu. Both have the code for this server.

## Good to know

- `api_version` has to fit your Endstone: `0.11` for 0.11.18.
- The form with fields is called `ModalForm` here, and the question with two buttons `MessageForm`. Elsewhere "modal" means the question.
- The answer of a form with fields arrives as JSON text. `json.loads` makes a list of it.
- Without `on_close` nothing happens when a player closes the form, and that is fine.

## References

- [Endstone: Documentation](https://endstone.dev/latest/)
- [Endstone: Your first plugin](https://endstone.dev/latest/tutorials/create-your-first-plugin/)
- [Endstone on GitHub](https://github.com/EndstoneMC/endstone)
