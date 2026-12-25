/** The pages of the wiki, in the order of its list. Their texts are docs/learn/<language>/<slug>.md. */
export type Both = readonly [en: string, th: string]
export interface Topic {
  slug: string
  title: Both
}
const topic = (slug: string, en: string, th: string): Topic => ({ slug, title: [en, th] })

export const TOPICS: readonly { title: Both; topics: readonly Topic[] }[] = [
  { title: ['Start', 'เริ่มต้น'], topics: [topic('lessons', 'Lessons to try', 'บทเรียนแบบลงมือทำ'), topic('first-pack', 'Your first pack', 'แพ็กแรกของคุณ'), topic('install', 'Put it into the game', 'นำเข้าเกม'), topic('problems', 'When something does not show', 'เมื่อบางอย่างไม่แสดง'), topic('words', 'Words', 'คำศัพท์')] },
  { title: ['The editor', 'ตัวแก้ไข'], topics: [topic('editor', 'Edit a menu', 'แก้ไขเมนู'), topic('pixel-editor', 'Draw pictures', 'วาดรูป'), topic('code-editor', 'Write code', 'เขียนโค้ด')] },
  { title: ['Server menus', 'เมนูเซิร์ฟเวอร์'], topics: [topic('forms', 'How a server menu works', 'เมนูเซิร์ฟเวอร์ทำงานอย่างไร'), topic('menus', 'The ready menus', 'เมนูพร้อมใช้'), topic('flow', 'Connect menus, show numbers', 'เชื่อมเมนูและแสดงตัวเลข'), topic('data-forms', 'Data-driven forms', 'ฟอร์มแบบ data-driven'), topic('screen', 'HUD elements', 'บนจอขณะเล่น'), topic('servers', 'What your server can send', 'เซิร์ฟเวอร์ส่งอะไรได้บ้าง')] },
  { title: ['JSON UI', 'JSON UI'], topics: [topic('json-ui', 'Files and names', 'ไฟล์และชื่อ'), topic('elements', 'Elements', 'องค์ประกอบ'), topic('layout', 'Size and place', 'ขนาดและตำแหน่ง'), topic('properties', 'All properties', 'คุณสมบัติทั้งหมด'), topic('values', 'Values from the server', 'ค่าจากเซิร์ฟเวอร์'), topic('calculating', 'Calculating', 'การคำนวณ'), topic('lists', 'Lists and scrolling', 'รายการและการเลื่อน'), topic('buttons', 'Buttons and switches', 'ปุ่มและสวิตช์'), topic('animations', 'Animations', 'แอนิเมชัน'), topic('game-screens', 'Change the screens of the game', 'เปลี่ยนหน้าจอของเกม')] },
  { title: ['In the pack', 'ในแพ็ก'], topics: [topic('pictures', 'Pictures and borders', 'รูปและขอบ'), topic('glyphs', 'Icons in texts', 'ไอคอนในข้อความ'), topic('colors', 'Colors', 'สี'), topic('texts', 'Languages', 'ภาษา'), topic('sounds', 'Sounds', 'เสียง'), topic('manifest', 'Name and version', 'ชื่อและเวอร์ชัน')] },
]

/** Its address, from the folder of the landing page. */
export const learnAt = (language: 'en' | 'th', slug = ''): string => `${language === 'th' ? 'th/' : ''}learn/${slug ? `#${slug}` : ''}`
