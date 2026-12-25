import { createBitmap, parseHex, type Bitmap } from '../../pixel/image.ts'

/**
 * Small pictures under the names of the most common ones in the game, drawn for this editor. They stand in until the user loads the
 * game's own files, so that a menu without them does not look broken.
 */
const COLORS: Record<string, string> = { b: '5f3f22', B: '9a6b3c', o: 'f2c53d', O: 'b5832a', t: '1f7a70', T: '58cfbd', k: '1e1e1f', K: '313233', g: '8c8d90', G: '58585a', l: 'd0d1d4', L: 'e6e8eb', w: 'ffffff', n: '5aa02c', d: '48494a', y: 'c6c6c6', r: 'c33636', '.': '00000000' }
const CLOSE = (ink: string, back: string) => ['...............', '...............', `..${'I'.repeat(2)}.......${'I'.repeat(2)}..`, '..III.....III..', '...III...III...', '....III.III....', '.....IIIII.....', '......III......', '.....IIIII.....', '....III.III....', '...III...III...', '..III.....III..', '..II.......II..', '...............', '...............'].map((r) => r.replaceAll('I', ink).replaceAll('.', back))
/** Small, as the one of the game. */
const SMALL_CLOSE = (ink: string, back = '.') => Array.from({ length: 15 }, (_, y) => Array.from({ length: 15 }, (_, x) => (x > 4 && x < 10 && (x === y || x === 14 - y) ? ink : back)).join(''))
const box = (n: number, edge: string, top: string, fill: string, bottom: string) => Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (x === 0 || y === 0 || x === n - 1 || y === n - 1 ? edge : y === 1 ? top : y === n - 2 ? bottom : fill)).join(''))

const SWITCH = (track: string, on: boolean): string[] => Array.from({ length: 16 }, (_, y) => (y === 0 || y === 15 ? 'k'.repeat(30) : on ? `k${track.repeat(13)}k${(y === 1 ? 'w' : y > 12 ? 'g' : 'l').repeat(14)}k` : `k${(y === 1 ? 'w' : y > 12 ? 'g' : 'l').repeat(14)}k${track.repeat(13)}k`))
const TICK = (on: boolean, edge: string): string[] => ['........', '......ww', '.....ww.', 'w...ww..', 'ww.ww...', '.www....', '..w.....', '........'].reduce((rows, r) => [...rows.slice(0, -1), `${edge}${on ? r.replaceAll('.', 'k') : 'kkkkkkkk'}${edge}`, edge.repeat(10)], [edge.repeat(10), ''])

/** A window frame with a high bar on top and a hole for the content. */
const frame = (height: number): string[] => Array.from({ length: height }, (_, y) => Array.from({ length: 18 }, (_, x) => {
  if (x === 0 || y === 0 || x === 17 || y === height - 1) return 'k'
  if (x > 6 && x < 11 && y > 21 && y < 26) return '.'
  return x > 5 && x < 12 && y > 20 && y < 27 ? 'G' : x === 1 || y === 1 ? 'w' : x === 16 || y === height - 2 ? 'g' : 'y'
}).join(''))

