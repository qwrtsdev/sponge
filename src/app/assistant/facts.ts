import type { Both, MenuFacts, PromptInput } from '../../core/assistant/prompt.ts'
import { buttonsOf } from '../../core/forms/code.ts'
import { formName, formsOf, isFormFile, writeForm } from '../../core/forms/form.ts'
import { stringify, type Json, type JsonObject } from '../../core/json.ts'
import { readTable } from '../../core/pack/lang.ts'
import type { Pack } from '../../core/pack/pack.ts'
import { soundsOf } from '../../core/pack/sounds.ts'
import { isAlphabet, pageOf, usedFields } from '../../core/pixel/glyphs.ts'
import { FIELDS, STATES, WIDTHS, type Card } from '../../core/templates/cards.ts'
import { layoutOf, placesOf, withoutProgress, type LayoutId } from '../../core/templates/menus.ts'
import { openingOf } from '../../core/templates/opening.ts'
import type { Input } from '../../core/templates/servers.ts'
import type { El } from '../../core/ui/build.ts'
import type { Finding } from '../../core/ui/check.ts'
import { isObject, type Library } from '../../core/ui/library.ts'
import { openScreen } from '../../core/ui/screen.ts'
import { sampleOf, type Scene } from '../ui/scenes.ts'
import { CARD_TEXTS } from '../ui/sent.ts'

