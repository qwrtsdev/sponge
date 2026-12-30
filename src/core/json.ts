import { tr } from '../i18n/tr.ts'
import { createScanner, parseTree, type Node, type ParseError, printParseErrorCode } from 'jsonc-parser'

/**
 * JSON files are edited as text, so that comments, order and line breaks of the author survive. Every function here takes the whole
 * text and returns the new one; only the touched lines differ.
 */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
export type JsonObject = { [key: string]: Json }
export type Path = readonly (string | number)[]

export interface Problem {
  message: string
  /** A comma that has nothing before it. It only has to go. */
  extra?: true
  from: number
  to: number
}

export interface Parsed {
  text: string
  root: Node | undefined
  value: Json | undefined
  problems: Problem[]
}

/** The files that were read last. One change asks for the same few again and again. */
const known: Parsed[] = []

export function parse(text: string): Parsed {
  const at = known.findIndex((k) => k.text === text)
  if (at >= 0) {
    const [found] = at ? known.splice(at, 1) : [known[0]!]
    if (at) known.unshift(found!)
    return found!
  }
  const errors: ParseError[] = []
  // The game itself allows comments and commas at the end.
  const root = parseTree(text, errors, { allowTrailingComma: true, disallowComments: false, allowEmptyContent: true })
  const idle = errors.length ? idleCommas(text) : null
  const problems = errors.flatMap((e, i): Problem[] => {
    const from = e.offset, to = from + Math.max(1, e.length)
    // the parser reports such a comma twice, as a name and as a value that are missing
    if (idle!.has(from)) return errors[i - 1]?.offset === from ? [] : [{ message: tr('One comma too many'), extra: true, from, to }]
    return [{ message: MESSAGES[printParseErrorCode(e.error)] ?? tr('This is not valid JSON'), from, to }]
  })
  const parsed = { text, root, value: root && valueOf(root), problems }
  known.unshift(parsed)
  if (known.length > 6) known.pop()
  return parsed
}

/** Commas that stand behind another one, or behind an opening bracket. */
function idleCommas(text: string): Set<number> {
  const scan = createScanner(text, true), out = new Set<number>()
  let before = ''
  while (scan.getPosition() < text.length) {
    scan.scan()
    const now = scan.getTokenLength() === 1 ? text[scan.getTokenOffset()]! : ''
    if (now === ',' && [',', '{', '['].includes(before)) out.add(scan.getTokenOffset())
    before = now
  }
  return out
}

const MESSAGES: Record<string, string> = {
  CommaExpected: tr('A comma is missing before this'),
  ColonExpected: tr('A colon is missing here'),
  PropertyNameExpected: tr('A name in quotes is missing here'),
  ValueExpected: tr('A value is missing here'),
  CloseBraceExpected: tr('A closing } is missing'),
  CloseBracketExpected: tr('A closing ] is missing'),
  UnexpectedEndOfString: tr('The closing quote is missing'),
  UnexpectedEndOfComment: tr('The comment is not closed'),
  InvalidEscapeCharacter: tr('Unknown character after \\'),
  InvalidCharacter: tr('This character is not allowed in text'),
}

/** Written like JSON when it stands where a text belongs, as in "size": [{}, 10]. Without this, JavaScript would throw there. */
const WRITTEN = Object.freeze(Object.create(null, { [Symbol.toPrimitive]: { value(this: Json) { return JSON.stringify(this) } } }) as object)
/** An empty object without the names that JavaScript gives to all others: a key such as "__proto__" in a downloaded pack must be harmless. */
export const bare = (): JsonObject => Object.create(WRITTEN) as JsonObject
/** jsonc-parser's own version gives objects a prototype. */
function valueOf(node: Node): Json {
  if (node.type === 'array') return (node.children ?? []).map(valueOf)
  if (node.type !== 'object') return node.value as Json
  const out = bare()
  for (const p of node.children ?? []) if (p.children?.[1]) out[p.children[0]!.value as string] = valueOf(p.children[1])
  return out
}

/** The node at a path. With doubled keys the last one counts, as in the game. */
export function nodeAt(root: Node | undefined, path: Path): Node | undefined {
  let node = root
  for (const step of path) {
    if (!node) return undefined
    node = typeof step === 'number' ? (node.type === 'array' ? node.children?.[step] : undefined) : propertyOf(node, step)?.children?.[1]
  }
  return node
}

const propertyOf = (object: Node, key: string): Node | undefined => (object.type === 'object' ? object.children?.findLast((p) => p.children?.[0]?.value === key) : undefined)

