/**
 * Draws the icons of the wiki into one picture, public/learn/icons.png, in the order of ICON_NAMES:  node tools/learn-icons.ts
 * Each icon is written down as colors. The dark line around it is added here, so all of them look alike.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { createBitmap } from '../src/core/pixel/image.ts'
import { encodePng } from '../src/core/pixel/png.ts'
import { ICON_NAMES } from '../src/learn/icons.ts'

const COLORS: Record<string, string> = {
  k: '1d1a16', w: 'f6f3e8', g: 'c3bfb1', G: '8b8779', D: '55524a', y: 'f7d654', Y: 'c4902a', r: 'e4524a', R: '9f2d33', b: '55a7ea', B: '2f64a6', c: '7de8e2', C: '2f9f9f',
  e: '5fcb62', E: '3f9d4a', F: '2c6f38', o: 'ef9440', O: 'b85f24', n: 'bd8a54', N: '865a33', M: '553720', p: 'b076e0', P: '7343a6', m: 'f29ac4', s: 'e9b48a',
}
const DRAWN: Record<string, string> = {
  // topics
  start: `
.....NN.......
.nnnnnnnnnn...
.nMMnMMMnMnn..
.nnnnnnnnnnnn.
.nMMMnMMnMnn..
.NNNNNNNNNN...
.....NN.......
...nnnnnnnnnn.
..nnMMMnMMnMn.
.nnnnnnnnnnnn.
...NNNNNNNNNN.
.....NN.......
.....NN.......
....eNNe......`,
  editor: `
nnnnnnnnnnnnn
nNnnNnnnNnnNn
nnnnnnnnnnnnn
MMMMMMMMMMMMM
nNgGnNNNnNrRn
nNGgNnNnNnRrN
NnnMnNNNNnnMn
nNNMNnnnNnNMN
NnnMnNNNNnnMn
nNNMNnnnNnNMN
NnnnnNNNNnnnn
NNNNNNNNNNNNN`,
  menus: `
BBBBBBBBBBBBBB
BwwwwBBBBBBrrB
BBBBBBBBBBBBBB
gggggggggggggg
geeeEgyyyYgbbb
geeeEgyyyYgbbb
gEEEEgYYYYgBBB
gggggggggggggg
grrrRgpppPgooo
grrrRgpppPgooo
gRRRRgPPPPgOOO
GGGGGGGGGGGGGG`,
  servers: `
gggggggggggg
gDDDDDDDDeDG
gDGDGDGDDDDG
gGGGGGGGGGGG
gggggggggggg
gDDDDDDDDeDG
gDGDGDGDDDDG
gGGGGGGGGGGG
gggggggggggg
gDDDDDDDDyDG
gDGDGDGDDDDG
GGGGGGGGGGGG`,
  'json-ui': `
..wwwwwwwwww..
.wwwwwwwwwwwn.
.nnwwwwwwwwnn.
...wBBwwBBw...
...wBwwwwBw...
...wBwwwwBw...
...BBwyywBB...
...wBwyywBw...
...wBwwwwBw...
...wBBwwBBw...
.wwwwwwwwwwww.
.nwwwwwwwwwwn.
..nnnnnnnnnn..`,
  packs: `
nnnnnnnnnnnnnn
nNNNNNNNNNNNNn
nNbbbbbbbbbbNn
nNbbwwbbbyybNn
nNbwwwwbbyybNn
nNbbbbbbbbbbNn
nNbbbeebbbbbNn
nNbbeeeebbebNn
nNbeeeeeeeeeNn
nNeEeeEeeeEeNn
nNNNNNNNNNNNNn
nnnnnnnnnnnnnn`,
  addons: `
.....eeee.....
....eeeeee....
...eeEEeeee...
...eEEEEeee...
..eeEEEEeeee..
..eeeEEeeeEe..
.eeeeeeeeEEEe.
.eeeeeeeeeEEe.
.eEEeeeeeeeee.
.EEEEeeeEEeeE.
.EEEEeeEEEEeE.
..EEeeeEEEEE..
...EEEEEEEE...
.....EEEE.....`,
  // lessons
  'first-menu': `
...nnnnnn.....
..nnnnnnnnn...
.....NNnnnnn..
.......NNnnn..
......nN.nnnn.
.....nN...nnn.
....nN....nnn.
...nN......nn.
..nN.......nn.
.nN........n..
nN............
N.............`,
  buttons: `
.........rr...
........rRR...
.......nnR....
......nN......
.....nN.......
....nN........
...nN.........
..gggggggg....
.ggggggggGg...
.gGggggggggg..
.ggggGggggGg..
.GGGGGGGGGGG..`,
  pictures: `
..........ww..
.........www..
........gww...
.......Ngg....
......nN......
.....nN.nnnn..
....nNnnrrnnn.
...oOnnnrrnnnn
..ooOnnnnnnnbb
.yoO.nyynnnnbb
.yy..nyynnnnnn
.....nnnneennn
......nnneenn.
.......nnnnn..`,
  install: `
nnnnnnnnn
nNNnNNNnn
nNcnNcNnn
nNcnNcNnn
nNNnNNNnn
nnnnnnnnn
nNNnNNNyn
nNNnNNNnn
nNNnNNNnn
nNNnNNNnn
nNNnNNNnn
nNNnNNNnn
NNNNNNNNN`,
  layout: `
rrrrrgrrrrrgrr
rRRRrgrRRRrgrR
rrrrrgrrrrrgrr
gggggggggggggg
rrgrrrrrgrrrrr
RrgrRRRrgrRRRr
rrgrrrrrgrrrrr
gggggggggggggg
rrrrrgrrrrrgrr
rRRRrgrRRRrgrR
rrrrrgrrrrrgrr`,
  groups: `
.....nnnn.....
....nNNNNn....
....nnnnnn....
.....yyyy.....
....nnnnnn....
...nnnnnnnn...
..nnnNNnnnnn..
.nnnNnnnnnnnn.
.nnNnnnnnnnNn.
.nnNnnnnnnnNn.
.nnnnnnnnnNNn.
..nnnnnnnNNn..
...NNNNNNNN...`,
  colors: `
......rr......
.....rrrr.....
.....rwrr.....
....rrwrrr....
....rrrrrR....
....RrrrRR....
.yy..RRRR..bb.
.yy........bb.
yyyy......bbbb
ywyy......bwbb
yywyyY..bbwbbB
yyyyyY..bbbbbB
.yyYY....bbBB.
..YY......BB..`,
  pieces: `
....eee.......
...eeeee......
...eeeee......
eeeeeeeeeee...
eeeeeeeeeee...
eeeeeeeeeeeee.
eeeeeeeeeeeeee
eeeeeeeeeeeeee
eeeeeeeeeeeee.
eeeeeEEeeee...
eeeeE..Eeee...
EEEEE..EEEE...`,
  borders: `
yyynnnnnnnnyyy
yYYNNNNNNNNYYy
yYwwwwwwwwwwYy
nNwwwwwwwwwwNn
nNwwbbbbbbwwNn
nNwwbbbbbbwwNn
nNwwbbbbbbwwNn
nNwwbbbbbbwwNn
nNwwwwwwwwwwNn
yYwwwwwwwwwwYy
yYYNNNNNNNNYYy
yyynnnnnnnnyyy`,
  animation: `
..........www.
........wwwww.
.......wwwgww.
......wwwgwww.
.....wwwgwwww.
....wwwgwwww..
...wwwgwwww...
...wwgwwww....
..wwgwwww.....
..wgwwww......
..gwww........
.G............
G.............`,
  phones: `
DDDDDDDDD
DbbbbbbbD
DbwwbbbbD
DbbbbbbbD
DbbbbeebD
DbbbeeeeD
DeeeeeeeD
DEEEEEEED
DnnnnnnnD
DnNnnnNnD
DnnnnnnnD
DDDDDDDDD
DDDDgDDDD
DDDDDDDDD`,
  flow: `
bbbbbb........
bwwwwb........
bwggwb........
bwwwwb........
bbbbbb........
..yy..........
..yy...y......
..yyyyyyy.....
..YYYYYYYeeeee
.......Y.ewwwe
.........egwge
.........ewwwe
.........eeeee`,
  values: `
.......yyyy...
.....yyyyyyyy.
.....YyyyyyyY.
.....YYYYYYYY.
.....yyyyyyyy.
.....YYYYYYYY.
.yyyyyyyyyyyy.
yyyyyyyyYYYYY.
YyyyyyyYyyyyy.
YYYYYYYYYYYYY.
yyyyyyyyyyyyy.
YYYYYYYYYYYY..`,
  forms: `
.........ww...
........www...
.......wwg....
.NNNNNwwgNNN..
.Nwwwwwgwwww..
.NwGGwgGGwww..
.NwwwDwwwwww..
.NwGGGGGGwww..
.Nwwwwwwwwww..
.NwGGGGwwwww..
.Nwwwwwwwwww..
.NNNNNNNNNNN..
.NwwwwwwwwwN..
..NNNNNNNNNN..`,
  chest: `
.nnnnnnnnnnnn.
nnnnnnnnnnnnnn
nNNNNNNNNNNNNn
nNNNNNNNNNNNNn
MMMMMMyyMMMMMM
nnnnnnyYnnnnnn
nNNNNNyYNNNNNn
nNNNNNNNNNNNNn
nNNNNNNNNNNNNn
nNNNNNNNNNNNNn
nnnnnnnnnnnnnn`,
  screen: `
..rrr....rrr..
.rrrrr..rrrrr.
rrwwrrrrrrrrrr
rrwrrrrrrrrrrr
rrrrrrrrrrrrrr
rrrrrrrrrrrrrR
.rrrrrrrrrrrR.
..rrrrrrrrrR..
...rrrrrrrR...
....rrrrrR....
.....rrrR.....
......rR......`,
  'data-forms': `
DDDDDDDDDDDDDD
DDDDDDDDDDDDDD
DeeeewwGGGGGGD
DEEEEwwDDDDDDD
DDDDDDDDDDDDDD
DyyyyyyyywwGGD
DYYYYYYYYwwDDD
DDDDDDDDDDDDDD
DbbwwGGGGGGGGD
DBBwwDDDDDDDDD
DDDDDDDDDDDDDD
DDDDDDDDDDDDDD`,
  npc: `
.wwwwwwwwwwww.
wwwwwwwwwwwwww
wwGGGGGGGGGGww
wwwwwwwwwwwwww
wwGGGGGGGwwwww
wwwwwwwwwwwwww
wwGGGGGGGGGwww
wwwwwwwwwwwwww
.wwwwwwwwwwww.
...wwww.......
...www........
...ww.........
...w..........`,
  'read-code': `
..........yyy.
.........yyyyy
........yYccyy
.......ooycccy
......ooOYyccy
.....ooO..Yyy.
....ooO.......
...ooO........
..yyO.........
.yyY..........
.yY...........
.Y............`,
  sounds: `
....DDDDDD....
..DDDDDDDDDD..
.DDDGGDDDDDDD.
.DDGDDDDDDDDD.
DDDDDmmmmDDDDD
DDDDmmmmmmDDDD
DDDDmmDDmmDDDD
DDDDmmDDmmDDDD
DDDDmmmmmmDDDD
DDDDDmmmmDDDDD
.DDDDDDDDDGDD.
.DDDDDDDGGDDD.
..DDDDDDDDDD..
....DDDDDD....`,
  languages: `
....bbeeee....
..bbbbeeeebb..
.beebbbeebbbb.
.eeeebbbbbbee.
eeeeeebbbbeeee
eeeeebbbbeeeee
beeebbbbbeeeee
bbeebbbbbbeeeb
bbeeebbbbbeebb
bbbeebbbbbbbbb
.bbbebbbbbbeB.
.bbbbbbbbbeeB.
..bbbbbbbbBB..
....BBBBBB....`,
  glyphs: `
.......nn.....
......n..n....
......n..n....
.....wwnnww...
....wwwwwwww..
...wwwwwwwwww.
...wwwPPPPwww.
...wwPPwwPPww.
...wwPPwwPPww.
...wwPPPPPPww.
...wwPPwwPPww.
...wwPPwwPPww.
...wwwwwwwwww.
...gggggggggg.`,
  code: `
GGGGGGGGGGGGGG
GDDDDDDDDDDDDG
GDeeDDDDDDDDDG
GDDeeDDDDDDDDG
GDDDeeDDDDDDDG
GDDeeDDDDDDDDG
GDeeDDwwwwDDDG
GDDDDDDDDDDDDG
GDDDDDDDDDDDDG
GGGGGGGGGGGGGG
.....GGGG.....
...GGGGGGGG...`,
  history: `
....yyyyyy....
..yyYYYYYYyy..
.yYYwwwwwwYYy.
.yYwwwwDwwwYy.
yYwwwwwDwwwwYy
yYwwwwwDwwwwYy
yYwwwwwDwwwwYy
yYwwwwwrrrrwYy
yYwwwwwwwwwwYy
yYwwwwwwwwwwYy
.yYwwwwwwwwYy.
.yYYwwwwwwYYy.
..yyYYYYYYyy..
....yyyyyy....`,
  ai: `
......rr......
......GG......
..gggggggggg..
.gggggggggggg.
.ggDDDDDDDDgG.
GgDDccDDccDDgG
GgDDccDDccDDgG
GgDDDDDDDDDDgG
.gDDDccccDDDG.
.ggDDDDDDDDgG.
.ggggggggggGG.
..GGGGGGGGGG..
....DDDDDD....`,
  script: `
......ee......
....eeeEee....
..eeEeeeeeee..
eeeeeeeeEeeeee
EEeeeEeeeeeeFF
EEEEeeeeeeFFFF
nEnEEEeeFFFNFN
nnnnEnEFNFNNNN
nNnnnnnNNNNNMN
nnnnnNnNNMNNNN
nnnNnnnNNNNNNN
..nnnnnNNMNN..
....nnnNNN....
......nN......`,
  folder: `
.YYYYY........
YyyyyyY.......
YyyyyyyYYYYYY.
YyyyyyyyyyyyyY
YYYYYYYYYYYYYY
yyyyyyyyyyyyyy
yyyyyyyyyyyyyy
yyyyyyyyyyyyyy
yyyyyyyyyyyyyy
yyyyyyyyyyyyyy
YYYYYYYYYYYYYY`,
  file: `
wwwwwww...
wwwwwwgg..
wwwwwwggg.
wwwwwwwwww
wGGGGwwwww
wwwwwwwwww
wGGGGGGGww
wwwwwwwwww
wGGGGGwwww
wwwwwwwwww
wGGGGGGGww
wwwwwwwwww`,
}

const missing = ICON_NAMES.filter((n) => !DRAWN[n]), extra = Object.keys(DRAWN).filter((n) => !(ICON_NAMES as readonly string[]).includes(n))
if (missing.length || extra.length) throw new Error(`Not drawn: ${missing.join(', ')}. Not used: ${extra.join(', ')}`)
const sheet = createBitmap(16 * ICON_NAMES.length, 16)
ICON_NAMES.forEach((name, at) => {
  const rows = DRAWN[name]!.trim().split('\n'), w = Math.max(...rows.map((r) => r.length)), dx = Math.floor((16 - w) / 2), dy = Math.floor((16 - rows.length) / 2)
  if (w > 14 || rows.length > 14) throw new Error(`${name} is ${w} x ${rows.length}, but only 14 x 14 have room for the line around them`)
  const letter = (x: number, y: number): string => { const c = rows[y - dy]?.[x - dx] ?? '.'; return c === ' ' ? '.' : c }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let c = letter(x, y)
    if (c === '.' && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([i, j]) => letter(x + i!, y + j!) !== '.')) c = 'k'
    if (c === '.') continue
    const hex = COLORS[c]
    if (!hex) throw new Error(`${name} has the unknown color ${c}`)
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
    sheet.px[y * sheet.width + at * 16 + x] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
  }
})
mkdirSync('public/learn', { recursive: true })
writeFileSync('public/learn/icons.png', encodePng(sheet))
console.log(`${ICON_NAMES.length} icons`)
