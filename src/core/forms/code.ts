import { formCode, js, q, serverCode, type Engine, type Input } from '../templates/servers.ts'
import { holds, isInput, said, startOf, type DataForm, type FormButton, type FormRow } from './form.ts'

type Named = { name: string; form: DataForm }
/** "main menu" becomes "MainMenu". Something that is no word at all becomes "Form". */
const pascal = (s: string): string => { const t = s.replace(/[^a-z0-9]+/gi, ' ').trim().split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(''); return /^[a-z]/i.test(t) ? t : `Form${t}` }
const PLACE = /\{([a-z]\w*)\}/gi

/** All forms that can be reached from the first one, which comes first. */
export function reachedForms(all: readonly Named[], start: Named): Named[] {
  const out = [start]
  for (const f of out) for (const b of buttonsOf(f.form)) { const to = all.find((x) => x.name === b.to); if (to && !out.some((x) => x.name === to.name)) out.push(to) }
  return out
}
export const buttonsOf = (f: DataForm): Partial<FormButton>[] => (f.kind === 'message' ? f.answers : f.rows.flatMap((r): Partial<FormButton>[] => (r.kind === 'button' || r.kind === 'image' ? [r] : r.kind === 'buttons' ? r.buttons! : [])))

/** What a language needs so that one description of a form becomes code. */
interface Words {
  text: (s: string) => string
  /** A text with values in it, from pieces that are texts already or the names of values. */
  join: (parts: { text?: string; name?: string }[]) => string
}
/** Names that the code has for something else. */
const TAKEN = /^(player|form|next|box|reason|selection|p|value)$/, own = (n: string): string => (TAKEN.test(n) ? `${n}Name` : n)
const partsOf = (s: string): { text?: string; name?: string }[] => {
  const out: { text?: string; name?: string }[] = []
  let at = 0
  for (const m of s.matchAll(PLACE)) {
    if (m.index > at) out.push({ text: s.slice(at, m.index) })
    out.push({ name: own(m[1]!) })
    at = m.index + m[0].length
  }
  if (at < s.length || !out.length) out.push({ text: s.slice(at) })
  return out
}

// ---- Script API ----

const JS: Words = { text: js, join: (parts) => `\`${parts.map((p) => (p.name ? `\${${p.name}}` : p.text!.replace(/[`\\]|\$\{/g, '\\$&').replaceAll('\n', '\\n'))).join('')}\`` }

/** The functions of buttons that have a name, by that name. The same name in two forms is the same function. */
type Pressed = Map<string, string[]>
const wordsOf = (b: Partial<FormButton>): string => (b.text ?? '').replace(/§./g, '') || 'a picture'
function onPress(b: Partial<FormButton>, values: string[], pressed: Pressed): string {
  const id = `on${pascal(b.name!)}`, more = values.length ? `, { ${values.map((n) => `${n}: ${n}.getData()`).join(', ')} }` : ''
  if (!pressed.has(id) || (more && !pressed.get(id)![2]!.includes('values'))) pressed.set(id, ['', `/** ${wordsOf(b)} was pressed.${more ? ' "values" has what the player entered.' : ''} */`, `function ${id}(player${more ? ', values' : ''}) {`, `  player.sendMessage(${js(`You pressed ${wordsOf(b)}`)})`, '}'])
  return `${id}(player${more})`
}
function script(all: readonly Named[], packId: string): string {
  const used = new Set<string>(), pressed: Pressed = new Map(), body = all.flatMap(({ name, form }) => ['', ...(form.kind === 'message' ? question(name, form, all, packId, used, pressed) : custom(name, form, all, packId, used, pressed))])
  return [`// Script API: @minecraft/server-ui 2.4.0 or newer, game 26.70`, `import { ${[...used].sort().join(', ')} } from '@minecraft/server-ui'`, ...body, ...[...pressed.values()].flat(), ''].join('\n')
}
const valueOf = (form: DataForm, n: string): string => form.values[n] ?? form.values[n.replace(/Name$/, '')] ?? ''
const server = (form: DataForm, names: string[], comment: string): string[] => names.map((n) => `  const ${n} = ${js(valueOf(form, n))} ${comment}`)