/** The path of the innermost value at a place in the text. */
export function pathAt(root: Node | undefined, offset: number): Path {
  const path: (string | number)[] = []
  let node = root
  while (node) {
    const next = node.children?.findIndex((c) => offset >= c.offset && offset <= c.offset + c.length) ?? -1
    if (next < 0) return path
    const child: Node = node.children![next]!
    if (node.type === 'array') path.push(next)
    else if (child.type === 'property') path.push(child.children![0]!.value as string)
    node = child.type === 'property' ? child.children![1] : child
  }
  return path
}

// ---- writing ----

const WIDTH = 110

/** Short things on one line, long ones over several, as people write JSON UI by hand. */
export function stringify(value: Json, indent = '', unit = '  '): string {
  if (typeof value === 'number') return String(Math.round(value * 1e6) / 1e6)
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  const flat = inline(value)
  if (flat.length + indent.length <= WIDTH && !flat.includes('"controls"')) return flat
  const deeper = indent + unit
  if (Array.isArray(value)) return `[\n${value.map((v) => deeper + stringify(v, deeper, unit)).join(',\n')}\n${indent}]`
  return `{\n${Object.entries(value).map(([k, v]) => `${deeper}${JSON.stringify(k)}: ${stringify(v, deeper, unit)}`).join(',\n')}\n${indent}}`
}

function inline(value: Json): string {
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`
  if (value && typeof value === 'object') {
    const all = Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`)
    return all.length ? `{ ${all.join(', ')} }` : '{}'
  }
  return stringify(value)
}

const splice = (text: string, from: number, to: number, put: string) => text.slice(0, from) + put + text.slice(to)

function indentOf(text: string, offset: number): string {
  const start = text.lastIndexOf('\n', offset - 1) + 1
  return /^[ \t]*/.exec(text.slice(start, offset))![0]
}

/** What this file uses for one level. */
export function unitOf(text: string): string {
  return /\n([ \t]+)\S/.exec(text)?.[1]?.slice(0, 8) ?? '  '
}

/** Sets a value and creates missing objects on the way. {@link value} undefined removes it. */
export function set(text: string, path: Path, value: Json | undefined): string {
  if (value === undefined) return remove(text, path)
  const root = parse(text).root
  if (!root || !path.length) return stringify(value) + '\n'
  const node = nodeAt(root, path)
  if (node) return splice(text, node.offset, node.offset + node.length, stringify(value, indentOf(text, node.offset), unitOf(text)))
  const parent = nodeAt(root, path.slice(0, -1)), key = path[path.length - 1]!
  if (!parent) return set(text, path.slice(0, -1), typeof key === 'number' ? [value] : { [key]: value })
  if (typeof key === 'number') return insert(text, path.slice(0, -1), key, value)
  if (parent.type !== 'object') throw new Error(tr('"{0}" is not an object', path.slice(0, -1).join(' > ')))
  return insertRaw(text, parent, parent.children?.length ?? 0, (indent) => `${JSON.stringify(key)}: ${stringify(value, indent, unitOf(text))}`)
}

/** Puts an item into an array. An index past the end appends. */
export function insert(text: string, arrayPath: Path, index: number, value: Json): string {
  const array = nodeAt(parse(text).root, arrayPath)
  if (!array) return set(text, arrayPath, [value])
  if (array.type !== 'array') throw new Error(tr('"{0}" is not a list', arrayPath.join(' > ')))
  return insertRaw(text, array, index, (indent) => stringify(value, indent, unitOf(text)))
}

function insertRaw(text: string, parent: Node, index: number, write: (indent: string) => string): string {
  const items = parent.children ?? [], unit = unitOf(text)
  if (!items.length) {
    const outer = indentOf(text, parent.offset), [open, close] = parent.type === 'array' ? ['[', ']'] : ['{', '}']
    // a comment inside empty brackets stays
    const old = text.slice(parent.offset + 1, parent.offset + parent.length - 1).trim()
    return splice(text, parent.offset, parent.offset + parent.length, `${open}\n${old ? outer + unit + old + '\n' : ''}${outer + unit}${write(outer + unit)}\n${outer}${close}`)
  }
  const at = Math.max(0, Math.min(index, items.length))
  const body = text.slice(parent.offset, parent.offset + parent.length)
  const single = !body.includes('\n')
  const neighbor = items[Math.min(at, items.length - 1)]!
  const indent = single ? indentOf(text, parent.offset) : indentOf(text, neighbor.offset)
  const written = write(indent)
  if (single && (written.includes('\n') || body.length + written.length + indent.length > WIDTH)) {
    // it does not fit on the line any more: every item gets its own
    const deeper = indent + unit, all = items.map((n) => text.slice(n.offset, n.offset + n.length))
    all.splice(at, 0, write(deeper))
    const [open, close] = parent.type === 'array' ? ['[', ']'] : ['{', '}']
    return splice(text, parent.offset, parent.offset + parent.length, `${open}\n${all.map((a) => deeper + a).join(',\n')}\n${indent}${close}`)
  }
  const glue = single ? ' ' : '\n' + indent
  if (at < items.length) return splice(text, neighbor.offset, neighbor.offset, written + ',' + glue)
  const end = neighbor.offset + neighbor.length, comma = commaAfter(text, end)
  if (comma >= 0) return splice(text, comma + 1, comma + 1, glue + written)
  const lineEnd = single ? end : endOfLine(text, end)
  return text.slice(0, end) + ',' + text.slice(end, lineEnd) + glue + written + text.slice(lineEnd)
}

