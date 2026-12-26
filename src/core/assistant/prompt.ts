import { buttonsOf } from '../forms/code.ts'
import { isInput, type DataForm } from '../forms/form.ts'

/**
 * A short sheet about a pack for an AI assistant: which files there are, what the server sends, and the number or name behind every
 * button. It is the same for every server software, so it uses the names of the game's own protocol. The request stands at the end,
 * where all big models follow it best, and rules say why.
 */
/** The same in English and Thai. */
export type Both = [en: string, th: string]
/** Where a press leads: a menu or form, "<" for the one before, "close", "stay", or "" while nobody has decided it. */
interface Way {
  to: string
  /** It points to something that is not in the pack. */
  missing?: boolean
  /** Only there if this is true, or once for every entry of this list. */
  when?: string | undefined
  each?: string | undefined
}
/** A button of another menu that leads here. */
interface Opener { menu: string; button: string; text: string }
export interface MenuFacts {
  name: string
  /** What the player sees. */
  about: Both
  /** What the server has to send for it. */
  sends: Both
  title: string
  text: string
  /** The number of places that the layout always needs, 0 for any number. */
  places: number
  /** Headings and lines between the buttons have no number. */
  buttons: ({ number: number | 'first' | 'second' | null; text: string; picture: string; card?: Both } & Way)[]
  /** Everything else, one sentence each. */
  more: Both[]
  openers: Opener[]
  /** Whether a player can only get here from outside, by a command or an NPC. */
  starts: boolean
}
export interface PromptInput {
  /** The language of the prompt, and so of the answers. Words of the pack stay as they are. */
  language: 'en' | 'th'
  request: string
  pack: { name: string; description: string; version: string; id: string }
  menus: MenuFacts[]
  forms: { name: string; form: DataForm; openers: Opener[]; missing: string[] }[]
  /** What each part is for, in English and Thai. */
  files: { path: string; about: Both }[]
  /** Paths without their ending. */
  pictures: string[]
  /** Sounds, own characters, translations and so on, one sentence each. */
  rest: Both[]
  /** With the code an assistant can change the design. It can be that of one menu or form, the rest of the prompt is always about all. */
  code: {
    forms: { name: string; text: string }[]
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

type Say = (en: string, th: string) => string
const plain = (t: string): string => code(t.replace(/§./g, '').split('\n')[0]!.trim() || '(picture)')

const openers = (say: Say, all: readonly Opener[]): string => all.length ? say(`It is opened by ${all.map((o) => `button ${o.button ? `${o.button} ` : ''}${plain(o.text)} in ${code(o.menu)}`).join(' and ')}.`, `เปิดจาก${all.map((o) => `ปุ่ม ${o.button ? `${o.button} ` : ''}${plain(o.text)} ใน ${code(o.menu)}`).join(' และ ')}`) : ''
/** What a press does, or nothing if nobody has decided it. */
const press = (say: Say, w: Way): string => [
  w.to === '<' ? say('Pressing it brings back the menu before.', 'กดแล้วกลับไปเมนูก่อนหน้า') : w.to === 'close' ? say('Pressing it closes the form.', 'กดแล้วฟอร์มปิด') : w.to === 'stay' ? say('Pressing it runs code on the server, and the form stays open.', 'กดแล้วโค้ดบนเซิร์ฟเวอร์ทำงาน ฟอร์มยังเปิดอยู่')
    : w.missing ? say(`Pressing it should open ${code(w.to)}, but the pack does not have that.`, `กดแล้วควรเปิด ${code(w.to)} แต่ไม่มีในแพ็ก`) : w.to ? say(`Pressing it opens ${code(w.to)}.`, `กดแล้วเปิด ${code(w.to)}`) : '',
  w.when ? say(`It is only there if \`${w.when}\` is true.`, `แสดงเฉพาะเมื่อ \`${w.when}\` เป็นจริง`) : '',
  w.each ? say(`There is one for every entry of \`${w.each}\`.`, `มีหนึ่งปุ่มต่อหนึ่งรายการใน \`${w.each}\``) : '',
].filter(Boolean).join(' ')

/** One menu as a story: what it shows, what opens it, and what each button does. */
function menu(say: Say, m: MenuFacts): string {
  const nth = (n: number | string | null): string => (n === 'first' ? say('The first button', 'ปุ่มแรก') : n === 'second' ? say('The second button', 'ปุ่มที่สอง') : say(`Button ${n}`, `ปุ่ม ${n}`)), last = m.buttons.at(-1)?.number, open = m.buttons.filter((b) => b.number !== null && !b.to)
  const start = m.starts ? say('No button leads here, so a command, an item or an NPC opens it.', 'ไม่มีปุ่มไหนนำมาที่นี่ จึงเปิดด้วยคำสั่ง ไอเทม หรือ NPC') : ''
  return [
    `## ${say('Menu', 'เมนู')} ${code(m.name)}`,
    `${say('It shows', 'แสดง')}${say(' ', '')}${say(...m.about)}${say('.', '')}`,
    [say(`It appears when the server sends ${m.sends[0]} with the title ${code(m.title)}${m.text ? ` and the text ${code(m.text)}` : ''}.`, `ปรากฏเมื่อเซิร์ฟเวอร์ส่ง${m.sends[1]} ชื่อ ${code(m.title)}${m.text ? ` และข้อความ ${code(m.text)}` : ''}`), m.places ? say(`The server always sends ${m.places} buttons.`, `เซิร์ฟเวอร์ส่งปุ่ม ${m.places} ปุ่มเสมอ`) : '', openers(say, m.openers), start].filter(Boolean).join(' '),
    ...m.buttons.map((b) => b.number === null ? `- ${say(`${code(b.text) || 'A line'} stands between the buttons. It cannot be pressed and has no number.`, `${code(b.text)} อยู่ระหว่างปุ่ม กดไม่ได้และไม่มีหมายเลข`)}`
      : `- ${nth(b.number)} ${b.text ? say(`shows ${code(b.text)}`, `แสดง ${code(b.text)}`) : say('is an empty place', 'เป็นช่องว่าง')}${b.picture ? say(` with the picture ${code(b.picture)}`, ` พร้อมรูป ${code(b.picture)}`) : ''}${b.card ? say(...b.card) : ''}${say('.', '')} ${press(say, b)}`.trimEnd()),
    ...(m.places && typeof last === 'number' && last < m.places - 1 ? [`- ${say(`Buttons ${last + 1} to ${m.places - 1} have no text, so their places stay empty.`, `ปุ่ม ${last + 1} ถึง ${m.places - 1} ไม่มีข้อความ ช่องจึงว่าง`)}`] : []),
    ...m.more.map((l) => `- ${say(...l)}`),
    ...(open.length ? [`- ${say(`What ${open.length === 1 ? nth(open[0]!.number).replace(/^./, (c) => c.toLowerCase()) : `buttons ${open.map((b) => b.number).join(', ')}`} should do is not decided yet. Work it out from the text and from my code, and ask me if it is not clear.`, `ยังไม่ได้กำหนดว่า${open.length === 1 ? nth(open[0]!.number) : `ปุ่ม ${open.map((b) => b.number).join(', ')}`} ควรทำอะไร ให้ดูจากข้อความและโค้ด และถามถ้าไม่ชัดเจน`)}`] : []),
  ].join('\n')
}

/** A data-driven form in the same way: what the player can do, and what the code gets. */
function form(say: Say, { name, form: f, openers: from, missing }: PromptInput['forms'][number]): string {
  const inputs = new Set(f.rows.filter(isInput).map((r) => r.name!)), message = f.kind === 'message'
  const when = (r: { shown?: string; locked?: string }): string => [r.shown ? say(`It is only there while \`${r.shown.replace('!', '')}\` is ${r.shown.startsWith('!') ? 'off' : 'on'}.`, `แสดงเฉพาะตอน \`${r.shown.replace('!', '')}\` ${r.shown.startsWith('!') ? 'ปิด' : 'เปิด'}อยู่`) : '',
    r.locked === 'always' ? say('It is locked.', 'ถูกล็อก') : r.locked ? say(`It is locked while \`${r.locked.replace('!', '')}\` is ${r.locked.startsWith('!') ? 'off' : 'on'}.`, `ถูกล็อกตอน \`${r.locked.replace('!', '')}\` ${r.locked.startsWith('!') ? 'ปิด' : 'เปิด'}อยู่`) : ''].filter(Boolean).join(' ')
  /** Values in a text change by themselves if an input has that name, and otherwise the server puts them in. */
  const live = (t: string): string => { const names = [...new Set([...t.matchAll(/\{([a-z]\w*)\}/gi)].map((x) => x[1]!))], own = names.filter((n) => inputs.has(n)), theirs = names.filter((n) => !inputs.has(n))
    return [own.length ? say(`It changes at once when the player changes ${list(own)}.`, `เปลี่ยนทันทีเมื่อผู้เล่นเปลี่ยน ${list(own)}`) : '', theirs.length ? say(`The server puts in ${list(theirs)}.`, `เซิร์ฟเวอร์ใส่ค่า ${list(theirs)}`) : ''].filter(Boolean).join(' ') }
  const button = (b: { text?: string; name?: string; to?: string; picture?: string }): string => `${say(`Button ${code(b.text ?? '')}`, `ปุ่ม ${code(b.text ?? '')}`)}${b.name ? say(`, called \`${b.name}\` in the code`, ` ในโค้ดชื่อ \`${b.name}\``) : ''}${say('.', '')} ${press(say, { to: b.to || (message ? 'close' : 'stay'), missing: missing.includes(b.to ?? '') })}`
  const rows = message ? f.answers.map((a, i) => `${button(a)} ${say(`The code gets ${i + 1}.`, `โค้ดได้รับ ${i + 1}`)}`) : f.rows.flatMap((r) => {
    const says = say(`says ${code(r.text ?? '')}`, `เขียนว่า ${code(r.text ?? '')}`), v = r.value ?? ''
    switch (r.kind) {
      case 'toggle': return [`${say('Toggle', 'สวิตช์')} \`${r.name}\` ${says}${say('. The player turns it on or off, and the code reads true or false.', ' ผู้เล่นเปิดหรือปิด โค้ดอ่านเป็น true หรือ false')} ${say(`It begins ${v === 'true' ? 'on' : 'off'}.`, `เริ่มต้น${v === 'true' ? 'เปิด' : 'ปิด'}`)} ${when(r)}`]
      case 'slider': return [`${say('Slider', 'แถบเลื่อน')} \`${r.name}\` ${says}${say(`. The player picks a number from ${r.min ?? 0} to ${r.max ?? 100}${(r.step ?? 1) !== 1 ? ` in steps of ${r.step}` : ''}, and the code reads it. It begins at ${v || 0}.`, ` ผู้เล่นเลือกตัวเลข ${r.min ?? 0} ถึง ${r.max ?? 100}${(r.step ?? 1) !== 1 ? ` ทีละ ${r.step}` : ''} โค้ดอ่านค่านั้น เริ่มต้นที่ ${v || 0}`)} ${when(r)}`]
      case 'dropdown': return [`${say('Dropdown', 'ดรอปดาวน์')} \`${r.name}\` ${says}${say(`. The player picks one of ${list(r.items ?? [])}, and the code reads its place, counted from 0. It begins with ${code(r.items?.[Number(v)] ?? '')}.`, ` ผู้เล่นเลือกหนึ่งใน ${list(r.items ?? [])} โค้ดอ่านลำดับ นับจาก 0 เริ่มต้นที่ ${code(r.items?.[Number(v)] ?? '')}`)} ${when(r)}`]
      case 'textField': return [`${say('Text field', 'ช่องข้อความ')} \`${r.name}\` ${says}${say('. The player types something, and the code reads the text.', ' ผู้เล่นพิมพ์ข้อความ โค้ดอ่านข้อความนั้น')}${v ? say(` It begins with ${code(v)}.`, ` เริ่มต้นเป็น ${code(v)}`) : ''} ${when(r)}`]
      case 'button': return [`${button(r)} ${when(r)}`]
      case 'buttons': return r.buttons!.map((b) => `${button(b)} ${when(r)}`)
      case 'header': case 'label': return [`${say(r.kind === 'header' ? 'Heading' : 'Text', r.kind === 'header' ? 'หัวเรื่อง' : 'ข้อความ')} ${code(r.text ?? '')}${say('.', '')} ${live(r.text ?? '')} ${when(r)}`]
      case 'image': return [`${say('Picture', 'รูป')} ${code(r.picture ?? '')}${say('.', '')} ${r.to !== undefined ? press(say, { to: r.to || 'stay', missing: missing.includes(r.to) }) : ''} ${when(r)}`]
      default: return []
    }
  })
  return [
    `## ${say('Form', 'ฟอร์ม')} ${code(name)}`,
    [say(`It appears when the server shows a \`${message ? 'MessageBox' : 'CustomForm'}\` with the title ${code(f.title)}.`, `ปรากฏเมื่อเซิร์ฟเวอร์แสดง \`${message ? 'MessageBox' : 'CustomForm'}\` ชื่อ ${code(f.title)}`), openers(say, from)].filter(Boolean).join(' '),
    ...(message ? [`- ${say('Text', 'ข้อความ')} ${code(f.text)}${say('.', '')} ${live(f.text)}`] : []), ...rows.map((r) => `- ${r}`),
    ...(!message && f.close ? [`- ${say('A big button at the bottom closes the form.', 'ปุ่มใหญ่ด้านล่างปิดฟอร์ม')}`] : []),
  ].map((l) => l.replace(/ +$/, '').replace(/(\S) {2,}/g, '$1 ')).join('\n')
}

