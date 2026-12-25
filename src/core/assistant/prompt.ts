import { isInput, type DataForm } from '../forms/form.ts'

/**
 * A short sheet about a pack for an AI assistant: which files there are, what the server sends, and the number or name behind every
 * button. It is the same for every server software, so it uses the names of the game's own protocol. The request stands at the end,
 * where all big models follow it best, and rules say why.
 */
export interface MenuFacts {
  name: string
  /** What the game calls this kind of form: form, modal or custom_form. Other things have a description instead. */
  type: string
  title: string
  text: string
  /** The number of places that the layout always needs, 0 for any number. */
  places: number
  /** Headings and lines between the buttons have no number. */
  buttons: { number: number | string | null; text: string; picture: string; opens: string }[]
  /** Everything else that the server sends, such as fields or the lines of the scoreboard. */
  more: string[]
}
export interface PromptInput {
  request: string
  pack: string
  menus: MenuFacts[]
  forms: { name: string; form: DataForm; text: string }[]
  files: { path: string; about: string }[]
  /** Paths without their ending. */
  pictures: string[]
  /** With the code an assistant can change the design. */
  code: {
    /** {@link left} are the entries that are in the file but not shown here. */
    files: { path: string; text: string; left: string[] }[]
    /** Entries that other menus use too. A change there shows in all of them. */
    shared: string[]
    /** Elements of the game that the pack builds on, such as common.button. */
    game: string[]
    mistakes: string[]
  } | null
}

const code = (s: string): string => `\`${s.replace(/`/g, "'").replace(/\n/g, '\\n')}\``, list = (names: readonly string[]): string => names.map(code).join(', ')

const menu = (m: MenuFacts): string => {
  const last = Number(m.buttons.at(-1)?.number ?? -1)
  return [
    `## ${m.name}`, `${m.type}, title ${code(m.title)}${m.text ? `, text ${code(m.text)}` : ''}${m.places ? `. Always send ${m.places} buttons` : ''}`,
    ...m.buttons.map((b) => `- ${b.number ?? 'no number'}: ${b.text ? code(b.text) : 'empty'}${b.picture ? `, picture ${code(b.picture)}` : ''}${b.opens ? `, opens ${b.opens}` : ''}`),
    ...(m.places && last < m.places - 1 ? [`- ${last + 1}${last + 1 < m.places - 1 ? ` to ${m.places - 1}` : ''}: empty text`] : []),
    ...m.more.map((l) => `- ${l}`),
  ].join('\n')
}
const form = ({ name, form: f }: { name: string; form: DataForm }): string => {
  const button = (b: { text?: string; name?: string; to?: string; picture?: string }): string => `button ${code(b.text ?? '')}${b.name ? `, name ${code(b.name)}` : ''}${b.to === 'close' ? ', closes' : b.to ? `, opens ${b.to}` : ''}`
  const rows = f.kind === 'message' ? [`text ${code(f.text)}`, ...f.answers.map((a, i) => `${i + 1}: ${button(a)}`)] : f.rows.flatMap((r) => {
    const when = `${r.shown ? `, only while ${r.shown.replace('!', 'not ')}` : ''}${r.locked ? `, locked ${r.locked === 'always' ? 'always' : `while ${r.locked.replace('!', 'not ')}`}` : ''}`
    if (isInput(r)) return [`${r.kind} ${code(r.name ?? '')}: ${code(r.text ?? '')}${r.kind === 'slider' ? `, ${r.min ?? 0} to ${r.max ?? 100}, step ${r.step ?? 1}` : ''}${r.items ? `, entries ${list(r.items)}` : ''}${r.value ? `, at first ${code(r.value)}` : ''}${when}`]
    if (r.kind === 'button') return [button(r) + when]
    if (r.kind === 'buttons') return r.buttons!.map((b) => button(b) + when)
    return r.kind === 'header' || r.kind === 'label' ? [`${r.kind} ${code(r.text ?? '')}${when}`] : []
  })
  return [`## ${name}`, `${f.kind === 'message' ? 'MessageBox' : 'CustomForm'}, title ${code(f.title)}${f.kind === 'custom' && f.close ? ', with a close button' : ''}`, ...rows.map((r) => `- ${r}`)].join('\n')
}

/** Many pictures lie in few folders. */
function folders(paths: readonly string[]): string[] {
  const all = new Map<string, string[]>()
  for (const p of paths) { const at = p.lastIndexOf('/') + 1; all.set(p.slice(0, at), [...(all.get(p.slice(0, at)) ?? []), p.slice(at)]) }
  return [...all].map(([folder, names]) => `- \`${folder}\`: ${names.join(', ')}`)
}

