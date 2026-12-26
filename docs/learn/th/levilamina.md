LeviLamina โหลดม็อดเข้าเซิร์ฟเวอร์ของ Mojang ม็อดเขียนด้วย C++ แต่เมื่อมี **LegacyScriptEngine** (LSE) เพิ่ม จะเขียนปลั๊กอินด้วย JavaScript, Lua หรือ Python ได้ หน้านี้ใช้วิธีนั้น

## เปิดเซิร์ฟเวอร์

1. ติดตั้ง **lip** ซึ่งเป็นตัวติดตั้งของโปรเจกต์ บน Windows เป็นโปรแกรม บน Linux และ macOS เป็นคำสั่งในหน้าเว็บของมัน
2. เปิด `lip` ในเทอร์มินัลแล้วให้มันสร้างเซิร์ฟเวอร์ มันจะดาวน์โหลดเซิร์ฟเวอร์ของ Mojang ให้ด้วย
3. เพิ่มตัวรันสคริปต์ ในโฟลเดอร์ของเซิร์ฟเวอร์: `lip install LegacyScriptEngine#quickjs`
4. เข้าด้วยที่อยู่ของเครื่องและพอร์ต 19132

นี่คือโปรแกรมของ Windows บน Linux และ macOS lip จะรันผ่าน Wine ซึ่งติดตั้งให้เอง

## ใส่รีซอร์สแพ็ก

ข้างใต้คือเซิร์ฟเวอร์ของ Mojang จึงใส่แพ็ก[แบบเดียวกัน](#bds/add-your-resource-pack): แตกไฟล์ใน `resource_packs` ใส่ชื่อใน `world_resource_packs.json` และตั้ง `texturepack-required=true`

## ปลั๊กอินที่เปิดเมนู

สร้างโฟลเดอร์ใน `plugins` เช่น `plugins/MyMenus` ที่มีสองไฟล์:

{{file levilamina/manifest.json}}

{{file levilamina/main.js}}

เริ่มเซิร์ฟเวอร์ใหม่ คอนโซลจะบอกว่าโหลดปลั๊กอินอะไรบ้าง

## เมนู

{{code menu lse}}

## ข้อความบนจอ

{{code screen lse}}

## ควรรู้

- `button` เป็น `null` เมื่อผู้เล่นปิดฟอร์ม จึงต้องตรวจก่อน
- บรรทัดของสกอร์บอร์ดจำกันด้วยตัวเลข ถ้าสองบรรทัดใช้เลขเดียวกันจะเหลือบรรทัดเดียว
- `addHeader` ในฟอร์มปุ่มได้เป็นข้อความธรรมดา ไม่ใช่หัวข้อใหญ่
- ไม่มีคำสั่งเปิดหีบโดยไม่มีบล็อก ให้ใช้เมนู **หีบ** ซึ่งเป็นฟอร์ม

## อ้างอิง

- [LeviLamina: เซิร์ฟเวอร์แรกของคุณ](https://levimc.org/tutorials/server/first-server/)
- [LegacyScriptEngine: เอกสาร](https://levimc.org/LegacyScriptEngine/)
- [LegacyScriptEngine: ฟอร์ม](https://levimc.org/LegacyScriptEngine/guides/forms/)
