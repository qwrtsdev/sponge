import type { Both } from './topics.ts'

/** The lessons that are done in the editor itself. Their steps are in src/app/lessons.ts, under the same name. */
export interface Lesson { slug: string; title: Both; about: Both; /** The page that says more. */ page: string }
const lesson = (slug: string, page: string, en: string, th: string, about: string, aboutTh: string): Lesson => ({ slug, page, title: [en, th], about: [about, aboutTh] })

export const LESSONS: readonly { title: Both; about: Both; lessons: readonly Lesson[] }[] = [
  { title: ['Begin', 'เริ่มต้น'], about: ['Make a menu and bring it into the game', 'ทำเมนูแล้วนำเข้าเกม'], lessons: [
    lesson('first-menu', 'first-pack', 'Your first menu', 'เมนูแรกของคุณ', 'Write, move and try a menu', 'เขียน ย้าย และลองเมนู'),
    lesson('buttons', 'menus', 'Buttons where you want', 'วางปุ่มได้ตามใจ', 'Copy, delete and draw buttons', 'คัดลอก ลบ และวาดปุ่ม'),
    lesson('pictures', 'pixel-editor', 'Pictures', 'รูปภาพ', 'Choose one and draw your own', 'เลือกรูปและวาดเอง'),
    lesson('install', 'install', 'Into the game', 'นำเข้าเกม', 'The file for Minecraft and the code for the server', 'ไฟล์สำหรับ Minecraft และโค้ดสำหรับเซิร์ฟเวอร์'),
  ] },
  { title: ['Look', 'หน้าตา'], about: ['Order, colors, movement and every size of screen', 'การจัดเรียง สี การเคลื่อนไหว และจอทุกขนาด'], lessons: [
    lesson('layout', 'editor', 'Rows and columns', 'แถวและคอลัมน์', 'Auto layout, gap, padding and swapping', 'จัดเรียงอัตโนมัติ ระยะห่าง ขอบใน และสลับที่'),
    lesson('colors', 'colors', 'Colored texts', 'ข้อความมีสี', 'Colors and bold letters without codes', 'ใส่สีและตัวหนาโดยไม่ต้องใช้โค้ด'),
    lesson('pieces', 'editor', 'Ready pieces', 'ชิ้นสำเร็จรูป', 'Bars, tabs, switches and more', 'แถบ แท็บ สวิตช์ และอื่น ๆ'),
    lesson('animation', 'animations', 'Movement', 'การเคลื่อนไหว', 'Let something fade in', 'ทำให้บางอย่างค่อย ๆ ปรากฏ'),
    lesson('phones', 'layout', 'Phones and tablets', 'มือถือและแท็บเล็ต', 'All screen sizes and safe areas', 'ทุกขนาดจอและพื้นที่ปลอดภัย'),
  ] },
  { title: ['With a server', 'ใช้กับเซิร์ฟเวอร์'], about: ['What the server sends, and what comes back', 'สิ่งที่เซิร์ฟเวอร์ส่ง และสิ่งที่ได้กลับมา'], lessons: [
    lesson('flow', 'flow', 'One menu opens another', 'เมนูหนึ่งเปิดอีกเมนู', 'Connect menus and try the way', 'เชื่อมเมนูและลองเส้นทาง'),
    lesson('values', 'flow', 'Numbers and lists', 'ตัวเลขและรายการ', 'Votes, conditions and a button for every friend', 'จำนวนโหวต เงื่อนไข และปุ่มสำหรับเพื่อนทุกคน'),
    lesson('forms', 'forms', 'Questions and forms', 'คำถามและฟอร์ม', 'Text fields, switches and sliders', 'ช่องข้อความ สวิตช์ และตัวเลื่อน'),
    lesson('chest', 'menus', 'Chests', 'หีบ', 'A chest with real items', 'หีบที่มีไอเทมจริง'),
    lesson('screen', 'screen', 'While playing', 'ขณะเล่น', 'Coins, bars and the scoreboard', 'เหรียญ แถบ และสกอร์บอร์ด'),
  ] },
  { title: ['For the curious', 'สำหรับคนอยากรู้'], about: ['The files behind it all', 'ไฟล์ที่อยู่เบื้องหลัง'], lessons: [
    lesson('sounds', 'sounds', 'Sounds', 'เสียง', 'A button that rings', 'ปุ่มที่มีเสียง'),
    lesson('languages', 'texts', 'Languages', 'ภาษา', 'Texts in more than one language', 'ข้อความหลายภาษา'),
    lesson('code', 'code-editor', 'The code behind it', 'โค้ดเบื้องหลัง', 'Read and change it, and solve a mistake', 'อ่าน แก้ไข และแก้ข้อผิดพลาด'),
  ] },
]