interface Stop { name: string; ways: { text: string; to: string; missing: boolean }[]; start: boolean }
/** All menus or forms as a tree: what opens from outside, and what each press leads to from there. */
function tree(say: Say, all: readonly Stop[]): string[] {
  const told = new Set<string>(), lines: string[] = []
  const visit = (s: Stop, depth: number): void => {
    told.add(s.name)
    for (const w of s.ways) {
      const next = all.find((x) => x.name === w.to), again = next && told.has(next.name)
      lines.push(`${'  '.repeat(depth)}- ${plain(w.text)} ${w.to === '<' ? say('goes back to the menu before', 'กลับไปเมนูก่อนหน้า') : w.to === 'close' ? say('closes it', 'ปิด') : w.missing ? say(`should open ${code(w.to)}, which is missing`, `ควรเปิด ${code(w.to)} ซึ่งยังไม่มี`) : say(`opens ${code(w.to)}${again ? ', told above' : ''}`, `เปิด ${code(w.to)}${again ? ' (บอกไว้ด้านบน)' : ''}`)}`)
      if (next && !again) visit(next, depth + 1)
    }
  }
  // forms can all lead to each other, then the first one begins
  for (const s of [...all.filter((x) => x.start), ...all]) if (!told.has(s.name)) lines.push(`- ${code(s.name)}`), visit(s, 1)
  return lines
}
function way(say: Say, p: PromptInput): string {
  const stops: Stop[][] = [
    p.menus.filter((m) => m.starts || m.openers.length).map((m) => ({ name: m.name, start: m.starts, ways: m.buttons.flatMap((b) => (b.to ? [{ text: b.text, to: b.to, missing: !!b.missing }] : [])) })),
    p.forms.map((f) => ({ name: f.name, start: !f.openers.length, ways: buttonsOf(f.form).flatMap((b) => (b.to ? [{ text: b.text ?? '', to: b.to, missing: f.missing.includes(b.to) }] : [])) })),
  ]
  if (!stops.some((all) => all.some((s) => s.ways.length))) return ''
  return `${say('A command, an item or an NPC opens the outermost ones. Below each stands where its buttons lead.', 'คำสั่ง ไอเทม หรือ NPC เปิดรายการชั้นนอกสุด ด้านล่างแต่ละรายการคือปุ่มพาไปที่ไหน')}\n${stops.flatMap((all) => tree(say, all)).join('\n')}`
}

