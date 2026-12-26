PocketMine-MP เขียนด้วย PHP และปลั๊กอินก็เป็น PHP มีปลั๊กอินมากและเก่าแก่ที่สุด เหมาะกับมินิเกมและล็อบบี้ มากกว่าการเล่นเอาชีวิตรอดแบบในเกม

> โปรเจกต์เดิมถูกเก็บเข้าคลังในเดือนกรกฎาคม 2026 แต่มีคนทำต่อ: **Axolotl-PM** รองรับเกมเวอร์ชันปัจจุบันและใช้ชื่อเดิมทั้งหมด ปลั๊กอินเก่าและโค้ดทั้งหมดในหน้านี้จึงใช้ได้

## เปิดเซิร์ฟเวอร์

1. ดาวน์โหลดเซิร์ฟเวอร์พร้อม PHP จากหน้าของโปรเจกต์ที่เลือก
2. เปิด `start.cmd` บน Windows หรือ `./start.sh` บน Linux และ macOS ครั้งแรกจะถามคำถามสองสามข้อ
3. เข้าด้วยที่อยู่ของเครื่องและพอร์ต 19132

## ใส่รีซอร์สแพ็ก

1. วางไฟล์ `.mcpack` ใน `resource_packs`
2. เขียนชื่อไฟล์ใน `resource_packs/resource_packs.yml`:

```yaml resource_packs/resource_packs.yml
force_resources: true
resource_stack:
  - my-pack.mcpack
```

3. เริ่มเซิร์ฟเวอร์ใหม่

## ปลั๊กอินที่เปิดเมนู

```tree
PocketMine-MP/
  resource_packs/
    my-pack.mcpack  แพ็กของคุณ
    resource_packs.yml  ผู้เล่นได้แพ็กไหน
  plugins/
    MyMenus/
      plugin.yml  ชื่อ คำสั่ง สิทธิ์
      src/
        Main.php  ตัวปลั๊กอิน
  plugin_data/  สิ่งที่ปลั๊กอินบันทึก
```

{{file pocketmine/plugin.yml}}

{{file pocketmine/src/Main.php}}

โฟลเดอร์ที่มีไฟล์เหล่านี้รันได้เมื่อมีปลั๊กอิน DevTools เท่านั้น ซึ่งใช้แพ็กเป็น `.phar` ให้คนอื่นได้ด้วย วางโฟลเดอร์ใน `plugins`

## เมนู

{{code menu php}}

โค้ดนี้ไม่ใช้ไลบรารี ปลั๊กอินจำนวนมากใช้ เช่น FormAPI หรือ pmforms และ Sponge อ่านโค้ดของมันได้ ไลบรารีเก่าบางตัวมีปัญหากับฟอร์มที่มีข้อความ (label) เพราะเกมไม่ส่งคำตอบของส่วนนั้นแล้ว

## ข้อความบนจอ

PocketMine ไม่มีคำสั่งสำหรับสกอร์บอร์ดและแถบบอส โค้ดนี้จึงส่งแพ็กเก็ตเอง

{{code screen php}}

## ควรรู้

- ข้อความที่มี `\n` หรือ `§` ให้ใส่ในเครื่องหมายคำพูดคู่ และเครื่องหมายดอลลาร์เขียนเป็น `\$`
- `handleResponse` ได้ `null` เมื่อผู้เล่นปิดฟอร์ม
- อย่าใช้ `sleep` หรือรอเว็บไซต์ในปลั๊กอิน เพราะทั้งเซิร์ฟเวอร์จะหยุดนิ่ง ให้ใช้ `AsyncTask`
- แก้แล้วให้เริ่มเซิร์ฟเวอร์ใหม่ ไม่มีวิธีโหลดปลั๊กอินซ้ำที่ปลอดภัย

## อ้างอิง

- [PocketMine: คู่มือ](https://doc.pmmp.io/en/rtfd/)
- [Axolotl-PM](https://github.com/axolotl-pm/PocketMine-MP)
- [Poggit](https://poggit.pmmp.io/plugins) รวมปลั๊กอินของ PocketMine
- [InvMenu](https://github.com/Muqsit/InvMenu) ไลบรารีสำหรับหีบจริง
