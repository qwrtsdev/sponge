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
  /** Its place in {@link PARTS}. */
  part: 0 | 1 | 2
  title: Both
  /** What one finds in it, for the overview. */
  about: Both
  icon: IconName
  topics: readonly Topic[]
}
const topic = (slug: string, en: string, th: string, logo?: Logo): Topic => ({ slug, title: [en, th], ...(logo ? { logo } : {}) })

/** Where the work is done. Not everything in this wiki can be made with Sponge, and that should be clear at a glance. */
export const PARTS: readonly { title: Both; about: Both }[] = [
  { title: ['In Sponge', 'ทำใน Sponge'], about: ['Everything that you make in this editor: menus, pictures, icons, texts and sounds.', 'ทุกอย่างที่ทำในตัวแก้ไขนี้: เมนู รูป ไอคอน ข้อความ และเสียง'] },
  { title: ['On your server', 'บนเซิร์ฟเวอร์ของคุณ'], about: ['The other half: the program that opens your menus. Sponge writes the code for it.', 'อีกครึ่งหนึ่ง: โปรแกรมที่เปิดเมนูของคุณ Sponge เขียนโค้ดให้'] },
  { title: ['Beyond Sponge', 'นอกเหนือจาก Sponge'], about: ['Other things that one can make for Minecraft. Sponge has no tools of its own for them, so these pages show the files and good programs for them.', 'สิ่งอื่นที่ทำให้ Minecraft ได้ Sponge ไม่มีเครื่องมือเฉพาะสำหรับสิ่งเหล่านี้ หน้าเหล่านี้จึงแสดงไฟล์และโปรแกรมดี ๆ ที่ใช้ทำ'] },
]
export const TOPICS: readonly Group[] = [
  { part: 0, title: ['Start', 'เริ่มต้น'], about: ['The first steps, and help when something does not show', 'ก้าวแรก และตัวช่วยเมื่อบางอย่างไม่แสดง'], icon: 'start', topics: [topic('home', 'Overview', 'ภาพรวม'), topic('sponge', 'What is Sponge', 'Sponge คืออะไร'), topic('lessons', 'Lessons to try', 'บทเรียนแบบลงมือทำ'), topic('first-pack', 'Your first pack', 'แพ็กแรกของคุณ'), topic('install', 'Put it into the game', 'นำเข้าเกม'), topic('testing', 'Test your pack', 'ทดสอบแพ็ก'), topic('share', 'Share your work', 'เผยแพร่ผลงาน'), topic('problems', 'When something does not show', 'เมื่อบางอย่างไม่แสดง'), topic('words', 'Words', 'คำศัพท์')] },
  { part: 0, title: ['The editor', 'ตัวแก้ไข'], about: ['Every part of Sponge and what it is good for', 'ทุกส่วนของ Sponge และใช้ทำอะไร'], icon: 'editor', topics: [topic('workspace', 'Around the editor', 'รอบ ๆ ตัวแก้ไข'), topic('packs', 'Open, save, export', 'เปิด บันทึก ส่งออก'), topic('editor', 'Edit a menu', 'แก้ไขเมนู'), topic('arrange', 'Groups and auto layout', 'กลุ่มและจัดเรียงอัตโนมัติ'), topic('examples', 'Examples and Try it', 'ตัวอย่างและลองใช้'), topic('pixel-editor', 'Draw pictures', 'วาดรูป'), topic('code-editor', 'Write code', 'เขียนโค้ด'), topic('checks', 'Mistakes and history', 'ข้อผิดพลาดและประวัติ'), topic('ai', 'Connect with AI', 'เชื่อมกับ AI'), topic('bridge', 'The bridge to your server', 'บริดจ์ไปเซิร์ฟเวอร์'), topic('shortcuts', 'All shortcuts', 'ปุ่มลัดทั้งหมด')] },
  { part: 0, title: ['Server menus', 'เมนูเซิร์ฟเวอร์'], about: ['Forms that look like your server, and what stands on the screen while playing', 'ฟอร์มที่หน้าตาเป็นของเซิร์ฟเวอร์คุณ และสิ่งที่อยู่บนจอขณะเล่น'], icon: 'menus', topics: [topic('forms', 'How a server menu works', 'เมนูเซิร์ฟเวอร์ทำงานอย่างไร'), topic('form-kinds', 'Forms and designs', 'ฟอร์มกับดีไซน์'), topic('menus', 'The ready menus', 'เมนูพร้อมใช้'), topic('cards', 'Cards with many values', 'การ์ดที่มีหลายค่า'), topic('big-servers', 'Build like a big server', 'สร้างแบบเซิร์ฟเวอร์ใหญ่'), topic('flow', 'Connect menus, show numbers', 'เชื่อมเมนูและแสดงตัวเลข'), topic('data-forms', 'Data-driven forms', 'ฟอร์มแบบ data-driven'), topic('screen', 'HUD elements', 'บนจอขณะเล่น')] },
  { part: 0, title: ['JSON UI', 'JSON UI'], about: ['The format of the menus, from the first element to calculating', 'รูปแบบไฟล์ของเมนู ตั้งแต่องค์ประกอบแรกจนถึงการคำนวณ'], icon: 'json-ui', topics: [topic('json-ui', 'Files and names', 'ไฟล์และชื่อ'), topic('elements', 'Elements', 'องค์ประกอบ'), topic('layout', 'Size and place', 'ขนาดและตำแหน่ง'), topic('properties', 'All properties', 'คุณสมบัติทั้งหมด'), topic('values', 'Values from the server', 'ค่าจากเซิร์ฟเวอร์'), topic('calculating', 'Calculating', 'การคำนวณ'), topic('lists', 'Lists and scrolling', 'รายการและการเลื่อน'), topic('buttons', 'Buttons and switches', 'ปุ่มและสวิตช์'), topic('animations', 'Animations', 'แอนิเมชัน'), topic('game-screens', 'Change the screens of the game', 'เปลี่ยนหน้าจอของเกม')] },
  { part: 0, title: ['Resource packs', 'รีซอร์สแพ็ก'], about: ['Pictures, icons, texts and sounds: all that changes how the game looks', 'รูป ไอคอน ข้อความ และเสียง ทุกอย่างที่เปลี่ยนหน้าตาเกม'], icon: 'packs', topics: [topic('pictures', 'Pictures and borders', 'รูปและขอบ'), topic('glyphs', 'Icons in texts', 'ไอคอนในข้อความ'), topic('colors', 'Colors', 'สี'), topic('texts', 'Languages', 'ภาษา'), topic('sounds', 'Sounds', 'เสียง'), topic('item-textures', 'Items and blocks', 'ไอเทมและบล็อก'), topic('world-look', 'Sky, fog, start screen', 'ท้องฟ้า หมอก หน้าจอเริ่มเกม'), topic('manifest', 'Name and version', 'ชื่อและเวอร์ชัน')] },
  { part: 1, title: ['Server software', 'ซอฟต์แวร์เซิร์ฟเวอร์'], about: ['How to install a pack, open a menu and react to it, for each software', 'วิธีลงแพ็ก เปิดเมนู และรับการกดปุ่ม ของแต่ละซอฟต์แวร์'], icon: 'servers', topics: [topic('servers', 'What your server can send', 'เซิร์ฟเวอร์ส่งอะไรได้บ้าง'), topic('server-code', 'From a press to an action', 'จากการกดสู่การทำงาน'), topic('real-values', 'Your own values', 'ใส่ค่าของคุณเอง'), topic('server-examples', 'Examples for your server', 'ตัวอย่างสำหรับเซิร์ฟเวอร์'), topic('bds', 'Bedrock Dedicated Server', 'Bedrock Dedicated Server', 'script'), topic('pocketmine', 'PocketMine', 'PocketMine', 'pocketmine'), topic('powernukkitx', 'PowerNukkitX', 'PowerNukkitX', 'powernukkitx'), topic('nukkit', 'Nukkit', 'Nukkit', 'nukkit'), topic('endstone', 'Endstone', 'Endstone', 'endstone'), topic('levilamina', 'LeviLamina', 'LeviLamina', 'levilamina'), topic('dragonfly', 'Dragonfly', 'Dragonfly', 'dragonfly'), topic('geyser', 'Geyser', 'Geyser', 'geyser')] },
  { part: 2, title: ['Add-ons', 'แอดออน'], about: ['Items, blocks, mobs and effects of your own', 'ไอเทม บล็อก ม็อบ และเอฟเฟกต์ของคุณเอง'], icon: 'addons', topics: [topic('addons', 'Two packs, one add-on', 'สองแพ็ก หนึ่งแอดออน'), topic('custom-items', 'New items', 'ไอเทมใหม่'), topic('custom-blocks', 'New blocks', 'บล็อกใหม่'), topic('mobs', 'Mobs and NPCs', 'ม็อบและ NPC'), topic('recipes', 'Recipes and loot', 'สูตรและของดรอป'), topic('particles', 'Particles', 'พาร์ทิเคิล'), topic('tools', 'Tools and help', 'เครื่องมือและที่ถาม')] },
  { part: 2, title: ['Commands and scripts', 'คำสั่งและสคริปต์'], about: ['Make something happen, without a server program', 'ทำให้บางอย่างเกิดขึ้น โดยไม่ต้องมีโปรแกรมเซิร์ฟเวอร์'], icon: 'code', topics: [topic('commands', 'Commands', 'คำสั่ง'), topic('scripts', 'Scripts', 'สคริปต์')] },
]