/** Many pictures lie in few folders. */
function folders(paths: readonly string[]): string[] {
  const all = new Map<string, string[]>()
  for (const p of paths) { const at = p.lastIndexOf('/') + 1; all.set(p.slice(0, at), [...(all.get(p.slice(0, at)) ?? []), p.slice(at)]) }
  return [...all].map(([folder, names]) => `- \`${folder}\`: ${names.join(', ')}`)
}

const rules = (say: Say): string => say(`The game reports no mistakes in JSON UI: one wrong entry can make it ignore the whole file. So:
- Use only properties that JSON UI has. It is not CSS. If something is not possible, say so instead of guessing.
- Keep the names of elements, the marks in titles, every \`collection_index\` and every binding with \`collection_details\`. Without them the server does not hear which button was pressed.
- Each entry of \`controls\` is an object with one name: \`{ "title": { "type": "label" } }\`.
- Without anchors an element stands in the middle of its parent. In a \`stack_panel\`, \`offset\` and anchors of the children do nothing, so put a child into a panel to shift it.
- Write \`"100% - 8px"\` with the unit. In calculations write \`.5\`, not \`0.5\`. There is no \`>=\` and no \`!=\`, only \`(not (#a = #b))\`.
- Pictures are written without ending. Use the ones listed above, or tell me what to draw and how big.
- A window up to 310 x 206 fits every screen.`, `เกมไม่แจ้งข้อผิดพลาดใน JSON UI ผิดจุดเดียวเกมอาจข้ามทั้งไฟล์ ดังนั้น:
- ใช้เฉพาะ property ที่ JSON UI มี ไม่ใช่ CSS ถ้าทำไม่ได้ให้บอก อย่าเดา
- คงชื่อ element คำนำหน้าในชื่อฟอร์ม \`collection_index\` ทุกตัว และ binding แบบ \`collection_details\` ทุกตัวไว้ ถ้าไม่มี เซิร์ฟเวอร์จะไม่รู้ว่ากดปุ่มไหน
- แต่ละรายการใน \`controls\` คือ object ที่มีชื่อเดียว: \`{ "title": { "type": "label" } }\`
- ถ้าไม่มี anchor จะอยู่กลางตัวแม่ ใน \`stack_panel\` ค่า \`offset\` และ anchor ของตัวลูกไม่มีผล ถ้าจะขยับให้ใส่ตัวลูกไว้ใน panel
- เขียน \`"100% - 8px"\` พร้อมหน่วย ในการคำนวณเขียน \`.5\` ไม่ใช่ \`0.5\` ไม่มี \`>=\` และ \`!=\` ใช้ \`(not (#a = #b))\`
- เขียนชื่อรูปโดยไม่มีนามสกุล ใช้รูปที่อยู่ในรายการด้านบน หรือบอกว่าต้องวาดอะไรและขนาดเท่าไร
- หน้าต่างไม่เกิน 310 x 206 จะพอดีทุกหน้าจอ`)

