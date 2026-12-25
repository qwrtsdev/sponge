import type { Engine } from '../core/templates/servers.ts'
import type { Both } from './topics.ts'

/**
 * What each server software can do, for the tables at the end of a page. Read in their sources and tried with the code that the editor
 * writes for them. True: a call of its own. A text: only in this way. False: not at all.
 */
export type Can = boolean | Both
export interface Feature {
  name: Both
  /** Servers that are not named can do it. */
  but?: Partial<Record<Engine, Can>>
}
const PACKETS: Both = ['only with packets', 'ต้องใช้แพ็กเก็ต']
export const SUPPORT = {
  buttons: { name: ['Form with buttons', 'ฟอร์มปุ่ม'] },
  fields: { name: ['Form with fields', 'ฟอร์มกรอกข้อมูล'], but: { geyser: ['headings and lines become texts', 'หัวข้อและเส้นคั่นกลายเป็นข้อความ'], js: ['no slider with steps, a list takes its place', 'ไม่มีตัวเลื่อนแบบขั้น ใช้รายการแทน'] } },
  question: { name: ['Question with two buttons', 'คำถามสองปุ่ม'] },
  headings: { name: ['Headings between buttons', 'หัวข้อระหว่างปุ่ม'], but: { geyser: false } },
  chest: { name: ['Real chest without a block', 'หีบจริงโดยไม่ต้องมีบล็อก'], but: { js: ['a minecart with a chest that the player opens', 'ใช้รถรางใส่หีบที่ผู้เล่นเปิดเอง'], php: ['with the library InvMenu', 'ใช้ไลบรารี InvMenu'], nukkit: false, lse: false, python: false, go: false } },
  title: { name: ['Title, and the pieces that use it', 'Title และชิ้นที่ใช้ title'] },
  actionbar: { name: ['Line above the hotbar', 'บรรทัดเหนือฮอตบาร์'], but: { python: ['a tip instead, which looks different', 'ใช้ tip แทน หน้าตาต่างออกไป'] } },
  sidebar: { name: ['Scoreboard', 'สกอร์บอร์ด'], but: { js: ['one for all players', 'ใช้ร่วมกันทุกคน'], php: PACKETS } },
  boss: { name: ['Boss bar', 'แถบบอส'], but: { js: ['only from an entity with "minecraft:boss"', 'ต้องมาจากเอนทิตีที่มี "minecraft:boss"'], php: PACKETS } },
  toast: { name: ['Toast', 'การแจ้งเตือน'], but: { geyser: false, js: false } },
  sound: { name: ['Play a sound of the pack', 'เล่นเสียงของแพ็ก'], but: { php: PACKETS, nukkit: PACKETS, lse: ['with the command /playsound', 'ใช้คำสั่ง /playsound'], go: false } },
} as const satisfies Record<string, Feature>
