import { forceLinting, linter, lintGutter, lintKeymap, type Diagnostic } from '@codemirror/lint'
import { RangeSetBuilder, StateEffect, StateField, type Extension } from '@codemirror/state'
import { Decoration, EditorView, hoverTooltip, keymap, MatchDecorator, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view'
import { tr } from '../../core/i18n.ts'
import { nodeAt, parse, pathAt, stringify } from '../../core/json.ts'
import { ANIMATIONS, BINDINGS, propertyOf, TYPES } from '../../core/ui/data/schema.ts'
import type { Def } from '../../core/ui/library.ts'
import { ws } from '../workspace.ts'

/** Colors the lines of the element that is selected in the preview. */
export const markChosen = StateEffect.define<{ from: number; to: number } | null>()
const chosenLine = Decoration.line({ class: 'cm-chosen' })
const chosenLines = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(now, tr) {
    now = now.map(tr.changes)
    for (const e of tr.effects) if (e.is(markChosen)) {
      const lines = new RangeSetBuilder<Decoration>()
      if (e.value) for (let n = tr.state.doc.lineAt(e.value.from).number, last = tr.state.doc.lineAt(e.value.to).number; n <= last; n++) lines.add(tr.state.doc.line(n).from, tr.state.doc.line(n).from, chosenLine)
      now = lines.finish()
    }
    return now
  },
  provide: (f) => EditorView.decorations.from(f),
})

/** The text in quotes at a place, and whether it is a name in front of a colon. */
function wordAt(view: EditorView, pos: number): { from: number; to: number; text: string; isKey: boolean } | null {
  const line = view.state.doc.lineAt(pos)
  for (const m of line.text.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
    const from = line.from + m.index, to = from + m[0].length
    if (pos >= from && pos <= to) return { from, to, text: m[1]!, isKey: /^\s*:/.test(line.text.slice(m.index + m[0].length)) }
  }
  return null
}
const defOf = (file: string, text: string): Def | undefined => (text.includes('@') ? ws.library.find(text.slice(text.lastIndexOf('@') + 1), ws.library.namespaces.get(file) ?? '') : undefined)

/** Goes to what a name stands for: the element behind "@", a picture, or a file. */
function follow(view: EditorView, pos: number, file: string): boolean {
  const word = wordAt(view, pos)
  if (!word) return false
  const part = defOf(file, word.text)?.parts.at(-1), picture = word.isKey ? null : ws.pack!.texturePath(word.text)
  if (part && ws.pack!.has(part.file)) ws.show(part.file, part.path)
  else if (picture) ws.open(picture)
  else if (!word.isKey && ws.pack!.has(word.text)) ws.open(word.text)
  else return false
  return true
}