const answer = (say: Say, ui: boolean, forms: boolean): string => `${say('If you can open the files of the pack, change them there. Otherwise I paste your answer into my editor, which reads the code blocks:', 'ถ้าคุณเปิดไฟล์ของแพ็กได้ ให้แก้ในไฟล์เลย ถ้าไม่ได้ คำตอบของคุณจะถูกวางในโปรแกรมแก้ไข ซึ่งอ่านบล็อกโค้ด:')}
- ${say('One block for each file, and its first line is a comment with the path.', 'หนึ่งบล็อกต่อหนึ่งไฟล์ บรรทัดแรกเป็นคอมเมนต์บอกที่อยู่ไฟล์')}
${ui ? `- ${say('For `ui/` files write only the outermost entries that are new or different, each one complete. All others stay as they are. `null` removes one. Never shorten with `...`, because the block is taken literally.', 'ไฟล์ใน `ui/` เขียนเฉพาะรายการชั้นนอกสุดที่ใหม่หรือเปลี่ยน และเขียนให้ครบทั้งรายการ รายการอื่นจะคงเดิม `null` คือลบ ห้ามย่อด้วย `...` เพราะบล็อกจะถูกใช้ตามตัวอักษร')}\n` : ''}${forms ? `- ${say('For `forms/` files write the whole file.', 'ไฟล์ใน `forms/` เขียนทั้งไฟล์')}\n` : ''}
\`\`\`json
// ${ui ? 'ui/example.json' : 'forms/example.json'}
${ui ? '{\n  "price": { "type": "label", "text": "Free", "color": [0.4, 0.9, 0.4] },\n  "old_price": null\n}' : '{ "kind": "custom", "title": "Shop", "rows": [{ "kind": "button", "text": "Buy", "name": "buy", "to": "" }], "close": true }'}
\`\`\``

