/**
 * The little language in bindings and variables: "(not (#form_button_text = ''))", "($width - 4)", "('%.3s' * #title_text)".
 * Parsed once per text and kept, because the same few expressions are evaluated for every element.
 */
import { tr } from '../../i18n/tr.ts'
export type Value = string | number | boolean | undefined

export type Expr =
  | { op: 'value'; value: Value }
  | { op: 'name'; name: string }
  | { op: 'not' | 'negative'; a: Expr }
  | { op: '+' | '-' | '*' | '/' | '=' | '<' | '>' | 'and' | 'or'; a: Expr; b: Expr }

export class ExprError extends Error {
  readonly at: number
  constructor(message: string, at: number) {
    super(message)
    this.at = at
  }
}

const TOKEN = /\s*(?:('[^']*'|"[^"]*")|(\d+(?:\.\d+)?|\.\d+)|([#$][\w.|:]+)|(<=|>=|!=|==|&&|\|\||[()+\-*/=<>!])|([A-Za-z_][\w.]*))/y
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
      if (!m) throw new ExprError(text.slice(at).trim()[0] === "'" ? tr('The closing \' is missing') : tr('"{0}" does not belong here', text.slice(at).trim()[0]), at)
      const kind = m.findIndex((g, n) => n > 0 && g !== undefined)
      this.tokens.push({ text: m[kind]!, kind, at: TOKEN.lastIndex - m[kind]!.length })
    }
  }

  all(): Expr {
    if (!this.tokens.length) throw new ExprError(tr('The expression is empty'), 0)
    const e = this.level(0)
    const rest = this.tokens[this.i]
    if (rest) throw new ExprError(rest.text === ')' ? tr('There is one ) too many') : tr('An operator is missing before {0}', rest.text), rest.at)
    return e
  }

  /** From loosest to tightest. In the game "and" and "or" have the same rank. */
  private static readonly LEVELS = [['or', 'and'], ['=', '<', '>'], ['+', '-'], ['*', '/']]

  private level(n: number): Expr {
    const operators = Parser.LEVELS[n]
    if (!operators) return this.single()
    let a = this.level(n + 1)
    for (;;) {
      const t = this.tokens[this.i]
      if (t && UNKNOWN[t.text]) throw new ExprError(tr('The game does not know {0}. Write {1}', t.text, UNKNOWN[t.text]), t.at)
      if (!t || t.kind === 1 || !operators.includes(t.text)) return a
      this.i++
      a = { op: t.text as '+', a, b: this.level(n + 1) }
    }
  }

  private single(): Expr {
    const t = this.tokens[this.i++]
    if (!t) throw new ExprError(tr('Something is missing at the end'), this.text.length)
    if (t.kind === 1) return { op: 'value', value: t.text.slice(1, -1) }
    // 1.5 counts as 1: only numbers that begin with the point keep their fraction
    if (t.kind === 2) return { op: 'value', value: t.text.startsWith('.') ? Number(t.text) : Number.parseInt(t.text, 10) }
    if (t.kind === 3) return { op: 'name', name: t.text }
    if (t.text === 'not') return { op: 'not', a: this.single() }
    if (t.text === '-') return { op: 'negative', a: this.single() }
    if (t.text === '+') return this.single()
    if (/^(true|yes|false|no)$/i.test(t.text)) return { op: 'value', value: /^(true|yes)$/i.test(t.text) }
    if (t.text === '(') {
      const e = this.level(0)
      const end = this.tokens[this.i]
      if (!end) throw new ExprError(tr('A closing ) is missing'), this.text.length)
      if (end.text !== ')') throw new ExprError(tr('An operator is missing before {0}', end.text), end.at)
      this.i++
      return e
    }
    if (t.kind === 5) return { op: 'value', value: t.text } // words without quotes count as text
    throw new ExprError(tr('"{0}" does not belong here', t.text), t.at)
  }
}

const UNKNOWN: Record<string, string> = { '>=': '(not (a < b))', '<=': '(not (a > b))', '!=': '(not (a = b))', '==': 'a = b', '&&': 'a and b', '||': 'a or b' }

/** Any text that is not empty counts as true, also the text "false". */
export const truthy = (v: Value): boolean => v !== undefined && v !== '' && v !== 0 && v !== false

const isNumber = (v: Value): v is number | boolean => typeof v === 'number' || typeof v === 'boolean'
export const str = (v: Value): string => (v === undefined ? '' : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v))
const encoder = new TextEncoder(), decoder = new TextDecoder()

/** Text that comes out of a calculation is read again: '042' becomes 42, and '#name' the value of that name. */
function again(text: string, get: (name: string) => Value): Value {
  if (/^#[\w.]+$/.test(text)) return get(text)
  if (/^(true|yes)$/i.test(text)) return true
  if (/^(false|no)$/i.test(text)) return false
  const n = /^\s*([+-]?\d+)(?=$|[.+\-*/<=>])/.exec(text)
  if (n) return Number(n[1])
  return /^\s*[+-]?\.\d+\s*$/.test(text) ? Number(text) : text
}

export function evaluate(e: Expr, get: (name: string) => Value): Value {
  switch (e.op) {
    case 'value':
      return e.value
    case 'name':
      return get(e.name)
    case 'not':
      return !truthy(evaluate(e.a, get))
    case 'negative':
      return -Number(evaluate(e.a, get) ?? 0) || 0
    case 'and':
      return truthy(evaluate(e.a, get)) && truthy(evaluate(e.b, get))
    case 'or':
      return truthy(evaluate(e.a, get)) || truthy(evaluate(e.b, get))
  }
  const a = evaluate(e.a, get), b = evaluate(e.b, get)
  if (e.op === '=') {
    if (a === undefined || b === undefined || typeof a === 'boolean' || typeof b === 'boolean') return truthy(a) === truthy(b)
    return typeof a === typeof b ? a === b : !truthy(a) && !truthy(b)
  }
  if (e.op === '<' || e.op === '>') {
    const [x, y] = isNumber(a) && isNumber(b) ? [Number(a), Number(b)] : typeof a === 'string' && typeof b === 'string' ? [a, b] : [Number(truthy(a)), Number(truthy(b))]
    return e.op === '<' ? x < y : x > y
  }
  if (isNumber(a) && isNumber(b)) {
    const x = Number(a), y = Number(b)
    if (e.op !== '/') return e.op === '+' ? x + y : e.op === '-' ? x - y : x * y
    if (y === 0) return x
    return Number.isInteger(x) && Number.isInteger(y) ? Math.trunc(x / y) : x / y
  }
  // from here on at least one side is text
  const text = (v: Value) => (typeof v === 'number' && !Number.isInteger(v) ? '' : str(v))
  switch (e.op) {
    case '+':
      return again(text(a) + text(b), get)
    case '-':
      if (typeof a === 'number') return a
      // takes the text away wherever it is: the usual way to look for a marker in a title
      return again(typeof b === 'string' && b !== '' ? str(a).split(b).join('') : str(a), get)
    case '*': {
      if (typeof a === 'number') return a
      const cut = /^%\.(\d+)s$/.exec(str(a))
      if (cut) return again(decoder.decode(encoder.encode(text(b)).subarray(0, Number(cut[1]))).replace(/\ufffd+$/, ''), get)
      return typeof b === 'string' ? b : ''
    }
    case '/':
      if (typeof a === 'string' && typeof b === 'string') return b ? a.split(b).length - 1 : 0
      return 0
  }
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
