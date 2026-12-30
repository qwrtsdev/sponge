Bedrock Dedicated Server (BDS) คือเซิร์ฟเวอร์ของ Mojang เล่นได้เหมือนในเกมทุกอย่าง และเพิ่มสิ่งที่ต้องการด้วยสคริปต์ใน behavior pack ที่เรียกว่า **Script API** สคริปต์เดียวกันใช้ในโลกของคุณเองและบน Realms ได้ด้วย

## เปิดเซิร์ฟเวอร์

1. ดาวน์โหลดจาก [minecraft.net](https://www.minecraft.net/en-us/download/server/bedrock) แล้วแตกไฟล์ในโฟลเดอร์ว่าง ใช้ได้บน Windows และ Ubuntu
2. เปิด `bedrock_server` บน Linux ใช้ `LD_LIBRARY_PATH=. ./bedrock_server`
3. ในเกม: **Play**, **Servers**, **Add server** ใส่ที่อยู่ของเครื่องและพอร์ต 19132

ถ้าเกมกับเซิร์ฟเวอร์อยู่ใน Windows เครื่องเดียวกัน ตอนแรกจะเข้าไม่ได้ หน้าของ Microsoft ด้านล่างมีคำสั่งที่อนุญาตให้เข้า

## ใส่รีซอร์สแพ็ก

1. แตกไฟล์ `.mcpack` ลงในโฟลเดอร์ของมันเองใน `resource_packs` ไฟล์นี้คือไฟล์ zip
2. บอกโลกให้รู้จักแพ็ก ใน `worlds/<ชื่อโลก>/world_resource_packs.json`:

{{file bds/world_resource_packs.json}}

3. เขียน `texturepack-required=true` ใน `server.properties` ไม่อย่างนั้นผู้เล่นปฏิเสธแพ็กได้
4. เริ่มเซิร์ฟเวอร์ใหม่

ในโลกของคุณเองไม่ต้องทำทั้งหมดนี้ แค่เปิดใช้ทั้งสองแพ็กในการตั้งค่าของโลก

## behavior pack ที่มีสคริปต์

Sponge ทำให้ได้เลย: กด **โค้ดสำหรับเซิร์ฟเวอร์** เหนือพรีวิว เลือก **Script API** แล้วกด **ดาวน์โหลดแอดออน** ถ้าใช้ในโลกของคุณเอง แค่เปิดไฟล์ ถ้าเป็นเซิร์ฟเวอร์ แตกไฟล์ลงโฟลเดอร์ของมันเองใน `behavior_packs` แล้วเพิ่ม uuid จาก `manifest.json` ลงใน `world_behavior_packs.json` จากนั้นพิมพ์ `/menu` ในเกม ถ้าทำเอง หน้าตาจะเป็นแบบนี้:

```tree
bedrock_server/  เซิร์ฟเวอร์
  server.properties  การตั้งค่า
  resource_packs/
    MyPack/  .mcpack ของคุณที่แตกไฟล์แล้ว
  behavior_packs/
    MyMenus/
      manifest.json  บอกว่าใช้สคริปต์ไหน
      scripts/
        main.js  เปิดเมนูเมื่อไร
        menu.js  โค้ดจาก Sponge
  worlds/
    Bedrock level/  โลก
      world_resource_packs.json  ใช้แพ็กไหน
      world_behavior_packs.json
```

สคริปต์อยู่ใน behavior pack ใช้แค่สามไฟล์: manifest, `main.js` และ `menu.js` ที่มีโค้ดจาก Sponge วางโฟลเดอร์ใน `behavior_packs` และใส่ uuid ใน `world_behavior_packs.json` แบบเดียวกับด้านบน

{{file bds/manifest.json}}

{{file bds/scripts/main.js}}

## เมนู

นี่คือสิ่งที่ **โค้ดสำหรับเซิร์ฟเวอร์** เขียนให้ บันทึกเป็น `scripts/menu.js`:

{{code menu js}}

## ข้อความบนจอ

{{code screen js}}

## ตัวเลขจริง ร้านค้า และอื่น ๆ

[ใส่ค่าของคุณเอง](#real-values) อธิบายการใส่เหรียญ ชื่อ และรายการลงในเมนู ส่วน[ตัวอย่างสำหรับเซิร์ฟเวอร์](#server-examples) มีร้านค้า การตั้งค่าที่จำไว้ และเมนูเดินทาง ทั้งสองหน้ามีโค้ดของเซิร์ฟเวอร์นี้

## ควรรู้

- แก้สคริปต์แล้วพิมพ์ `/reload` ถ้าแก้ manifest ต้องเริ่มใหม่
- ข้อผิดพลาดขึ้นในคอนโซล ในเกมดูที่ Settings, Creator, content log
- `answer.canceled` เป็นจริงเมื่อผู้เล่นปิดฟอร์ม ถ้า `cancelationReason` เป็น `UserBusy` แปลว่ามีอย่างอื่นเปิดอยู่ เช่นแชต [ลองใหม่อีกครู่หนึ่ง](#server-code)
- โมดูลที่ไม่มีคำว่า "beta" ในเวอร์ชัน ไม่ต้องเปิด experiment
- `CustomForm` และ `MessageBox` คือ[ฟอร์มแบบ data-driven](#data-forms) ซึ่งแพ็กเปลี่ยนหน้าตาไม่ได้

## อ้างอิง

- [Microsoft: เริ่มใช้ Bedrock Dedicated Server](https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/getting-started)
- [Microsoft: การตั้งค่าทั้งหมดใน server.properties](https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/server-properties)
- [Bedrock Wiki: เริ่มเขียนสคริปต์](https://wiki.bedrock.dev/scripting/scripting-intro)
- [Bedrock Wiki: สร้างคำสั่งของตัวเอง](https://wiki.bedrock.dev/scripting/custom-commands)
