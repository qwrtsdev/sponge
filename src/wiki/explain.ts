import { FIELDS } from '../core/suggest.ts'
import { PROPERTIES } from '../core/ui/data/schema.ts'
import type { Sample } from './code.ts'
import type { Both } from './topics.ts'

/** What a part of a code does. In the wiki it is marked, and says this when somebody points at it, taps it or gets there with the keyboard. */
interface Why { find: RegExp; says: Both }
const why = (find: RegExp, en: string, th: string): Why => ({ find, says: [en, th] })

const EXPLAIN: Why[] = [
  // what goes to the pack
  why(/ui:real_chest:/g, 'The mark in the name of the chest. Your pack draws its own window over it', 'เครื่องหมายในชื่อหีบ แพ็กของคุณจะวาดหน้าต่างของตัวเองทับ'),
  why(/ui:\w+:/g, 'The mark. Your pack looks for it to choose the menu, and players do not see it', 'เครื่องหมาย แพ็กใช้มันเลือกเมนู และผู้เล่นไม่เห็น'),
  why(/coins:(?=§)/g, 'The mark of a piece on the screen. The pack shows what follows in a small box', 'เครื่องหมายของชิ้นบนจอ แพ็กแสดงข้อความที่ตามมาในกล่องเล็ก'),
  why(/textures\/[\w/]+/g, 'Path of a picture in the pack, without its ending', 'ที่อยู่ของรูปในแพ็ก ไม่ใส่นามสกุล'),
  why(/§0§\d§\d§r/g, 'Three hidden digits that the pack reads: here how many there are', 'ตัวเลขสามหลักที่ซ่อนไว้ให้แพ็กอ่าน ในที่นี้คือจำนวน'),
  why(/§./g, 'A color or style for the letters after it', 'สีหรือลักษณะของตัวอักษรที่ตามมา'),
  // Script API
  why(/ActionFormData/g, 'The form with buttons', 'ฟอร์มปุ่ม'), why(/ModalFormData/g, 'The form with fields', 'ฟอร์มกรอกข้อมูล'), why(/MessageFormData/g, 'The question with two buttons', 'คำถามสองปุ่ม'),
  why(/CustomForm(?=\(player)/g, 'A data-driven form. It stays open, and a pack cannot change its look', 'ฟอร์มแบบ data-driven เปิดค้างไว้ และแพ็กเปลี่ยนหน้าตาไม่ได้'),
  why(/Observable\w+/g, 'A value that the form watches. When it changes, the form changes too', 'ค่าที่ฟอร์มคอยดู เมื่อค่าเปลี่ยน ฟอร์มเปลี่ยนด้วย'), why(/clientWritable/g, 'The player may change this value', 'ผู้เล่นเปลี่ยนค่านี้ได้'), why(/\.subscribe(?=\(\(\) =>)/g, 'Runs each time the value changes', 'ทำงานทุกครั้งที่ค่าเปลี่ยน'),
  why(/\.canceled/g, 'True if the player closed the form without a choice', 'เป็นจริงเมื่อผู้เล่นปิดฟอร์มโดยไม่เลือก'), why(/answer\.selection/g, 'The number of the pressed button. The first one is 0', 'หมายเลขของปุ่มที่กด ปุ่มแรกคือ 0'), why(/formValues/g, 'All answers in the order of the rows', 'คำตอบทั้งหมดเรียงตามแถว'),
  why(/UserBusy/g, 'Something else was open, such as the chat', 'มีอย่างอื่นเปิดอยู่ เช่นแชต'),
  why(/\bawait\b/g, 'Waits for the player. The server goes on meanwhile', 'รอผู้เล่น ระหว่างนั้นเซิร์ฟเวอร์ทำงานต่อ'), why(/system\.beforeEvents\.startup/g, 'The only moment at which commands can be added', 'ช่วงเดียวที่เพิ่มคำสั่งได้'), why(/system\.run\b/g, 'Does it one tick later', 'ทำในอีกหนึ่ง tick'),
  why(/permissionLevel/g, 'Who may use the command. Any is everybody', 'ใครใช้คำสั่งได้ Any คือทุกคน'), why(/cheatsRequired/g, 'Without this line the command only works in worlds with cheats', 'ถ้าไม่มีบรรทัดนี้ คำสั่งใช้ได้เฉพาะโลกที่เปิดสูตรโกง'), why(/'my:menu'/g, 'Name of the pack, a colon, name of the command', 'ชื่อของแพ็ก โคลอน แล้วชื่อคำสั่ง'), why(/world\.afterEvents\.itemUse/g, 'Whenever somebody uses an item', 'ทุกครั้งที่มีคนใช้ไอเทม'), why(/typeId/g, 'The name of the item in the game', 'ชื่อของไอเทมในเกม'),
  // Java, Nukkit and its family
  why(/\bSimpleForm\b/g, 'The form with buttons', 'ฟอร์มปุ่ม'), why(/FormWindowSimple/g, 'The form with buttons', 'ฟอร์มปุ่ม'), why(/ButtonImage\.Type\.PATH|FormImage\.Type\.PATH|"path"/g, 'The picture is in the pack. The other kind is an address on the web', 'รูปอยู่ในแพ็ก อีกแบบคือที่อยู่เว็บ'),
  why(/p -> \w+\([^)]*\)/g, 'What happens when a player presses this button', 'สิ่งที่เกิดเมื่อผู้เล่นกดปุ่มนี้'), why(/addHandler/g, 'What happens when the form comes back', 'สิ่งที่เกิดเมื่อฟอร์มตอบกลับมา'), why(/wasClosed/g, 'Whether the player closed the form without a choice', 'ผู้เล่นปิดฟอร์มโดยไม่เลือกหรือไม่'), why(/getClickedButtonId|clickedButtonId/g, 'The number of the pressed button. The first one is 0', 'หมายเลขของปุ่มที่กด ปุ่มแรกคือ 0'),
  why(/extends (?:PluginBase|JavaPlugin)/g, 'This class is the plugin. The server makes it by itself', 'คลาสนี้คือปลั๊กอิน เซิร์ฟเวอร์สร้างให้เอง'), why(/implements Listener/g, 'It wants to hear of events', 'คลาสนี้ต้องการรับอีเวนต์'), why(/registerEvents\([^)]*\)/g, 'From now on the methods with an event are called', 'จากนี้เมธอดที่มีอีเวนต์จะถูกเรียก'), why(/@EventHandler|@event_handler/g, 'Marks a method that hears of an event. The type of its parameter says which', 'บอกว่าเมธอดนี้รับอีเวนต์ ชนิดของพารามิเตอร์บอกว่าอีเวนต์ไหน'),
  why(/onEnable|on_enable/g, 'Runs once when the plugin starts', 'ทำงานหนึ่งครั้งเมื่อปลั๊กอินเริ่ม'), why(/onCommand|on_command/g, 'Runs when somebody uses a command from the list of the plugin', 'ทำงานเมื่อมีคนใช้คำสั่งที่ประกาศไว้ในปลั๊กอิน'), why(/sender instanceof Player(?: player)?|\$sender instanceof Player|isinstance\(sender, Player\)/g, 'The console can use commands too, and it cannot see a form', 'คอนโซลก็ใช้คำสั่งได้ แต่มองไม่เห็นฟอร์ม'), why(/isFloodgatePlayer/g, 'Whether somebody plays Bedrock Edition. Only then there are forms', 'คนนี้เล่น Bedrock Edition หรือไม่ มีฟอร์มเฉพาะเมื่อใช่'),
  why(/DisplaySlot\.\w+/g, 'Where it is shown: the sidebar is at the right edge', 'แสดงที่ไหน: sidebar คือขอบขวาของจอ'), why(/setCancelled\(\w*\)/g, 'Refuses it. Without this line players can take the items', 'ปฏิเสธการกระทำนี้ ถ้าไม่มีบรรทัดนี้ผู้เล่นหยิบไอเทมออกได้'), why(/0, 80, 0/g, 'How long, in ticks: fading in, staying, fading out. 20 ticks are a second', 'นานเท่าไรเป็น tick: ค่อย ๆ ปรากฏ ค้างไว้ ค่อย ๆ หาย 20 tick คือหนึ่งวินาที'),
  // PHP
  why(/implements Form\b/g, 'PocketMine only wants to know two things of a form: its content, and what to do with the answer', 'PocketMine อยากรู้แค่สองอย่างของฟอร์ม: เนื้อหา และจะทำอะไรกับคำตอบ'), why(/jsonSerialize/g, 'The content, in the words of the game itself', 'เนื้อหา ในรูปแบบของเกมเอง'), why(/"type" => "form"/g, 'The kind: form has buttons, custom_form has fields, modal is a question', 'ชนิด: form มีปุ่ม, custom_form มีช่องกรอก, modal คือคำถาม'), why(/handleResponse/g, 'The answer arrives here', 'คำตอบมาถึงที่นี่'), why(/is_int\(\$data\)/g, 'A number is a pressed button. Anything else means it was closed', 'ถ้าเป็นตัวเลขคือกดปุ่ม อย่างอื่นแปลว่าปิดฟอร์ม'), why(/sendDataPacket/g, 'Sends one message of the protocol, because there is no call for this', 'ส่งข้อความของโปรโตคอลโดยตรง เพราะไม่มีคำสั่งสำเร็จรูป'), why(/declare\(strict_types=1\)/g, 'PHP then complains about wrong types instead of guessing', 'ให้ PHP แจ้งเมื่อชนิดผิด แทนการเดา'),
  // Python, Go, LeviLamina
  why(/\bActionForm\b/g, 'The form with buttons', 'ฟอร์มปุ่ม'), why(/on_submit=\w+/g, 'What happens with the answer', 'จะทำอะไรกับคำตอบ'), why(/api_version = "[^"]*"/g, 'For which version of Endstone it is written', 'เขียนสำหรับ Endstone เวอร์ชันไหน'), why(/create_scoreboard/g, 'A scoreboard for this player alone', 'สกอร์บอร์ดของผู้เล่นคนนี้คนเดียว'),
  why(/type menu struct\{\}/g, 'A form is a type of yours. Its method Submit gets the answer', 'ฟอร์มคือ type ของคุณ เมธอด Submit รับคำตอบ'), why(/pressed\.Text/g, 'The text of the pressed button. There is no number', 'ข้อความของปุ่มที่กด ไม่มีหมายเลข'), why(/\*world\.Tx/g, 'Stands for the world while this runs. Use it for changes there', 'แทนโลกระหว่างที่ฟังก์ชันนี้ทำงาน ใช้เปลี่ยนสิ่งในโลก'), why(/cmd\.Register/g, 'Makes the command known to everybody', 'ทำให้ทุกคนใช้คำสั่งนี้ได้'),
  why(/mc\.newSimpleForm/g, 'The form with buttons', 'ฟอร์มปุ่ม'), why(/mc\.listen/g, 'Calls the function whenever this happens', 'เรียกฟังก์ชันทุกครั้งที่สิ่งนี้เกิดขึ้น'), why(/PermType\.Any/g, 'Everybody may use it', 'ทุกคนใช้ได้'), why(/command\.overload\(\[\]\)/g, 'One way to write the command: without anything behind it', 'รูปแบบหนึ่งของคำสั่ง: ไม่มีอะไรต่อท้าย'), why(/command\.setup\(\)/g, 'Only now does the command exist', 'คำสั่งเริ่มมีตัวตนตรงนี้'), why(/== null/g, 'The player closed the form', 'ผู้เล่นปิดฟอร์ม'),
  // the files of plugins
  why(/^main: .*/gm, 'The class with which everything begins, with its full name', 'คลาสที่ทุกอย่างเริ่มต้น เขียนชื่อเต็ม'), why(/^api: .*/gm, 'For which version of the server it is written. If it does not fit, the plugin is not loaded', 'เขียนสำหรับเซิร์ฟเวอร์เวอร์ชันไหน ถ้าไม่ตรง ปลั๊กอินจะไม่ถูกโหลด'), why(/^commands:/gm, 'Only commands from this list reach the plugin', 'คำสั่งที่อยู่ในรายการนี้เท่านั้นที่มาถึงปลั๊กอิน'), why(/^depend: .*/gm, 'Has to be there first', 'ต้องมีสิ่งนี้อยู่ก่อน'), why(/default: true/g, 'Everybody has this permission', 'ทุกคนมีสิทธิ์นี้'), why(/src-namespace-prefix: .*/g, 'So the files can stand directly in src', 'ทำให้วางไฟล์ใน src ได้โดยตรง'), why(/force_resources: true/g, 'Who says no to the pack cannot join', 'ใครไม่รับแพ็กจะเข้าไม่ได้'), why(/\[project\.entry-points\."endstone"\]/g, 'Tells Endstone which class is the plugin', 'บอก Endstone ว่าคลาสไหนคือปลั๊กอิน'), why(/"type": "lse-quickjs"/g, 'Which engine runs the script', 'ตัวรันสคริปต์ที่ใช้'),
]

