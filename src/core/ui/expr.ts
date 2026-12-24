/**
 * The little language in bindings and variables: "(not (#form_button_text = ''))", "($width - 4)", "('%.3s' * #title_text)".
 * Parsed once per text and kept, because the same few expressions are evaluated for every element.
 */
export type Value = string | number | boolean | undefined

export type Expr =
  | { op: 'value'; value: Value }
  | { op: 'name'; name: string }
  | { op: 'not' | 'negative'; a: Expr }
  | { op: '+' | '-' | '*' | '/' | '=' | '<' | '>' | '<=' | '>=' | 'and' | 'or'; a: Expr; b: Expr }

export class ExprError extends Error {
  readonly at: number
  constructor(message: string, at: number) {
    super(message)
    this.at = at
  }
}

const TOKEN = /\s*(?:('(?:[^'\\]|\\.)*')|(\d+(?:\.\d+)?|\.\d+)|([#$][\w.|]+)|(<=|>=|!=|==|&&|\|\||[()+\-*/=<>!])|([A-Za-z_][\w.]*))/y
const known = new Map<string, Expr | ExprError>()

export function parseExpr(text: string): Expr {
  let e = known.get(text)
  if (!e) {
    try {
      e = new Parser(text).all()
    } catch (error) {
      e = error as ExprError
    }
    if (known.size > 5_000) known.clear()
    known.set(text, e)
  }
  if (e instanceof ExprError) throw e
  return e
}

class Parser {
  private tokens: { text: string; kind: number; at: number }[] = []
  private i = 0
  private readonly text: string

  constructor(text: string) {
    this.text = text
    TOKEN.lastIndex = 0
    for (let at = 0; text.slice(at).trim(); at = TOKEN.lastIndex) {
      TOKEN.lastIndex = at
      const m = TOKEN.exec(text)
      if (!m) throw new ExprError(text.slice(at).trim()[0] === "'" ? 'The closing \' is missing' : `"${text.slice(at).trim()[0]}" does not belong here`, at)
      const kind = m.findIndex((g, n) => n > 0 && g !== undefined)
      this.tokens.push({ text: m[kind]!, kind, at: TOKEN.lastIndex - m[kind]!.length })
    }
  }

  all(): Expr {
    if (!this.tokens.length) throw new ExprError('The expression is empty', 0)
    const e = this.level(0)
    const rest = this.tokens[this.i]
    if (rest) throw new ExprError(rest.text === ')' ? 'There is one ) too many' : `An operator is missing before ${rest.text}`, rest.at)
    return e
  }

  /** From loosest to tightest. The game's own files always use brackets, so this only matters for sloppy ones. */
  private static readonly LEVELS = [['or', '||'], ['and', '&&'], ['=', '==', '!=', '<', '>', '<=', '>='], ['+', '-'], ['*', '/']]

  private level(n: number): Expr {
    const operators = Parser.LEVELS[n]
    if (!operators) return this.single()
    let a = this.level(n + 1)
    for (;;) {
      const t = this.tokens[this.i]
      if (!t || t.kind === 1 || !operators.includes(t.text)) return a
      this.i++
      const b = this.level(n + 1)
      if (t.text === '!=') a = { op: 'not', a: { op: '=', a, b } }
      else a = { op: ({ '||': 'or', '&&': 'and', '==': '=' }[t.text] ?? t.text) as '+', a, b }
    }
  }

  private single(): Expr {
    const t = this.tokens[this.i++]
    if (!t) throw new ExprError('Something is missing at the end', this.text.length)
    if (t.kind === 1) return { op: 'value', value: t.text.slice(1, -1).replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c)) }
    if (t.kind === 2) return { op: 'value', value: Number(t.text) }
    if (t.kind === 3) return { op: 'name', name: t.text }
    if (t.text === 'not' || t.text === '!') return { op: 'not', a: this.single() }
    if (t.text === '-') return { op: 'negative', a: this.single() }
    if (t.text === 'true' || t.text === 'false') return { op: 'value', value: t.text === 'true' }
    if (t.text === '(') {
      const e = this.level(0)
      const end = this.tokens[this.i]
      if (!end) throw new ExprError('A closing ) is missing', this.text.length)
      if (end.text !== ')') throw new ExprError(`An operator is missing before ${end.text}`, end.at)
      this.i++
      return e
    }
    if (t.kind === 5) return { op: 'value', value: t.text } // words without quotes count as text
    throw new ExprError(`"${t.text}" does not belong here`, t.at)
  }
}

export const truthy = (v: Value): boolean => v === true || (typeof v === 'number' && v !== 0) || (typeof v === 'string' && v !== '' && v !== 'false' && v !== '0')

const isNumber = (v: Value): boolean => typeof v === 'number' || typeof v === 'boolean'
const num = (v: Value): number => (typeof v === 'number' ? v : v === true ? 1 : typeof v === 'string' ? Number.parseFloat(v) || 0 : 0)
export const str = (v: Value): string => (v === undefined ? '' : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v))

export function evaluate(e: Expr, get: (name: string) => Value): Value {
  switch (e.op) {
    case 'value':
      return e.value
    case 'name':
      return get(e.name)
    case 'not':
      return !truthy(evaluate(e.a, get))
    case 'negative':
      return -num(evaluate(e.a, get))
    case 'and':
      return truthy(evaluate(e.a, get)) && truthy(evaluate(e.b, get))
    case 'or':
      return truthy(evaluate(e.a, get)) || truthy(evaluate(e.b, get))
  }
  const a = evaluate(e.a, get), b = evaluate(e.b, get), numbers = isNumber(a) && isNumber(b)
  switch (e.op) {
    case '=':
      return numbers ? num(a) === num(b) : str(a) === str(b)
    case '+':
      return numbers ? num(a) + num(b) : str(a) + str(b)
    case '-':
      // taking a text away from a text removes it wherever it is; the usual trick to look for a marker in a title
      return numbers || (isNumber(a) && isNumber(b)) ? num(a) - num(b) : str(b) === '' ? str(a) : str(a).split(str(b)).join('')
    case '*':
      return typeof a === 'string' && a.includes('%') ? format(a, b) : typeof b === 'string' && b.includes('%') ? format(b, a) : num(a) * num(b)
    case '/':
      return num(b) === 0 ? 0 : num(a) / num(b)
    case '<':
      return num(a) < num(b)
    case '>':
      return num(a) > num(b)
    case '<=':
      return num(a) <= num(b)
    case '>=':
      return num(a) >= num(b)
  }
}

/** '%.5s' * text keeps the first five bytes. */
function format(pattern: string, v: Value): string {
  return pattern.replace(/%(?:\.(\d+))?([sdf])/g, (_, digits: string | undefined, kind: string) => {
    if (kind === 'd') return String(Math.trunc(num(v)))
    if (kind === 'f') return num(v).toFixed(digits ? Number(digits) : 6)
    if (digits === undefined) return str(v)
    const bytes = new TextEncoder().encode(str(v)).subarray(0, Number(digits))
    return new TextDecoder().decode(bytes).replace(/\ufffd+$/, '')
  })
}

/** Names the expression uses, for the inspector and the checks. */
export function namesIn(e: Expr, into: Set<string> = new Set()): Set<string> {
  if (e.op === 'name') into.add(e.name)
  else if (e.op !== 'value') {
    namesIn(e.a, into)
    if ('b' in e) namesIn(e.b, into)
  }
  return into
}
