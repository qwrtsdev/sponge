import { createBitmap, parseHex, type Bitmap } from '../../pixel/image.ts'

/**
 * Small pictures under the names of the most common ones in the game, drawn for this editor. They stand in until the user loads the
 * game's own files, so that a menu without them does not look broken.
 */
const COLORS: Record<string, string> = { b: '5f3f22', B: '9a6b3c', o: 'f2c53d', O: 'b5832a', t: '1f7a70', T: '58cfbd', k: '1e1e1f', K: '313233', g: '8c8d90', G: '58585a', l: 'd0d1d4', L: 'e6e8eb', w: 'ffffff', d: '48494a', y: 'c6c6c6', r: 'c33636', '.': '00000000' }
const CLOSE = (ink: string, back: string) => ['...............', '...............', `..${'I'.repeat(2)}.......${'I'.repeat(2)}..`, '..III.....III..', '...III...III...', '....III.III....', '.....IIIII.....', '......III......', '.....IIIII.....', '....III.III....', '...III...III...', '..III.....III..', '..II.......II..', '...............', '...............'].map((r) => r.replaceAll('I', ink).replaceAll('.', back))
const box = (n: number, edge: string, top: string, fill: string, bottom: string) => Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (x === 0 || y === 0 || x === n - 1 || y === n - 1 ? edge : y === 1 ? top : y === n - 2 ? bottom : fill)).join(''))

const ART: Record<string, { rows: string[]; slices?: number }> = {
  'textures/ui/White': { rows: ['w'] },
  'textures/ui/Black': { rows: ['k'] },
  'textures/ui/close_button_default': { rows: CLOSE('l', '.') },
  'textures/ui/close_button_hover': { rows: CLOSE('w', 'G') },
  'textures/ui/close_button_pressed': { rows: CLOSE('g', 'K') },
  'textures/ui/ScrollRail': { rows: ['kdk', 'kdk', 'kdk'], slices: 1 },
  'textures/ui/ScrollHandle': { rows: box(5, 'k', 'w', 'y', 'g'), slices: 2 },
  'textures/ui/button_borderless_light': { rows: box(8, 'k', 'w', 'l', 'g'), slices: 2 },
  'textures/ui/button_borderless_lighthover': { rows: box(8, 'w', 'l', 'G', 'K'), slices: 2 },
  'textures/ui/button_borderless_lightpressed': { rows: box(8, 'w', 'K', 'd', 'G'), slices: 2 },
  'textures/ui/dialog_background_hollow_3': { rows: box(12, 'k', 'w', 'y', 'g'), slices: 3 },
  'textures/ui/dialog_background_opaque': { rows: box(12, 'k', 'w', 'y', 'g'), slices: 3 },
  'textures/ui/hud_tip_text_background': { rows: ['kk', 'kk'] },
  // the wares of the example shop
  'textures/blocks/wool_colored_white': { rows: box(16, 'l', 'w', 'L', 'g') },
  'textures/items/stone_sword': { rows: ('.............kkk ............kLLk ...........kLlLk ..........kLlLk. .........kLlLk.. ........kLlLk... .......kLlLk.... ..kk..kLlLk..... ..kgkkLlLk...... ..kGgklLk....... ...kGgkk........ ...kkGgk........ ..kBbkkGk....... .kBbk..kkk...... kBbk............ kkk.............').split(' ') },
  'textures/items/iron_pickaxe': { rows: ('.....kkkkkk..... ....kLlllllkk... .....kkkkllLBk.. .........kBbLk.. ........kBbklLk. .......kBbk.klk. ......kBbk..klk. .....kBbk...klk. ....kBbk....klk. ...kBbk.....klk. ..kBbk.......k.. .kBbk........... kBbk............ kkk............. ................ ................').split(' ') },
  'textures/items/bow_standby': { rows: ('......kkk....... ......kBBkk..... ......wkkBBk.... ......w..kBBk... ......w...kBbk.. ......w....kBk.. ......w....kBbk. ......w....kBbk. ......w....kBbk. ......w....kBbk. ......w....kBk.. ......w...kBbk.. ......w..kBbk... ......wkkBbk.... ......kBbkk..... ......kkk.......').split(' ') },
  'textures/items/apple_golden': { rows: ('................ .........kk..... ........kbk..... ...kkkk.bkkkk... ..kooookkoooOk.. .kowwooooooooOk. .kowooooooooOOk. .koooooooooooOk. .koooooooooooOk. .koooooooooOOOk. ..koooooooOOOk.. ..kOoooooOOOOk.. ...kOOoOOOOOk... ....kkOkkOkk.... ......k..k...... ................').split(' ') },
  'textures/items/ender_pearl': { rows: ('................ .....kkkkkk..... ...kkTTTTttkk... ..kTTwwTTTtttk.. ..kTwwTTTttttk.. .kTTwTTtttttttk. .kTTTTttttttttk. .kTTTtttdddtttk. .kTTtttddddtttk. .kTttttdddttttk. .kttttttttttttk. ..kttttttttttk.. ..kttttttttttk.. ...kkttttttkk... .....kkkkkk..... ................').split(' ') },
  'textures/ui/hotbar_1': { rows: box(20, 'k', 'g', 'G', 'K') },
}

export function standIn(name: string): { bitmap: Bitmap; slices: number } | null {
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