/** What a player sees in each menu, and which button is which. */
const ABOUT: Record<LayoutId, Both> = {
  lobby: ['a lobby over the whole screen: five tabs at the top (buttons 0 to 4), an item and the season on the left (5 and 6), the player in the middle with the game mode and the big play button below (7 and 8), and three cards on the right (9 to 11)', 'ล็อบบี้เต็มจอ แท็บห้าอันด้านบน (ปุ่ม 0 ถึง 4) ไอเทมกับซีซันทางซ้าย (5 และ 6) ตัวผู้เล่นตรงกลาง ใต้ตัวมีโหมดเกมและปุ่มเล่นใหญ่ (7 และ 8) และการ์ดสามใบทางขวา (9 ถึง 11)'],
  store: ['a store over the whole screen: up to eight categories at the left edge (buttons 0 to 7), the text at the top right, for example for the money, and up to thirty cards, five in a row (8 to 37)', 'ร้านค้าเต็มจอ หมวดหมู่ไม่เกินแปดที่ขอบซ้าย (ปุ่ม 0 ถึง 7) ข้อความมุมขวาบน เช่น จำนวนเงิน และการ์ดไม่เกินสามสิบใบ แถวละห้า (8 ถึง 37)'],
  pass: ['a battle pass over the whole screen: five steps (buttons 0 to 4, their number is the count), one page back and forward (5 and 6), a bar that the text of the form fills (the color codes in front of it are the percent), and two wide buttons below (7 and 8)', 'แบทเทิลพาสเต็มจอ ห้าขั้น (ปุ่ม 0 ถึง 4 หมายเลขขั้นคือช่องจำนวน) หน้าก่อนและหน้าถัดไป (5 และ 6) แถบที่ข้อความของฟอร์มกำหนด (โค้ดสีหน้าข้อความคือเปอร์เซ็นต์) และปุ่มกว้างสองปุ่มด้านล่าง (7 และ 8)'],
  featured: ['a big picture at the top (button 0), up to eight cards in rows of two (1 to 8), and the text in one line at the bottom', 'รูปใหญ่ด้านบน (ปุ่ม 0) การ์ดไม่เกินแปดใบ แถวละสอง (1 ถึง 8) และข้อความหนึ่งบรรทัดด้านล่าง'],
  news: ['a picture, which belongs to button 0, a text that scrolls, and two answers at the bottom (0 and 1)', 'รูปซึ่งเป็นของปุ่ม 0 ข้อความที่เลื่อนได้ และคำตอบสองปุ่มด้านล่าง (0 และ 1)'],
  stats: ['the player with the text on the left, two tabs (buttons 0 and 1), and up to 24 lines with a name and a number (2 to 25), which nobody can press', 'ตัวผู้เล่นกับข้อความทางซ้าย แท็บสองอัน (ปุ่ม 0 และ 1) และบรรทัดชื่อกับตัวเลขไม่เกิน 24 บรรทัด (2 ถึง 25) ซึ่งกดไม่ได้'],
  reward: ['a reward that appears with light: the picture of button 0, the text below it, and two buttons (0 and 1)', 'รางวัลที่ปรากฏพร้อมแสง ใช้รูปของปุ่ม 0 ข้อความด้านล่าง และสองปุ่ม (0 และ 1)'],
  sections: ['cards under headings: three pictures (buttons 0 to 2) and two wide ones (3 and 4)', 'การ์ดใต้หัวข้อ รูปสามใบ (ปุ่ม 0 ถึง 2) และแถวกว้างสองแถว (3 และ 4)'],
  map: ['points on a picture of a map. The name and the note of a button stand at the pointer', 'จุดบนรูปแผนที่ ชื่อและโน้ตของปุ่มอยู่ที่ตัวชี้'],
  grid: ['nine tiles, three in a row, each with a picture above its text', 'เก้าช่อง แถวละสาม แต่ละช่องมีรูปอยู่เหนือข้อความ'], free: ['buttons at the places where I drew them, each with a picture and a text', 'ปุ่มตามตำแหน่งที่วาดไว้ แต่ละปุ่มมีรูปและข้อความ'],
  games: ['big pictures, four in a row, each with its name at the bottom', 'รูปใหญ่ แถวละสี่ มีชื่ออยู่ด้านล่างของรูป'], maps: ['four wide pictures of maps to vote for, each with its name and votes', 'รูปแผนที่กว้างสี่รูปให้โหวต แต่ละรูปมีชื่อและคะแนน'],
  overview: ['one big picture on the left (button 0), a wide one (1) and two small ones (2 and 3) on the right', 'รูปใหญ่ทางซ้าย (ปุ่ม 0) รูปกว้าง (1) และรูปเล็กสองรูป (2 และ 3) ทางขวา'], shop: ['five categories at the top (buttons 0 to 4), a line of text, for example for the money, and twelve goods below (5 to 16)', 'หมวดหมู่ห้าหมวดด้านบน (ปุ่ม 0 ถึง 4) บรรทัดข้อความ เช่น จำนวนเงิน และสินค้าสิบสองชิ้นด้านล่าง (5 ถึง 16)'],
  rewards: ['seven days, one button for each (0 to 6)', 'เจ็ดวัน วันละหนึ่งปุ่ม (0 ถึง 6)'], chest: ['a chest that is really a form. The number of a button is its place, from the top left, and its text is the note at the pointer', 'กล่องที่จริงแล้วเป็นฟอร์ม หมายเลขปุ่มคือตำแหน่งช่อง นับจากซ้ายบน และข้อความคือโน้ตที่ตัวชี้'],
  large_chest: ['a large chest that is really a form. The number of a button is its place, from the top left, and its text is the note at the pointer', 'กล่องใหญ่ที่จริงแล้วเป็นฟอร์ม หมายเลขปุ่มคือตำแหน่งช่อง นับจากซ้ายบน และข้อความคือโน้ตที่ตัวชี้'], real_chest: ['my window over a real chest, with real items in it', 'หน้าต่างของแพ็กบนกล่องจริง มีไอเทมจริงอยู่ข้างใน'],
  list: ['the buttons as lines on the left, and the text on the right', 'ปุ่มเป็นบรรทัดทางซ้าย และข้อความทางขวา'], wide: ['wide rows with a picture in a frame, for example for friends', 'แถวกว้างพร้อมรูปในกรอบ เช่น รายชื่อเพื่อน'], quests: ['rows with a progress bar. The color codes in front of a text are the percent: `§0§6§5§r` is 65', 'แถวที่มีแถบความคืบหน้า รหัสสีหน้าข้อความคือเปอร์เซ็นต์: `§0§6§5§r` คือ 65'],
  profile: ['the figure of the player with the text on the left, and the buttons on the right', 'ตัวละครของผู้เล่นกับข้อความทางซ้าย และปุ่มทางขวา'], question: ['a text with up to three answers', 'ข้อความกับคำตอบไม่เกินสามข้อ'], confirm: ['a question with two answers', 'คำถามที่มีสองคำตอบ'], input: ['fields that the player fills in, and a button that sends them', 'ช่องให้ผู้เล่นกรอก และปุ่มส่ง'],
}
const OTHER: Record<Scene['kind'], Both> = {
  form: ['a text and a list of buttons', 'ข้อความและรายการปุ่ม'], confirm: ABOUT.confirm, input: ABOUT.input, chest: ABOUT.real_chest, hud: ['texts on the screen while somebody plays', 'ข้อความบนหน้าจอระหว่างเล่น'], toast: ['a notification that slides in at the top', 'การแจ้งเตือนที่เลื่อนเข้ามาด้านบน'],
  npc: ['what an NPC says, with its figure and up to six answers', 'คำพูดของ NPC พร้อมตัวละครและคำตอบไม่เกินหกข้อ'], loading: ['a picture while the world loads', 'ภาพระหว่างโหลดโลก'], pause: ['the menu that comes with Esc', 'เมนูที่ขึ้นเมื่อกด Esc'], element: ['one element', 'หนึ่งองค์ประกอบ'],
}
/** The names in brackets are those of the game's protocol, which every server software builds on. */
const SENDS: Record<Scene['kind'], Both> = {
  form: ['a form with buttons (type `form`)', 'ฟอร์มแบบมีปุ่ม (ชนิด `form`)'], confirm: ['a question with two buttons (type `modal`)', 'คำถามสองปุ่ม (ชนิด `modal`)'], input: ['a form with fields (type `custom_form`)', 'ฟอร์มกรอกข้อมูล (ชนิด `custom_form`)'], chest: ['a chest, a barrel or a minecart with a chest', 'กล่อง ถัง หรือรถรางมีกล่อง'],
  hud: ['titles, an action bar and a scoreboard, here', 'ไตเติล แอ็กชันบาร์ และสกอร์บอร์ด ในที่นี้'], toast: ['a toast', 'toast'], npc: ['the dialog of an NPC', 'บทสนทนาของ NPC'], loading: ['the player into a world', 'ผู้เล่นเข้าโลก'], pause: ['nothing, because the pack alone changes this menu', 'ไม่ต้องส่งอะไร เพราะแพ็กเปลี่ยนเมนูนี้เอง'], element: ['something', 'บางอย่าง'],
}