const ART: Record<string, { rows: string[]; slices?: number | number[] }> = {
  // nothing but borders, as in the game: that is why bars made of it need "clip_pixelperfect": false
  'textures/ui/White': { rows: ['ww', 'ww'], slices: 1 },
  'textures/ui/Black': { rows: ['k'] },
  'textures/ui/close_button_default': { rows: SMALL_CLOSE('d') },
  'textures/ui/close_button_default_light': { rows: SMALL_CLOSE('w') },
  'textures/ui/close_button_hover_light': { rows: SMALL_CLOSE('w', 'g') },
  'textures/ui/close_button_pressed_light': { rows: SMALL_CLOSE('d', 'l') },
  'textures/ui/close_button_hover': { rows: CLOSE('w', 'G') },
  'textures/ui/close_button_pressed': { rows: CLOSE('g', 'K') },
  'textures/ui/ScrollRail': { rows: ['kdk', 'kdk', 'kdk'], slices: 1 },
  'textures/ui/ScrollHandle': { rows: box(5, 'k', 'w', 'y', 'g'), slices: 2 },
  'textures/ui/button_borderless_light': { rows: box(8, 'k', 'w', 'l', 'g'), slices: 2 },
  'textures/ui/button_borderless_lighthover': { rows: box(8, 'w', 'l', 'G', 'K'), slices: 2 },
  'textures/ui/button_borderless_lightpressed': { rows: box(8, 'w', 'K', 'd', 'G'), slices: 2 },
  'textures/ui/dialog_background_hollow_3': { rows: frame(33), slices: [8, 23, 8, 8] },
  'textures/ui/dialog_background_hollow_1': { rows: frame(101), slices: [8, 23, 8, 76] },
  'textures/ui/dialog_background_opaque': { rows: box(12, 'k', 'w', 'y', 'g'), slices: 3 },
  'textures/ui/hud_tip_text_background': { rows: ['kk', 'kk'] },
  // simple shapes of our own for the look of the game
  'textures/ui/control': { rows: ['kk', 'kk'], slices: 1 },
  'textures/ui/focus_border_white': { rows: ['wwwww', 'w...w', 'w...w', 'w...w', 'wwwww'], slices: 1 },
  'textures/ui/button_borderless_lightpressednohover': { rows: box(8, 'g', 'g', 'g', 'G'), slices: 2 },
  'textures/ui/toggle_on': { rows: SWITCH('n', true) },
  'textures/ui/toggle_off': { rows: SWITCH('G', false) },
  'textures/ui/toggle_on_hover': { rows: SWITCH('n', true) },
  'textures/ui/toggle_off_hover': { rows: SWITCH('g', false) },
  'textures/ui/checkbox_check': { rows: TICK(true, 'G') },
  'textures/ui/checkbox_space': { rows: TICK(false, 'G') },
  'textures/ui/checkbox_checkHover': { rows: TICK(true, 'w') },
  'textures/ui/checkbox_spaceHover': { rows: TICK(false, 'w') },
  'textures/ui/experiencebarempty': { rows: ['kkkkk', 'kKKKk', 'kKKKk', 'kKKKk', 'kkkkk'], slices: 1 },
  'textures/ui/experiencebarfull': { rows: ['nnnnn', 'nnnnn', 'nnnnn', 'nnnnn', 'kkkkk'], slices: 1 },
  'textures/ui/cell_image': { rows: ['GGGGGG', 'GggggL', 'GggggL', 'GggggL', 'GggggL', 'LLLLLL'], slices: 1 },
  'textures/ui/divider': { rows: ['GG', 'GG'], slices: 1 },
  'textures/ui/filledStar': { rows: '....o.... ....o.... ...ooo... ooooooooo .ooooooo. ..ooooo.. ..ooOoo.. .ooO.Ooo. .oO...Oo.'.split(' ') },
  'textures/items/gold_nugget': { rows: [...Array<string>(5).fill('.'.repeat(16)), '......kkk.......', '.....kowok......', '.....koook......', '.....kooOOk.....', '......kOOk......', '.......kk.......', ...Array<string>(5).fill('.'.repeat(16))] },
  'textures/ui/greyBorder': { rows: box(16, 'k', 'G', 'K', 'K'), slices: 4 },
  // the wares of the example shop
  'textures/blocks/wool_colored_white': { rows: box(16, 'l', 'w', 'L', 'g') },
  'textures/items/stone_sword': { rows: ('.............kkk ............kLLk ...........kLlLk ..........kLlLk. .........kLlLk.. ........kLlLk... .......kLlLk.... ..kk..kLlLk..... ..kgkkLlLk...... ..kGgklLk....... ...kGgkk........ ...kkGgk........ ..kBbkkGk....... .kBbk..kkk...... kBbk............ kkk.............').split(' ') },
  'textures/items/iron_pickaxe': { rows: ('.....kkkkkk..... ....kLlllllkk... .....kkkkllLBk.. .........kBbLk.. ........kBbklLk. .......kBbk.klk. ......kBbk..klk. .....kBbk...klk. ....kBbk....klk. ...kBbk.....klk. ..kBbk.......k.. .kBbk........... kBbk............ kkk............. ................ ................').split(' ') },
  'textures/items/bow_standby': { rows: ('......kkk....... ......kBBkk..... ......wkkBBk.... ......w..kBBk... ......w...kBbk.. ......w....kBk.. ......w....kBbk. ......w....kBbk. ......w....kBbk. ......w....kBbk. ......w....kBk.. ......w...kBbk.. ......w..kBbk... ......wkkBbk.... ......kBbkk..... ......kkk.......').split(' ') },
  'textures/items/apple_golden': { rows: ('................ .........kk..... ........kbk..... ...kkkk.bkkkk... ..kooookkoooOk.. .kowwooooooooOk. .kowooooooooOOk. .koooooooooooOk. .koooooooooooOk. .koooooooooOOOk. ..koooooooOOOk.. ..kOoooooOOOOk.. ...kOOoOOOOOk... ....kkOkkOkk.... ......k..k...... ................').split(' ') },
  'textures/items/ender_pearl': { rows: ('................ .....kkkkkk..... ...kkTTTTttkk... ..kTTwwTTTtttk.. ..kTwwTTTttttk.. .kTTwTTtttttttk. .kTTTTttttttttk. .kTTTtttdddtttk. .kTTtttddddtttk. .kTttttdddttttk. .kttttttttttttk. ..kttttttttttk.. ..kttttttttttk.. ...kkttttttkk... .....kkkkkk..... ................').split(' ') },
  'textures/ui/hotbar_1': { rows: box(20, 'k', 'g', 'G', 'K') },
}

export function standIn(name: string): { bitmap: Bitmap; slices: number | number[] } | null {
  const a = ART[name]
  if (!a) return null
  const w = a.rows[0]!.length
  return { bitmap: createBitmap(w, a.rows.length, Uint32Array.from(a.rows.join(''), (c) => parseHex(COLORS[c]!)!)), slices: a.slices ?? 0 }
}

/** For pictures the game surely has, but we do not: a quiet tile with a question mark instead of the loud "missing" one. */
export function unknownPicture(): Bitmap {
  const rows = ['GGGGGGGGGGGG', 'GKKKKKKKKKKG', 'GKKKKllKKKKG', 'GKKKlKKlKKKG', 'GKKKKKKlKKKG', 'GKKKKKlKKKKG', 'GKKKKlKKKKKG', 'GKKKKlKKKKKG', 'GKKKKKKKKKKG', 'GKKKKlKKKKKG', 'GKKKKKKKKKKG', 'GGGGGGGGGGGG']
  return createBitmap(12, 12, Uint32Array.from(rows.join(''), (c) => parseHex(COLORS[c]!)!))
}
