import { useEffect, useRef } from 'react'
import { createPack } from '../core/pack/create.ts'
import type { Pack } from '../core/pack/pack.ts'
import { addHud, addMenu, markOf, PLACES, type LayoutId } from '../core/templates/menus.ts'
import { Library } from '../core/ui/library.ts'
import { drawList, Painter, type Texture } from '../core/ui/paint.ts'
import { builtinLibrary, openScreen, packSources } from '../core/ui/screen.ts'
import { DEFAULT_SCENES, newScene, sampleOf, type Scene } from './scenes.ts'
import { drawWorld } from './ui/world.ts'
import { findTexture } from './textures.ts'

export interface Kit {
  id: string
  name: string
  about: string
  layouts: LayoutId[]
  hud: boolean
  scenes: Scene[]
  open?: string
}

const ICONS = ['bedwars', 'duels', 'lobby', 'chest', 'compass', 'crown', 'settings', 'stats', 'sumo', 'archer', 'profile', 'back']
const icon = (name: string) => `textures/ui/icons/${name}`
const fill = (id: LayoutId, buttons: Scene['buttons']) => [...buttons, ...Array.from({ length: Math.max(0, PLACES[id] - buttons.length) }, () => ({ text: '', picture: '' }))]
const b = (text: string, picture = '') => ({ text, picture })

const SCENES: Record<LayoutId, Scene> = {
  grid: newScene({ name: 'Choose a game', title: `${markOf('grid')}Games`, buttons: fill('grid', [b('§lBed Wars\n§r§e24 playing', icon('bedwars')), b('§lDuels\n§r§e8 playing', icon('duels')), b('§lArchery\n§r§e2 playing', icon('archer')), b('Lobbies', icon('lobby')), b('Profile', icon('profile')), b('Settings', icon('settings'))]) }),
  list: newScene({ name: 'List with a text', title: `${markOf('list')}Bed Wars`, text: '§fProtect your bed.\n\n§7While it stands you come back to life. The last team wins.', buttons: [b('Solo\n§78 teams of 1', icon('bedwars')), b('Duo\n§78 teams of 2', icon('bedwars')), b('Team\n§74 teams of 4', icon('bedwars')), b('My numbers', icon('stats')), b('Back', icon('back'))] }),
  shop: newScene({ name: 'Shop', title: `${markOf('shop')}Item shop`, text: '§f42 Iron   §63 Gold   §b0 Diamonds', buttons: fill('shop', [b('§eFavorites'), b('Blocks'), b('Weapons'), b('Armor'), b('Tools'), b('Wool x16\n§f4 Iron', 'textures/blocks/wool_colored_white'), b('Sword\n§f10 Iron', 'textures/items/stone_sword'), b('Bow\n§c12 Gold', 'textures/items/bow_standby'), b('Pickaxe\n§f10 Iron', 'textures/items/iron_pickaxe'), b('Apple\n§63 Gold', 'textures/items/apple_golden'), b('Pearl\n§c4 Diamonds', 'textures/items/ender_pearl')]) }),
  question: newScene({ name: 'Question', title: `${markOf('question')}Leave the match?`, text: '§fYour team keeps playing without you.', buttons: fill('question', [b('§aStay'), b('§cLeave')]) }),
}
const HUD = newScene({ ...DEFAULT_SCENES[1]! })
export const LAYOUT_NAMES: Record<LayoutId, [string, string]> = { grid: ['Tiles', 'Nine places with a picture each, for choosing a game'], list: ['List with a text', 'Any number of lines, scrolls by itself'], shop: ['Shop', 'Five categories, a line for the money, twelve wares'], question: ['Question', 'One text and up to three answers'] }
export const sceneFor = (id: LayoutId): Scene => structuredClone(SCENES[id])

export const KITS: Kit[] = [
  { id: 'all', name: 'Server menus', about: 'Tiles, list, shop and question, ready to open from your server', layouts: ['grid', 'list', 'shop', 'question'], hud: false, scenes: Object.values(SCENES), open: 'ui/menus.json' },
  { id: 'shop', name: 'Shop', about: LAYOUT_NAMES.shop[1], layouts: ['shop'], hud: false, scenes: [SCENES.shop], open: 'ui/menus.json' },
  { id: 'list', name: 'List with a text', about: LAYOUT_NAMES.list[1], layouts: ['list'], hud: false, scenes: [SCENES.list], open: 'ui/menus.json' },
  { id: 'question', name: 'Question', about: LAYOUT_NAMES.question[1], layouts: ['question'], hud: false, scenes: [SCENES.question], open: 'ui/menus.json' },
  { id: 'hud', name: 'Screen texts', about: 'A calmer scoreboard and line above the hotbar', layouts: [], hud: true, scenes: [HUD], open: 'ui/hud_screen.json' },
  { id: 'empty', name: 'Empty pack', about: 'Only what every pack needs', layouts: [], hud: false, scenes: [] },
]

/** Puts everything of a kit into a pack. The icons come with the editor. */
export async function fillKit(pack: Pack, kit: Pick<Kit, 'layouts' | 'hud'>): Promise<void> {
  for (const id of kit.layouts) addMenu(pack, id)
  if (kit.hud) addHud(pack)
  if (kit.layouts.some((l) => l !== 'question' && l !== 'shop')) await Promise.all(ICONS.map(async (name) => {
    const path = `${icon(name)}.png`
    if (!pack.has(path)) pack.write(path, new Uint8Array(await (await fetch(`./kits/${name}.png`)).arrayBuffer()))
  }))
}

/** The card of a kit shows the real thing: the same engine draws the kit's own files. */
export function KitPicture({ kit }: { kit: Kit }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let gone = false
    void (async () => {
      const pack = createPack('Preview', '', () => ''), scene = kit.scenes[0]
      await fillKit(pack, kit).catch(() => {})
      const c = ref.current
      if (gone || !c) return
      const w = 400, h = 225, pen = c.getContext('2d')!, known = new Map<string, Texture | null>()
      c.width = w * 2
      c.height = h * 2
      pen.imageSmoothingEnabled = false
      pen.scale(2, 2)
      pen.drawImage(drawWorld(w, h), 0, 0)
      if (!scene) return
      const { sample, root } = sampleOf(scene, {}), screen = openScreen(new Library(packSources(pack), builtinLibrary()), root, { width: w, height: h, sample })
      const painter = new Painter({ texture: (name) => {
        if (!known.has(name)) known.set(name, findTexture(pack, name))
        return known.get(name)!
      } })
      if (screen.root) painter.paint(pen, drawList(screen.root, screen.layout), screen.builder)
    })()
    return () => void (gone = true)
  }, [kit])
  return <canvas ref={ref} width={800} height={450} aria-hidden />
}
