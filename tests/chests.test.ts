import { describe, expect, it } from 'vitest'
import { sceneFor } from '../src/editor/start/kits.ts'
import { sampleOf, titleMarks } from '../src/editor/ui/scenes.ts'
import { createPack } from '../src/core/pack/create.ts'
import { chestCode, lying } from '../src/core/templates/chests.ts'
import { addMenu } from '../src/core/templates/menus.ts'
import { ENGINES } from '../src/core/templates/servers.ts'
import { checkPack } from '../src/core/ui/check.ts'
import { isVanillaFile } from '../src/core/ui/data/vanilla.ts'
import { Library } from '../src/core/ui/library.ts'
import { builtinLibrary, openScreen, packSources } from '../src/core/ui/screen.ts'

const scene = sceneFor('real_chest'), found = (p: ReturnType<typeof createPack>) => checkPack(p, new Library(packSources(p), builtinLibrary()), isVanillaFile, false).filter((f) => f.level !== 'info')

describe('a real chest', () => {
  it.each(['sponge', 'minecraft'] as const)('%s: has our window for our name only, on computers and phones', (look) => {
    const pack = createPack('T', '')
    expect(addMenu(pack, 'real_chest', look)).toBe('ui:real_chest:')
    expect(titleMarks(pack)).toEqual(['ui:real_chest:'])
    expect(found(pack)).toEqual([])
    for (const phone of [false, true]) for (const ours of [true, false]) {
      const { sample, root } = sampleOf({ ...scene, title: ours ? scene.title : 'Chest' }, phone ? { $pocket_screen: true, $desktop_screen: false } : {}), size = phone ? { width: 320, height: 210 } : { width: 376, height: 250 }
      const s = openScreen(new Library(packSources(pack), builtinLibrary()), root, { ...size, sample }), window = s.all.find((e) => e.name === 'window' && e.id.includes('/sponge/')), b = window && s.layout.boxes.get(window)
      expect(!!window, `${phone} ${ours}`).toBe(ours)
      expect(s.all.some((e) => ['root_panel', 'header'].includes(e.name) && !e.id.includes('/sponge/')), `game ${phone} ${ours}`).toBe(!ours)
      // also on the smallest screen
      if (b) expect([b.x >= 0, b.y >= 0, b.x + b.w <= size.width, b.y + b.h <= size.height]).toEqual([true, true, true, true])
      if (ours) expect(s.all.filter((e) => e.type === 'label').map((e) => s.layout.boxes.get(e)?.text).filter(Boolean)).toEqual(expect.arrayContaining(['Kits', '16', '64']))
    }
  })
  it('is only half done when one of the two screens is missing', () => {
    const pack = createPack('T', '')
    addMenu(pack, 'real_chest')
    pack.editText('ui/pocket_containers.json', 'x', null)
    expect(found(pack).map((f) => f.message)).toContain('This chest looks like that only on computers')
  })
  it('has code where a server can open one, and says so where it cannot', () => {
    expect(lying(scene.buttons)).toHaveLength(5)
    for (const [e] of ENGINES) {
      const code = chestCode(scene.title, scene.buttons, e)
      if (['geyser', 'js', 'php', 'java'].includes(e)) expect(code, e).toMatch(/stone_sword|STONE_SWORD/)
      else expect(code, e).toMatch(/no call.*Use the menu "Chest"/)
    }
  })
})