/** What something means, when the pointer rests on it. */
const explain = (file: string): Extension => hoverTooltip((view, pos) => {
  const word = wordAt(view, pos)
  if (!word) return null
  const lines: string[] = [], property = word.isKey ? propertyOf.get(word.text) : undefined, def = defOf(file, word.text), key = word.isKey ? null : pathAt(parse(view.state.doc.toString()).root, word.from + 1).findLast((s) => typeof s === 'string')
  if (property) {
    lines.push(tr(property.help))
    if (property.standard !== undefined) lines.push(tr('Without it: {0}', stringify(property.standard)))
  }
  if (key === 'type' && TYPES[word.text]) lines.push(tr(TYPES[word.text]!))
  if (key === 'anim_type' && ANIMATIONS[word.text]) lines.push(tr(ANIMATIONS[word.text]!))
  for (const [name] of word.isKey ? [] : word.text.matchAll(/#\w+/g)) if (BINDINGS[name]) lines.push(`${name}: ${tr(BINDINGS[name]!)}`)
  if (def) lines.push(def.parts.at(-1)!.origin === 'pack' ? tr('In {0}. Ctrl click to go there', def.parts.at(-1)!.file) : tr('An element of the game'))
  const picture = word.isKey ? null : ws.pack!.texturePath(word.text), art = picture ? ws.pictures.texture(word.text) : null
  if (picture) lines.push(tr('Ctrl click opens the picture'))
  if (!lines.length) return null
  return { pos: word.from, end: word.to, above: true, create: () => {
    const dom = document.createElement('div')
    dom.className = 'explain'
    if (art) {
      const c = document.createElement('canvas'), k = Math.max(1, Math.floor(96 / Math.max(art.width, art.height)))
      c.width = Math.min(192, art.width * k)
      c.height = Math.min(192, art.height * k)
      const pen = c.getContext('2d')!
      pen.imageSmoothingEnabled = false
      pen.drawImage(art.image, 0, 0, c.width, c.height)
      c.className = 'checker'
      dom.append(c)
    }
    for (const l of lines) dom.append(Object.assign(document.createElement('p'), { textContent: l }))
    return { dom }
  } }
}, { hoverTime: 350 })

/** A small field with the color in front of every [red, green, blue]. */
class Swatch extends WidgetType {
  readonly color: string
  constructor(color: string) {
    super()
    this.color = color
  }
  override eq(other: Swatch): boolean {
    return other.color === this.color
  }
  override toDOM(view: EditorView): HTMLElement {
    const field = document.createElement('input')
    field.type = 'color'
    field.className = 'swatch-in-text'
    field.value = this.color
    field.ariaLabel = tr('Color')
    field.addEventListener('change', () => {
      const at = view.posAtDOM(field), m = /^\[[^\]]*\]/.exec(view.state.doc.sliceString(at, at + 120))
      if (!m) return
      const rgb = [1, 3, 5].map((i) => Math.round((Number.parseInt(field.value.slice(i, i + 2), 16) / 255) * 1000) / 1000), rest = m[0].slice(1, -1).split(',').slice(3).map((s) => s.trim())
      view.dispatch({ changes: { from: at, to: at + m[0].length, insert: `[${[...rgb, ...rest].join(', ')}]` } })
    })
    return field
  }
  override ignoreEvent(): boolean {
    return true
  }
}
const hex = (n: string): string => Math.round(Math.max(0, Math.min(1, Number(n))) * 255).toString(16).padStart(2, '0')
const inColor = new MatchDecorator({
  regexp: /("(?:\w*color\w*|from|to)"\s*:\s*)\[\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*[\d.]+\s*)?\]/g,
  decorate: (add, from, _to, m) => {
    const at = from + m[1]!.length
    add(at, at, Decoration.widget({ widget: new Swatch(`#${hex(m[2]!)}${hex(m[3]!)}${hex(m[4]!)}`), side: -1 }))
  },
})
const swatches = ViewPlugin.fromClass(class {
  marks: DecorationSet
  constructor(view: EditorView) {
    this.marks = inColor.createDeco(view)
  }
  update(u: ViewUpdate): void {
    this.marks = inColor.updateDeco(u, this.marks)
  }
}, { decorations: (v) => v.marks })

/** Underlines mistakes, with a button for each that can be solved. F8 goes to the next one. */
const mistakes = (file: string): Extension[] => [
  lintGutter(),
  keymap.of(lintKeymap),
  linter((view): Diagnostic[] => {
    const root = parse(view.state.doc.toString()).root, size = view.state.doc.length
    return ws.findings.filter((f) => f.file === file && (f.level !== 'info' || f.fix)).map((f) => {
      const n = f.at ? null : nodeAt(root, f.path), from = Math.min(size, f.at?.from ?? n?.offset ?? 0), to = Math.min(size, f.at?.to ?? (n ? n.offset + Math.min(n.length, 60) : from))
      return {
        from, to: Math.max(from, to), severity: f.level, message: f.message + (f.hint ? `\n${f.hint}` : ''),
        ...(f.fix ? { actions: [{ name: f.fix.label, apply: (v: EditorView) => (ws.fix(f), setTimeout(() => forceLinting(v), 60), undefined) }] } : {}),
      }
    })
  }, { delay: 400 }),
]

/** Everything in the code editor that knows the game. */
export const codeHelp = (file: string, isJson: boolean): Extension[] => [
  ...mistakes(file),
  chosenLines,
  ...(isJson ? [
    explain(file), swatches,
    keymap.of([{ key: 'F12', run: (v) => follow(v, v.state.selection.main.head, file) }]),
    EditorView.domEventHandlers({ mousedown: (e, v) => {
      const pos = e.ctrlKey || e.metaKey ? v.posAtCoords({ x: e.clientX, y: e.clientY }) : null
      return pos !== null && follow(v, pos, file)
    } }),
  ] : []),
]
