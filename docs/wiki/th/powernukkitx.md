PowerNukkitX เขียนด้วย Java เริ่มจาก Nukkit แล้วพัฒนาไปไกลกว่ามาก: มีม็อบ โลก และคำสั่งเหมือนในเกม มีไอเทมและบล็อกที่สร้างเอง และมีคำสั่งสำหรับเมนูครบที่สุดในบรรดาเซิร์ฟเวอร์ที่นี่

## เปิดเซิร์ฟเวอร์

1. ติดตั้ง Java 21 หรือใหม่กว่า
2. ดาวน์โหลด PowerNukkitX แล้ววางไฟล์ในโฟลเดอร์ว่าง
3. เปิดในเทอร์มินัล: `java -jar powernukkitx.jar` ชื่อไฟล์อาจต่างจากนี้
4. เข้าด้วยที่อยู่ของเครื่องและพอร์ต 19132

## ใส่รีซอร์สแพ็ก

1. วางไฟล์ `.mcpack` ใน `resource_packs`
2. เปิด `forceResources` ในการตั้งค่าของเซิร์ฟเวอร์ ไม่อย่างนั้นผู้เล่นปฏิเสธแพ็กได้
3. เริ่มเซิร์ฟเวอร์ใหม่

## ปลั๊กอินที่เปิดเมนู

```tree
my-server/
  powernukkitx.jar  เซิร์ฟเวอร์
  resource_packs/
    my-pack.mcpack  แพ็กของคุณ
  plugins/
    MyMenus.jar  ปลั๊กอินที่สร้างแล้ว
MyMenus/  โปรเจกต์ที่ใช้สร้าง
  src/main/resources/plugin.yml  ชื่อและคำสั่ง
  src/main/java/me/menus/Main.java  ตัวปลั๊กอิน
```

{{file powernukkitx/plugin.yml}}

{{file powernukkitx/src/me/menus/Main.java}}

สร้างเป็นไฟล์ `.jar` แล้ววางใน `plugins` ในเอกสารมีโปรเจกต์ตัวอย่างสำหรับ Maven ให้คัดลอก

## เมนู

{{code menu java}}

## หลายเมนู ตัวเลข และเงื่อนไข

เมื่อปุ่มพาไปเมนูอื่นใน[เส้นทางเมนู](#flow) โค้ดจะมีหนึ่งฟังก์ชันต่อหนึ่งเมนู และสิ่งที่เซิร์ฟเวอร์รู้อยู่ด้านบนของฟังก์ชัน:

{{code flow java}}

## ข้อความบนจอ

{{code screen java}}

## หีบจริง

{{code chest java}}

## ตัวเลขจริง ร้านค้า และอื่น ๆ

[ใส่ค่าของคุณเอง](#real-values) อธิบายการใส่เหรียญ ชื่อ และรายการลงในเมนู ส่วน[ตัวอย่างสำหรับเซิร์ฟเวอร์](#server-examples) มีร้านค้า การตั้งค่าที่จำไว้ และเมนูเดินทาง ทั้งสองหน้ามีโค้ดของเซิร์ฟเวอร์นี้

## ควรรู้

- `form.onClose(player -> …)` ทำงานเมื่อผู้เล่นปิดฟอร์ม
- ทุกชื่อขึ้นต้นด้วย `org.powernukkitx` ปลั๊กอินของเวอร์ชัน 2 หรือของ Nukkit ขึ้นต้นด้วย `cn.nukkit` และต้องแก้ก่อน
- งานที่ช้า เช่นถามฐานข้อมูล ให้ทำใน `AsyncTask` แล้วค่อยกลับมาเปิดเมนู

## อ้างอิง

- [PowerNukkitX: เอกสาร](https://powernukkitx.org/docs/)
- [PowerNukkitX: ฟอร์ม](https://powernukkitx.org/docs/development/forms)
- [PowerNukkitX บน GitHub](https://github.com/PowerNukkitX/PowerNukkitX)
