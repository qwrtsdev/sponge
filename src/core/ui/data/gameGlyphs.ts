import { tr } from '../../../i18n/tr.ts'
import { createBitmap, parseHex, type Bitmap } from '../../pixel/image.ts'
import { letter } from '../font.ts'

/**
 * Characters that the game draws as small pictures in every text: U+E000 to U+E1FF. Names and numbers come from the Bedrock Wiki.
 * The pictures belong to Mojang, who does not publish them, so the ones here are drawn for this editor.
 */
export const GAME_GLYPHS: [string, [number, string, string][]][] = [
  [tr('Items and HUD'), [
    [0xe10c, '*heart', tr('Heart')], [0xe100, '*food', tr('Food')], [0xe101, '*armor', tr('Armor')], [0xe102, '*coin', tr('Minecoin')], [0xe105, 'T', tr('Token')], [0xe107, '*star', tr('Star')], [0xe106, '*hollow', tr('Empty star')],
    [0xe109, '*sword', tr('Sword')], [0xe108, '*pickaxe', tr('Pickaxe')], [0xe10a, '*table', tr('Crafting table')], [0xe10b, '*furnace', tr('Furnace')], [0xe10d, '*camera', tr('Camera')], [0xe017, '+', tr('Crosshair')],
  ]],
  [tr('Mouse and touch'), [
    [0xe060, 'ML', tr('Left mouse button')], [0xe061, 'MR', tr('Right mouse button')], [0xe062, 'MM', tr('Middle mouse button')], [0xe084, 'J', tr('Jump')], [0xe085, 'S', tr('Sneak')], [0xe01a, 'R', tr('Run')], [0xe015, 'A', tr('Attack')], [0xe018, 'P', tr('Place')],
    [0xe080, '^', tr('Forward')], [0xe082, 'v', tr('Back')], [0xe081, '<', tr('Left')], [0xe083, '>', tr('Right')], [0xe08a, 'C', tr('Chat')], [0xe08b, 'II', tr('Pause')], [0xe089, 'E', tr('Emote')],
  ]],
  [tr('Xbox controller'), [
    [0xe000, 'A', 'A'], [0xe001, 'B', 'B'], [0xe002, 'X', 'X'], [0xe003, 'Y', 'Y'], [0xe004, 'LB', 'LB'], [0xe005, 'RB', 'RB'], [0xe006, 'LT', 'LT'], [0xe007, 'RT', 'RT'], [0xe008, '=', 'Select'], [0xe009, '≡', 'Start'],
    [0xe00a, 'LS', tr('Left stick')], [0xe00b, 'RS', tr('Right stick')], [0xe00c, '^', tr('D-pad up')], [0xe00e, 'v', tr('D-pad down')], [0xe00d, '<', tr('D-pad left')], [0xe00f, '>', tr('D-pad right')],
  ]],
  [tr('PlayStation controller'), [
    [0xe020, 'x', tr('Cross')], [0xe021, 'o', tr('Circle')], [0xe022, '#', tr('Square')], [0xe023, '^', tr('Triangle')], [0xe024, 'L1', 'L1'], [0xe025, 'R1', 'R1'], [0xe026, 'L2', 'L2'], [0xe027, 'R2', 'R2'], [0xe028, 'TP', tr('Touch pad')], [0xe029, '≡', 'Options'],
    [0xe02a, 'L3', tr('Left stick')], [0xe02b, 'R3', tr('Right stick')],
  ]],
  [tr('Switch controller'), [
    [0xe040, 'A', 'A'], [0xe041, 'B', 'B'], [0xe042, 'X', 'X'], [0xe043, 'Y', 'Y'], [0xe044, 'L', 'L'], [0xe045, 'R', 'R'], [0xe046, 'ZL', 'ZL'], [0xe047, 'ZR', 'ZR'], [0xe048, '-', tr('Minus')], [0xe049, '+', tr('Plus')],
  ]],
]

