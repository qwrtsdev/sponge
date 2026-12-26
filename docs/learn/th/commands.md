คำสั่งคือวิธีเร็วที่สุดที่จะทำให้บางอย่างเกิดขึ้นโดยไม่ต้องเขียนโปรแกรม **ฟังก์ชัน** คือรายการคำสั่งในไฟล์เดียว รันได้ด้วยคำสั่งเดียว

## หมายถึงใคร

| เครื่องหมาย | หมายถึง |
|---|---|
| `@s` | คนที่รันคำสั่ง |
| `@p` | ผู้เล่นที่ใกล้ที่สุด |
| `@a` | ผู้เล่นทุกคน |
| `@r` | ผู้เล่นแบบสุ่ม |
| `@e` | เอนทิตีทั้งหมด รวมม็อบและไอเทมบนพื้น |

ในวงเล็บเหลี่ยมใช้จำกัดให้แคบลง: `@a[r=10]` คือผู้เล่นในระยะ 10 บล็อก `@a[tag=vip]` คือคนที่มีแท็ก `@e[type=cow,c=1]` คือวัวที่ใกล้ที่สุด `@a[scores={coins=100..}]` คือทุกคนที่มี 100 เหรียญขึ้นไป

## จำบางอย่างไว้

- **แท็ก** คือโน้ตที่ติดผู้เล่น: `/tag @s add vip`, `/tag @s remove vip`
- **คะแนน** คือตัวเลข: `/scoreboard objectives add coins dummy` แล้ว `/scoreboard players add @s coins 10`
- `/scoreboard objectives setdisplay sidebar coins` แสดงที่ขอบขวาของจอ

## ถ้า และ ที่ไหน

`/execute` รันอีกคำสั่งภายใต้เงื่อนไขหรือในอีกที่หนึ่ง:

```mcfunction
execute as @a at @s if block ~ ~-1 ~ gold_block run effect @s speed 2 1 true
execute as @a if score @s coins matches 100.. run tag @s add rich
```

อ่านจากซ้ายไปขวา: ในฐานะผู้เล่นทุกคน ตรงที่เขายืน ถ้าข้างใต้เป็นทอง ให้ความเร็ว

## ฟังก์ชัน

ไฟล์ใน `functions/` ของ behavior pack คำสั่งในไฟล์ไม่ต้องมีเครื่องหมายทับ

{{file addon/behavior/functions/my/kit.mcfunction}}

`/function my/kit` รันไฟล์นี้ สิ่งที่อยู่ใน `tick.json` จะรันเองทุก tick หรือ 20 ครั้งต่อวินาที จึงควรสั้น:

{{file addon/behavior/functions/tick.json}}

## แพ็กของคุณก็รับคำสั่งได้

- `/title @a title coins:120` ใส่ค่าใน[ชิ้นบนจอ](#screen)
- `/playsound shop.buy @a` เล่น[เสียงของแพ็ก](#sounds)
- `/particle my:spark ~ ~1 ~` แสดง[เอฟเฟกต์](#particles)
- `/dialogue open @e[type=npc,c=1] @p` เปิดบทสนทนาของ NPC

คำสั่งเปิดเมนูไม่ได้ ฟอร์มต้องมาจาก[สคริปต์](#scripts)หรือปลั๊กอิน

## อ้างอิง

- [Bedrock Wiki: ฟังก์ชัน](https://wiki.bedrock.dev/commands/mcfunctions)
- [Bedrock Wiki: ตัวเลือกเป้าหมาย](https://wiki.bedrock.dev/commands/selectors)
- [Microsoft: คำสั่งทั้งหมด](https://learn.microsoft.com/en-us/minecraft/creator/commands/commands)