/** Position behind a comment that follows on the same line. */
function endOfLine(text: string, from: number): number {
  const rest = /^[ \t]*(\/\/[^\n]*|\/\*[^\n]*?\*\/)?/.exec(text.slice(from))![0]
  return from + rest.trimEnd().length
}

/** Position of the comma behind an item, or -1. Skips comments. */
function commaAfter(text: string, from: number): number {
  // step by step: one pattern for all of it would let a comment end at the "*" + "/" of a later one, with everything in between
  const skip = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\//y
  for (skip.lastIndex = from; skip.test(text); from = skip.lastIndex);
  return text[from] === ',' ? from : -1
}

export function remove(text: string, path: Path): string {
  const key = path[path.length - 1], parent = nodeAt(parse(text).root, path.slice(0, -1))
  if (key === undefined || !parent) return text
  const node = typeof key === 'number' ? (parent.type === 'array' ? parent.children?.[key] : undefined) : propertyOf(parent, key)
  if (!node) return text
  const items = parent.children!, i = items.indexOf(node), end = node.offset + node.length
  const comma = commaAfter(text, end)
  if (items.length === 1) return splice(text, parent.offset, parent.offset + parent.length, parent.type === 'array' ? '[]' : '{}')
  if (i < items.length - 1 && comma >= 0) {
    // with everything up to the next item, except comments that belong to that one
    let to = comma + 1
    const sameLine = /^[ \t]*(\/\/[^\n]*)?/.exec(text.slice(to))![0]
    to += sameLine.length
    const lineStart = text.lastIndexOf('\n', node.offset - 1) + 1
    const alone = text.slice(lineStart, node.offset).trim() === ''
    if (alone && text[to] === '\n') return splice(text, lineStart, to + 1, '')
    return splice(text, node.offset, comma + 1 + /^[ \t]*/.exec(text.slice(comma + 1))![0].length, '')
  }
  const before = items[i - 1]!
  return splice(text, before.offset + before.length, comma >= 0 ? comma + 1 : end, '')
}

/** Changes the name of a property and keeps its value and place. */
export function rename(text: string, path: Path, name: string): string {
  const parent = nodeAt(parse(text).root, path.slice(0, -1)), p = parent && propertyOf(parent, String(path[path.length - 1]))
  if (!p) return text
  const k = p.children![0]!
  return splice(text, k.offset, k.offset + k.length, JSON.stringify(name))
}

/**
 * Moves an array item to another place, also into another array. The text of the item travels along with its comments.
 * {@link index} counts in the target before the item is taken out.
 */
export function move(text: string, from: Path, toArray: Path, index: number): string {
  const root = parse(text).root, node = nodeAt(root, from)
  if (!node) return text
  const fromArray = from.slice(0, -1), fromIndex = Number(from[from.length - 1])
  if (toArray.length >= from.length && from.every((s, i) => toArray[i] === s)) throw new Error(tr('An element cannot be moved into itself'))
  const raw = text.slice(node.offset, node.offset + node.length), old = indentOf(text, node.offset)
  const same = samePath(fromArray, toArray)
  if (same && (index === fromIndex || index === fromIndex + 1)) return text
  const cleaned = remove(text, from)
  // taking the item out moves everything behind it in the same array
  const target = toArray.map((s, i) => (i === fromArray.length && typeof s === 'number' && samePath(fromArray, toArray.slice(0, i)) && s > fromIndex ? s - 1 : s))
  const at = same && index > fromIndex ? index - 1 : index
  const write = (indent: string) => raw.split('\n').map((l, i) => (i && l.startsWith(old) ? indent + l.slice(old.length) : l)).join('\n')
  const array = nodeAt(parse(cleaned).root, target)
  if (array) return insertRaw(cleaned, array, at, write)
  const holder = nodeAt(parse(cleaned).root, target.slice(0, -1))
  if (!holder) throw new Error(tr('The target does not exist'))
  return insertRaw(cleaned, holder, holder.children?.length ?? 0, (indent) => `${JSON.stringify(target[target.length - 1])}: [\n${indent + unitOf(text)}${write(indent + unitOf(text))}\n${indent}]`)
}

export const samePath = (a: Path, b: Path): boolean => a.length === b.length && a.every((s, i) => s === b[i])
