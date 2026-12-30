ไอเทมของคุณเองใช้หนึ่งไฟล์ใน behavior pack หนึ่งรูป และหนึ่งชื่อ ตัวอย่างนี้คือทับทิม แล้วต่อด้วยดาบที่ทำจากมัน

## ตัวไอเทม

{{file addon/behavior/items/ruby.json}}

`components` คือรายการความสามารถ ไอเทมมีแค่สิ่งที่เขียนไว้ตรงนั้นเท่านั้น

## รูปของมัน

1. วาดรูปขนาด 16 x 16 พิกเซลใน Sponge แล้วบันทึกเป็น `textures/items/ruby.png` ในรีซอร์สแพ็ก
2. ตั้งชื่อย่อให้ตรงกับที่ `minecraft:icon` ใช้:

{{file addon/resource/textures/item_texture.json}}

## ชื่อของมัน

ถ้าไม่ตั้งชื่อ ผู้เล่นจะเห็น `item.my:ruby` เขียนชื่อใน `texts/en_US.lang` ของรีซอร์สแพ็ก:

```lang texts/en_US.lang
item.my:ruby=Ruby
item.my:ruby_sword=Ruby sword
```

ลองดู: `/give @s my:ruby`

## ดาบ

{{file addon/behavior/items/ruby_sword.json}}

## ความสามารถอื่น

| Component | ทำอะไร |
|---|---|
| `minecraft:food` | กินได้ ต้องมี `minecraft:use_modifiers` ที่บอกเวลาด้วย |
| `minecraft:wearable` | สวมได้ ในช่องที่ระบุ |
| `minecraft:cooldown` | ต้องพักก่อนใช้ได้อีก |
| `minecraft:throwable` และ `minecraft:projectile` | ขว้างได้ |
| `minecraft:block_placer` | วางบล็อก |
| `minecraft:repairable` | อะไรซ่อมมันได้บนทั่ง |

สิ่งที่ component ทำไม่ได้ ให้[สคริปต์](#scripts)ทำ: รับรู้การคลิกแล้วทำงาน

## อ้างอิง

- [Bedrock Wiki: ไอเทมแรก](https://wiki.bedrock.dev/guide/custom-item)
- [Bedrock Wiki: component ทั้งหมดของไอเทม](https://wiki.bedrock.dev/items/item-components)
- [Microsoft: เพิ่มไอเทม](https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomitems)