const links = (say: Say, forms: boolean, ui: boolean): string => [
  say('If you can open links, read what you need before you write something you are not sure about. For the server, take the one of my software.', 'ถ้าเปิดลิงก์ได้ ให้อ่านส่วนที่จำเป็นก่อนเขียนสิ่งที่ไม่แน่ใจ สำหรับเซิร์ฟเวอร์ ใช้ลิงก์ของซอฟต์แวร์ที่ใช้อยู่'),
  `- ${say('The wiki of my editor: titles, numbers of buttons, code for servers', 'วิกิของโปรแกรมแก้ไข: ชื่อเมนู หมายเลขปุ่ม โค้ดเซิร์ฟเวอร์')}: https://spge.qwrts.dev/learn/`,
  ...(ui ? [
    `- JSON UI: https://wiki.bedrock.dev/json-ui/json-ui-intro , https://wiki.bedrock.dev/json-ui/json-ui-documentation`,
    `- ${say('How JSON UI really behaves, measured in the game', 'พฤติกรรมจริงของ JSON UI ที่วัดในเกม')}: https://wiki.mcbe.dev/en/`,
    `- ${say('The own files of the game, by Mojang', 'ไฟล์ของเกมจาก Mojang')}: https://github.com/Mojang/bedrock-samples`,
  ] : []),
  ...(forms ? [`- ${say('Data-driven forms', 'ฟอร์มแบบ data-driven')}: https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/intro-to-ddui`] : []),
  `- Script API: https://wiki.bedrock.dev/scripting/server-forms , https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui`,
  `- PocketMine: https://doc.pmmp.io/en/rtfd/`, `- PowerNukkitX: https://github.com/PowerNukkitX/PowerNukkitX`, `- Nukkit-MOT: https://github.com/MemoriesOfTime/Nukkit-MOT`, `- Endstone: https://endstone.dev/latest/`,
  `- LeviLamina: https://github.com/LiteLDev/LegacyScriptEngine`, `- Dragonfly: https://pkg.go.dev/github.com/df-mc/dragonfly/server/player/form`, `- Geyser: https://geysermc.org/wiki/geyser/forms/`,
].join('\n')

/** What a search in the code of a server finds: the mark at the beginning of a title, or the whole title. */
const traces = (p: PromptInput): string[] => [...new Set([...p.menus.map((m) => /^ui:\w+:/.exec(m.title)?.[0] ?? m.title), ...p.forms.map((f) => f.form.title)].map((t) => t.split('{')[0]!.trim()).filter((t) => t.length > 2))]

