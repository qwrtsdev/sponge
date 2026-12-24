import { tr } from '../core/i18n.ts'
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, indentUnit, StreamLanguage, syntaxHighlighting } from '@codemirror/language'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import { Annotation, EditorState } from '@codemirror/state'
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { useEffect, useRef, useState } from 'react'
import { nodeAt, parse, pathAt, unitOf } from '../core/json.ts'
import { kindOf } from '../core/pack/pack.ts'
import { ANCHORS, ANIMATIONS, BINDING_CONDITIONS, BINDING_TYPES, BINDINGS, EASINGS, OPERATIONS, PROPERTIES, propertyOf, TYPES } from '../core/ui/data/schema.ts'
import { suggest } from '../core/suggest.ts'
import { codeHelp } from './codeHelp.ts'
import { Fits } from './Fits.tsx'
import { viewing } from './prefs.ts'
import { useWorkspace, ws } from './workspace.ts'

/** JSON as the game writes it, with comments. The official JSON mode refuses those. */
const jsonc = StreamLanguage.define<{ block: boolean }>({
  startState: () => ({ block: false }),
  token(s, state) {
    if (state.block) {
      if (s.skipTo('*/')) {
        s.match('*/')
        state.block = false
      } else s.skipToEnd()
      return 'comment'
    }
    if (s.eatSpace()) return null
    if (s.match('//')) {
      s.skipToEnd()
      return 'comment'
    }
    if (s.match('/*')) {
      state.block = true
      return 'comment'
    }
    if (s.match(/^"(?:[^"\\]|\\.)*"?/)) {
      const text = s.current()
      if (s.match(/^\s*:/, false)) return text.startsWith('"$') ? 'variableName' : 'propertyName'
      return /^"[$#(@]/.test(text) ? 'variableName' : 'string'
    }
    if (s.match(/^-?\d+(\.\d+)?([eE][+-]?\d+)?/)) return 'number'
    if (s.match(/^(true|false|null)\b/)) return 'bool'
    s.next()
    return null
  },
  languageData: { commentTokens: { line: '//', block: { open: '/*', close: '*/' } }, closeBrackets: { brackets: ['{', '[', '"'] } },
})