function custom(name: string, form: DataForm, all: readonly Named[], packId: string, used: Set<string>, pressed: Pressed): string[] {
  used.add('CustomForm')
  const head: string[] = [], wires: string[] = [], inputs = new Map(form.rows.filter(isInput).map((r) => [r.name!, r])), asked = new Set<string>(), flags = new Set<string>()
  const observable = (type: string): string => (used.add(`Observable${type}`), `Observable${type}`)
  let texts = 0
  /** A text for a row: written as it is, or something that changes while the form is open. */
  const text = (s: string | undefined): string => {
    const parts = partsOf(s ?? ''), live = [...new Set(parts.flatMap((p) => (p.name && inputs.has(p.name) ? [p.name] : [])))]
    for (const p of parts) if (p.name && !inputs.has(p.name)) asked.add(p.name)
    if (parts.every((p) => !p.name)) return js(s ?? '')
    const now = JS.join(parts.map((p) => { const r = p.name ? inputs.get(p.name) : undefined; return r ? { name: r.kind === 'dropdown' ? `[${(r.items ?? []).map(js).join(', ')}][${p.name}.getData()]` : `${p.name}.getData()` } : p }))
    if (!live.length) return now
    let id = `live${++texts}`
      while (inputs.has(id)) id += '_'
    wires.push(`  const ${id}Now = () => ${now}`, `  const ${id} = new ${observable('String')}(${id}Now())`, ...live.map((n) => `  ${n}.subscribe(() => ${id}.setData(${id}Now()))`))
    return id
  }
  const flag = (c: string): string => {
    if (!c.startsWith('!')) return c
    const of = c.slice(1), id = `${of}Off`
    if (!flags.has(id)) flags.add(id), wires.push(`  const ${id} = new ${observable('Boolean')}(!${of}.getData())`, `  ${of}.subscribe((on) => ${id}.setData(!on))`)
    return id
  }
  const picture = (b: Partial<FormButton>): string | null => (b.picture ? `imageDetails: { imageSrc: ${js(withEnd(b.picture))}, imagePackId: ${js(packId)} }` : null)
  const options = (r: Partial<FormRow>, more: (string | null)[] = []): string => {
    const o = [...more, r.description ? `description: ${text(r.description)}` : null, r.tooltip && r.kind !== 'header' && r.kind !== 'label' ? `tooltip: ${text(r.tooltip)}` : null, r.shown ? `visible: ${flag(r.shown)}` : null, r.locked ? `disabled: ${r.locked === 'always' ? 'true' : flag(r.locked)}` : null].filter(Boolean)
    return o.length ? `, { ${o.join(', ')} }` : ''
  }
  let opens = false
  const press = (b: Partial<FormButton>): string => {
    const to = all.find((x) => x.name === b.to)
    const call = b.name ? onPress(b, [...inputs.keys()], pressed) : ''
    if (to) return (opens = true), `() => { ${call && `${call}; `}next = open${pascal(to.name)}; form.close() }`
    return b.to === 'close' ? (call ? `() => { ${call}; form.close() }` : '() => form.close()') : `() => ${call || `player.sendMessage(${js(`You pressed ${wordsOf(b)}`)})`}`
  }
  for (const r of inputs.values()) {
    const kind = r.kind === 'toggle' ? 'Boolean' : r.kind === 'textField' ? 'String' : 'Number', v = r.kind === 'toggle' ? String(r.value === 'true') : r.kind === 'textField' ? js(r.value ?? '') : String(Number(r.value) || 0)
    head.push(`  const ${r.name} = new ${observable(kind)}(${v}, { clientWritable: true })`)
  }
  const title = text(form.title), rows = form.rows.map((r) => {
    switch (r.kind) {
      case 'spacer':
      case 'divider': return `.${r.kind}(${options(r).slice(2)})`
      case 'button': return `.button(${text(r.text)}, ${press(r)}${options(r, [picture(r)])})`
      case 'buttons': return `.multiButtonRow([\n${r.buttons!.map((b) => { const o = [picture(b), b.tooltip ? `tooltip: ${text(b.tooltip)}` : null].filter(Boolean); return `      { label: ${text(b.text)}, onClick: ${press(b)}${o.length ? `, options: { ${o.join(', ')} }` : ''} },` }).join('\n')}\n    ]${options({ shown: r.shown! })})`
      case 'image': return `.image(${js(withEnd(r.picture ?? ''))}, ${js(packId)}${options({ ...r, description: undefined! }, [`width: ${r.width ?? 1}`, r.to ? `onClick: ${press(r)}` : null])})`
      case 'slider': return `.slider(${text(r.text)}, ${r.name}, ${r.min ?? 0}, ${r.max ?? 100}${options(r, [(r.step ?? 1) !== 1 ? `step: ${r.step}` : null])})`
      case 'dropdown': return `.dropdown(${text(r.text)}, ${r.name}, [${(r.items ?? []).map((t, i) => `{ label: ${js(t)}, value: ${i} }`).join(', ')}]${options(r)})`
      case 'toggle':
      case 'textField': return `.${r.kind}(${text(r.text)}, ${r.name}${options(r)})`
      default: return `.${r.kind}(${text(r.text)}${options(r)})`
    }
  })
  return [
    `export async function open${pascal(name)}(player) {`,
    ...server(form, [...asked], '// your value'),
    ...(head.length ? ['  // what the player can change. It counts at once, there is no send button', ...head] : []), ...wires,
    ...(opens ? ['  let next'] : []),
    `  const form = new CustomForm(player, ${title})`, ...rows.map((r) => `    ${r}`), ...(form.close ? ['    .closeButton()'] : []),
    '  // ends when the player closes the form: "ClientClosed", or "UserBusy" if something else was open',
    `  ${head.length ? 'const reason = ' : ''}await form.show()`,
    ...(head.length ? [`  if (reason !== 'UserBusy') console.log(${[...inputs.keys()].map((n) => `${n}.getData()`).join(', ')})`] : []),
    ...(opens ? ['  next?.(player)'] : []),
    '}',
  ]
}