const helpOf = (file: string): Map<string, string> => new Map(FIELDS.filter((f) => f.file.source.includes(file)).flatMap((f) => f.fields.map(([n, help]) => [n, help] as const)))
const MANIFEST = helpOf('manifest'), SOUNDS = helpOf('sound_definitions'), UI = new Map(PROPERTIES.map((p) => [p.name, p.help] as const))
/** The names in a file of a pack, with the same help as in the editor. */
const fieldsIn = (text: string): Map<string, string> => (text.includes('"header"') || text.includes('"dependencies"') ? MANIFEST : text.includes('"sound_definitions"') ? SOUNDS : /"(type|size|offset|layer|anchor_from|controls|bindings)"/.test(text) ? UI : new Map())

export interface Span { from: number; to: number; says: string }
/** The explained parts of a code. Each explanation stands only where it is needed first, so that there is not a mark everywhere. */
export function explained(text: string, json: boolean, at: 0 | 1, tr: (text: string) => string): Span[] {
  const out: Span[] = [], said = new Set<string>(), free = (from: number, to: number): boolean => !out.some((s) => from < s.to && to > s.from)
  const add = (from: number, to: number, says: string): void => { if (!said.has(says) && free(from, to)) said.add(says), out.push({ from, to, says }) }
  if (json) { const help = fieldsIn(text); for (const m of text.matchAll(/"([\w$|]+)"(?=\s*:)/g)) { const h = help.get(m[1]!); if (h) add(m.index, m.index + m[0].length, tr(h)) } }
    const listed = (at: number): boolean => /^\s*(import|use|from)\b/.test(text.slice(text.lastIndexOf('\n', at - 1) + 1, at + 1))
  for (const w of EXPLAIN) for (const m of text.matchAll(w.find)) if (!listed(m.index)) add(m.index, m.index + m[0].length, w.says[at])
  return out.sort((a, b) => a.from - b.from)
}