type Numbered = { number: MenuFacts['buttons'][number]['number']; b: Scene['buttons'][number] }
const numbered = (s: Scene): Numbered[] => { let n = 0; return s.buttons.map((b) => ({ number: b.kind ? null : s.kind === 'confirm' ? (['first', 'second'] as const)[n++]! : n++, b })) }
const quoted = (t: string): string => `\`${t.replace(/`/g, "'").replace(/\n/g, '\\n')}\``, isMenu = (s: Scene): boolean => s.kind === 'form' || s.kind === 'confirm' || s.kind === 'input'

/** What each row of a form with fields asks for, and what the code hears. */
function rowFacts(r: Input, i: number): Both {
  const t = quoted(r.text), v = r.value ?? '', all = (r.options ?? []).map(quoted).join(', '), row: Both = [`Row ${i}`, `แถว ${i}`]
  const say = (en: string, th: string): Both => [`${row[0]} ${en}`, `${row[1]} ${th}`]
  switch (r.kind) {
    case 'input': return say(`is the text field ${t}. The player types something, and the answer is the text.${v ? ` While it is empty it shows ${quoted(v)}.` : ''}`, `คือช่องข้อความ ${t} ผู้เล่นพิมพ์ คำตอบคือข้อความนั้น${v ? ` ตอนว่างแสดง ${quoted(v)}` : ''}`)
    case 'toggle': return say(`is the switch ${t}. The player turns it on or off, and the answer is true or false. It begins ${v === 'true' ? 'on' : 'off'}.`, `คือสวิตช์ ${t} ผู้เล่นเปิดหรือปิด คำตอบคือ true หรือ false เริ่มต้น${v === 'true' ? 'เปิด' : 'ปิด'}`)
    case 'slider': return say(`is the slider ${t}. The player picks a number from ${r.options?.[0] ?? 0} to ${r.options?.[1] ?? 100}, and the answer is that number. It begins at ${v || 0}.`, `คือแถบเลื่อน ${t} ผู้เล่นเลือกตัวเลข ${r.options?.[0] ?? 0} ถึง ${r.options?.[1] ?? 100} คำตอบคือตัวเลขนั้น เริ่มต้นที่ ${v || 0}`)
    case 'dropdown': case 'step_slider': return say(`is the ${r.kind === 'dropdown' ? 'dropdown' : 'slider with steps'} ${t}. The player picks one of ${all}, and the answer is its place, counted from 0.${v ? ` It begins with ${quoted(v)}.` : ''}`, `คือ${r.kind === 'dropdown' ? 'ดรอปดาวน์' : 'แถบเลื่อนแบบขั้น'} ${t} ผู้เล่นเลือกหนึ่งใน ${all} คำตอบคือลำดับ นับจาก 0${v ? ` เริ่มต้นที่ ${quoted(v)}` : ''}`)
    case 'divider': return say('is a line and asks for nothing.', 'คือเส้นคั่น ไม่มีคำตอบ')
    default: return say(`is the ${r.kind === 'header' ? 'heading' : 'text'} ${t} and asks for nothing.`, `คือ${r.kind === 'header' ? 'หัวเรื่อง' : 'ข้อความ'} ${t} ไม่มีคำตอบ`)
  }
}

