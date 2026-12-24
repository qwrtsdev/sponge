import type { FormSample } from './servers.ts'

/** A piece of code: words, texts in quotes, and signs. Comments are gone. */
type Token = { kind: 'word' | 'text' | 'sign'; value: string }

/** PHP and Python have comments with # and join texts in their own ways. */
interface Style {
  hash: boolean
  php: boolean
}
const styleOf = (code: string): Style => {
  const php = /<\?php|\$\w+\s*->|\buse \w+\\/.test(code)
  return { php, hash: php || /^\s*(def \w+\(|from [\w.]+ import |import \w+\s*$)|\bplayer\.send_form\(/m.test(code) }
}

function tokens(code: string, { hash }: Style): Token[] {
  const out: Token[] = []
  for (const m of code.matchAll(/(\/\/|#)[^\n]*|\/\*[^]*?\*\/|\b([fF]?)"""([^]*?)"""|\b([fF])(?:"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)')|"""([^]*?)"""|"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'|`((?:\\.|[^`\\])*)`|([\w$]+)|(\S)/g)) {
    if (m[1] === '#' && !hash) continue
    // in f"…" of Python, what stands in braces is a value
    const formed = (m[2] ? m[3] : undefined) ?? m[5] ?? m[6], text = formed?.replace(/\{[^}]*\}/g, '…') ?? m[3] ?? m[7] ?? m[8] ?? m[9] ?? m[10]
    if (text !== undefined) out.push({ kind: 'text', value: unescape(text) })
    else if (m[11]) out.push({ kind: 'word', value: m[11] })
    else if (m[12]) out.push({ kind: 'sign', value: m[12] })
  }
  return out
}
const unescape = (s: string): string => s.replace(/\\(u([0-9a-fA-F]{4})|.)/g, (_, c: string, hex?: string) => (hex ? String.fromCharCode(parseInt(hex, 16)) : ({ n: '\n', t: ' ', r: '' }[c] ?? c)))

interface Arg {
  /** Python and PHP can say which one it is: title="…". */
  name: string
  tokens: Token[]
}
/** Where the bracket that opens here closes. */
function endOf(all: Token[], at: number): number {
  for (let i = at, depth = 0; i < all.length; i++) {
    if (all[i]!.kind !== 'sign') continue
    if ('([{'.includes(all[i]!.value)) depth++
    if (')]}'.includes(all[i]!.value) && --depth === 0) return i
  }
  return all.length
}

/** The arguments of a call that begins at "(", each as its tokens. */
function argumentsAt(all: Token[], at: number): Arg[] {
  const args: Token[][] = [[]]
  let depth = 0
  for (let i = at; i < all.length; i++) {
    const { kind, value } = all[i]!
    if (kind === 'sign' && '([{'.includes(value) && depth++ === 0) continue
    if (kind === 'sign' && ')]}'.includes(value) && --depth === 0) break
    if (kind === 'sign' && value === ',' && depth === 1) args.push([])
    else args.at(-1)!.push(all[i]!)
  }
  if (!args[0]!.length && args.length === 1) return []
  return args.map((a) => (a[0]?.kind === 'word' && ['=', ':'].includes(a[1]?.value ?? '') && a.length > 2 ? { name: a[0].value, tokens: a.slice(2) } : { name: '', tokens: a }))
}

/**
 * Finds the forms in the code of a server and fills in what players would see. Knows PowerNukkitX, Nukkit, PocketMine with and
 * without the usual libraries, Cumulus for Geyser, Endstone, LeviLamina, Dragonfly and the Script API. What is only known while the
 * server runs, such as a name, stands as "…".
 */
export function readForms(code: string): FormSample[] {
  // our own code has a method for pictures that knows their folder: picture("crown")
  const helpers = new Map([...code.matchAll(/(\w+)\(String (\w+)\)\s*\{\s*return new ButtonImage\([^"]*?(?:"([^"]*)"\s*\+\s*)?\2\)/g)].map((m) => [m[1]!, m[3] ?? '']))
  const style = styleOf(code), all = tokens(code, style), known = new Map<string, string>(), forms: FormSample[] = []
  /** Buttons that were made before their form, as lists often are. */
  let early: FormSample['buttons'] = []
  /** Up to here, buttons belong to the form that was found last, because they stand in its brackets. */
  let inside = -1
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
      } else if (((arg[i - 1]?.value !== '.' && arg[i - 1]?.value !== '>') || (style.php && t.value.startsWith('$'))) && !out.endsWith('…')) out += '…'
    }
    return some ? out : undefined
  }
  /** The last text of an argument that looks like a picture: new ButtonImage(PATH, "textures/x"), image("x.png"). */
  const pictureOf = (arg: Token[] | undefined): string => {
    const folder = arg?.[1]?.value === '(' && arg[2]?.kind === 'text' ? helpers.get(arg[0]!.value) : undefined
    return folder === undefined ? pathIn(arg) : folder + arg![2]!.value
  }
  const pathIn = (arg: Token[] | undefined): string => arg?.findLast((t) => t.kind === 'text' && /^(textures\/|https?:)/.test(t.value))?.value.replace(/\.(png|tga)$/, '') ?? ''
  const button = (args: Arg[]): FormSample['buttons'][number] => ({ text: textOf((args.find((a) => a.name === 'text') ?? args.find((a) => !a.name))?.tokens) ?? (args[0]?.tokens[0]?.kind === 'text' ? '' : '…'), picture: args.slice(1).map((a) => pictureOf(a.tokens)).find(Boolean) ?? '' })
  const begin = (title: Token[] | undefined, text: Token[] | undefined): void => {
    forms.push({ title: textOf(title) ?? '', text: textOf(text) ?? '', buttons: early })
    early = []
  }
  for (let i = 0; i < all.length; i++) {
    const t = all[i]!, next = all[i + 1], before = all[i - 1]
    // lists of PHP and JSON: "title" => "…"
    const pair = t.kind === 'text' && ((next?.value === '=' && all[i + 2]?.value === '>') || (next?.value === ':' && all[i - 1]?.kind === 'sign'))
    if (pair) {
      const at = i + (next!.value === '=' ? 3 : 2), value: Token[] = []
      for (let k = at, depth = 0; k < all.length; k++) {
        const s = all[k]!
        if (s.kind === 'sign' && '([{'.includes(s.value)) depth++
        if (s.kind === 'sign' && ((depth === 0 && ',)]}'.includes(s.value)) || (')]}'.includes(s.value) && --depth < 0))) break
        value.push(s)
      }
      if (t.value === 'title' && value.length) {
        begin(value, undefined)
        // the rest of the list that the title stands in
        inside = i
        for (let depth = 0; inside < all.length && depth >= 0; inside++) if (all[inside]!.kind === 'sign') depth += '([{'.includes(all[inside]!.value) ? 1 : ')]}'.includes(all[inside]!.value) ? -1 : 0
      }
      else if (t.value === 'content' && forms.length && value[0]?.value !== '[') forms.at(-1)!.text = textOf(value) ?? ''
      else if (t.value === 'text' && ['[', '{'].includes(before?.value ?? '')) {
        ;(forms.length && i < inside ? forms.at(-1)!.buttons : early).push({ text: textOf(value) ?? '…', picture: '' })
      } else if (t.value === 'data') {
        const made = i < inside ? forms.at(-1)?.buttons.at(-1) : early.at(-1)
        if (made) made.picture = pathIn(value)
      }
      continue
    }
    if (t.kind !== 'word') continue
    // String title = "…"; const title = '…'
    if (next?.value === '=' && all[i + 2]?.kind === 'text' && /^[;,)]?$|^[a-z]/i.test(all[i + 3]?.value ?? '')) known.set(t.value, all[i + 2]!.value)
    if (next?.value !== '(') continue
    const args = argumentsAt(all, i + 1), form = forms.at(-1), named = (name: string, at: number) => (args.find((a) => a.name === name) ?? args.filter((a) => !a.name)[at])?.tokens
    const isNew = before?.value === 'new'
    if (/^(ActionForm|MenuForm|WithButtons)$/.test(t.value)) inside = endOf(all, i + 1)
    if (isNew && /^(SimpleForm|FormWindowSimple|ActionFormData|MenuForm)$/.test(t.value)) {
      // a function as the first argument is FormAPI, which gets its texts later
      begin(args[0]?.tokens.some((x) => x.value === 'function' || x.value === 'fn') ? undefined : args[0]?.tokens, args[1]?.tokens)
    } else if (t.value === 'ActionForm' && !isNew) begin(named('title', 0), named('content', 1))
    else if (t.value === 'newSimpleForm' || (t.value === 'builder' && all[i - 2]?.value === 'SimpleForm')) begin(undefined, undefined)
    else if (t.value === 'NewMenu') begin(args[1]?.tokens, undefined)
    else if (/^(MenuOption|NewButton)$/.test(t.value) || (t.value === 'Button' && all[i - 3]?.value !== 'addButton' && all[i - 2]?.value !== 'addButton')) {
      ;(form && i < inside ? form.buttons : early).push(button(args))
    } else if (!form) continue
    else if (/^(title|setTitle)$/.test(t.value)) form.title = textOf(args[0]?.tokens) ?? form.title
    else if (/^(body|setContent|content|WithBody)$/.test(t.value)) form.text = textOf(args[0]?.tokens) ?? form.text
    else if (/^(button|addButton)$/.test(t.value)) {
      // addButton(new ElementButton("Text", new ElementButtonImageData("path", "textures/x")))
      const first = args[0]?.tokens
      form.buttons.push(button(first?.[0]?.value === 'new' ? argumentsAt(first, 2) : args))
    }
  }
  return forms
}
