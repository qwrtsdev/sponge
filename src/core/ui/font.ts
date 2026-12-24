/**
 * Our own pixel letters. Minecraft's font belongs to Mojang, so the editor brings letters of the same size that were drawn for it.
 * Every letter is eight rows of up to five pixels. A row is one digit in base 32, the leftmost pixel counts 16.
 */
const LETTERS: Record<string, string> = {
  A: 'EHHVHHH0', B: 'UHHUHHU0', C: 'EHGGGHE0', D: 'UHHHHHU0', E: 'VGGUGGV0', F: 'VGGUGGG0', G: 'EHGJHHF0', H: 'HHHVHHH0', I: 'S88888S0', J: '11111HE0', K: 'HIKOKIH0', L: 'GGGGGGV0', M: 'HRLLHHH0',
  N: 'HPLJHHH0', O: 'EHHHHHE0', P: 'UHHUGGG0', Q: 'EHHHLID0', R: 'UHHUKIH0', S: 'FGGE11U0', T: 'V4444440', U: 'HHHHHHE0', V: 'HHHHHA40', W: 'HHHLLLA0', X: 'HHA4AHH0', Y: 'HHA44440', Z: 'V1248GV0',
  a: '00E1FHF0', b: 'GGUHHHU0', c: '00EHGHE0', d: '11FHHHF0', e: '00EHVGF0', f: '68S88880', g: '00FHHF1U', h: 'GGUHHHH0', i: 'G0GGGGG0', j: '404444K8', k: 'GGIKOKI0', l: 'GGGGGG80', m: '00QLLLL0',
  n: '00UHHHH0', o: '00EHHHE0', p: '00UHHUGG', q: '00FHHF11', r: '00MOGGG0', s: '00FGE1U0', t: '88S88840', u: '00HHHHF0', v: '00HHHA40', w: '00HLLLA0', x: '00HA4AH0', y: '00HHHF1U', z: '00V248V0',
  0: 'EHJLPHE0', 1: '4C4444V0', 2: 'EH168GV0', 3: 'EH161HE0', 4: '26AIV220', 5: 'VGU11HE0', 6: '68GUHHE0', 7: 'V1124440', 8: 'EHHEHHE0', 9: 'EHHF12C0',
  '!': 'GGGGG0G0', '"': 'KK000000', '#': 'AAVAVAA0', $: '4FGE1U40', '%': 'HI2489H0', '&': '4A4DMID0', "'": 'GG000000', '(': '48GGG840', ')': 'G84448G0', '*': '0K8K0000', '+': '044V4400', ',': '000000GG', '-': '000V0000',
  '.': '000000G0', '/': '122488G0', ':': '00G000G0', ';': '00G000GG', '<': '248G8420', '=': '00V00V00', '>': 'G84248G0', '?': 'EH124040', '@': 'EHNNMGE0', '[': 'SGGGGGS0', '\\': 'G8842210', ']': 'S44444S0', '^': '4AH00000',
  _: '0000000V', '`': 'G8000000', '{': '488G8840', '|': 'GGGGGGGG', '}': 'G88488G0', '~': '0009M000', ' ': '00000000',
  '’': 'GG000000', '‘': 'GG000000', '“': 'KK000000', '”': 'KK000000', '–': '000V0000', '—': '000V0000', '·': '000G0000', '•': '00EEE000', '✔': '0112AK80', '✘': '0HA4AH00', '×': '00A4A000', '→': '042V2400', '←': '048V8400',
}

export interface Letter {
  width: number
  /** Eight rows, bit 0 is the leftmost pixel. */
  rows: number[]
}

export const FONT_HEIGHT = 8
export const LINE_HEIGHT = 10

const ready = new Map<string, Letter | null>()

/** Null: this letter is not in the font, the browser has to draw it. */
export function letter(c: string): Letter | null {
  let l = ready.get(c)
  if (l !== undefined) return l
  const text = LETTERS[c]
  if (!text) l = null
  else {
    const rows = [...text].map((d) => {
      const n = Number.parseInt(d, 32)
      return ((n >> 4) & 1) | ((n >> 2) & 2) | (n & 4) | ((n << 2) & 8) | ((n << 4) & 16)
    })
    const all = rows.reduce((a, b) => a | b, 0)
    l = { rows, width: c === ' ' ? 3 : 32 - Math.clz32(all) }
  }
  ready.set(c, l)
  return l
}