function question(name: string, form: DataForm, all: readonly Named[], packId: string, used: Set<string>, pressed: Pressed): string[] {
  used.add('MessageBox')
  const asked = new Set<string>(), text = (s: string | undefined): string => { const parts = partsOf(s ?? ''); for (const p of parts) if (p.name) asked.add(p.name); return parts.some((p) => p.name) ? JS.join(parts) : js(s ?? '') }
  const lines = [`.body(${text(form.text)})`, ...form.answers.map((a, i) => {
    const o = [a.picture ? `imageDetails: { imageSrc: ${js(withEnd(a.picture))}, imagePackId: ${js(packId)} }` : null, a.tooltip ? `tooltip: ${text(a.tooltip)}` : null].filter(Boolean)
    // the third one only exists in the long way of writing
    return i === 2 || o.length ? `.button${i + 1}WithOptions(${text(a.text)}${o.length ? `, { ${o.join(', ')} }` : ''})` : `.button${i + 1}(${text(a.text)})`
  })], title = text(form.title)
  return [
    `export async function open${pascal(name)}(player) {`,
    ...server(form, [...asked], '// your value'),
    `  const { selection } = await new MessageBox(player, ${title}${form.side ? ', { showHorizontalButtons: true }' : ''})`, ...lines.map((l) => `    ${l}`), '    .show()',
    '  // counts from 1. Nothing is selected when the player leaves it',
    ...form.answers.map((a, i) => { const to = all.find((x) => x.name === a.to); const does = [a.name ? onPress(a, [], pressed) : '', to ? `await open${pascal(to.name)}(player)` : ''].filter(Boolean); return `  if (selection === ${i + 1}) ${does.length > 1 ? `{ ${does.join('; ')} }` : (does[0] ?? `player.sendMessage(${js(`You chose ${a.text.replace(/§./g, '')}`)})`)}` }),
    '}',
  ]
}
/** These forms want the ending of a picture, which other menus leave out. */
const withEnd = (path: string): string => (!path || /\.\w+$/.test(path) ? path : `${path}.png`)

// ---- Nukkit-MOT and PowerNukkitX ----

const JAVA: Words = { text: q, join: (parts) => parts.map((p) => p.name ?? q(p.text!)).join(' + ') }

