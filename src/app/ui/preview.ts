import type { Pack } from '../../core/pack/pack.ts'
import { Library } from '../../core/ui/library.ts'
import { drawList, Painter, type Item, type Texture } from '../../core/ui/paint.ts'
import { builtinLibrary, openScreen, packSources, type Screen } from '../../core/ui/screen.ts'
import { sampleOf, type Scene } from './scenes.ts'
import { findTexture } from '../textures.ts'

export interface Drawn {
  screen: Screen
  items: Item[]
}

/** Draws the menus of a pack without the editor around them, on a screen of the given size in the game's pixels. */
export function menuPainter(pack: Pack, outside: (name: string) => Texture | null | undefined = () => null): (pen: CanvasRenderingContext2D, scene: Scene, width: number, height: number, state?: { hover?: string | null; pressed?: string | null; time?: number }) => Drawn {
  const library = new Library(packSources(pack), builtinLibrary()), known = new Map<string, Texture | null>()
  const painter = new Painter({ texture: (name) => {
    if (known.has(name)) return known.get(name)!
    // what the pack does not have may come from the game, if its files are loaded
    const t = pack.texturePath(name) ? null : outside(name)
    if (t === undefined) return undefined
    known.set(name, t ?? findTexture(pack, name))
    return known.get(name)!
  } })
  return (pen, scene, width, height, state = {}) => {
    painter.measure()
    const { sample, root } = sampleOf(scene, {}), screen = openScreen(library, root, { width, height, sample, ...state }), items = screen.root ? drawList(screen.root, screen.layout) : []
    painter.paint(pen, items, screen.builder)
    return { screen, items }
  }
}