const CARD_WORDS: Record<(typeof CARD_TEXTS)[number], Both> = { second: ['second line', 'บรรทัดที่สอง'], price: ['price', 'ราคา'], count: ['count', 'จำนวน'], tag: ['tag', 'ป้าย'], note: ['note', 'โน้ต'] }
/** What a card has besides its name, as the end of a sentence. */
function cardFacts(c: Card): Both {
  const all = CARD_TEXTS.filter((f) => c[f]), said = (at: 0 | 1): string => [...all.map((f) => `${CARD_WORDS[f][at]} ${quoted(c[f]!)}`), ...(c.rarity ? [`rarity ${c.rarity}`] : []), ...(c.state && c.state !== 'normal' ? [`state ${6 + STATES.indexOf(c.state)} (${c.state})`] : [])].join(', ')
  return all.length || c.rarity || c.state ? [`, ${said(0)}`, ` ${said(1)}`] : ['', '']
}
/** How the values get into one text. An assistant needs every number, or nothing fits. */
const HOW_CARDS: Both = [
  `The buttons are cards: the text of each button holds several values, and the pack cuts it apart by its length in UTF-8 bytes. Build it like this: \`§\` and the rarity (0 to 5), \`§\` and the state (6 normal, 7 locked, 8 chosen, 9 done), then ${FIELDS.join(', ')} with exactly ${FIELDS.map((f) => WIDTHS[f]).join(', ')} bytes, then the note with any length. Each of the ${FIELDS.length} fields begins with \`§r\`. Cut a value that is too long at a whole letter, and fill a short one up with spaces. If an odd number of bytes is missing, put one more \`§r\` before the spaces. An empty place is an empty text. Write one function for this, and use it for every button.`,
  `ปุ่มเป็นการ์ด ข้อความของแต่ละปุ่มมีหลายค่า และแพ็กตัดแยกตามความยาวเป็นไบต์ UTF-8 สร้างแบบนี้: \`§\` กับความหายาก (0 ถึง 5) \`§\` กับสถานะ (6 ปกติ 7 ล็อก 8 เลือกอยู่ 9 เสร็จแล้ว) ตามด้วย ${FIELDS.join(', ')} ยาว ${FIELDS.map((f) => WIDTHS[f]).join(', ')} ไบต์พอดี แล้วต่อด้วยโน้ตยาวเท่าไรก็ได้ ทั้ง ${FIELDS.length} ช่องขึ้นต้นด้วย \`§r\` ค่าที่ยาวเกินให้ตัดที่ตัวอักษรเต็มตัว ค่าที่สั้นให้เติมช่องว่าง ถ้าขาดเป็นจำนวนคี่ให้ใส่ \`§r\` เพิ่มหนึ่งครั้งก่อนช่องว่าง ช่องที่ว่างส่งข้อความว่าง เขียนฟังก์ชันเดียวแล้วใช้กับทุกปุ่ม`,
]