const COLORS: Record<string, string> = { k: '1e1e1f', r: 'e0342c', w: 'ffffff', b: '9a6b3c', d: '6b4526', g: 'b9bcc2', G: '6d6f75', y: 'f2c53d', o: 'b5832a', t: '58cfbd' }
const ART: Record<string, string> = {
  heart: ' kk kk |krrkrrk|krwrrrk|krrrrrk| krrrk |  krk  |   k   ',
  food: '     kkk |    kbbbk|   kbbbbk|   kbbbk |  kbbbk  | kwkkk   |kwwk     | kk      ',
  armor: 'kkk kkk|kgkkkgk|kggwggk| kgwgk | kgwgk | kgggk |  kkk  ',
  coin: '  kkkk  | kyyyyk |kyyooyyk|kyoyyyyk|kyoyyyyk|kyyooyyk| kyyyyk |  kkkk  ',
  star: '    y    |    y    |   yyy   |yyyyyyyyy| yyyyyyy |  yyyyy  |  yyyyy  | yyy yyy | y     y ',
  hollow: '    y    |   y y   |   y y   |yyyy yyyy| y     y |  y   y  |  y y y  | y y y y | yy   yy ',
  sword: '       kk|      kbk|     kbk |    kbk  |k  kbk   |kkkbk    | kkk     |kdkkk    |kk       ',
  pickaxe: '  kkkk   | kbbbkk  |  kkkbbk |    kdkbk|   kdk kb|  kdk  kb| kdk    k|kdk      |kk       ',
  table: 'kkkkkkkkk|kbbbbbbbk|kkkkkkkkk|kbdbdbdbk|kbgkbdgbk|kbdkbdgbk|kbdbbbdbk|kkkkkkkkk',
  furnace: 'kkkkkkkkk|kgGgGgGgk|kGkkkkkGk|kgkkkkkgk|kGgGgGgGk|kgkyrykgk|kGkryrkGk|kkkkkkkkk',
  camera: '  kkk    |kkgggkkkk|kggkkkggk|kgkwtkgGk|kgkttkgGk|kggkkkgGk|kkkkkkkkk',
}
/** Three rows of dots for "≡", because our letters do not have it. */
const LINES = ['kkkkk', '     ', 'kkkkk', '     ', 'kkkkk']

const UP = ['  k  ', ' kkk ', 'k k k', '  k  ', '  k  ']

function draw(sign: string): string[] {
  if (sign.startsWith('*')) return ART[sign.slice(1)]!.split('|')
  // a key: light, with the letters in it
  const parts = [...sign].map((c) => (c === '≡' ? LINES : c === '^' ? UP : c === 'v' ? [...UP].reverse() : letter(c)!.rows.slice(0, 7).map((r) => Array.from({ length: letter(c)!.width }, (_, x) => ((r >> x) & 1 ? 'k' : ' ')).join(''))))
  const tall = Math.max(...parts.map((p) => p.length)), text = Array.from({ length: 7 }, (_, y) => parts.map((p) => { const up = Math.floor((7 - tall) / 2) + Math.floor((tall - p.length) / 2); return p[y - up] ?? ' '.repeat(p[0]!.length) }).join(' '))
  const w = text[0]!.length + 4
  return [` ${'G'.repeat(w - 2)} `, ...['', ...text, ''].map((row) => `G${(row ? ` ${row} ` : ' '.repeat(w - 2)).replaceAll(' ', 'w')}G`), ` ${'G'.repeat(w - 2)} `]
}

const sheets = new Map<number, Bitmap>()
/** A sheet of the game with our drawings, 16 rows of 16 cells. Null: the game has none with this number. */
export function gameSheet(page: number): Bitmap | null {
  if (page !== 0xe0 && page !== 0xe1) return null
  let sheet = sheets.get(page)
  if (sheet) return sheet
  sheet = createBitmap(256, 256)
  for (const [code, sign] of GAME_GLYPHS.flatMap(([, all]) => all)) {
    if (code >> 8 !== page) continue
    const rows = draw(sign), X = (code & 15) * 16, Y = ((code >> 4) & 15) * 16 + Math.floor((16 - rows.length) / 2)
    rows.forEach((row, y) => [...row].forEach((c, x) => c !== ' ' && (sheet!.px[(Y + y) * 256 + X + x] = parseHex(COLORS[c]!)!)))
  }
  sheets.set(page, sheet)
  return sheet
}
