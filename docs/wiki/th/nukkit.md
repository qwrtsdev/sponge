Nukkit คือเซิร์ฟเวอร์ Bedrock ตัวแรกที่เขียนด้วย Java และเป็นต้นกำเนิดของอีกหลายตัว ตัวที่ยังพัฒนาอยู่มากคือ **Nukkit-MOT** ซึ่งให้เกมเวอร์ชันเก่าและใหม่เข้าเซิร์ฟเวอร์เดียวกันได้ และมี[ฟอร์มแบบ data-driven](#data-forms) โค้ดในหน้านี้ใช้ได้กับทั้งสองตัว

## เปิดเซิร์ฟเวอร์

1. ติดตั้ง Java โดย Nukkit-MOT ต้องใช้เวอร์ชัน 21 หรือใหม่กว่า
2. ดาวน์โหลดไฟล์ `.jar` แล้ววางในโฟลเดอร์ว่าง
3. เปิดในเทอร์มินัลด้วยชื่อไฟล์ของคุณ: `java -jar Nukkit-MOT-SNAPSHOT.jar`
4. เข้าด้วยที่อยู่ของเครื่องและพอร์ต 19132

## ใส่รีซอร์สแพ็ก

1. วางไฟล์ `.mcpack` ใน `resource_packs`
2. เขียน `force-resources=true` ใน `server.properties` ไม่อย่างนั้นผู้เล่นปฏิเสธแพ็กได้
3. เริ่มเซิร์ฟเวอร์ใหม่

Nukkit-MOT อ่าน `resource_packs/packs.yml` ด้วย ในนั้นใส่ที่อยู่เว็บของแพ็กได้ ผู้เล่นจะโหลดได้เร็วขึ้น

## ปลั๊กอินที่เปิดเมนู

```tree
my-server/
  Nukkit-MOT-SNAPSHOT.jar  เซิร์ฟเวอร์
  resource_packs/
    my-pack.mcpack  แพ็กของคุณ
  plugins/
    MyMenus.jar  ปลั๊กอินที่สร้างแล้ว
MyMenus/  โปรเจกต์ที่ใช้สร้าง
  src/main/resources/plugin.yml  ชื่อและคำสั่ง
  src/main/java/me/menus/Main.java  ตัวปลั๊กอิน
```

{{file nukkit/plugin.yml}}

{{file nukkit/src/me/menus/Main.java}}

สร้างเป็นไฟล์ `.jar` แล้ววางใน `plugins`

## เมนู

{{code menu nukkit}}

ปลั๊กอินเก่ารับคำตอบผ่าน `PlayerFormRespondedEvent` แทน `addHandler` ใช้ได้ทั้งสองแบบ

## ข้อความบนจอ

{{code screen nukkit}}

สิ่งเดียวที่ต่างกันคือสกอร์บอร์ด Nukkit-MOT ใช้คลาสแบบ PowerNukkitX ใน `cn.nukkit.scoreboard`

## ตัวเลขจริง ร้านค้า และอื่น ๆ

[ใส่ค่าของคุณเอง](#real-values) อธิบายการใส่เหรียญ ชื่อ และรายการลงในเมนู ส่วน[ตัวอย่างสำหรับเซิร์ฟเวอร์](#server-examples) มีร้านค้า การตั้งค่าที่จำไว้ และเมนูเดินทาง ทั้งสองหน้ามีโค้ดของเซิร์ฟเวอร์นี้

## ควรรู้

- `form.wasClosed()` บอกว่าผู้เล่นปิดฟอร์มโดยไม่เลือกหรือไม่
- ไม่มีคำสั่งเปิดหีบโดยไม่มีบล็อก ให้ใช้เมนู **หีบ** ซึ่งเป็นฟอร์ม หรือปลั๊กอินเช่น FakeInventories
- เกมตั้งแต่เวอร์ชัน 1.26.60 เชื่อมต่อด้วยวิธีใหม่ชื่อ NetherNet ถ้าหาเซิร์ฟเวอร์ไม่เจอ ให้ดูว่าซอฟต์แวร์รองรับและเปิดใช้อยู่หรือไม่

## อ้างอิง

- [Nukkit-MOT](https://github.com/MemoriesOfTime/Nukkit-MOT)
- [Nukkit](https://github.com/CloudburstMC/Nukkit)
- [ปลั๊กอินสำหรับ Nukkit](https://cloudburstmc.org/resources/categories/nukkit-plugins.1/)