function java(all: readonly Named[], mot: boolean, packId: string): string {
  const base = mot ? 'cn.nukkit' : 'org.powernukkitx', used = new Set([`${base}.Player`]), pressed = new Map<string, string[]>(), use = (c: string): string => (used.add(`${base}.ddui.${c}`), c.split('.').pop()!)
  const body = all.flatMap(({ name, form }) => {
    const inputs = new Map(form.rows.filter(isInput).map((r) => [r.name!, r])), asked = new Set<string>(), head: string[] = [], wires: string[] = [], flags = new Set<string>()
    let texts = 0
    const type = (r: FormRow): string => (r.kind === 'toggle' ? 'Boolean' : r.kind === 'textField' ? 'String' : 'Long')
    const text = (s: string | undefined, whole = false): string => {
      const parts = partsOf(s ?? ''), live = [...new Set(parts.flatMap((p) => (p.name && inputs.has(p.name) ? [p.name] : [])))]
      for (const p of parts) if (p.name && !inputs.has(p.name)) asked.add(p.name)
      if (parts.every((p) => !p.name)) return q(s ?? '')
      const now = JAVA.join([...(parts[0]!.name ? [{ text: '' }] : []), ...parts.map((p) => { const r = p.name ? inputs.get(p.name) : undefined; return r ? { name: r.kind === 'dropdown' ? `List.of(${(r.items ?? []).map(q).join(', ')}).get(${p.name}.getValue().intValue())` : `${p.name}.getValue()` } : p })])
      if (now.includes('List.of(')) used.add('java.util.List')
      // only titles, headers, labels and buttons take something that changes
      if (!live.length || !whole) return now
      let id = `live${++texts}`
      while (inputs.has(id)) id += '_'
      wires.push(`        ${use('Observable')}<String> ${id} = new Observable<>(${now});`, ...live.map((n) => `        ${n}.subscribe(value -> { ${id}.setValue(${now}); return null; });`))
      return id
    }
    const flag = (c: string): string => {
      if (!c.startsWith('!')) return c
      const of = c.slice(1), id = `${of}Off`
      if (!flags.has(id)) flags.add(id), wires.push(`        ${use('Observable')}<Boolean> ${id} = new Observable<>(!${of}.getValue());`, `        ${of}.subscribe(value -> { ${id}.setValue(!${of}.getValue()); return null; });`)
      return id
    }
    const options = (kind: string, r: Partial<FormRow>): string => {
      const o = [r.description ? `.description(${text(r.description)})` : '', r.tooltip && kind === 'ButtonOptions' ? `.tooltip(${text(r.tooltip)})` : '', r.shown ? `.visible(${flag(r.shown)})` : '', r.locked ? `.disabled(${r.locked === 'always' ? 'true' : flag(r.locked)})` : ''].join('')
      return o ? `, ${use(`element.options.${kind}`)}.builder()${o}.build()` : ''
    }
    const press = (b: Partial<FormButton>): string => {
      const to = all.find((x) => x.name === b.to)
      const call = b.name ? onButton(b) : ''
      return to ? `p -> { ${call && `${call}; `}form.close(p); open${pascal(to.name)}(p); }` : b.to === 'close' ? (call ? `p -> { ${call}; form.close(p); }` : 'p -> form.close(p)') : `p -> ${call || `p.sendMessage(${q(`You pressed ${wordsOf(b)}`)})`}`
    }
    /** A method for a button with a name. It also gets what the player entered. */
    const onButton = (b: Partial<FormButton>): string => {
      const id = `on${pascal(b.name!)}`, head = `${id}(${['Player player', ...[...inputs.values()].map((r) => `${type(r)} ${r.name}`)].join(', ')})`
      pressed.set(`${id} ${[...inputs.values()].map(type).join()}`, ['', `    /** ${wordsOf(b)} was pressed. */`, `    static void ${head} {`, `        player.sendMessage(${q(`You pressed ${wordsOf(b)}`)});`, '    }'])
      return `${id}(${['p', ...[...inputs.keys()].map((n) => `${n}.getValue()`)].join(', ')})`
    }
    if (form.kind === 'message') {
      if (!mot) return ['', `    /** PowerNukkitX has no MessageBox yet, so this is a form with two buttons. */`, ...java2(name, { ...form, kind: 'custom', close: false, rows: [{ kind: 'label', text: form.text }, ...form.answers.map((a): FormRow => ({ kind: 'button', ...a, to: a.to || 'close' }))] })]
      const answers = form.answers.slice(0, 2).map((a, i) => { const to = all.find((x) => x.name === a.to); return `                .button${i + 1}(${text(a.text)}${a.tooltip ? `, ${text(a.tooltip)}` : ''}, p -> ${a.name && to ? `{ ${onButton(a)}; open${pascal(to.name)}(p); }` : a.name ? onButton(a) : to ? `open${pascal(to.name)}(p)` : `p.sendMessage(${q(`You chose ${a.text.replace(/§./g, '')}`)})`})` })
      const title = text(form.title), message = text(form.text)
      return ['', ...(form.answers.length > 2 ? ['    // Nukkit-MOT takes two buttons here, so the third one is left out'] : []), `    public static void open${pascal(name)}(Player player) {`, ...javaValues(form, asked), `        ${use('MessageBox')} box = new MessageBox(${title})`, `                .body(${message})`, ...answers.map((x, i) => (i === answers.length - 1 ? `${x};` : x)), '        box.show(player);', '    }']
    }
    return ['', ...java2(name, form)]

    function java2(id: string, f: DataForm): string[] {
      const inputsHere = f.rows.filter(isInput)
      for (const r of inputsHere) {
        const v = r.kind === 'toggle' ? String(r.value === 'true') : r.kind === 'textField' ? q(r.value ?? '') : `${Math.round(Number(r.value) || 0)}L`
        if (mot) use('ObservableOptions')
        head.push(`        ${use('Observable')}<${type(r)}> ${r.name} = new Observable<>(${v}${mot ? ', ObservableOptions.builder().clientWritable(true).build()' : ''});`)
      }
      const title = text(f.title, true), rows = f.rows.flatMap((r) => {
        switch (r.kind) {
          case 'header': return [`form.header(${text(r.text, true)}${options('HeaderOptions', r)});`]
          case 'label': return [`form.label(${text(r.text, true)}${options('LabelOptions', r)});`]
          case 'spacer': return ['form.spacer();']
          case 'divider': return [mot ? 'form.divider();' : 'form.spacer(); // PowerNukkitX has no divider yet']
          case 'button': return [`form.button(${text(r.text, true)}, ${press(r)}${options('ButtonOptions', r)});`]
          // one below the other, because there is no call for a row
          case 'buttons': return r.buttons!.map((b) => `form.button(${text(b.text, true)}, ${press(b)});`)
          case 'image': return [`// there is no call for the picture ${withEnd(r.picture ?? '')} yet`]
          case 'toggle': return [`form.toggle(${text(r.text)}, ${r.name}${options('ToggleOptions', r)});`]
          case 'slider': return [`form.slider(${text(r.text)}, ${Math.round(r.min ?? 0)}, ${Math.round(r.max ?? 100)}, ${r.name}${options('SliderElementOptions', r)});`]
          case 'textField': return [`form.textField(${text(r.text)}, ${r.name}${options('TextFieldOptions', r)});`]
          case 'dropdown': used.add('java.util.List'); use('element.DropdownElement'); return [`form.dropdown(${text(r.text)}, List.of(${(r.items ?? []).map((t, i) => `DropdownElement.Item.builder().label(${q(t)})${mot ? `.value(${i}L)` : ''}.build()`).join(', ')}), ${r.name}${options('DropdownOptions', r)});`]
        }
      })
      return [`    public static void open${pascal(id)}(Player player) {`, ...javaValues(f, asked), ...head, ...wires, `        ${use('CustomForm')} form = new CustomForm(${title});`, ...rows.map((r) => `        ${r}`), ...(f.close ? ['        form.closeButton();'] : []), '        form.show(player);', '    }']
    }
  })
  void packId
  return [
    mot ? '// Nukkit-MOT from 23 December 2026 on, for game 26.70' : '// PowerNukkitX 3.0.8: its new forms do not open on game 26.70 yet. See github.com/PowerNukkitX/PowerNukkitX/pull/3450',
    ...[...used].sort().map((c) => `import ${c};`), '', 'public final class Forms {', ...body.slice(1), ...[...pressed.values()].flat(), '}', '',
  ].join('\n')
}
const javaValues = (form: DataForm, asked: Set<string>): string[] => [...asked].map((n) => `        String ${n} = ${q(valueOf(form, n))}; // your value`)