/** The assistant should see pack and server as one thing, in a chat and in a tool that can open files. */
const connect = (say: Say, p: PromptInput): string => say(`The pack and the code of my server belong together. Connect them first:
1. If you can open files, as Claude Code, Codex, Gemini CLI or Cursor can: find the pack (its \`manifest.json\` has the id \`${p.pack.id}\`) and the code of my server. Search the code for ${list(traces(p))} and for calls that create or send forms. The build files say which server software it is. Read what you find before you change something.
   If you cannot open files: ask me which server software I use, and for the part of my code that opens menus and reacts to buttons. If I have none yet, offer to write it.
2. Put both sides into one table: each menu, where the code opens it, and for each button what should happen, as told above, and what the code does.
3. Find what does not fit: a menu that is never opened, a button that nothing reacts to or that leads somewhere else, another order, too few buttons, another title.
4. Give me a short summary in plain words, as I may not be a programmer: how the project is built, the way of each menu from what a player does to what happens in the end, what works, what is missing, and what you would do next.

Then go on with my request.${p.code ? '' : ' Change the code of the server for it, not the pack.'} Use only calls that you are sure exist in my server software, and ask if something important is unclear.`, `แพ็กกับโค้ดของเซิร์ฟเวอร์ทำงานคู่กัน เชื่อมสองส่วนนี้ก่อน:
1. ถ้าคุณเปิดไฟล์ได้ เช่น Claude Code, Codex, Gemini CLI หรือ Cursor: หาแพ็ก (\`manifest.json\` มี id \`${p.pack.id}\`) และโค้ดของเซิร์ฟเวอร์ ค้นหา ${list(traces(p))} ในโค้ด และคำสั่งที่สร้างหรือส่งฟอร์ม ไฟล์ build จะบอกว่าใช้ซอฟต์แวร์เซิร์ฟเวอร์อะไร อ่านสิ่งที่เจอก่อนแก้
   ถ้าเปิดไฟล์ไม่ได้: ถามว่าใช้ซอฟต์แวร์เซิร์ฟเวอร์อะไร และขอโค้ดส่วนที่เปิดเมนูและรับการกดปุ่ม ถ้ายังไม่มี ให้เสนอเขียนให้
2. รวมสองฝั่งเป็นตารางเดียว: แต่ละเมนู โค้ดเปิดที่ไหน และแต่ละปุ่มควรทำอะไรตามที่บอกไว้ด้านบน กับโค้ดทำอะไรจริง
3. หาสิ่งที่ไม่ตรงกัน: เมนูที่ไม่เคยถูกเปิด ปุ่มที่ไม่มีโค้ดรองรับหรือพาไปผิดที่ ลำดับไม่ตรง จำนวนปุ่มไม่ครบ ชื่อฟอร์มไม่ตรง
4. สรุปสั้น ๆ ด้วยคำง่าย ๆ สำหรับคนที่อาจไม่ใช่โปรแกรมเมอร์: โปรเจกต์ประกอบด้วยอะไร แต่ละเมนูเริ่มจากผู้เล่นทำอะไรจนถึงผลลัพธ์ อะไรใช้ได้แล้ว อะไรยังขาด และควรทำอะไรต่อ

จากนั้นทำตามคำขอ${p.code ? '' : ' โดยแก้โค้ดของเซิร์ฟเวอร์ ไม่ใช่แพ็ก'} ใช้เฉพาะคำสั่งที่แน่ใจว่ามีในซอฟต์แวร์เซิร์ฟเวอร์ และถามถ้ามีเรื่องสำคัญที่ไม่ชัดเจน`)

