/** The pages of the wiki, in the order of its list. Their texts are docs/learn/<language>/<slug>.md. */
import type { IconName, Logo } from './icons.ts'

export type Both = readonly [en: string, th: string]
export interface Topic {
  slug: string
  title: Both
  /** For the page about a server software. */
  logo?: Logo
}
export interface Group {
  title: Both
  /** What one finds in it, for the overview. */
  about: Both
  icon: IconName
  topics: readonly Topic[]
}
const topic = (slug: string, en: string, th: string, logo?: Logo): Topic => ({ slug, title: [en, th], ...(logo ? { logo } : {}) })

export const TOPICS: readonly Group[] = [
  { title: ['Start', 'เริ่มต้น'], about: ['The first steps, and help when something does not show', 'ก้าวแรก และตัวช่วยเมื่อบางอย่างไม่แสดง'], icon: 'start', topics: [topic('home', 'Overview', 'ภาพรวม'), topic('lessons', 'Lessons to try', 'บทเรียนแบบลงมือทำ'), topic('first-pack', 'Your first pack', 'แพ็กแรกของคุณ'), topic('install', 'Put it into the game', 'นำเข้าเกม'), topic('problems', 'When something does not show', 'เมื่อบางอย่างไม่แสดง'), topic('words', 'Words', 'คำศัพท์')] },
  { title: ['The editor', 'ตัวแก้ไข'], about: ['Every part of Sponge and what it is good for', 'ทุกส่วนของ Sponge และใช้ทำอะไร'], icon: 'editor', topics: [topic('editor', 'Edit a menu', 'แก้ไขเมนู'), topic('pixel-editor', 'Draw pictures', 'วาดรูป'), topic('code-editor', 'Write code', 'เขียนโค้ด'), topic('ai', 'Connect with AI', 'เชื่อมกับ AI')] },
  { title: ['Server menus', 'เมนูเซิร์ฟเวอร์'], about: ['Forms that look like your server, and what stands on the screen while playing', 'ฟอร์มที่หน้าตาเป็นของเซิร์ฟเวอร์คุณ และสิ่งที่อยู่บนจอขณะเล่น'], icon: 'menus', topics: [topic('forms', 'How a server menu works', 'เมนูเซิร์ฟเวอร์ทำงานอย่างไร'), topic('menus', 'The ready menus', 'เมนูพร้อมใช้'), topic('flow', 'Connect menus, show numbers', 'เชื่อมเมนูและแสดงตัวเลข'), topic('data-forms', 'Data-driven forms', 'ฟอร์มแบบ data-driven'), topic('screen', 'HUD elements', 'บนจอขณะเล่น')] },
  { title: ['Server software', 'ซอฟต์แวร์เซิร์ฟเวอร์'], about: ['How to install a pack, open a menu and react to it, for each software', 'วิธีลงแพ็ก เปิดเมนู และรับการกดปุ่ม ของแต่ละซอฟต์แวร์'], icon: 'servers', topics: [topic('servers', 'What your server can send', 'เซิร์ฟเวอร์ส่งอะไรได้บ้าง'), topic('server-code', 'From a press to an action', 'จากการกดสู่การทำงาน'), topic('bds', 'Bedrock Dedicated Server', 'Bedrock Dedicated Server', 'script'), topic('pocketmine', 'PocketMine', 'PocketMine', 'pocketmine'), topic('powernukkitx', 'PowerNukkitX', 'PowerNukkitX', 'powernukkitx'), topic('nukkit', 'Nukkit', 'Nukkit', 'nukkit'), topic('endstone', 'Endstone', 'Endstone', 'endstone'), topic('levilamina', 'LeviLamina', 'LeviLamina', 'levilamina'), topic('dragonfly', 'Dragonfly', 'Dragonfly', 'dragonfly'), topic('geyser', 'Geyser', 'Geyser', 'geyser')] },
  { title: ['JSON UI', 'JSON UI'], about: ['The format of the menus, from the first element to calculating', 'รูปแบบไฟล์ของเมนู ตั้งแต่องค์ประกอบแรกจนถึงการคำนวณ'], icon: 'json-ui', topics: [topic('json-ui', 'Files and names', 'ไฟล์และชื่อ'), topic('elements', 'Elements', 'องค์ประกอบ'), topic('layout', 'Size and place', 'ขนาดและตำแหน่ง'), topic('properties', 'All properties', 'คุณสมบัติทั้งหมด'), topic('values', 'Values from the server', 'ค่าจากเซิร์ฟเวอร์'), topic('calculating', 'Calculating', 'การคำนวณ'), topic('lists', 'Lists and scrolling', 'รายการและการเลื่อน'), topic('buttons', 'Buttons and switches', 'ปุ่มและสวิตช์'), topic('animations', 'Animations', 'แอนิเมชัน'), topic('game-screens', 'Change the screens of the game', 'เปลี่ยนหน้าจอของเกม')] },
  { title: ['Resource packs', 'รีซอร์สแพ็ก'], about: ['Pictures, icons, texts and sounds: all that changes how the game looks', 'รูป ไอคอน ข้อความ และเสียง ทุกอย่างที่เปลี่ยนหน้าตาเกม'], icon: 'packs', topics: [topic('pictures', 'Pictures and borders', 'รูปและขอบ'), topic('glyphs', 'Icons in texts', 'ไอคอนในข้อความ'), topic('colors', 'Colors', 'สี'), topic('texts', 'Languages', 'ภาษา'), topic('sounds', 'Sounds', 'เสียง'), topic('manifest', 'Name and version', 'ชื่อและเวอร์ชัน')] },
]

/** Ways through the wiki for people with a goal, each a few pages in the right order. */
export const ROUTES: readonly { title: Both; about: Both; icon: IconName; steps: readonly string[] }[] = [
  { title: ['A menu for my server', 'เมนูสำหรับเซิร์ฟเวอร์ของฉัน'], about: ['From an empty pack to the first press', 'จากแพ็กเปล่าจนถึงการกดปุ่มครั้งแรก'], icon: 'menus', steps: ['first-pack', 'forms', 'menus', 'flow', 'install'] },
]

/** Its address, from the folder of the landing page. */
export const learnAt = (language: 'en' | 'th', slug = ''): string => `${language === 'th' ? 'th/' : ''}learn/${slug ? `#${slug}` : ''}`