/** Ways through the wiki for people with a goal, each a few pages in the right order. */
export const ROUTES: readonly { title: Both; about: Both; icon: IconName; steps: readonly string[] }[] = [
  { title: ['A menu for my server', 'เมนูสำหรับเซิร์ฟเวอร์ของฉัน'], about: ['From an empty pack to the first press', 'จากแพ็กเปล่าจนถึงการกดปุ่มครั้งแรก'], icon: 'menus', steps: ['first-pack', 'forms', 'form-kinds', 'menus', 'flow', 'real-values', 'install'] },
  { title: ['Start a server', 'เปิดเซิร์ฟเวอร์'], about: ['Choose the software, add the pack, answer a press, show real numbers', 'เลือกซอฟต์แวร์ ใส่แพ็ก รับการกดปุ่ม แสดงตัวเลขจริง'], icon: 'servers', steps: ['servers', 'bds', 'server-code', 'real-values', 'server-examples'] },
  { title: ['Another look for the game', 'เปลี่ยนหน้าตาเกม'], about: ['Pictures, sounds and sky, without any code', 'รูป เสียง และท้องฟ้า ไม่ต้องเขียนโค้ด'], icon: 'packs', steps: ['item-textures', 'pixel-editor', 'sounds', 'world-look', 'share'] },
  { title: ['Items, blocks and mobs', 'ไอเทม บล็อก และม็อบ'], about: ['An add-on, from the first ruby to a guide who opens a menu', 'แอดออน ตั้งแต่ทับทิมเม็ดแรกจนถึงไกด์ที่เปิดเมนู'], icon: 'addons', steps: ['addons', 'custom-items', 'custom-blocks', 'mobs', 'scripts'] },
]

/** Its address, from the folder of the landing page. */
export const learnAt = (language: 'en' | 'th', slug = ''): string => `${language === 'th' ? 'th/' : ''}learn/${slug ? `#${slug}` : ''}`
