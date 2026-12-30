import type { IconName } from './icons.ts'
import type { Both } from './topics.ts'

/** The lessons that are done in the editor itself. Their steps are in src/editor/lessons.ts, under the same name. */
export interface Lesson { slug: string; title: Both; about: Both; /** The page that says more. */ page: string; /** What the achievement for it is called. */ award: Both }
const lesson = (slug: IconName, page: string, en: string, th: string, about: string, aboutTh: string, award: string, awardTh: string): Lesson => ({ slug, page, title: [en, th], about: [about, aboutTh], award: [award, awardTh] })

export const LESSONS: readonly { title: Both; about: Both; lessons: readonly Lesson[] }[] = [
  { title: ['Begin', 'เริ่มต้น'], about: ['Make a menu and bring it into the game', 'ทำเมนูแล้วนำเข้าเกม'], lessons: [
    lesson('first-menu', 'first-pack', 'Your first menu', 'เมนูแรกของคุณ', 'Write, move and try a menu', 'เขียน ย้าย และลองเมนู', 'Open for business', 'เปิดร้านแล้ว'),
    lesson('buttons', 'menus', 'Buttons where you want', 'วางปุ่มได้ตามใจ', 'Copy, delete and draw buttons', 'คัดลอก ลบ และวาดปุ่ม', 'Buttons everywhere', 'ปุ่มทุกที่'),
    lesson('pictures', 'pixel-editor', 'Pictures', 'รูปภาพ', 'Choose one and draw your own', 'เลือกรูปและวาดเอง', 'Paint it yourself', 'วาดเองกับมือ'),
    lesson('install', 'install', 'Into the game', 'นำเข้าเกม', 'The file for Minecraft and the code for the server', 'ไฟล์สำหรับ Minecraft และโค้ดสำหรับเซิร์ฟเวอร์', 'Through the door', 'เข้าประตูไปแล้ว'),
  ] },
  { title: ['Look', 'หน้าตา'], about: ['Order, colors, movement and every size of screen', 'การจัดเรียง สี การเคลื่อนไหว และจอทุกขนาด'], lessons: [
    lesson('layout', 'editor', 'Rows and columns', 'แถวและคอลัมน์', 'Auto layout, gap, padding and swapping', 'จัดเรียงอัตโนมัติ ระยะห่าง ขอบใน และสลับที่', 'Brick by brick', 'ก่อทีละก้อน'),
    lesson('groups', 'arrange', 'Groups', 'กลุ่ม', 'Select, enter and build groups', 'เลือก เข้าไป และสร้างกลุ่ม', 'Packed together', 'ห่อไว้ด้วยกัน'),
    lesson('colors', 'colors', 'Colored texts', 'ข้อความมีสี', 'Colors and bold letters without codes', 'ใส่สีและตัวหนาโดยไม่ต้องใช้โค้ด', 'True colors', 'สีสันของแท้'),
    lesson('pieces', 'editor', 'Ready pieces', 'ชิ้นสำเร็จรูป', 'Bars, tabs, switches and more', 'แถบ แท็บ สวิตช์ และอื่น ๆ', 'It all fits', 'ลงตัวพอดี'),
    lesson('borders', 'pictures', 'Borders that fit', 'ขอบที่พอดี', 'Frames for every size', 'กรอบสำหรับทุกขนาด', 'Nice frame', 'กรอบสวย'),
    lesson('animation', 'animations', 'Movement', 'การเคลื่อนไหว', 'Let something fade in', 'ทำให้บางอย่างค่อย ๆ ปรากฏ', 'Light as a feather', 'เบาดั่งขนนก'),
    lesson('phones', 'layout', 'Phones and tablets', 'มือถือและแท็บเล็ต', 'All screen sizes and safe areas', 'ทุกขนาดจอและพื้นที่ปลอดภัย', 'Fits in a pocket', 'ใส่กระเป๋าได้'),
  ] },
  { title: ['With a server', 'ใช้กับเซิร์ฟเวอร์'], about: ['What the server sends, and what comes back', 'สิ่งที่เซิร์ฟเวอร์ส่ง และสิ่งที่ได้กลับมา'], lessons: [
    lesson('flow', 'flow', 'One menu opens another', 'เมนูหนึ่งเปิดอีกเมนู', 'Connect menus and try the way', 'เชื่อมเมนูและลองเส้นทาง', 'One leads to another', 'พาไปอีกที่'),
    lesson('values', 'flow', 'Numbers and lists', 'ตัวเลขและรายการ', 'Votes, conditions and a button for every friend', 'จำนวนโหวต เงื่อนไข และปุ่มสำหรับเพื่อนทุกคน', 'Counting coins', 'นับเหรียญ'),
    lesson('forms', 'forms', 'Questions and forms', 'คำถามและฟอร์ม', 'Text fields, switches and sliders', 'ช่องข้อความ สวิตช์ และตัวเลื่อน', 'Sign here', 'เซ็นตรงนี้'),
    lesson('chest', 'menus', 'Chests', 'หีบ', 'A chest with real items', 'หีบที่มีไอเทมจริง', 'What is inside?', 'ข้างในมีอะไร'),
    lesson('screen', 'screen', 'While playing', 'ขณะเล่น', 'Coins, bars and the scoreboard', 'เหรียญ แถบ และสกอร์บอร์ด', 'Always in sight', 'เห็นอยู่ตลอด'),
    lesson('data-forms', 'data-forms', 'Data-driven forms', 'ฟอร์มแบบ data-driven', 'Forms that change while they are open', 'ฟอร์มที่เปลี่ยนได้ขณะเปิดอยู่', 'Wide open', 'เปิดค้างไว้'),
    lesson('npc', 'game-screens', 'Talk to an NPC', 'คุยกับ NPC', 'A dialog with a look of your own', 'บทสนทนาในแบบของคุณ', 'Small talk', 'คุยเล่นหน่อย'),
    lesson('read-code', 'examples', 'From code to a menu', 'จากโค้ดเป็นเมนู', 'Bring the forms of your server', 'นำฟอร์มของเซิร์ฟเวอร์เข้ามา', 'Seen from afar', 'มองเห็นแต่ไกล'),
  ] },
  { title: ['For the curious', 'สำหรับคนอยากรู้'], about: ['The files behind it all', 'ไฟล์ที่อยู่เบื้องหลัง'], lessons: [
    lesson('sounds', 'sounds', 'Sounds', 'เสียง', 'A button that rings', 'ปุ่มที่มีเสียง', 'Pling!', 'ปิ๊ง!'),
    lesson('languages', 'texts', 'Languages', 'ภาษา', 'Texts in more than one language', 'ข้อความหลายภาษา', 'Around the world', 'รอบโลก'),
    lesson('glyphs', 'glyphs', 'Icons in texts', 'ไอคอนในข้อความ', 'Draw a character of your own', 'วาดตัวอักษรของตัวเอง', 'What is in a name', 'ชื่อนั้นสำคัญ'),
    lesson('code', 'code-editor', 'The code behind it', 'โค้ดเบื้องหลัง', 'Read and change it, and solve a mistake', 'อ่าน แก้ไข และแก้ข้อผิดพลาด', 'Behind the curtain', 'หลังม่าน'),
    lesson('history', 'checks', 'Back in time', 'ย้อนเวลา', 'History, differences and versions', 'ประวัติ ความต่าง และเวอร์ชัน', 'Time traveler', 'นักเดินทางข้ามเวลา'),
    lesson('ai', 'ai', 'Ask an AI', 'ถาม AI', 'Explain your pack to an assistant', 'อธิบายแพ็กให้ผู้ช่วย', 'A new friend', 'เพื่อนใหม่'),
  ] },
]