const colors = HighlightStyle.define([
  { tag: tags.propertyName, color: 'light-dark(oklch(0.42 0.09 250), oklch(0.82 0.07 240))' },
  { tag: tags.variableName, color: 'light-dark(oklch(0.48 0.13 320), oklch(0.82 0.09 320))' },
  { tag: tags.string, color: 'light-dark(oklch(0.45 0.1 145), oklch(0.82 0.09 145))' },
  { tag: tags.number, color: 'light-dark(oklch(0.52 0.13 50), oklch(0.83 0.1 65))' },
  { tag: tags.bool, color: 'light-dark(oklch(0.52 0.13 50), oklch(0.83 0.1 65))' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
])
const theme = EditorView.theme({
  '&': { backgroundColor: 'var(--page)', color: 'var(--ink)' },
  '&.cm-focused': { outline: 'none' },
  '.cm-gutters': { backgroundColor: 'var(--page)', color: 'var(--muted)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--hover)' },
  '.cm-cursor': { borderLeftColor: 'var(--ink)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'var(--accent-soft) !important' },
  '.cm-tooltip, .cm-panels': { backgroundColor: 'var(--raised)', color: 'var(--ink)', border: '1px solid var(--line)' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--accent-soft)', color: 'var(--ink)' },
  '.cm-matchingBracket': { backgroundColor: 'var(--accent-soft) !important' },
  '.cm-textfield, .cm-button': { backgroundColor: 'var(--sunken)', backgroundImage: 'none', border: '1px solid var(--line)', color: 'inherit' },
})

const fromOutside = Annotation.define<boolean>()

/** Suggestions for names and values, from what the game knows and from what the pack has. */
function complete(c: CompletionContext): CompletionResult | null {
  const word = c.matchBefore(/"[^"\n]*/)
  if (!word) return null
  const doc = c.state.doc.toString(), path = pathAt(parse(doc).root, word.from + 1), isKey = !/:\s*$/.test(doc.slice(Math.max(0, word.from - 40), word.from)) && !/[[,]\s*$/.test(doc.slice(Math.max(0, word.from - 40), word.from).replace(/.*[{]/s, '')) && /[{,]\s*$/.test(doc.slice(0, word.from).replace(/\/\/[^\n]*\n\s*$/, ''))
  const list = (names: Iterable<string>, detail?: (n: string) => string | undefined) => ({ from: word.from + 1, options: [...names].map((label) => ({ label, detail: detail?.(label)?.slice(0, 70) ?? '' })), validFor: /^[^"\n]*$/ })
  const text = word.text.slice(1), key = String(path.findLast((s) => typeof s === 'string') ?? '')
  if (kindOf(ws.active!) !== 'ui') {
    const found = suggest(ws.active!, doc, word.from + 1, ws.pack!, ws.library).filter((g) => (g.kind === 'value') !== isKey).flatMap((g) => g.items)
    return found.length ? list(found.map((i) => i.label), (n) => found.find((i) => i.label === n)?.help) : null
  }
  if (text.includes('@') || key === 'grid_item_template') {
    const at = word.from + 1 + (text.lastIndexOf('@') + 1)
    return { from: at, options: [...ws.library.defs.keys()].map((label) => ({ label, detail: ws.library.defs.get(label)!.parts.at(-1)!.origin === 'pack' ? tr('your pack') : tr('the game') })), validFor: /^[\w.]*$/ }
  }
  if (isKey) return list(PROPERTIES.map((p) => p.name), (n) => tr(propertyOf.get(n)?.help ?? ''))
  if (text.startsWith('#')) return list(Object.keys(BINDINGS), (n) => tr(BINDINGS[n]!))
  if (key === 'type') return list(Object.keys(TYPES), (n) => tr(TYPES[n]!))
  if (key === 'texture') return list(ws.pack!.paths().filter((p) => kindOf(p) === 'texture').map((p) => p.replace(/\.\w+$/, '')))
  if (/^anchor_/.test(key)) return list(ANCHORS)
  if (key === 'anim_type') return list(Object.keys(ANIMATIONS), (n) => tr(ANIMATIONS[n]!))
  if (key === 'easing') return list(EASINGS)
  if (key === 'binding_type') return list(BINDING_TYPES)
  if (key === 'binding_condition') return list(BINDING_CONDITIONS)
  if (key === 'operation') return list(OPERATIONS)
  const p = propertyOf.get(key)
  return p?.editor.kind === 'choice' ? list(p.editor.of) : null
}

export default function Code({ path }: { path: string }) {
  const [at, setAt] = useState(0), { fits } = viewing.use()
  const host = useRef<HTMLDivElement>(null), view = useRef<EditorView | null>(null), { version, reveal } = useWorkspace(), isJson = ['ui', 'json', 'nineslice', 'manifest'].includes(kindOf(path, ws.pack!.has))

  useEffect(() => {
    const text = ws.pack!.text(path) ?? ''
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: text,
        extensions: [
          lineNumbers(), foldGutter(), history(), drawSelection(), indentOnInput(), bracketMatching(), closeBrackets(), highlightActiveLine(), highlightSelectionMatches(), indentUnit.of(unitOf(text)), theme,
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...foldKeymap, ...completionKeymap, indentWithTab]),
          ...(isJson
            ? [
                jsonc, syntaxHighlighting(colors), autocompletion({ override: [complete] }),
              ]
            : []),
          ...codeHelp(path, isJson),
          EditorView.updateListener.of((u) => {
            if (u.selectionSet || u.docChanged) setAt(u.state.selection.main.head)
            if (u.docChanged && !u.transactions.some((t) => t.annotation(fromOutside))) ws.apply('~Typing', new Map([[path, u.state.doc.toString()]]), true)
          }),
        ],
      }),
    })
    view.current = v
    return () => v.destroy()
  }, [path, isJson])

  // changes from the preview, undo, or another program
  useEffect(() => {
    const v = view.current, text = ws.pack?.text(path)
    if (!v || text === undefined) return
    const old = v.state.doc.toString()
    if (old === text) return
    let a = 0, b = 0
    while (a < Math.min(old.length, text.length) && old[a] === text[a]) a++
    while (b < Math.min(old.length, text.length) - a && old[old.length - 1 - b] === text[text.length - 1 - b]) b++
    v.dispatch({ changes: { from: a, to: old.length - b, insert: text.slice(a, text.length - b) }, annotations: fromOutside.of(true) })
  }, [version, path])

  useEffect(() => {
    const v = view.current
    if (!v || !reveal || reveal.file !== path) return
    const n = nodeAt(parse(v.state.doc.toString()).root, reveal.path), at = Math.min(v.state.doc.length, reveal.at ?? n?.offset ?? 0)
    v.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, at >= v.viewport.from && at <= v.viewport.to ? { y: 'nearest', yMargin: 40 } : { y: 'center' }) })
    v.focus()
  }, [reveal, path])

  return (
    <div className="code">
      <div ref={host} className="text" />
      {fits && isJson && <Fits path={path} at={at} />}
    </div>
  )
}
