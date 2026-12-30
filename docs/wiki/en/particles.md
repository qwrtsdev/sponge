Sparks around a chest, smoke, confetti for the winner: particles are many small pictures that fly for a moment. They belong to the resource pack, and the server says when and where.

## Make one

Nobody writes them by hand. **Snowstorm** is a free editor in the browser that shows the effect while you change it.

1. Draw a small picture in Sponge, for example a star of 8 x 8 pixels, and save it as `textures/particle/spark.png`.
2. In Snowstorm, begin with an example. Under **Meta** give it a name with your namespace: `my:spark`.
3. Choose your picture as the texture, with the path `textures/particle/spark`.
4. Set how many there are, how long they live, how fast they fly and in which direction.
5. Export the file and put it into `particles/` of your pack.

## The parts of an effect

| Part | Decides |
|---|---|
| Emitter | Where the pictures come from, how many, and for how long |
| Shape | From a point, a ring, a box, or from the whole body of a mob |
| Motion | Direction, speed, and whether they fall |
| Appearance | Size, picture, always facing the player or lying flat |
| Color and light | Fixed, or changing while it lives |

Numbers can be formulas in Molang: `math.random(0.5, 1.5)` makes each one a little different.

## Show it

- With a command: `/particle my:spark ~ ~1 ~`
- In a script: `player.dimension.spawnParticle('my:spark', player.location)`
- On a mob: the name stands in its file, and an animation starts it.

> An effect with thousands of pictures makes weak phones stutter. Under 100 at once is a good limit, and an effect that ends by itself is better than one that never does.

## References

- [Snowstorm](https://snowstorm.app/), the editor
- [Bedrock Wiki: Particles](https://wiki.bedrock.dev/particles/particles)
- [Microsoft: Particle effects](https://learn.microsoft.com/en-us/minecraft/creator/documents/snowstormoverview)
