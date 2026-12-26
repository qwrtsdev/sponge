import { createHighlighter } from 'shiki'
import { chestCode } from '../core/templates/chests.ts'
import { flowCode, type FlowMenu } from '../core/templates/flow.ts'
import { npcCode } from '../core/templates/npc.ts'
import { screenCode, toastCode } from '../core/templates/screens.ts'
import { askCode, formCode, serverCode, type Engine } from '../core/templates/servers.ts'
import { dataFormCode } from '../core/forms/code.ts'
import { SAMPLES } from '../core/forms/samples.ts'

/** Code in the wiki. What a server needs is written by the same functions as in the editor, so a page can never show other calls. */
const ICONS = 'textures/ui/icons/', empty = { title: '', subtitle: '', actionbar: '', sidebar: { title: '', lines: [] }, boss: { text: '', fill: 0, color: 0 } }
const FLOW: FlowMenu[] = [
  { name: 'Lobby', kind: 'form', title: 'ui:list:Lobby', text: 'You have §e{coins}§r coins.', buttons: [{ text: 'Shop', picture: `${ICONS}chest`, to: 'Shop' }, { text: 'Staff tools', picture: `${ICONS}settings`, when: 'is_staff' }], values: { coins: '340' } },
  { name: 'Shop', kind: 'form', title: 'ui:list:Shop', text: 'What do you need?', buttons: [{ text: 'Wool', picture: 'textures/blocks/wool_colored_white' }, { text: 'Back', picture: `${ICONS}back`, to: '<' }] },
]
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
  forms: (e) => dataFormCode(Object.entries(SAMPLES).filter(([name]) => name === 'settings').map(([name, form]) => ({ name, form: { ...form, rows: form.rows.filter((r) => r.kind !== 'button') } })), { name: 'settings', form: { ...SAMPLES.settings!, rows: SAMPLES.settings!.rows.filter((r) => r.kind !== 'button') } }, e, '00000000-0000-0000-0000-000000000000'),
} satisfies Record<string, (e: Engine) => string>
export type Sample = keyof typeof WRITE
export const SAMPLE_NAMES = Object.keys(WRITE) as Sample[]
export const sampleCode = (what: Sample, engine: Engine): string => WRITE[what](engine).trimEnd()
export const LANGUAGE_OF: Record<Engine, string> = { geyser: 'java', java: 'java', nukkit: 'java', js: 'js', lse: 'js', php: 'php', python: 'python', go: 'go' }

const LANGUAGES = ['javascript', 'java', 'php', 'python', 'go', 'json', 'yaml', 'ini', 'bash'] as const, NAMED: Record<string, (typeof LANGUAGES)[number]> = { js: 'javascript', java: 'java', php: 'php', python: 'python', go: 'go', json: 'json', yaml: 'yaml', properties: 'ini', sh: 'bash' }
const shiki = await createHighlighter({ themes: ['vitesse-light', 'vitesse-dark'], langs: [...LANGUAGES] }), pairs = new Map<string, string>()
const escaped = (s: string): string => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
/** Code in color, for both themes at once. Colors become short classes, because the same few stand there thousands of times. */
export function colored(text: string, language: string): string {
  const lang = NAMED[language]
  if (!lang) return escaped(text)
  const { tokens } = shiki.codeToTokens(text, { lang, themes: { light: 'vitesse-light', dark: 'vitesse-dark' }, defaultColor: false })
  return tokens.map((line) => line.map((t) => {
    const s = (t.htmlStyle ?? {}) as Record<string, string>, pair = `${s['--shiki-light']},${s['--shiki-dark']}`
    if (!t.content.trim()) return t.content
    if (!pairs.has(pair)) pairs.set(pair, `c${pairs.size}`)
    return `<b class="${pairs.get(pair)}">${escaped(t.content)}</b>`
  }).join('')).join('\n')
}
export const colorStyles = (): string => [...pairs].map(([pair, name]) => `.${name}{color:light-dark(${pair})}`).join('')