function menuFacts(s: Scene, scenes: readonly Scene[]): MenuFacts {
  const more: Both[] = [], layout = layoutOf(s.title)
  const buttons = numbered(s).map(({ number, b }) => ({ number, text: b.text, picture: b.picture, ...(b.card ? { card: cardFacts(b.card) } : {}), to: b.to ?? '', missing: !!b.to && b.to !== '<' && !scenes.some((x) => x.name === b.to), when: b.when, each: b.each }))
  if (s.buttons.some((b) => b.card)) more.push(HOW_CARDS)
  // empty places at the end are told in one sentence
  while (buttons.length && !buttons.at(-1)!.text && !buttons.at(-1)!.picture) buttons.pop()
  if (s.kind === 'input') s.inputs?.forEach((r, i) => more.push(rowFacts(r, i)))
  if (s.kind === 'chest') s.buttons.forEach((b, i) => { if (b.picture) more.push([`Place ${i} holds the item ${quoted(b.picture)}${b.text ? ` with the name ${quoted(withoutProgress(b.text))}` : ''}.`, `ช่อง ${i} มีไอเทม ${quoted(b.picture)}${b.text ? ` ชื่อ ${quoted(withoutProgress(b.text))}` : ''}`]) })
  if (s.kind === 'hud') {
    if (s.subtitle) more.push([`The subtitle ${quoted(s.subtitle)} stands below the title for a moment.`, `ซับไตเติล ${quoted(s.subtitle)} อยู่ใต้ไตเติลชั่วครู่`])
    if (s.actionbar) more.push([`The line above the hotbar shows ${quoted(s.actionbar)}. The server sends it as an action bar, again and again if it should stay.`, `บรรทัดเหนือแถบไอเทมแสดง ${quoted(s.actionbar)} เซิร์ฟเวอร์ส่งเป็นแอ็กชันบาร์ และส่งซ้ำถ้าต้องการให้ค้าง`])
    if (s.sidebar.title) more.push([`The scoreboard on the right has the heading ${quoted(s.sidebar.title)} and the lines ${s.sidebar.lines.filter(Boolean).map(quoted).join(', ')}. It stays until the server takes it away.`, `สกอร์บอร์ดทางขวามีหัวข้อ ${quoted(s.sidebar.title)} และบรรทัด ${s.sidebar.lines.filter(Boolean).map(quoted).join(', ')} อยู่จนกว่าเซิร์ฟเวอร์จะเอาออก`])
    if (s.boss.text) more.push([`A boss bar at the top says ${quoted(s.boss.text)} and is ${s.boss.fill} percent full.`, `แถบบอสด้านบนเขียนว่า ${quoted(s.boss.text)} และเต็ม ${s.boss.fill} เปอร์เซ็นต์`])
    if (s.chat.length) more.push([`The chat shows messages such as ${s.chat.map(quoted).join(', ')}.`, `แชตแสดงข้อความ เช่น ${s.chat.map(quoted).join(', ')}`])
  }
  const all = JSON.stringify([s.title, s.text, s.buttons, s.actionbar, s.sidebar])
  for (const [name, value] of Object.entries(s.values ?? {})) if (all.includes(`{${name}}`)) more.push([`The server puts a value in place of \`{${name}}\`, for example ${quoted(String(value))}.`, `เซิร์ฟเวอร์ใส่ค่าแทน \`{${name}}\` เช่น ${quoted(String(value))}`])
  const openers = scenes.flatMap((o) => (o === s || !isMenu(o) ? [] : numbered(o).filter(({ b }) => b.to === s.name).map(({ number, b }) => ({ menu: o.name, button: String(number ?? ''), text: withoutProgress(b.text) }))))
  return {
    name: s.name, about: s.kind === 'form' && layout ? ABOUT[layout] : OTHER[s.kind], sends: SENDS[s.kind], title: s.title, text: s.kind === 'input' || s.kind === 'hud' || s.kind === 'chest' ? '' : s.text, places: s.kind === 'form' ? placesOf(s.title, s.buttons.length) : 0,
    buttons: isMenu(s) && s.kind !== 'input' ? buttons : s.kind === 'npc' ? buttons : [], more, openers, starts: isMenu(s) && !openers.length,
  }
}

/** The outermost entries of the pack that the menu of an example is made of, on computers and on phones. */
export function entriesOf(pack: Pack, library: Library, scene: Scene): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>(), add = (file: string, key: unknown): void => { if (typeof key === 'string' && pack.has(file) && key in (pack.json(file) as JsonObject)) out.set(file, (out.get(file) ?? new Set()).add(key)) }
  // the other menus of a pack are there as well, only hidden
  const elsewhere = (el: El): boolean => { for (let a: El | null = el; a; a = a.parent) if (!a.visible && a.chain.some((c) => c.body.$mark !== undefined)) return true; return false }
  for (const phone of [false, true]) {
    const { sample, root } = sampleOf(scene, { $desktop_screen: !phone, $pocket_screen: phone, $touch: phone })
    for (const el of openScreen(library, root, { width: 480, height: 270, sample }).all) {
      if (elsewhere(el)) continue
      if (el.where) add(el.where.file, el.where.path[0])
      for (const c of el.chain) add(c.file, c.path[0])
    }
  }
  // movements are only named in texts such as "@menus.fade_in"
  const todo = [...out].flatMap(([f, keys]) => [...keys].map((k) => [f, k] as const))
  for (const [file, key] of todo) for (const [, ns, name] of JSON.stringify((pack.json(file) as JsonObject)[key] ?? null).matchAll(/"@(\w+)\.([\w.]+)"/g)) {
    const at = pack.paths().find((p) => /^ui\/.*\.json$/.test(p) && (pack.json(p) as JsonObject | undefined)?.namespace === ns), k = at && Object.keys(pack.json(at) as JsonObject).find((x) => x.split('@')[0] === name)
    if (at && k && !out.get(at)?.has(k)) add(at, k), todo.push([at, k])
  }
  return out
}