export function buildPrompt(p: PromptInput): string {
  const say: Say = (en, th) => (p.language === 'th' ? th : en), files = p.code?.files ?? [], section = (en: string, th: string, inside: string): string => `# ${say(en, th)}\n${inside}`
  const parts = [
    say('This is my project for Minecraft: Bedrock Edition: a resource pack with menus, and the server that opens them. Read all of it, my request stands at the end.', 'นี่คือโปรเจกต์ Minecraft: Bedrock Edition มีรีซอร์สแพ็กที่มีเมนู และเซิร์ฟเวอร์ที่เปิดเมนูเหล่านั้น อ่านให้ครบ คำขออยู่ท้ายสุด ตอบเป็นภาษาไทย'),
    section('Project', 'โปรเจกต์', [`- ${say('Pack', 'แพ็ก')}: ${p.pack.name}${p.pack.description ? `, ${p.pack.description}` : ''}`, `- ${say('Version', 'เวอร์ชัน')}: ${p.pack.version}`, `- ${say('Id', 'id')}: \`${p.pack.id}\``,
      ...(p.menus.length ? [`- ${say('Menus and texts on the screen', 'เมนูและข้อความบนหน้าจอ')}: ${list(p.menus.map((m) => m.name))}`] : []), ...(p.forms.length ? [`- ${say('Data-driven forms', 'ฟอร์มแบบ data-driven')}: ${list(p.forms.map((f) => f.name))}`] : [])].join('\n')),
    section('Structure of the pack', 'โครงสร้างของแพ็ก', p.files.map((f) => `- \`${f.path}\`: ${say(...f.about)}`).join('\n')),
    section('How it works', 'หลักการทำงาน', [
      ...(p.menus.length ? [
        say('A resource pack draws the menus. The server only sends an ordinary form with a title, a text and buttons.', 'รีซอร์สแพ็กเป็นตัววาดเมนู เซิร์ฟเวอร์ส่งแค่ฟอร์มธรรมดาที่มีชื่อ ข้อความ และปุ่ม'),
        say('The title begins with a mark such as `ui:shop:`. The pack finds its menu by that, so keep titles exactly. Without the mark players see the gray form of the game.', 'ชื่อฟอร์มขึ้นต้นด้วยคำนำหน้า เช่น `ui:shop:` แพ็กใช้คำนี้หาเมนู จึงต้องคงชื่อไว้ให้ตรง ถ้าไม่มี ผู้เล่นจะเห็นฟอร์มสีเทาของเกม'),
        say('Buttons have no ids. A press sends back the number of the button, counted from 0. So keep the order and the count, and fill up with empty texts.', 'ปุ่มไม่มี id เมื่อกดจะส่งหมายเลขปุ่มกลับมา นับจาก 0 จึงต้องคงลำดับและจำนวนไว้ และเติมปุ่มที่ข้อความว่างให้ครบ'),
        say('A press closes the menu. To show another one, the server sends the next form.', 'กดแล้วเมนูจะปิด ถ้าจะแสดงเมนูอื่น เซิร์ฟเวอร์ต้องส่งฟอร์มถัดไป'),
      ] : []),
      ...(p.forms.length ? [say('Data-driven forms are drawn by the game itself and stay open. Inputs and buttons have the names below. They need server software with `CustomForm` and `MessageBox`. Others can send a normal form with the same rows.', 'ฟอร์มแบบ data-driven เกมเป็นตัววาดเองและเปิดค้างไว้ ช่องกรอกและปุ่มมีชื่อตามด้านล่าง ต้องใช้ซอฟต์แวร์เซิร์ฟเวอร์ที่มี `CustomForm` และ `MessageBox` ถ้าไม่มีให้ส่งฟอร์มธรรมดาที่มีแถวเหมือนกัน')] : []),
      say('The pack only shows things. Money, permissions and everything that changes belong into the code of the server, which also checks again after a press.', 'แพ็กมีหน้าที่แสดงผลเท่านั้น เรื่องเงิน สิทธิ์ และทุกอย่างที่เปลี่ยนได้อยู่ในโค้ดของเซิร์ฟเวอร์ ซึ่งต้องตรวจซ้ำหลังกดปุ่มด้วย'),
      say('`§` with a letter is a color, `\\n` a new line, and names in braces such as `{coins}` are filled in by the server.', '`§` กับตัวอักษรคือสี `\\n` คือขึ้นบรรทัดใหม่ และชื่อในวงเล็บปีกกา เช่น `{coins}` เซิร์ฟเวอร์เป็นตัวใส่ค่า'),
    ].map((l) => `- ${l}`).join('\n')),
    section('Workflow', 'ขั้นตอนการทำงาน', [
      say('I change the pack in an editor called Sponge and export it as `.mcpack`. The version in `manifest.json` must go up each time, or players keep the old pack.', 'แก้แพ็กในโปรแกรมชื่อ Sponge แล้วส่งออกเป็น `.mcpack` ต้องเพิ่มเวอร์ชันใน `manifest.json` ทุกครั้ง ไม่อย่างนั้นผู้เล่นจะยังใช้แพ็กเก่า'),
      say('The server has the pack in its folder for resource packs, and players load it when they join.', 'เซิร์ฟเวอร์มีแพ็กอยู่ในโฟลเดอร์รีซอร์สแพ็ก ผู้เล่นโหลดตอนเข้าเซิร์ฟเวอร์'),
      say('A player does something, such as a command, an item or an NPC. The code of the server fills in the texts and sends the form.', 'ผู้เล่นทำบางอย่าง เช่น ใช้คำสั่ง ไอเทม หรือ NPC โค้ดของเซิร์ฟเวอร์ใส่ข้อความแล้วส่งฟอร์ม'),
      say('The game shows it with the look of the pack, and the player presses a button.', 'เกมแสดงฟอร์มด้วยหน้าตาจากแพ็ก แล้วผู้เล่นกดปุ่ม'),
      say('The code gets the answer, checks it, does its work, and sends the next form if there is one.', 'โค้ดได้รับคำตอบ ตรวจสอบ ทำงาน แล้วส่งฟอร์มถัดไปถ้ามี'),
    ].map((l, i) => `${i + 1}. ${l}`).join('\n')),
    way(say, p) && section('The way through the menus', 'เส้นทางของเมนู', way(say, p)),
    p.menus.length > 0 && section('What each menu does', 'แต่ละเมนูทำอะไร', p.menus.map((m) => menu(say, m)).join('\n\n')),
    p.forms.length > 0 && section('What each data-driven form does', 'แต่ละฟอร์ม data-driven ทำอะไร', p.forms.map((f) => form(say, f)).join('\n\n')),
    p.pictures.length > 0 && section('Pictures', 'รูป', `${say('Written without ending, for example on buttons.', 'เขียนโดยไม่มีนามสกุล เช่น บนปุ่ม')}\n${folders(p.pictures).join('\n')}`),
    p.rest.length > 0 && section('What else is in the pack', 'สิ่งอื่นในแพ็ก', p.rest.map((l) => `- ${say(...l)}`).join('\n')),
    p.code && section('Code of the pack', 'โค้ดของแพ็ก', [
      ...files.map((f) => `\`${f.path}\`${f.left.length ? say(`, without ${f.left.length} entries that belong to other menus`, ` ไม่รวม ${f.left.length} รายการของเมนูอื่น`) : ''}:\n\`\`\`json\n${f.text.trim()}\n\`\`\``),
      ...p.code.forms.map((f) => `\`forms/${f.name}.json\`:\n\`\`\`json\n${f.text.trim()}\n\`\`\``),
      ...(p.code.shared.length ? [say(`Other menus use these entries too: ${list(p.code.shared)}. To change only this menu, make a new entry based on one of them.`, `เมนูอื่นใช้รายการเหล่านี้ด้วย: ${list(p.code.shared)} ถ้าจะเปลี่ยนเฉพาะเมนูนี้ ให้สร้างรายการใหม่ที่ต่อยอดจากรายการเดิม`)] : []),
      ...(p.code.game.length ? [say(`From the game itself you can build on ${list(p.code.game)}.`, `จากตัวเกม ต่อยอดได้จาก ${list(p.code.game)}`)] : []),
      ...(p.code.mistakes.length ? [`${say('My editor reports these mistakes:', 'โปรแกรมแก้ไขแจ้งข้อผิดพลาดเหล่านี้:')}\n${p.code.mistakes.map((m) => `- ${m}`).join('\n')}`] : []),
    ].join('\n\n')),
    files.length > 0 && section('Rules for the design', 'กฎของดีไซน์', rules(say)),
    p.code && section('How to change the pack', 'วิธีแก้แพ็ก', answer(say, files.length > 0, p.code.forms.length > 0)),
    section('Connect it with my server', 'เชื่อมกับเซิร์ฟเวอร์', connect(say, p)),
    section('Read more', 'อ่านเพิ่มเติม', links(say, p.forms.length > 0, p.menus.length > 0)),
  ]
  return withRequest(`${parts.filter(Boolean).join('\n\n')}\n`, p.request)
}