// ---- everybody else ----

const OTHERS: Partial<Record<Engine, string>> = { php: 'PocketMine', python: 'Endstone', lse: 'LeviLamina with LegacyScriptEngine', go: 'Dragonfly', geyser: 'Geyser' }
/** The same as a classic form, for servers that cannot send the new ones. */
function classic(form: DataForm, engine: Engine): string {
  const state = startOf(form), known = said(form, state), put = (s: string | undefined): string => (s ?? '').replace(PLACE, (all, n: string) => known[n] ?? all), note = engine === 'python' ? '#' : '//'
  const rows = form.rows.filter((r) => holds(r.shown, state, true)), inputs = rows.some(isInput)
  const say = [`${note} ${OTHERS[engine]} has no call for the new forms yet. This is the closest classic form${inputs && rows.some((r) => r.kind === 'button' || r.kind === 'buttons') ? '. It has a send button instead of your buttons' : ''}.`]
  const code = form.kind === 'message' ? serverCode({ title: put(form.title), text: put(form.text), buttons: form.answers.map((a) => ({ text: a.text, picture: '' })) }, engine)
    : inputs ? formCode(put(form.title), rows.flatMap((r): Input[] => {
      const t = put(r.text)
      switch (r.kind) {
        case 'toggle': return [{ kind: 'toggle', text: t, value: r.value ?? 'false' }]
        case 'slider': return [{ kind: 'slider', text: t, value: r.value ?? '0', options: [String(r.min ?? 0), String(r.max ?? 100)] }]
        case 'dropdown': return [{ kind: 'dropdown', text: t, value: r.items?.[Number(r.value)] ?? '', options: r.items ?? [] }]
        case 'textField': return [{ kind: 'input', text: t, value: r.value ?? '' }]
        case 'header': case 'label': return [{ kind: r.kind, text: t }]
        case 'divider': return [{ kind: 'divider', text: '' }]
        default: return []
      }
    }), engine)
      : serverCode({ title: put(form.title), text: '', buttons: rows.flatMap((r) => (r.kind === 'button' ? [{ text: put(r.text), picture: r.picture ?? '' }] : r.kind === 'buttons' ? r.buttons!.map((b) => ({ text: put(b.text), picture: b.picture ?? '' })) : r.kind === 'header' || r.kind === 'label' ? [{ text: put(r.text), picture: '', kind: r.kind }] : r.kind === 'divider' ? [{ text: '', picture: '', kind: r.kind }] : [])) }, engine)
  const named = inputs ? [] : (form.kind === 'message' ? form.answers : rows.flatMap((r): Partial<FormButton>[] => (r.kind === 'buttons' ? r.buttons! : r.kind === 'button' ? [r] : []))).flatMap((b, i) => (b.name ? [`${i} is ${b.name}`] : []))
  if (named.length) say.push(`${note} The answer is the number of the button: ${named.join(', ')}`)
  return `${say.join('\n')}\n${code}`
}

/** The code that opens a form, and all others that its buttons lead to. {@link packId} is the uuid of the pack, for its pictures. */
export function dataFormCode(all: readonly Named[], start: Named, engine: Engine, packId: string): string {
  const list = reachedForms(all, start)
  return engine === 'js' ? script(list, packId) : engine === 'nukkit' ? java(list, true, packId) : engine === 'java' ? java(list, false, packId) : classic(start.form, engine)
}
/** Every form of a pack in one file, and what the file is called. */
export function allFormsCode(all: readonly Named[], engine: Engine, packId: string): { name: string; text: string } {
  const text = engine === 'js' ? script(all, packId) : engine === 'nukkit' || engine === 'java' ? java(all, engine === 'nukkit', packId) : all.map((f) => classic(f.form, engine)).join('\n')
  return { name: { js: 'forms.js', lse: 'forms.js', php: 'forms.php', python: 'forms.py', go: 'forms.go', java: 'Forms.java', nukkit: 'Forms.java', geyser: 'Forms.java' }[engine], text }
}
