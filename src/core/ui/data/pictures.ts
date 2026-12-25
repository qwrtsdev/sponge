import { createBitmap, parseHex, type Bitmap } from '../../pixel/image.ts'

/**
 * Small pictures under the names of the most common ones in the game, drawn for this editor. They stand in until the user loads the
 * game's own files, so that a menu without them does not look broken.
 */
const COLORS: Record<string, string> = { b: '5f3f22', B: '9a6b3c', o: 'f2c53d', O: 'b5832a', t: '1f7a70', T: '58cfbd', k: '1e1e1f', K: '313233', g: '8c8d90', G: '58585a', l: 'd0d1d4', L: 'e6e8eb', w: 'ffffff', n: '5aa02c', d: '48494a', y: 'c6c6c6', r: 'c33636', x: '131313', X: '656465', W: 'f7f7f7', e: '5e5e5e', E: '464446', z: '000000', Z: 'b2b2b2', h: '17cd07', H: '218306', i: '004e00', p: '404040', P: '808080', q: '393939', Q: '555555', s: '6b6b6b', u: '090909', '.': '00000000' }
const CLOSE = (ink: string, back: string) => ['...............', '...............', `..${'I'.repeat(2)}.......${'I'.repeat(2)}..`, '..III.....III..', '...III...III...', '....III.III....', '.....IIIII.....', '......III......', '.....IIIII.....', '....III.III....', '...III...III...', '..III.....III..', '..II.......II..', '...............', '...............'].map((r) => r.replaceAll('I', ink).replaceAll('.', back))
/** Small, as the one of the game. */
const SMALL_CLOSE = (ink: string, back = '.') => Array.from({ length: 15 }, (_, y) => Array.from({ length: 15 }, (_, x) => (x > 4 && x < 10 && (x === y || x === 14 - y) ? ink : back)).join(''))
const box = (n: number, edge: string, top: string, fill: string, bottom: string) => Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (x === 0 || y === 0 || x === n - 1 || y === n - 1 ? edge : y === 1 || x === 1 ? top : y === n - 2 || x === n - 2 ? bottom : fill)).join(''))

/** A raised face without an outline: light above and on the left, dark below and on the right. */
const raised = (light: string, fill: string, dark: string): string[] => [`${light.repeat(3)}${fill}`, `${light}${fill.repeat(2)}${dark}`, `${light}${fill.repeat(2)}${dark}`, `${fill}${dark.repeat(3)}`]
/** 30 x 16 with four empty columns on the left. The knob stands out above and below the track. {@link mark} is the small sign on it. */
const SWITCH = (on: boolean, edge: string, track: string, mark: string): string[] => Array.from({ length: 16 }, (_, y) => {
  const inner = y === 1 ? 'wwwwwwwy' : y === 14 ? 'yGGGGGGG' : 'wyyyyyyG', knob = y === 0 || y === 15 ? edge.repeat(10) : `${edge}${inner}${edge}`
  const line = y < 2 || y > 13 ? '.'.repeat(16) : y === 2 || y === 13 ? edge.repeat(16) : on ? `${edge}${track.repeat(9)}${(y > 4 && y < 11 ? mark : track).repeat(2)}${track.repeat(4)}` : `${track.repeat(15)}${edge}`
  return `....${on ? line + knob : knob + line}`
})
const TICK = (on: boolean, edge: string): string[] => ['........', '......ww', '.....ww.', 'w...ww..', 'ww.ww...', '.www....', '..w.....', '........'].reduce((rows, r) => [...rows.slice(0, -1), `${edge}${on ? r.replaceAll('.', 'k') : 'kkkkkkkk'}${edge}`, edge.repeat(10)], [edge.repeat(10), ''])

