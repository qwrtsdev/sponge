import { tr } from '../../i18n/tr.ts'
import { parse, stringify, type Json, type JsonObject } from '../json.ts'
import type { Pack } from '../pack/pack.ts'
import { valuesIn } from '../templates/flow.ts'
import { isObject } from '../ui/library.ts'

/**
 * Data-driven forms: the newer forms of the game (CustomForm and MessageBox of the Script API). The game draws them itself, so a pack
 * cannot change their look. What Sponge keeps in "forms/<name>.json" is only the plan for the preview and for the code.
 */
export type RowKind = 'header' | 'label' | 'spacer' | 'divider' | 'button' | 'buttons' | 'image' | 'toggle' | 'slider' | 'dropdown' | 'textField'
export interface FormButton {
  text: string
  /** What the code calls it. The game itself has no names for buttons: it runs a function, and this is the name of that. */
  name?: string
  tooltip?: string
  /** Path of a picture in the pack. */
  picture?: string
  /** "" stays open, "close" closes, everything else is the name of another form. */
  to?: string
}
export interface FormRow extends Partial<FormButton> {
  kind: RowKind
  description?: string
  /** What an input has at first: "true", a number, the place in the list, or a text. */
  value?: string
  min?: number
  max?: number
  step?: number
  items?: string[]
  /** One to three beside each other. */
  buttons?: FormButton[]
  /** Part of the width, up to 1. */
  width?: number
  /** Only there while this toggle is on, or with "!" while it is off. */
  shown?: string
  /** Cannot be used while this toggle is on, or with "!" while it is off. "always" never. */
  locked?: string
}
export interface DataForm {
  kind: 'custom' | 'message'
  title: string
  rows: FormRow[]
  /** The big close button at the bottom. */
  close: boolean
  /** Of a message: its text, two or three answers, and whether they stand side by side. */
  text: string
  answers: FormButton[]
  side: boolean
  /** Examples for what the server puts into texts, such as {coins}. */
  values: Record<string, string>
  /** Where it lies in the flow view. */
  spot?: [number, number] | undefined
}

export const FORMS = 'forms/'
export const isFormFile = (path: string): boolean => /^forms\/[^/]+\.json$/.test(path)
export const formName = (path: string): string => path.slice(FORMS.length, -5)
export const INPUTS: readonly RowKind[] = ['toggle', 'slider', 'dropdown', 'textField']
export const isInput = (r: FormRow): boolean => INPUTS.includes(r.kind)
/** Whether a kind of row can be switched off. */
export const canLock = (r: FormRow): boolean => r.kind === 'button' || isInput(r)

export const EMPTY_FORM: DataForm = { kind: 'custom', title: '', rows: [], close: true, text: '', answers: [{ text: 'Yes', to: 'close' }, { text: 'No', to: 'close' }], side: false, values: {} }

/** Lets a button open another form. {@link at} counts all buttons and pictures from the top. */
export function leadTo(f: DataForm, at: number, to: string): DataForm {
  let n = -1
  const set = <T extends Partial<FormButton>>(b: T): T => (++n === at ? { ...b, to } : b)
  if (f.kind === 'message') return { ...f, answers: f.answers.map(set) }
  return { ...f, rows: f.rows.map((r) => (r.kind === 'button' || r.kind === 'image' ? set(r) : r.kind === 'buttons' ? { ...r, buttons: r.buttons!.map(set) } : r)) }
}

/** The forms with a button to one that got another name, with the new one in them. */
export function followForm(pack: Pack, from: string, to: string): [string, string][] {
  const turn = <T extends Partial<FormButton>>(b: T): T => (b.to === from ? { ...b, to } : b)
  return formsOf(pack).flatMap(({ name, form }): [string, string][] => {
    const next = { ...form, answers: form.answers.map(turn), rows: form.rows.map((r) => ({ ...turn(r), ...(r.buttons ? { buttons: r.buttons.map(turn) } : {}) })) }
    return writeForm(next) === writeForm(form) ? [] : [[`${FORMS}${name}.json`, writeForm(next)]]
  })
}

/** Another name for an input, also in the texts and conditions that use it. */
export function renameInput(f: DataForm, row: number, name: string): DataForm {
  const was = f.rows[row]!.name!, put = (t: string | undefined): string | undefined => t?.replaceAll(`{${was}}`, `{${name}}`), on = (c: string | undefined): string | undefined => c?.replace(/^(!?)(.*)$/, (all, not: string, n: string) => (n === was ? not + name : all))
  const words = <T extends Partial<FormButton>>(b: T): T => ({ ...b, ...(b.text === undefined ? {} : { text: put(b.text)! }), ...(b.tooltip === undefined ? {} : { tooltip: put(b.tooltip)! }) })
  return { ...f, title: put(f.title)!, rows: f.rows.map((r, i) => ({ ...words(r), ...(i === row ? { name } : {}), ...(r.description === undefined ? {} : { description: put(r.description)! }), ...(r.shown ? { shown: on(r.shown)! } : {}), ...(r.locked ? { locked: on(r.locked)! } : {}), ...(r.buttons ? { buttons: r.buttons.map(words) } : {}) })) }
}

