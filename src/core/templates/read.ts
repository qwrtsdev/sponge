import type { Between, FormSample } from './servers.ts'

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

const isFunction = (arg: Token[] | undefined): boolean => arg?.some((t) => t.value === 'function' || t.value === 'fn') ?? false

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
  /** In lists: what the last "type" said. */
  let custom = false, asking = false
  /** A form with fields was found last. They are not read: calls are for it, and so is everything up to {@link skip}. */
  let other = false, skip = -1
  const leave = (end: number): void => {
    other = true
    skip = end
    early = []
  }
  /** Where the list ends that this stands in. */
  const restOf = (i: number): number => {
    let end = i
    for (let depth = 0; end < all.length && depth >= 0; end++) if (all[end]!.kind === 'sign') depth += '([{'.includes(all[end]!.value) ? 1 : ')]}'.includes(all[end]!.value) ? -1 : 0
    return end
  }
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
  /** What stands between the buttons. */
  const row = (kind: Between, args: Arg[]): FormSample['buttons'][number] => ({ text: textOf(args[0]?.tokens) ?? '', picture: '', kind })
  /** Where a button in a list belongs. */
  const listAt = (i: number): FormSample['buttons'] => (forms.length && i < inside ? forms.at(-1)!.buttons : early)
  const begin = (title: Token[] | undefined, text: Token[] | undefined): void => {
    other = false
    forms.push({ title: textOf(title) ?? '', text: textOf(text) ?? '', buttons: early })
    early = []
  }
  const answer = (form: FormSample, at: number, text: string | undefined): void => {
    if (text === undefined) return
    while (form.buttons.length <= at) form.buttons.push({ text: '', picture: '' })
    form.buttons[at]!.text = text
  }
  /** A question with two buttons. Some libraries want a function between the texts, or as the only argument. */
  const ask = (args: (Token[] | undefined)[]): void => {
    const [title, text, ...answers] = args.filter((a) => !isFunction(a))
    begin(title, text)
    forms.at(-1)!.kind = 'confirm'
    answers.slice(0, 2).forEach((a, n) => answer(forms.at(-1)!, n, textOf(a)))
  }
  for (let i = 0; i < all.length; i++) {
    if (i < skip) continue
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
      const first = ['[', '{'].includes(before?.value ?? ''), said = value[0]?.value ?? '', list = listAt(i)
      if (t.value === 'type' && /^(custom_form|modal|form)$/.test(said)) [custom, asking] = [said === 'custom_form', said === 'modal']
      else if (t.value === 'title' && value.length && custom) leave(restOf(i))
      else if (t.value === 'title' && value.length) {
        begin(value, undefined)
        inside = restOf(i)
        if (asking) forms.at(-1)!.kind = 'confirm'
        asking = false
      }
      else if (/^button[12]$/.test(t.value) && forms.at(-1)?.kind) answer(forms.at(-1)!, Number(t.value[6]) - 1, textOf(value))
      else if (t.value === 'type' && /^(button|header|label|divider)$/.test(said)) list.push({ text: '', picture: '', ...(said === 'button' ? {} : { kind: said as Between }) })
      else if (t.value === 'text' && before?.value === ',' && list.length && /^(button|header|label|divider)$/.test(all[i - 2]?.value ?? '')) list.at(-1)!.text = textOf(value) ?? '…'
      else if (t.value === 'content' && forms.length && value[0]?.value !== '[') forms.at(-1)!.text = textOf(value) ?? ''
      else if (t.value === 'text' && first) {
        list.push({ text: textOf(value) ?? '…', picture: '' })
      } else if (t.value === 'data') {
        const made = i < inside ? forms.at(-1)?.buttons.at(-1) : early.at(-1)
        if (made) made.picture = pathIn(value)
      }
      continue
    }
    if (t.kind !== 'word') continue
    // String title = "…"; const title = '…'
    if (next?.value === '=' && all[i + 2]?.kind === 'text' && /^[;,)]?$|^[a-z]/i.test(all[i + 3]?.value ?? '')) known.set(t.value, all[i + 2]!.value)
    // Go has no call for a line
    if (t.value === 'Divider' && before?.value === '.' && next?.value === '{') listAt(i).push(row('divider', []))
    if (next?.value !== '(') continue
    const args = argumentsAt(all, i + 1), form = forms.at(-1), named = (name: string, at: number) => (args.find((a) => a.name === name) ?? args.filter((a) => !a.name)[at])?.tokens
    const isNew = before?.value === 'new'
    if (/^(ActionForm|MenuForm|WithButtons|WithElements)$/.test(t.value)) inside = endOf(all, i + 1)
    // a ModalForm has two buttons in Java and PHP, but fields in Python
    if ((isNew && /^(ModalForm|FormWindowModal|MessageFormData)$/.test(t.value)) || (t.value === 'builder' && all[i - 2]?.value === 'ModalForm') || t.value === 'sendModalForm') {
      ask(args.map((a) => a.tokens))
      continue
    }
    if (t.value === 'MessageForm') {
      ask([named('title', 0), named('content', 1), named('button1', 2), named('button2', 3)])
      continue
    }
    if (t.value === 'NewModal') {
      ask([args[1]?.tokens])
      continue
    }
    if (/^(CustomForm|FormWindowCustom|ModalForm|ModalFormData|newCustomForm)$/.test(t.value) || (t.value === 'builder' && all[i - 2]?.value === 'CustomForm') || (t.value === 'New' && all[i - 2]?.value === 'form')) {
      // FormAPI takes a function, which may open further forms
      leave(isFunction(args[0]?.tokens) ? i : endOf(all, i + 1))
      continue
    }
    if (isNew && /^(SimpleForm|FormWindowSimple|ActionFormData|MenuForm)$/.test(t.value)) {
      // a function as the first argument is FormAPI, which gets its texts later
      begin(isFunction(args[0]?.tokens) ? undefined : args[0]?.tokens, args[1]?.tokens)
    } else if (t.value === 'ActionForm' && !isNew) begin(named('title', 0), named('content', 1))
    else if (t.value === 'newSimpleForm' || (t.value === 'builder' && all[i - 2]?.value === 'SimpleForm')) begin(undefined, undefined)
    else if (t.value === 'NewMenu') begin(args[1]?.tokens, undefined)
    else if (/^(MenuOption|NewButton)$/.test(t.value) || (t.value === 'Button' && all[i - 3]?.value !== 'addButton' && all[i - 2]?.value !== 'addButton')) {
      listAt(i).push(button(args))
    }
    // Header("…") in a list, as in Python and Go
    else if (/^(New)?(Header|Label|Divider)$/.test(t.value)) listAt(i).push(row(t.value.replace('New', '').toLowerCase() as Between, args))
    else if (!form || other) continue
    // form.header("…"), form.addHeader("…"), form.addElement(new ElementHeader("…"))
    else if (/^(add(Header|Label|Divider)|Element(Header|Label|Divider)|header|label|divider)$/.test(t.value)) form.buttons.push(row(t.value.replace(/^(add|Element)/, '').toLowerCase() as Between, args))
    else if (form.kind && args.length && /^((set)?button[12]|(yes|no)(Text)?)$/i.test(t.value)) answer(form, /2$|^no/.test(t.value) ? 1 : 0, textOf(args[0]!.tokens))
    else if (form.kind && t.value === 'text' && args.length === 2) args.forEach((a, n) => answer(form, n, textOf(a.tokens)))
    else if (/^(title|setTitle)$/.test(t.value)) form.title = textOf(args[0]?.tokens) ?? form.title
    else if (/^(body|setContent|content|WithBody)$/.test(t.value)) form.text = textOf(args[0]?.tokens) ?? form.text
    else if (/^(button|addButton)$/.test(t.value)) {
      // addButton(new ElementButton("Text", new ElementButtonImageData("path", "textures/x")))
      const first = args[0]?.tokens
      form.buttons.push(button(first?.[0]?.value === 'new' ? argumentsAt(first, 2) : args))
    }
  }
  return forms.map((f) => (f.kind ? { ...f, buttons: ['Yes', 'No'].map((text, n) => f.buttons[n] ?? { text, picture: '' }) } : f))
}