const REQUEST = /^# (My request|คำขอ)$/gm
const NOTHING: Both = ['Connect the pack with my server as described, show me the table and the summary, and then ask me what I want to do.', 'เชื่อมแพ็กกับเซิร์ฟเวอร์ตามที่อธิบาย แสดงตารางและบทสรุปให้ดู แล้วถามว่าอยากทำอะไรต่อ']
/** Where the last part of a prompt begins, or -1 if somebody took it out. */
const requestAt = (text: string): number => [...text.matchAll(REQUEST)].at(-1)?.index ?? -1
/** What a prompt asks for in the end. Empty if that is only what Sponge wrote itself. */
export function requestIn(text: string): string {
  const at = requestAt(text), said = at < 0 ? '' : text.slice(at).split('\n').slice(1).join('\n').trim()
  return NOTHING.includes(said) ? '' : said
}
/** The same prompt with another request at its end. Everything else that somebody wrote into it stays. */
export function withRequest(text: string, request: string): string {
  const at = requestAt(text), before = (at < 0 ? text : text.slice(0, at)).trimEnd(), thai = text.includes('# โครงสร้างของแพ็ก')
  return `${before}\n\n# ${thai ? 'คำขอ' : 'My request'}\n${request.trim() || NOTHING[Number(thai)]!}\n`
}