/** A new row of a kind, with a name that no other input has. Its words are for players, so they are English whatever language the editor has. */
export function newRow(kind: RowKind, form: Pick<DataForm, 'rows'>): FormRow {
  const used = new Set(form.rows.map((r) => r.name)), named = (stem: string): string => { for (let i = 1; ; i++) if (!used.has(stem + i)) return stem + i }
  switch (kind) {
    case 'header': return { kind, text: 'Header' }
    case 'label': return { kind, text: 'Some text' }
    case 'button': return { kind, text: 'Button', to: '' }
    case 'buttons': return { kind, buttons: [{ text: '1', to: '' }, { text: '2', to: '' }, { text: '3', to: '' }] }
    case 'image': return { kind, picture: '', width: 0.5 }
    case 'toggle': return { kind, name: named('toggle'), text: 'Toggle', value: 'false' }
    case 'slider': return { kind, name: named('slider'), text: 'Slider', value: '50', min: 0, max: 100, step: 1 }
    case 'dropdown': return { kind, name: named('choice'), text: 'Dropdown', value: '0', items: ['First', 'Second'] }
    case 'textField': return { kind, name: named('field'), text: 'Text field', value: '' }
    default: return { kind }
  }
}

const TEXTS = ['text', 'name', 'tooltip', 'picture', 'to', 'description', 'value', 'shown', 'locked'], NUMBERS = ['min', 'max', 'step', 'width'], WITHOUT_TEXT = ['spacer', 'divider', 'image', 'buttons']
/** A row or button with the right kinds of values. A number is taken as text where one belongs, and what makes no sense is left out. */
function cleaned(from: JsonObject): JsonObject {
  const out = { ...from }
  for (const k of TEXTS) if (typeof out[k] === 'number' || typeof out[k] === 'boolean') out[k] = String(out[k])
    else if (typeof out[k] !== 'string') delete out[k]
  for (const k of NUMBERS) if (typeof out[k] !== 'number') delete out[k]
  if (Array.isArray(out.items)) out.items = out.items.map((x) => (typeof x === 'string' ? x : x === null || typeof x === 'object' ? '' : String(x)))
  else delete out.items
  if (Array.isArray(out.buttons)) out.buttons = out.buttons.filter(isObject).map(cleaned)
  else delete out.buttons
  if (!WITHOUT_TEXT.includes(String(out.kind))) out.text ??= ''
  return out
}
/** Reads a form, whatever somebody wrote into the file by hand. */
export function readForm(text: string | undefined): DataForm {
  const v = text === undefined ? undefined : parse(text).value
  if (!isObject(v)) return structuredClone(EMPTY_FORM)
  const str = (x: Json | undefined, d = ''): string => (typeof x === 'string' ? x : d), objects = (x: Json | undefined) => (Array.isArray(x) ? x.filter(isObject) : [])
  const answers = objects(v.answers).slice(0, 3).map(cleaned) as unknown as FormButton[]
  return {
    kind: v.kind === 'message' ? 'message' : 'custom', title: str(v.title), text: str(v.text), close: v.close !== false, side: v.side === true,
    rows: objects(v.rows).filter((r) => typeof r.kind === 'string').map(cleaned) as unknown as FormRow[],
    answers: answers.length >= 2 ? answers : structuredClone(EMPTY_FORM.answers),
    ...(Array.isArray(v.spot) && v.spot.length === 2 && v.spot.every((n) => typeof n === 'number') ? { spot: v.spot as [number, number] } : {}),
    values: isObject(v.values) ? Object.fromEntries(Object.entries(v.values).map(([k, x]) => [k, String(x)])) : {},
  }
}
const spot = (f: DataForm): object => (f.spot ? { spot: f.spot } : {})
export const writeForm = (f: DataForm): string => `${stringify((f.kind === 'custom' ? { kind: f.kind, title: f.title, rows: f.rows, close: f.close, values: f.values, ...spot(f) } : { kind: f.kind, title: f.title, text: f.text, answers: f.answers, side: f.side, values: f.values, ...spot(f) }) as unknown as Json)}\n`
export const formsOf = (pack: Pack): { name: string; form: DataForm }[] => pack.paths().filter(isFormFile).map((p) => ({ name: formName(p), form: readForm(pack.text(p)) }))

