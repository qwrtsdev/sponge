## On your own device

Export the pack and open the `.mcpack` file. Minecraft starts and imports it. Then turn it on:

- **Everywhere:** Settings, Global Resources, My Packs, Activate
- **In one world:** the settings of the world, Resource Packs

A menu only appears when a server sends its form. To see it without one, take the file from [Test in Minecraft](#testing). The pieces and parts of the screen show as soon as something fills them.

## On a server

Players get the pack when they join.

| Server | Where the pack goes | So that everybody has to use it |
|---|---|---|
| :geyser: Geyser | Folder `packs` of Geyser | `force-resource-packs` in its config |
| :pocketmine: PocketMine | Folder `resource_packs`, and its name in `resource_packs.yml` | `force_resources: true` in the same file |
| :powernukkitx: PowerNukkitX | Folder `resource_packs` | `forceResources` in the settings |
| :nukkit: Nukkit | Folder `resource_packs` | `force-resources=true` in `server.properties` |
| :script: Bedrock Dedicated Server, :endstone: Endstone, :levilamina: LeviLamina | Unpacked in `resource_packs`, and listed in `world_resource_packs.json` of the world | `texturepack-required=true` in `server.properties` |
| :dragonfly: Dragonfly | The folder named under `Resources` in the config | `Required` in the same place |

Restart the server afterwards.

## After a change

Minecraft downloads a pack again only when its version is higher. Use **Export new version**, which raises the number for you.

## References

- [Geyser: Resource packs](https://geysermc.org/wiki/geyser/packs/)
- [Microsoft: Bedrock Dedicated Server](https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/getting-started)