const VANILLA: Record<string, Both> = {
  server_form: ['hides the normal form of the game and shows a menu of the pack when the title has its mark', 'ซ่อนฟอร์มปกติของเกม แล้วแสดงเมนูของแพ็กเมื่อชื่อมีคำนำหน้าของเมนูนั้น'], popup_dialog: ['hides the normal question with two buttons and shows the one of the pack when the title has its mark', 'ซ่อนคำถามสองปุ่มปกติ แล้วแสดงของแพ็กเมื่อชื่อมีคำนำหน้า'],
  chests: ['draws the window over real chests: their slots, the title and the frame', 'วาดหน้าต่างบนกล่องจริง: ช่อง ชื่อ และกรอบ'], pieces: ['holds the pieces that the changed screens of the game are made of', 'เก็บชิ้นส่วนที่หน้าจอของเกมซึ่งถูกเปลี่ยนใช้'],
  chest_screen: ['puts the window of the pack over chests whose name has its mark', 'ใส่หน้าต่างของแพ็กบนกล่องที่ชื่อมีคำนำหน้า'], pocket_containers: ['puts the window of the pack over such chests on phones', 'ใส่หน้าต่างของแพ็กบนกล่องแบบนั้นบนมือถือ'], hud_screen: ['changes the texts and bars on the screen while somebody plays', 'เปลี่ยนข้อความและแถบบนหน้าจอระหว่างเล่น'],
  scoreboards: ['changes how the scoreboard looks', 'เปลี่ยนหน้าตาสกอร์บอร์ด'], toast_screen: ['changes how notifications look', 'เปลี่ยนหน้าตาการแจ้งเตือน'], npc_interact_screen: ['changes how the dialog of an NPC looks', 'เปลี่ยนหน้าตาบทสนทนา NPC'], progress_screen: ['changes the loading screen', 'เปลี่ยนหน้าจอโหลด'], pause_screen: ['changes the menu that comes with Esc', 'เปลี่ยนเมนูที่ขึ้นเมื่อกด Esc'],
}
const FOLDERS: [RegExp, string, Both][] = [
  [/^manifest\.json$/, 'manifest.json', ['names the pack. The id tells the game which pack it is, and a higher version makes players load it again', 'ระบุตัวแพ็ก id บอกเกมว่าเป็นแพ็กไหน และเวอร์ชันที่สูงขึ้นทำให้ผู้เล่นโหลดใหม่']],
  [/^ui\/_ui_defs\.json$/, 'ui/_ui_defs.json', ['tells the game which other files in `ui/` it has to read', 'บอกเกมว่าต้องอ่านไฟล์อื่นไฟล์ไหนใน `ui/`']], [/^forms\//, 'forms/', ['holds the plans of the data-driven forms. My editor turns them into code for the server, and the game does not read them', 'เก็บแบบร่างของฟอร์ม data-driven โปรแกรมแก้ไขแปลงเป็นโค้ดของเซิร์ฟเวอร์ เกมไม่อ่านไฟล์นี้']],
  [/^textures\//, 'textures/', ['holds the pictures that menus and buttons show', 'เก็บรูปที่เมนูและปุ่มแสดง']], [/^font\//, 'font/', ['holds own characters that any text can show', 'เก็บตัวอักษรที่สร้างเอง ใส่ในข้อความใดก็ได้']], [/^sounds\//, 'sounds/', ['holds the sounds that menus and the server play', 'เก็บเสียงที่เมนูและเซิร์ฟเวอร์เล่น']],
  [/^texts\//, 'texts/', ['holds translations, which the game chooses by the language of the player', 'เก็บคำแปล เกมเลือกตามภาษาของผู้เล่น']], [/^particles\//, 'particles/', ['holds effects', 'เก็บเอฟเฟกต์']],
]
/** What a file does. For the menus also which element draws which of them. */
function aboutOf(pack: Pack, path: string): Both {
  const known = VANILLA[/^ui\/(\w+)\.json$/.exec(path)?.[1] ?? '']
  if (known) return known
  const own = (isObject(pack.json(path) ?? undefined) ? pack.json(path) : {}) as JsonObject, names = Object.keys(own).filter((k) => k !== 'namespace').map((k) => k.split('@')[0]!), has = (n: string): boolean => names.includes(n), drawn: string[] = []
  const visit = (v: Json): void => { if (Array.isArray(v)) v.forEach(visit); else if (isObject(v)) { if (typeof v.$mark === 'string' && typeof v.$body === 'string') drawn.push(`\`${v.$mark}\` ${v.$body.split('.').pop()}`); Object.values(v).forEach(visit) } }
  visit(own)
  if (!drawn.length) return [`draws ${names.slice(0, 12).join(', ')}`, `วาด ${names.slice(0, 12).join(', ')}`]
  const parts = (th: boolean): string => [has('window') && (th ? '`window` วาดกรอบ ชื่อ และปุ่มปิดของทุกเมนู' : '`window` draws the frame, the title and the close button of all of them'), has('button') && (th ? '`button` ทำให้ช่องกดได้และส่งหมายเลข' : '`button` makes a place pressable and sends its number')].filter(Boolean).join(th ? ' และ ' : ', and ')
  return [`draws the menus. \`menus_root\` reads the title and shows the one with that mark: ${drawn.map((d) => d.replace(' ', ' is drawn by ')).join(', ')}. ${parts(false)}`, `วาดเมนู \`menus_root\` อ่านชื่อแล้วแสดงเมนูที่มีคำนำหน้านั้น: ${drawn.map((d) => d.replace(' ', ' วาดโดย ')).join(', ')} ${parts(true)}`]
}

/** What the server or a text can use by its name, and what holds for all menus. */
function restOf(pack: Pack): Both[] {
  const out: Both[] = [], { languages, rows } = readTable(pack), texts = rows.filter((r) => !r.key.startsWith('pack.')), sounds = soundsOf(pack).map((s) => quoted(s.name)), opening = openingOf(pack)
  if (opening !== 'game') out.push(opening === 'fade' ? ['Every form fades in and out instead of sliding.', 'ทุกฟอร์มค่อย ๆ ปรากฏและจางหายแทนการเลื่อน'] : ['Every form is there at once, without a movement.', 'ทุกฟอร์มแสดงทันที ไม่มีการเคลื่อนไหว'])
  if (sounds.length) out.push([`Sounds: ${sounds.join(', ')}. The server plays one by its name, as \`/playsound\` does.`, `เสียง: ${sounds.join(', ')} เซิร์ฟเวอร์เล่นด้วยชื่อ เหมือนคำสั่ง \`/playsound\``])
  for (const path of pack.paths().filter((p) => /^font\/glyph_[0-9A-F]{2}\.png$/i.test(p))) {
    const page = pageOf(path), sheet = pack.bitmap(path), used = sheet ? usedFields(sheet) : [], hex = (i: number): string => `\\u${((page << 8) | i).toString(16).toUpperCase()}`, codes = used.flatMap((u, i) => (u ? [i] : []))
    if (!codes.length) continue
    if (isAlphabet(used)) out.push([`\`${path}\` is an own font. A letter is written as \`${hex(0).slice(0, 4)}\` and its two digits in ASCII, so \`${hex(65)}\` is A.`, `\`${path}\` คือฟอนต์ของแพ็ก ตัวอักษรเขียนเป็น \`${hex(0).slice(0, 4)}\` ตามด้วยรหัส ASCII สองหลัก เช่น \`${hex(65)}\` คือ A`])
    else out.push([`\`${path}\` has own characters that any text can show: ${codes.slice(0, 48).map((i) => `\`${hex(i)}\``).join(', ')}${codes.length > 48 ? ` and ${codes.length - 48} more` : ''}.`, `\`${path}\` มีตัวอักษรที่สร้างเอง ใส่ในข้อความใดก็ได้: ${codes.slice(0, 48).map((i) => `\`${hex(i)}\``).join(', ')}${codes.length > 48 ? ` และอีก ${codes.length - 48} ตัว` : ''}`])
  }
  if (texts.length) out.push([`Translations into ${languages.map(quoted).join(', ')}. Labels of the pack show them by their names, and texts from the server are not translated: ${texts.slice(0, 40).map((r) => `\`${r.key}\` is ${quoted(r.texts[languages[0]!] ?? '')}`).join(', ')}${texts.length > 40 ? `, and ${texts.length - 40} more` : ''}.`, `คำแปล ${languages.map(quoted).join(', ')} ข้อความในแพ็กแสดงคำแปลตามชื่อ ส่วนข้อความจากเซิร์ฟเวอร์จะไม่ถูกแปล: ${texts.slice(0, 40).map((r) => `\`${r.key}\` คือ ${quoted(r.texts[languages[0]!] ?? '')}`).join(', ')}${texts.length > 40 ? ` และอีก ${texts.length - 40} รายการ` : ''}`])
  const effects = pack.paths().flatMap((p) => { const id = /^particles\/.*\.json$/.test(p) && /"identifier"\s*:\s*"([^"]+)"/.exec(pack.text(p) ?? '')?.[1]; return id ? [quoted(id)] : [] })
  if (effects.length) out.push([`Effects: ${effects.join(', ')}. The server starts one by its name, as \`/particle\` does.`, `เอฟเฟกต์: ${effects.join(', ')} เซิร์ฟเวอร์เรียกด้วยชื่อ เหมือนคำสั่ง \`/particle\``])
  return out
}