/** Every text of a form that may have placeholders. */
export const textsOf = (f: DataForm): string[] => [f.title, ...(f.kind === 'message' ? [f.text, ...f.answers.flatMap((a) => [a.text, a.tooltip ?? ''])] : f.rows.flatMap((r) => [r.text ?? '', r.description ?? '', r.tooltip ?? '', ...(r.buttons ?? []).flatMap((b) => [b.text, b.tooltip ?? ''])]))]
/** Placeholders that the server fills. All others are the names of inputs and change by themselves. */
export const fromServer = (f: DataForm): string[] => { const own = new Set(f.rows.filter(isInput).map((r) => r.name)); return valuesIn(...textsOf(f)).filter((v) => !own.has(v)) }

/** What the inputs hold at the moment, by their names. */
export type State = Record<string, string>
export const startOf = (f: DataForm): State => Object.fromEntries(f.rows.filter((r) => isInput(r) && r.name).map((r) => [r.name!, r.value ?? '']))
/** A dropdown is known by the text of its entry. */
export function said(f: DataForm, state: State): Record<string, string> {
  const out: Record<string, string> = { ...f.values }
  for (const r of f.rows) if (r.name && isInput(r)) out[r.name] = r.kind === 'dropdown' ? (r.items?.[Number(state[r.name])] ?? '') : (state[r.name] ?? '')
  return out
}
export const holds = (condition: string | undefined, state: State, otherwise: boolean): boolean => (!condition ? otherwise : condition === 'always' ? true : (state[condition.replace(/^!/, '')] === 'true') !== condition.startsWith('!'))

export interface Trouble { row: number; text: string }
/** What the game would refuse, or show in another way than expected. */
export function troubleOf(f: DataForm, pack: Pick<Pack, 'texturePath'>, others: readonly string[]): Trouble[] {
  const out: Trouble[] = [], say = (row: number, text: string): void => void out.push({ row, text }), names = new Map<string, number>()
  const texts = (row: number, ...all: (string | undefined)[]): void => { for (const t of all) {
    if ((t?.length ?? 0) > 5000) say(row, tr('The game takes at most 5000 letters'))
    if (/[\uE000-\uF8FF]/.test(t ?? '')) say(row, tr('Glyphs show as empty boxes in these forms'))
  } }
  const called = (row: number, name: string): void => {
    if (!/^[a-z]\w*$/i.test(name)) say(row, tr('A name needs letters and numbers, and begins with a letter'))
    else if (names.has(name)) say(row, tr('Two rows are called "{0}"', name))
    else names.set(name, row)
  }
  const button = (row: number, b: Partial<FormButton>): void => {
    if (/§/.test(b.text ?? '')) say(row, tr('Color codes do not work on buttons and inputs'))
    if (b.picture && !pack.texturePath(b.picture)) say(row, tr('The picture must be in your pack. Those of the game do not show here'))
    if (b.to && b.to !== 'close' && !others.includes(b.to)) say(row, tr('There is no form "{0}"', b.to))
    if (b.name) called(row, b.name)
  }
  texts(-1, f.title, f.text)
  if (f.kind === 'message') return f.answers.forEach((a, i) => (texts(i, a.text, a.tooltip), button(i, a))), out
  f.rows.forEach((r, i) => {
    texts(i, r.text, r.description, r.tooltip)
    if (r.kind === 'button' || isInput(r) || r.kind === 'image') button(i, r.kind === 'image' ? { ...r, text: '' } : isInput(r) ? { ...r, name: undefined! } : r)
    for (const b of r.buttons ?? []) texts(i, b.text, b.tooltip), button(i, b)
    if (r.kind === 'buttons' && !(r.buttons!.length >= 1 && r.buttons!.length <= 3)) say(i, tr('One to three buttons fit into a row'))
    if (r.kind === 'image' && !r.picture) say(i, tr('Choose a picture'))
    if (r.kind === 'slider' && !((r.min ?? 0) < (r.max ?? 0))) say(i, tr('The end of the slider must be bigger than its start'))
    if (r.kind === 'dropdown' && !r.items?.length) say(i, tr('The list has no entries'))
    if (isInput(r)) called(i, r.name ?? '')
    if ((r.kind === 'header' || r.kind === 'label') && r.tooltip) say(i, tr('The game shows no tooltip on texts'))
  })
  f.rows.forEach((r, i) => { for (const c of [r.shown, r.locked]) if (c && c !== 'always' && f.rows[names.get(c.replace(/^!/, '')) ?? -1]?.kind !== 'toggle') say(i, tr('There is no toggle "{0}"', c.replace(/^!/, ''))) })
  return out
}
