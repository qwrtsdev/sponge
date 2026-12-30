import { readFileSync } from 'node:fs'
import { createHighlighter } from 'shiki'
import { chestCode } from '../core/templates/chests.ts'
import { flowCode, type FlowMenu } from '../core/templates/flow.ts'
import { npcCode } from '../core/templates/npc.ts'
import { screenCode, toastCode } from '../core/templates/screens.ts'
import { askCode, formCode, serverCode, type Engine } from '../core/templates/servers.ts'
import { dataFormCode } from '../core/forms/code.ts'
import { SAMPLES } from '../core/forms/samples.ts'
import type { Span } from './explain.ts'

/** Code in the wiki. What a server needs is written by the same functions as in the editor, so a page can never show other calls. */
const ICONS = 'textures/ui/icons/', empty = { title: '', subtitle: '', actionbar: '', sidebar: { title: '', lines: [] }, boss: { text: '', fill: 0, color: 0 } }
const FLOW: FlowMenu[] = [
  { name: 'Lobby', kind: 'form', title: 'ui:list:Lobby', text: 'You have §e{coins}§r coins.', buttons: [{ text: 'Shop', picture: `${ICONS}chest`, to: 'Shop' }, { text: 'Staff tools', picture: `${ICONS}settings`, when: 'is_staff' }], values: { coins: '340' } },
  { name: 'Shop', kind: 'form', title: 'ui:list:Shop', text: 'What do you need?', buttons: [{ text: 'Wool', picture: 'textures/blocks/wool_colored_white' }, { text: 'Back', picture: `${ICONS}back`, to: '<' }] },
]
const STORE: FlowMenu = { name: 'Store', kind: 'form', title: 'ui:store:Store', text: '§e340 coins', buttons: [{ text: 'Gold crown', picture: `${ICONS}crown`, card: { second: 'Hat', price: '§e1080', tag: 'New!', rarity: 4, note: '§6Gold crown\n§7Only this week' } }] }
const WRITE = {
  menu: (e) => serverCode({ title: 'ui:list:Bed Wars', text: 'Pick a mode.', buttons: [{ text: 'Solo', picture: `${ICONS}bedwars` }, { text: 'Duo', picture: `${ICONS}bedwars` }, { text: 'Back', picture: `${ICONS}back` }] }, e),
  fields: (e) => formCode('ui:input:Settings', [{ kind: 'input', text: 'Nickname', value: 'Alex' }, { kind: 'toggle', text: 'Music', value: 'true' }, { kind: 'slider', text: 'Volume', value: '60', options: ['0', '100'] }, { kind: 'dropdown', text: 'Color', value: 'Red', options: ['Red', 'Blue'] }], e),
  question: (e) => askCode('ui:confirm:Delete this home?', 'What you have built there stays.', ['Delete', 'Keep'], e),
  screen: (e) => screenCode({ title: '§aVICTORY', subtitle: '§7Round 3', actionbar: '§ePress jump twice to fly', sidebar: { title: '§l§eLOBBY', lines: ['Players: §a12', 'Coins: §6340'] }, boss: { text: 'Round 2 of 3', fill: 60, color: 4 } }, e),
  piece: (e) => screenCode({ ...empty, title: 'coins:§e120 coins' }, e),
  toast: (e) => toastCode('Quest done', 'You get 50 coins', e),
  chest: (e) => chestCode('ui:real_chest:Loot', Array.from({ length: 12 }, (_, i) => (i === 11 ? { text: '§0§6§4§rWool', picture: 'white_wool' } : { text: '', picture: '' })), e),
  npc: (e) => npcCode({ title: 'Mira the smith', text: 'What do you need?', buttons: [{ text: 'A sword', picture: '' }, { text: 'Nothing', picture: '' }] }, e),
  flow: (e) => flowCode(FLOW, FLOW[0]!, e),
  cards: (e) => flowCode([STORE], STORE, e),
  forms: (e) => dataFormCode(Object.entries(SAMPLES).filter(([name]) => name === 'settings').map(([name, form]) => ({ name, form: { ...form, rows: form.rows.filter((r) => r.kind !== 'button') } })), { name: 'settings', form: { ...SAMPLES.settings!, rows: SAMPLES.settings!.rows.filter((r) => r.kind !== 'button') } }, e, '00000000-0000-0000-0000-000000000000'),
} satisfies Record<string, (e: Engine) => string>
/** Written by hand, one file for each server in docs/wiki/code/examples. A line such as "// #buy" begins each part. They use the class Menu from the code that Sponge writes. */
export const EXAMPLES = ['value', 'save', 'shops', 'buy', 'players', 'warps', 'settings', 'hud'] as const
const FILE_OF: Record<Engine, string> = { geyser: 'geyser.java', java: 'java.java', nukkit: 'nukkit.java', js: 'js.js', lse: 'lse.js', php: 'php.php', python: 'python.py', go: 'go.go' }
/** What stands above the first part, without the imports that {@link body} does not need. */
function head(text: string, body: string): string {
  const uses = (name: string): boolean => new RegExp(`\\b${name}\\b`).test(body)
  const lines = text.split('\n').flatMap((line) => {
    const [, from, names, rest = ''] = /^(import \{ |from \S+ import )(.*?)( \} from .*)?$/.exec(line) ?? []
    if (names) { const left = names.split(', ').filter(uses); return left.length ? [`${from}${left.join(', ')}${rest}`] : [] }
    const last = /([\w-]+)["';]*$/.exec(line)?.[1] ?? ''
    // Go names the package with every call
    return line.startsWith('\t"') ? (uses(`${last}\\.\\w`) || body.includes(`${last}.`) ? [line] : []) : /^(import|use) /.test(line) && line !== 'import (' && !uses(last) ? [] : [line]
  })
  return lines.join('\n').replace(/import \(\n+\)\n?/, '').replace(/\n{3,}/g, '\n\n').replace('import (\n\n', 'import (\n').trim()
}
function example(what: string, engine: Engine): string {
  const all = readFileSync(`docs/wiki/code/examples/${FILE_OF[engine]}`, 'utf8').split(/^(?:\/\/|#) #(\w+)\n/m), body = all[all.indexOf(what) + 1]!.trimEnd().replace(/^\n+/, ''), above = head(all[0]!, body)
  return above ? `${above}\n\n${body}` : body
}
export type Sample = keyof typeof WRITE | (typeof EXAMPLES)[number]
export const SAMPLE_NAMES = [...Object.keys(WRITE), ...EXAMPLES] as Sample[]
export const sampleCode = (what: Sample, engine: Engine): string => (what in WRITE ? WRITE[what as keyof typeof WRITE](engine).trimEnd() : example(what, engine))
export const LANGUAGE_OF: Record<Engine, string> = { geyser: 'java', java: 'java', nukkit: 'java', js: 'js', lse: 'js', php: 'php', python: 'python', go: 'go' }

const LANGUAGES = ['javascript', 'java', 'php', 'python', 'go', 'json', 'yaml', 'ini', 'bash'] as const, NAMED: Record<string, (typeof LANGUAGES)[number]> = { js: 'javascript', java: 'java', php: 'php', python: 'python', go: 'go', json: 'json', yaml: 'yaml', properties: 'ini', sh: 'bash' }
const shiki = await createHighlighter({ themes: ['vitesse-light', 'vitesse-dark'], langs: [...LANGUAGES] }), pairs = new Map<string, string>()
const escaped = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
/** Every explanation once, because most of them stand at many places. */
const whys: string[] = []
export const whyOf = (says: string): number => { const at = whys.indexOf(says); return at < 0 ? whys.push(says) - 1 : at }
export const allWhys = (): readonly string[] => whys
/**
 * Code in color, for both themes at once. Colors become short classes, because the same few stand there thousands of times. {@link spans}
 * are parts that explain themselves, and {@link step} says to which steps of a walk a line belongs.
 */
export function colored(text: string, language: string, spans: readonly Span[] = [], step: (line: string) => string = () => ''): string {
  const lang = NAMED[language], lines = lang ? shiki.codeToTokens(text, { lang, themes: { light: 'vitesse-light', dark: 'vitesse-dark' }, defaultColor: false }).tokens : text.split('\n').map((content) => [{ content, htmlStyle: {} }])
  let from = 0
  return lines.map((line) => {
    const begin = from
    let html = '', open: Span | undefined
    for (const t of line) {
      const s = (t.htmlStyle ?? {}) as Record<string, string>, pair = s['--shiki-light'] ? `${s['--shiki-light']},${s['--shiki-dark']}` : ''
      if (pair && !pairs.has(pair)) pairs.set(pair, `c${pairs.size}`)
      // a piece of code can begin and end in the middle of a color
      for (let i = 0; i < t.content.length;) {
        const at = from + i, span = spans.find((x) => at >= x.from && at < x.to), next = Math.min(t.content.length, span ? span.to - from : Math.min(...spans.filter((x) => x.from > at).map((x) => x.from - from), Infinity)), bit = escaped(t.content.slice(i, next))
        if (span !== open) { if (open) html += '</span>'; if (span) html += `<span class="ex" tabindex="0" data-w="${whyOf(span.says)}">`; open = span }
        html += pair && bit.trim() ? `<b class="${pairs.get(pair)}">${bit}</b>` : bit
        i = next
      }
      from += t.content.length
    }
    if (open) html += '</span>'
    const steps = step(text.slice(begin, from))
    from++
    return steps ? `<span class="l" data-s="${steps}">${html}</span>` : html
  }).join('\n')
}
export const colorStyles = (): string => [...pairs].map(([pair, name]) => `.${name}{color:light-dark(${pair})}`).join('')