/** What a prompt tells about the pack. It is always the whole one, only the code can be that of the menu or form that is open. */
export function factsOf(pack: Pack, library: Library, scenes: readonly Scene[], code: { findings: readonly Finding[]; open: { scenes: Scene[]; form: string | null } | null } | null): Omit<PromptInput, 'request' | 'pack' | 'language'> {
  const shown = scenes.filter((s) => s.kind !== 'element' && s.kind !== 'loading' && s.kind !== 'pause'), every = formsOf(pack), forms = every.map(({ name, form }) => ({
    name, form, missing: buttonsOf(form).flatMap((b) => (b.to && b.to !== 'close' && !every.some((f) => f.name === b.to) ? [b.to] : [])),
    openers: every.filter((o) => o.name !== name).flatMap((o) => buttonsOf(o.form).filter((b) => b.to === name).map((b) => ({ menu: o.name, button: '', text: b.text ?? '' }))),
  }))
  const ui = pack.paths().filter((p) => /^ui\/.*\.json$/.test(p) && p !== 'ui/_ui_defs.json' && isObject(pack.json(p) ?? undefined))
  return {
    menus: shown.map((x) => menuFacts(x, scenes)), forms,
    files: [...FOLDERS.slice(0, 1), ...ui.map((path) => [null, path, aboutOf(pack, path)] as const), ...FOLDERS.slice(1)].filter(([is]) => !is || pack.paths().some((p) => is.test(p))).map(([, path, about]) => ({ path, about })),
    pictures: pack.paths().filter((p) => /^textures\/.*\.(png|tga)$/.test(p)).map((p) => p.replace(/\.\w+$/, '')).slice(0, 250),
    rest: restOf(pack), code: code && { forms: every.filter((f) => !code.open || f.name === code.open.form).map((f) => ({ name: f.name, text: writeForm({ ...f.form, spot: undefined }) })), ...codeFacts(pack, library, scenes, code.open, ui, code.findings) },
  }
}

