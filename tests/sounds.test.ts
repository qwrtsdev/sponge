import { describe, expect, it } from 'vitest'
import { checkFiles } from '../src/core/pack/check.ts'
import { createPack } from '../src/core/pack/create.ts'
import { addSound, soundsOf } from '../src/core/pack/sounds.ts'

const bytes = (s: string) => new TextEncoder().encode(s)
describe('sounds', () => {
  it('are added with everything the game wants, as one step', () => {
    const pack = createPack('A', ''), before = pack.history.done
    expect([addSound(pack, 'My Click!.ogg', bytes('x')), addSound(pack, 'My Click!.ogg', bytes('y'))]).toEqual(['ui.my_click', 'ui.my_click2'])
    expect(pack.history.done).toBe(before + 2)
    expect(soundsOf(pack)).toEqual([{ name: 'ui.my_click', files: ['sounds/ui/my_click.ogg'] }, { name: 'ui.my_click2', files: ['sounds/ui/my_click2.ogg'] }])
    expect(checkFiles(pack).filter((f) => f.file.startsWith('sounds/'))).toEqual([])
    pack.undo()
    expect(soundsOf(pack)).toHaveLength(1)
  })
  it('are read from both kinds of files', () => {
    const pack = createPack('A', '')
    pack.editTexts('x', [['sounds/a.wav', bytes('x')], ['sounds/sound_definitions.json', '{ "old.style": { "sounds": ["sounds/a", { "name": "sounds/gone" }] } }']])
    expect(soundsOf(pack)).toEqual([{ name: 'old.style', files: ['sounds/a.wav'] }])
    addSound(pack, 'b.mp3', bytes('b'))
    expect(soundsOf(pack).map((s) => s.name)).toEqual(['old.style', 'ui.b'])
  })
})
