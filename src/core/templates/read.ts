import type { FormSample } from './menus.ts'

/** A piece of code: words, texts in quotes, and signs. Comments are gone. */
type Token = { kind: 'word' | 'text' | 'sign'; value: string }

function tokens(code: string): Token[] {
  const out: Token[] = []
  for (const m of code.matchAll(/\/\/[^\n]*|\/\*[^]*?\*\/|"""([^]*?)"""|"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'|`((?:\\.|[^`\\])*)`|([\w$]+)|(\S)/g)) {
    const text = m[1] ?? m[2] ?? m[3] ?? m[4]
    if (text !== undefined) out.push({ kind: 'text', value: unescape(text) })
    else if (m[5]) out.push({ kind: 'word', value: m[5] })
    else if (m[6]) out.push({ kind: 'sign', value: m[6] })
  }
  return out
}
const unescape = (s: string): string => s.replace(/\\(u([0-9a-fA-F]{4})|.)/g, (_, c: string, hex?: string) => (hex ? String.fromCharCode(parseInt(hex, 16)) : ({ n: '\n', t: ' ', r: '' }[c] ?? c)))

/** The arguments of a call that begins at "(", each as its tokens, and where it ends. */
function argumentsAt(all: Token[], at: number): { args: Token[][]; end: number } {
  const args: Token[][] = [[]]
  let depth = 0, i = at
  for (; i < all.length; i++) {
    const { kind, value } = all[i]!
    if (kind === 'sign' && '([{'.includes(value) && depth++ === 0) continue
    if (kind === 'sign' && ')]}'.includes(value) && --depth === 0) break
    if (kind === 'sign' && value === ',' && depth === 1) args.push([])
    else args.at(-1)!.push(all[i]!)
  }
  return { args: args[0]!.length || args.length > 1 ? args : [], end: i }
}

/**
 * Finds the forms in the code of a server and fills in what players would see. Knows PowerNukkitX (and Nukkit), PocketMine and the
 * Script API. What is only known while the server runs, such as a name, stands as "…".
 */
export function readForms(code: string): FormSample[] {
  // our own code has a method for pictures that knows their folder: picture("crown")
  const helpers = new Map([...code.matchAll(/(\w+)\(String (\w+)\)\s*\{\s*return new ButtonImage\([^"]*?(?:"([^"]*)"\s*\+\s*)?\2\)/g)].map((m) => [m[1]!, m[3] ?? '']))
  const all = tokens(code), known = new Map<string, string>(), forms: (FormSample & { of: string })[] = []
  /** Texts that are added to each other. Undefined if there is no text in it at all. */
  const textOf = (arg: Token[] | undefined): string | undefined => {
    if (!arg?.length) return undefined
    let out = '', some = false, depth = 0
    for (const [i, t] of arg.entries()) {
      if (t.kind === 'sign') {
        if ('([{'.includes(t.value)) depth++
        if (')]}'.includes(t.value)) depth--
      } else if (depth) continue
      else if (t.kind === 'text') {
        out += t.value.replace(/\$\{[^}]*\}|\{\$[^}]*\}/g, '…')
        some = true
      } else if (known.has(t.value)) {
        out += known.get(t.value)!
        some = true
      } else if (arg[i - 1]?.value !== '.' && !out.endsWith('…')) out += '…'
    }
    return some ? out : undefined
  }
  /** The last text of an argument that looks like a picture: new ButtonImage(PATH, "textures/x"), image("x.png"). */
  const pictureOf = (arg: Token[] | undefined): string => {
    const folder = arg?.[1]?.value === '(' && arg[2]?.kind === 'text' ? helpers.get(arg[0]!.value) : undefined
    return folder === undefined ? pathIn(arg) : folder + arg![2]!.value
  }
  const pathIn = (arg: Token[] | undefined): string => arg?.findLast((t) => t.kind === 'text' && /^(textures\/|https?:)/.test(t.value))?.value.replace(/\.(png|tga)$/, '') ?? ''
  for (let i = 0; i < all.length; i++) {
    const t = all[i]!, next = all[i + 1]
    if (t.kind !== 'word') continue
    // String title = "…"; const title = '…'
    if (next?.value === '=' && all[i + 2]?.kind === 'text' && /^[;,)]?$|^[a-z]/i.test(all[i + 3]?.value ?? '')) known.set(t.value, all[i + 2]!.value)
    if (next?.value !== '(') continue
    const { args } = argumentsAt(all, i + 1), form = forms.at(-1)
    if (/^(SimpleForm|FormWindowSimple|ActionFormData)$/.test(t.value) && all[i - 1]?.value === 'new') forms.push({ of: t.value, title: textOf(args[0]) ?? '', text: textOf(args[1]) ?? '', buttons: [] })
    else if (!form) continue
    else if (/^(title|setTitle)$/.test(t.value)) form.title = textOf(args[0]) ?? form.title
    else if (/^(body|setContent|content)$/.test(t.value)) form.text = textOf(args[0]) ?? form.text
    else if (/^(button|addButton)$/.test(t.value)) {
      // addButton(new ElementButton("Text", new ElementButtonImageData("path", "textures/x")))
      const inner = args[0]?.[0]?.value === 'new' ? argumentsAt(args[0], 2).args : args
      form.buttons.push({ text: textOf(inner[0]) ?? '…', picture: inner.slice(1).map(pictureOf).find(Boolean) ?? '' })
    }
  }
  return forms.map(({ title, text, buttons }) => ({ title, text, buttons }))
}
