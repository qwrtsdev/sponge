แอดออนคือสองแพ็กที่ใช้คู่กัน **รีซอร์สแพ็ก** บอกว่าสิ่งหนึ่งหน้าตาและเสียงเป็นอย่างไร ส่วน **behavior pack** บอกว่ามันทำอะไร ทับทิมหนึ่งเม็ดต้องใช้ทั้งสอง: แพ็กหนึ่งรู้จักรูปของมัน อีกแพ็กรู้ว่ามันมีอยู่

| | รีซอร์สแพ็ก | Behavior pack |
|---|---|---|
| ทำงานที่ | เครื่องของผู้เล่นแต่ละคน | เซิร์ฟเวอร์ หรือเครื่องที่เปิดโลก |
| มี | เมนู รูป โมเดล เสียง ข้อความ | ไอเทม บล็อก ม็อบ สูตร ของดรอป คำสั่ง สคริปต์ |
| Sponge | ทำมาเพื่อแพ็กนี้ | แก้ไฟล์เป็นข้อความได้ แต่ยังไม่มีเครื่องมือเฉพาะ |

## สองโฟลเดอร์

```tree
MyAddon behavior/
  manifest.json  "type": "data" และ "script" ถ้ามีสคริปต์
  items/
  blocks/
  entities/  ม็อบ: พฤติกรรม
  recipes/
  loot_tables/  ของที่ดรอป
  functions/  รายการคำสั่ง
  scripts/
MyAddon resource/
  manifest.json  "type": "resources"
  textures/
    item_texture.json  ชื่อย่อของรูปไอเทม
    terrain_texture.json  แบบเดียวกันสำหรับบล็อก
  entity/  ม็อบ: หน้าตา
  models/
  texts/  ชื่อของทุกอย่าง
  sounds/
  ui/  เมนูของคุณ
```

## ชื่อ

ทุกอย่างที่คุณสร้างต้องมีชื่อที่ขึ้นต้นแบบของคุณเอง เช่น `my:ruby` ส่วนหน้าโคลอนคือ namespace เลือกคำที่ไม่ซ้ำใคร เช่นชื่อโปรเจกต์ และห้ามใช้ `minecraft`

## เชื่อมสองแพ็ก

behavior pack ระบุรีซอร์สแพ็กไว้ใน manifest ได้ แล้วเกมจะเปิดใช้ทั้งคู่พร้อมกัน:

```json
"dependencies": [
  { "uuid": "the uuid from the header of the resource pack", "version": [1, 0, 0] }
]
```

## ใช้ได้บนเซิร์ฟเวอร์ไหน

- :script: Bedrock Dedicated Server, :endstone: Endstone และ :levilamina: LeviLamina ใช้แอดออนได้เหมือนในเกม
- ตัวอื่นไม่รู้จัก behavior pack ไอเทมและบล็อกต้องเขียนในปลั๊กอิน ส่วนรีซอร์สแพ็กใช้อันเดิม

## ไปต่อ

1. [ไอเทม](#custom-items)
2. [บล็อก](#custom-blocks)
3. [ม็อบและ NPC](#mobs)
4. [สูตรและของดรอป](#recipes)
5. [คำสั่ง](#commands)และ[สคริปต์](#scripts)
6. [ทดสอบ](#testing)และ[เผยแพร่](#share)

## อ้างอิง

- [Bedrock Wiki: เริ่มโปรเจกต์](https://wiki.bedrock.dev/guide/project-setup)
- [Bedrock Wiki: ทุกไฟล์ในแพ็ก](https://wiki.bedrock.dev/documentation/pack-structure)
- [Microsoft: เริ่มทำแอดออน](https://learn.microsoft.com/en-us/minecraft/creator/documents/gettingstarted)
