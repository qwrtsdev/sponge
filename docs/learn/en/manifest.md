`manifest.json` tells the game what the pack is. Without it, or with a mistake in it, the pack cannot be imported.

{{manifest}}

You need not write it by hand. **New blank pack** has these values under **More options**, and later they are in the settings under **Pack**.

## The version

Three numbers: `[1, 4, 2]`. Minecraft downloads a pack again only when it is higher than before. **Export new version** raises the last one.

## The uuid

A long number that belongs to one pack alone. There are two of them, for the pack and for its module, and they must differ. Two packs with the same uuid count as one for the game. If you copy a pack to make another one, both need new numbers. Sponge gives every new pack its own.

## The oldest game version

`min_engine_version` is the oldest version of Minecraft that can use the pack. Higher is not better: it only locks out players.

## References

- [Microsoft: The manifest](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/addonsreference/examples/addonmanifest)
- [Bedrock Wiki: Set up a project](https://wiki.bedrock.dev/guide/project-setup)