const RULES = `The game reports no mistakes in JSON UI: one wrong entry can make it ignore the whole file. So:
- Use only properties that JSON UI has. It is not CSS. If something is not possible, say so instead of guessing.
- Keep the names of elements, the marks in titles, every \`collection_index\` and every binding with \`collection_details\`. Without them the server does not hear which button was pressed.
- Each entry of \`controls\` is an object with one name: \`{ "title": { "type": "label" } }\`.
- Without anchors an element stands in the middle of its parent. In a \`stack_panel\`, \`offset\` and anchors of the children do nothing, so put a child into a panel to shift it.
- Write \`"100% - 8px"\` with the unit. In calculations write \`.5\`, not \`0.5\`. There is no \`>=\` and no \`!=\`, only \`(not (#a = #b))\`.
- Pictures are written without ending. Use the ones listed above, or tell me what to draw and how big.
- A window up to 310 x 206 fits every screen.`
const ANSWER = (ui: boolean, forms: boolean): string => `I paste your answer into my editor, which reads the code blocks:
- One block for each file, and its first line is a comment with the path.
${ui ? '- For `ui/` files write only the outermost entries that are new or different, each one complete. All others stay as they are. `null` removes one. Never shorten with `...`, because the block is taken literally.\n' : ''}${forms ? '- For `forms/` files write the whole file.\n' : ''}
\`\`\`json
// ${ui ? 'ui/example.json' : 'forms/example.json'}
${ui ? '{\n  "price": { "type": "label", "text": "Free", "color": [0.4, 0.9, 0.4] },\n  "old_price": null\n}' : '{ "kind": "custom", "title": "Shop", "rows": [{ "kind": "button", "text": "Buy", "name": "buy", "to": "" }], "close": true }'}
\`\`\``

export function buildPrompt(p: PromptInput): string {
  const files = p.code?.files ?? [], parts = [
    `This is how my project for Minecraft: Bedrock Edition works. Use it for my request at the end.`,
    `# How it works\n${[
      ...(p.menus.length ? [
        '- A resource pack draws the menus. The server only sends an ordinary form with a title, a text and buttons.',
        '- The title begins with a mark such as `ui:shop:`. The pack finds its menu by that, so keep titles exactly. Without the mark players see the gray form of the game.',
        '- Buttons have no ids. A press sends back the number of the button, counted from 0. So keep the order and the count, and fill up with empty texts.',
        '- A press closes the menu. To show another one, the server sends the next form.',
      ] : []),
      ...(p.forms.length ? ['- Data-driven forms are drawn by the game itself and stay open. Inputs and buttons have the names below. They need server software with `CustomForm` and `MessageBox`. Others can send a normal form with the same rows.'] : []),
      '- The pack only shows things. Money, permissions and everything that changes belong into the code of the server, which also checks again after a press.',
      '- `§` with a letter is a color, `\\n` a new line, and names in braces such as `{coins}` are filled in by the server.',
    ].join('\n')}`,
    `# Files of the pack "${p.pack}"\n${p.files.map((f) => `- \`${f.path}\`: ${f.about}`).join('\n')}`,
    p.menus.length > 0 && `# What the server sends\n${p.menus.map(menu).join('\n\n')}`,
    p.forms.length > 0 && `# Data-driven forms\n${p.forms.map(form).join('\n\n')}`,
    p.pictures.length > 0 && `# Pictures\nWritten without ending, for example on buttons.\n${folders(p.pictures).join('\n')}`,
    p.code && `# Code\n${[
      ...files.map((f) => `\`${f.path}\`${f.left.length ? `, without ${f.left.length} entries that belong to other menus` : ''}:\n\`\`\`json\n${f.text.trim()}\n\`\`\``),
      ...p.forms.map((f) => `\`forms/${f.name}.json\`:\n\`\`\`json\n${f.text.trim()}\n\`\`\``),
      ...(p.code.shared.length ? [`Other menus use these entries too: ${list(p.code.shared)}. To change only this menu, make a new entry based on one of them.`] : []),
      ...(p.code.game.length ? [`From the game itself you can build on ${list(p.code.game)}.`] : []),
      ...(p.code.mistakes.length ? [`My editor reports these mistakes:\n${p.code.mistakes.map((m) => `- ${m}`).join('\n')}`] : []),
    ].join('\n\n')}`,
    files.length > 0 && `# Rules for the design\n${RULES}`,
    p.code && `# How to answer\n${ANSWER(files.length > 0, p.forms.length > 0)}`,
    `# My request\n${p.request.trim() || 'Tell me in a few sentences what this pack has, and ask me what I want to do with it.'}`,
    'If you need to know my server software or something else, ask me first. Use only calls that you are sure exist there.',
  ]
  return `${parts.filter(Boolean).join('\n\n')}\n`
}

/** Roughly, as nobody counts them the same way. */
export const tokensOf = (text: string): number => Math.max(100, Math.round(text.length / 380) * 100)