/** What a sample does, step by step. Each step lights up its lines, in whichever language the code is shown. */
export const WALKS: Partial<Record<Sample, Why[]>> = {
  menu: [
    why(/ui:list:/, 'The title begins with the mark `ui:list:`. By that your pack knows which menu it has to draw. Players see only the rest, `Bed Wars`.', 'ชื่อขึ้นต้นด้วยเครื่องหมาย `ui:list:` แพ็กจึงรู้ว่าต้องวาดเมนูไหน ผู้เล่นเห็นแค่ส่วนที่เหลือ คือ `Bed Wars`'),
    why(/addButton\(|\.button\(|\bButton\("|\["text" =>|NewButton\(/, 'One line for each button: its text, and the path of its picture. Their order gives them their numbers, beginning with 0.', 'หนึ่งบรรทัดต่อหนึ่งปุ่ม: ข้อความและที่อยู่ของรูป ลำดับของบรรทัดคือหมายเลขปุ่ม เริ่มจาก 0'),
    why(/form\.send\(|\.show\(player|sendForm\(|showFormWindow\(|send_form\(|SendForm\(/, 'This sends the form. From here on it is on the screen of the player.', 'ส่งฟอร์มตรงนี้ จากนี้ฟอร์มอยู่บนจอของผู้เล่น'),
    why(/canceled|wasClosed|is_int|== null|validResultHandler/, 'If the player closed it without a choice, nothing should happen.', 'ถ้าผู้เล่นปิดโดยไม่เลือก ไม่ควรเกิดอะไรขึ้น'),
    why(/selection ===|void chosen|"Button " \+ button|def chosen|f"Button|getClickedButtonId|"Button " \. \$data|'Button ' \+ button|pressed\.Text/, 'The press arrives here. Replace the message with what should really happen.', 'การกดมาถึงตรงนี้ แทนข้อความด้วยสิ่งที่ควรเกิดขึ้นจริง'),
  ],
  flow: [
    why(/(coins|is_?[sS]taff) ?(:=|=) |\$(coins|is_?[sS]taff) = /, 'What only your server knows stands at the top. Sponge has put in examples: replace them with the real ones.', 'สิ่งที่เซิร์ฟเวอร์เท่านั้นที่รู้อยู่ด้านบน Sponge ใส่ตัวอย่างไว้ ให้แทนด้วยค่าจริง'),
    why(/if ?\(?\$?is_?[sS]taff/, 'Who is not staff does not get this button at all. Hiding it in the pack would not be safe.', 'คนที่ไม่ใช่ทีมงานจะไม่ได้ปุ่มนี้เลย การซ่อนในแพ็กอย่างเดียวไม่ปลอดภัย'),
    why(/(=>|->|lambda.*:|fn\(|func\(.*\{|function\().*[oO]pen_?[sS]hop/, 'A press on Shop simply calls the function of the next menu.', 'กด Shop แล้วเรียกฟังก์ชันของเมนูถัดไป'),
    why(/(=>|->|lambda.*:|fn\(|func\(.*\{|function\().*[oO]pen_?[lL]obby/, 'Back is a button like any other: it opens the menu before.', 'กลับ ก็เป็นปุ่มเหมือนปุ่มอื่น คือเปิดเมนูก่อนหน้า'),
  ],
  screen: [
    why(/sendTitle\(|setTitle\(.*(VICTORY|Round 3)|send_title\(|SendTitle\(/, 'Big letters in the middle and a smaller line below them. The numbers are ticks: 80 are four seconds.', 'ตัวอักษรใหญ่กลางจอ และบรรทัดเล็กด้านล่าง ตัวเลขคือ tick: 80 คือสี่วินาที'),
    why(/ctionBar|send_tip|, 4, 0, 80|WithActionText/, 'The line above the hotbar. It goes away after about two seconds, so send it again to keep it.', 'บรรทัดเหนือฮอตบาร์ หายไปในราวสองวินาที ถ้าอยากให้ค้างต้องส่งซ้ำ'),
    why(/\b(side|board)\b|setSidebar|SendScoreboard|ScorePacket|SetDisplayObjective|\$entr/, 'The scoreboard at the right. It stays until you take it away, and each line needs a text of its own.', 'สกอร์บอร์ดทางขวา อยู่จนกว่าจะเอาออก และแต่ละบรรทัดต้องมีข้อความไม่ซ้ำกัน'),
    why(/\bbar\b|[bB]ossBar\(|BossEventPacket::show|a boss bar/, 'The boss bar at the top. It is 60 percent full.', 'แถบบอสด้านบน เต็ม 60 เปอร์เซ็นต์'),
  ],
  chest: [
    why(/ui:real_chest:/, 'The name of the chest begins with the mark, and your pack draws its window.', 'ชื่อหีบขึ้นต้นด้วยเครื่องหมาย แพ็กของคุณจึงวาดหน้าต่างให้'),
    why(/wool/i, 'Place 11 gets 64 wool with a name of its own. Places count from 0, from the top left.', 'ช่อง 11 มีขนแกะ 64 ชิ้นพร้อมชื่อที่ตั้งเอง ช่องนับจาก 0 เริ่มที่มุมซ้ายบน'),
    why(/setCancelled|readonly/, 'This keeps the items in the chest. Without it, players can take them.', 'บรรทัดนี้ทำให้ไอเทมอยู่ในหีบ ถ้าไม่มี ผู้เล่นหยิบออกได้'),
    why(/"Place "/, 'A click on an item arrives here, with the number of its place.', 'การคลิกไอเทมมาถึงตรงนี้ พร้อมหมายเลขช่อง'),
  ],
  value: [
    why(/ui:list:Hello/, 'The mark `ui:list:` chooses the design. What follows is another title for every player: Hello Alex, Hello Sam.', 'เครื่องหมาย `ui:list:` เลือกดีไซน์ ส่วนที่ตามมาเป็นชื่อที่ต่างกันของผู้เล่นแต่ละคน: Hello Alex, Hello Sam'),
    why(/coins_?[oO]f\(|coins\.Of\(/, 'The numbers are asked for now, and for this player. They are put between the words like any other text.', 'ตัวเลขถูกถามตอนนี้ และเป็นของผู้เล่นคนนี้ แล้วใส่ไว้ระหว่างคำเหมือนข้อความทั่วไป'),
    why(/[oO]pen_?[sS]hop\(/, 'Both buttons call the same function and hand it another shop.', 'ปุ่มทั้งสองเรียกฟังก์ชันเดียวกัน แต่ส่งร้านคนละร้านไป'),
  ],
  save: [
    why(/(const|int|function|def) coins_?[oO]f|\) Of\(/, 'Reads the number of this player. Who never had one begins with 0.', 'อ่านตัวเลขของผู้เล่นคนนี้ คนที่ยังไม่เคยมีเริ่มที่ 0'),
    why(/(const|void|function) setCoins|def set\(|\) Set\(/, 'Writes it. From now on every menu shows the new number.', 'เขียนค่า ตั้งแต่นี้ทุกเมนูแสดงตัวเลขใหม่'),
  ],
  shops: [
    why(/White wool/, 'What a shop sells is a table. One more thing to sell is one more line, and the pack stays as it is.', 'สินค้าในร้านคือตาราง เพิ่มสินค้าหนึ่งอย่างก็เพิ่มหนึ่งบรรทัด โดยไม่ต้องแก้แพ็ก'),
    why(/(function|void|def|func) [oO]pen_?[sS]hop/, 'One function for all shops. It is told which one to show.', 'ฟังก์ชันเดียวสำหรับทุกร้าน บอกมันว่าจะให้แสดงร้านไหน'),
    why(/for \(|foreach|for ware in|for _, ware/, 'One button for every line of the table, so the menu has as many as there are.', 'หนึ่งปุ่มต่อหนึ่งบรรทัดในตาราง เมนูจึงมีปุ่มเท่าที่มีสินค้า'),
  ],
  buy: [
    why(/ui:confirm:/, 'The question is another design of the pack, with its own mark.', 'คำถามใช้ดีไซน์อีกแบบของแพ็ก มีเครื่องหมายของตัวเอง'),
    why(/coins_?[oO]f\(\$?\w+\) < |coins\.Of\(p\) < /, 'Enough coins? This is asked after the press, because the number in the menu may be old by then.', 'เหรียญพอไหม ถามหลังกดปุ่ม เพราะตัวเลขในเมนูอาจเก่าไปแล้ว'),
    why(/hasRoomFor|canAddItem|emptySlotsCount|first_?[eE]mpty|AddItem\(/, 'Is there room? Otherwise the player pays and gets nothing.', 'มีที่ว่างไหม ไม่อย่างนั้นผู้เล่นจะจ่ายแต่ไม่ได้ของ'),
    why(/set_?[cC]oins\(|coins\.[sS]et\(/, 'The coins go and the item comes in the same moment.', 'หักเหรียญและให้ของในจังหวะเดียวกัน'),
  ],
  players: [
    why(/getOnlinePlayers|getAllPlayers|online_players|\.Players\(\)/, 'Everybody who is online, without the player who asks.', 'ทุกคนที่ออนไลน์ ยกเว้นคนที่เปิดเมนู'),
    why(/button\(/, 'One button for each of them, with the name on it.', 'หนึ่งปุ่มต่อหนึ่งคน มีชื่อบนปุ่ม'),
    why(/isOnline|isValid|isConnected|if other:|if \(other\)|player\.Do\(/, 'Until the press, the other player may have left.', 'กว่าจะกดปุ่ม อีกคนอาจออกไปแล้ว'),
  ],
  warps: [
    why(/Arena/, 'Every place is a line with its name, its picture and where it is.', 'ทุกสถานที่คือหนึ่งบรรทัด มีชื่อ รูป และพิกัด'),
    why(/[tT]eleport/, 'Every button has its own place.', 'แต่ละปุ่มมีสถานที่ของตัวเอง'),
  ],
  settings: [
    why(/ui:input:/, 'A form with fields, drawn by the pack because of its mark.', 'ฟอร์มกรอกข้อมูล แพ็กวาดให้เพราะเครื่องหมายนี้'),
    why(/getDynamicProperty\(|getOrDefault\(|get(Boolean|Int)\(|settings\.(get|Of)\(|saved\("settings"\)->get/, 'What the player chose the last time stands in the form again.', 'สิ่งที่ผู้เล่นเลือกครั้งก่อนอยู่ในฟอร์มอีกครั้ง'),
    why(/setDynamicProperty\(|(settings|saved)\.[sS]et\(|saved\("settings"\)->set/, 'The answer is kept, and the rest of your code can ask for it.', 'เก็บคำตอบไว้ โค้ดส่วนอื่นถามค่านี้ได้'),
  ],
  hud: [
    why(/runInterval|setInterval|scheduleRepeatingTask|runTaskTimer|run_task|time\.Tick/, 'Again and again, once every second. The line goes away by itself after two.', 'ทำซ้ำทุกหนึ่งวินาที เพราะบรรทัดนี้หายไปเองหลังสองวินาที'),
    why(/ctionBar|setTitle|send_tip|SendTip/, 'Each player gets the own number.', 'ผู้เล่นแต่ละคนได้ตัวเลขของตัวเอง'),
  ],
}
