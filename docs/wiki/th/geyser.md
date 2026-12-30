Geyser ไม่ใช่เซิร์ฟเวอร์ แต่เป็นตัวแปลที่ให้ผู้เล่น Bedrock เข้าเซิร์ฟเวอร์ของ Java Edition เช่น Paper ได้ ส่วน **Floodgate** ที่ใช้คู่กันให้เข้าได้โดยไม่ต้องมีบัญชี Java Edition และให้ปลั๊กอินของคุณส่งฟอร์มได้

## ติดตั้ง

1. มีเซิร์ฟเวอร์ Java Edition อยู่แล้ว เช่น Paper
2. วาง Geyser และ Floodgate รุ่นที่ตรงกับเซิร์ฟเวอร์ใน `plugins`
3. เปิดเซิร์ฟเวอร์ ใน config ของ Geyser ค่า `auth-type` ควรเป็น `floodgate`
4. เปิดพอร์ต UDP 19132 ผู้เล่น Bedrock เข้าทางนี้

## ใส่รีซอร์สแพ็ก

วางไฟล์ `.mcpack` ในโฟลเดอร์ `packs` ของ Geyser: `plugins/Geyser-Spigot/packs` แล้วพิมพ์ `/geyser reload` ซึ่งจะเตะผู้เล่น Bedrock ออกชั่วครู่ หรือเริ่มเซิร์ฟเวอร์ใหม่ ผู้เล่นต้องยอมรับแพ็กตราบใดที่ `force-resource-packs` เปิดอยู่ ซึ่งเปิดไว้แต่แรก

แพ็กของ Java Edition ใช้ที่นี่ไม่ได้ และ Geyser ไม่แปลงให้ ผู้เล่น Java Edition จะไม่เห็นแพ็ก Bedrock ของคุณ

## ปลั๊กอินที่เปิดเมนู

```tree
paper/  เซิร์ฟเวอร์ Java Edition
  plugins/
    Geyser-Spigot.jar
    floodgate-spigot.jar
    MyMenus.jar  ปลั๊กอินที่สร้างแล้ว
    Geyser-Spigot/
      config.yml
      packs/
        my-pack.mcpack  แพ็กของคุณ
```

{{file geyser/plugin.yml}}

{{file geyser/src/me/menus/Main.java}}

## เมนู

{{code menu geyser}}

## ข้อความบนจอ

นี่คือคำสั่งปกติของ Paper Geyser แปลให้ผู้เล่น Bedrock

{{code screen geyser}}

## หีบจริง

หีบที่ปลั๊กอินเปิดจะเป็นหีบสำหรับผู้เล่น Bedrock ด้วย ตั้งชื่อให้ขึ้นต้นด้วย `ui:real_chest:` แล้วแพ็กของคุณจะวาดหน้าต่างให้:

{{code chest geyser}}

ผู้เล่น Java Edition จะเห็นเครื่องหมายในชื่อ จึงควรใช้กับผู้เล่น Bedrock เท่านั้น โดยถาม `isFloodgatePlayer`

## ตัวเลขจริง ร้านค้า และอื่น ๆ

[ใส่ค่าของคุณเอง](#real-values) อธิบายการใส่เหรียญ ชื่อ และรายการลงในเมนู ส่วน[ตัวอย่างสำหรับเซิร์ฟเวอร์](#server-examples) มีร้านค้า การตั้งค่าที่จำไว้ และเมนูเดินทาง ทั้งสองหน้ามีโค้ดของเซิร์ฟเวอร์นี้

## ควรรู้

- ผู้เล่น Bedrock คลิกคำในแชตไม่ได้ ให้ส่งฟอร์มแทน
- หัวข้อและเส้นคั่นระหว่างปุ่ม รวมถึงการแจ้งเตือน (toast) ส่งไปไม่ถึง
- ไดอะล็อกของ Java Edition 1.21.6 ขึ้นไปจะกลายเป็นฟอร์มเองและยังมีชื่อเดิม ถ้าชื่อขึ้นต้นด้วยเครื่องหมาย ก็น่าจะเปิดเมนูในแพ็กได้โดยไม่ต้องเขียนโค้ดสำหรับ Bedrock เราอ่านจากโค้ดของ Geyser ยังไม่ได้ลองในเกม
- Geyser มีแพ็กเล็ก ๆ ของตัวเองมาด้วย ใช้ร่วมกันได้

## อ้างอิง

- [Geyser: การติดตั้ง](https://geysermc.org/wiki/geyser/setup/)
- [Geyser: รีซอร์สแพ็ก](https://geysermc.org/wiki/geyser/packs/)
- [Geyser: ฟอร์ม](https://geysermc.org/wiki/geyser/forms/)
- [Geyser: สิ่งที่ใช้ไม่ได้](https://geysermc.org/wiki/geyser/current-limitations/)