function codeFacts(pack: Pack, library: Library, scenes: readonly Scene[], open: { scenes: Scene[]; form: string | null } | null, ui: string[], findings: readonly Finding[]): Omit<NonNullable<PromptInput['code']>, 'forms'> {
  const used = new Map<string, Set<string>>()
  if (open) for (const s of open.scenes) for (const [f, keys] of entriesOf(pack, library, s)) used.set(f, new Set([...(used.get(f) ?? []), ...keys]))
  const files = ui.flatMap((path) => {
    if (!open) return [{ path, text: pack.text(path)!, left: [] }]
    const all = pack.json(path) as JsonObject, keys = used.get(path)
    // how the menus come into the screens of the game is of no interest for one of them
    if (!keys?.size || (VANILLA[path.slice(3, -5)] && open.scenes.every((s) => ['form', 'confirm', 'input'].includes(s.kind)))) return []
    return [{ path, text: stringify(Object.fromEntries(Object.entries(all).filter(([k]) => k === 'namespace' || keys.has(k))) as Json), left: Object.keys(all).filter((k) => k !== 'namespace' && !keys.has(k)) }]
  })
  // what the menus that are not shown are made of
  const others = new Set<string>()
  if (open) for (const s of scenes) if (!open.scenes.some((o) => o.name === s.name) && s.kind !== 'element') for (const keys of entriesOf(pack, library, s).values()) for (const k of keys) others.add(k)
  const spaces = new Set(ui.map((p) => String((pack.json(p) as JsonObject).namespace ?? ''))), game = new Set<string>()
  for (const f of files) for (const [, ns, name] of f.text.matchAll(/@([a-z_]\w*)\.(\w+)"/gi)) if (!spaces.has(ns!)) game.add(`${ns}.${name}`)
  const seen = (f: Finding): boolean => !open || (isFormFile(f.file) ? formName(f.file) === open.form : used.has(f.file) && (!f.path.length || used.get(f.file)!.has(String(f.path[0]))))
  return {
    files, game: [...game].sort(),
    shared: files.flatMap((f) => [...(used.get(f.path) ?? [])]).filter((k) => others.has(k) && !/_root$|\//.test(k)).map((k) => k.split('@')[0]!),
    mistakes: findings.filter((f) => f.level !== 'info' && seen(f)).slice(0, 40).map((f) => `${f.file}${f.path.length ? `, ${f.path.join(' / ')}` : ''}: ${f.message}${f.hint ? `. ${f.hint}` : ''}`),
  }
}