/** A window frame with a high bar on top and a hole for the content, outlined as in a screenshot of the game. {@link foot} is what is below the hole. */
const frame = (height: number, foot = 8): string[] => Array.from({ length: height }, (_, y) => {
  const up = height - 1 - y, wide = (left: string, fill: string, right: string): string => left + fill.repeat(18 - left.length - right.length) + right
  if (y === 0) return wide('...', 'z', '...')
  if (y === 1) return wide('..z', 'w', 'z..')
  if (y === 2) return wide('.z', 'w', 'yz.')
  if (y === 3) return wide('zwww', 'y', 'QQz')
  if (up === 0) return wide('...', 'z', '..')
  if (up === 1) return wide('..z', 'Q', 'z.')
  if (up === 2) return wide('.z', 'Q', 'z')
  if (up === 3) return wide('zww', 'y', 'QQQz')
  if (y === 22) return wide('zwwyyyy', 'q', 'syyyyQQz')
  if (up === foot - 1) return wide('zwwyyyys', 'w', 'wyyyyQQz')
  return y > 22 && up >= foot ? 'zwwyyyyq..wyyyyQQz' : wide('zww', 'y', 'QQz')
})

const ART: Record<string, { rows: string[]; slices?: number | number[] }> = {
  // nothing but borders, as in the game: that is why bars made of it need "clip_pixelperfect": false
  'textures/ui/White': { rows: ['ww', 'ww'], slices: 1 },
  'textures/ui/Black': { rows: ['z'] },
  'textures/ui/close_button_default': { rows: SMALL_CLOSE('d') },
  'textures/ui/close_button_default_light': { rows: SMALL_CLOSE('w') },
  'textures/ui/close_button_hover_light': { rows: SMALL_CLOSE('w', 'g') },
  'textures/ui/close_button_pressed_light': { rows: SMALL_CLOSE('d', 'l') },
  'textures/ui/close_button_hover': { rows: CLOSE('w', 'G') },
  'textures/ui/close_button_pressed': { rows: CLOSE('g', 'K') },
  'textures/ui/ScrollRail': { rows: ['kdk', 'kdk', 'kdk'], slices: 1 },
  'textures/ui/ScrollHandle': { rows: box(5, 'k', 'w', 'y', 'g'), slices: 2 },
  'textures/ui/button_borderless_light': { rows: raised('W', 'y', 'X'), slices: 1 },
  'textures/ui/button_borderless_lighthover': { rows: raised('h', 'H', 'i'), slices: 1 },
  'textures/ui/button_borderless_lightpressed': { rows: raised('i', 'H', 'h'), slices: 1 },
  'textures/ui/dialog_background_hollow_3': { rows: frame(33), slices: [8, 23, 8, 8] },
  'textures/ui/dialog_background_hollow_1': { rows: frame(101, 76), slices: [8, 23, 8, 76] },
  'textures/ui/dialog_background_opaque': { rows: box(12, 'k', 'w', 'y', 'g'), slices: 3 },
  'textures/ui/header_bar': { rows: box(8, 'k', 'w', 'y', 'g'), slices: 2 },
  'textures/ui/background_panel': { rows: box(4, 'k', 'y', 'y', 'y'), slices: 1 },
  'textures/ui/dropdown_chevron': { rows: ['........', '........', 'GGGGGGGG', '.GGGGGG.', '..GGGG..', '...GG...', '........', '........'] },
  // the parts of a form with fields, in the colors that a screenshot of the game shows
  'textures/ui/edit_box_indent': { rows: ['zzz', 'zEz', 'zez', 'zZz', 'zzz'], slices: [1, 2, 1, 2] },
  'textures/ui/list_item_divider_line_light': { rows: ['y'] },
  'textures/ui/slider_background': { rows: ['p'] },
  'textures/ui/slider_progress': { rows: ['P'] },
  'textures/ui/slider_button_default': { rows: box(6, 'x', 'w', 'y', 'G'), slices: 2 },
  'textures/ui/hud_tip_text_background': { rows: ['kk', 'kk'] },
  // simple shapes of our own for the look of the game
  'textures/ui/control': { rows: ['uu', 'uu'], slices: 1 },
  'textures/ui/focus_border_white': { rows: ['wwwww', 'w...w', 'w...w', 'w...w', 'wwwww'], slices: 1 },
  'textures/ui/button_borderless_lightpressednohover': { rows: box(8, 'g', 'g', 'g', 'G'), slices: 2 },
  'textures/ui/toggle_on': { rows: SWITCH(true, 'z', 'P', 'p') },
  'textures/ui/toggle_off': { rows: SWITCH(false, 'z', 'P', 'P') },
  'textures/ui/toggle_on_hover': { rows: SWITCH(true, 'w', 'P', 'p') },
  'textures/ui/toggle_off_hover': { rows: SWITCH(false, 'w', 'P', 'P') },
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
