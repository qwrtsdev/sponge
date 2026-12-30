ผู้เล่นจะได้ไอเทมของคุณมาอย่างไร? จากการคราฟต์ การทุบและสังหาร หรือการแลกเปลี่ยน แต่ละอย่างเป็นไฟล์เล็ก ๆ ใน behavior pack

## คราฟต์

ทับทิมเก้าเม็ดกลายเป็นหนึ่งบล็อก แต่ละเครื่องหมายใน `pattern` แทนหนึ่งช่องในโต๊ะคราฟต์ และ `key` บอกความหมาย ช่องว่างคือไม่ต้องใส่อะไร

{{file addon/behavior/recipes/ruby_block.json}}

ต้องมี `unlock` เสมอ มันบอกว่าได้ไอเทมไหนแล้วสูตรจะขึ้นในสมุดสูตร

| ชนิด | ใช้กับ |
|---|---|
| `minecraft:recipe_shaped` | สูตรที่มีรูปแบบ ตามด้านบน |
| `minecraft:recipe_shapeless` | วางลำดับไหนก็ได้ เขียนเป็นรายการ `ingredients` |
| `minecraft:recipe_furnace` | เตา เตารมควัน เตาหลอม แคมป์ไฟ: `input` และ `output` |
| `minecraft:recipe_brewing_mix` | ยา |
| `minecraft:recipe_smithing_transform` | โต๊ะตีเหล็ก |

เลือกโต๊ะด้วย `tags` เช่น `crafting_table`, `furnace` หรือ `stonecutter`

## หาเจอ

loot table คือถุงจับฉลาก `rolls` บอกว่าจับกี่ครั้ง `weight` บอกว่ามีฉลากใบนั้นกี่ใบในถุง ตัวอย่างนี้ทับทิมหนึ่งใบกับใบเปล่าสี่ใบ จึงได้หนึ่งในห้าครั้ง

{{file addon/behavior/loot_tables/ruby.json}}

ระบุชื่อตารางตรงที่ต้องการใช้:

- บล็อก: `"minecraft:loot": "loot_tables/ruby.json"` ใน components
- ม็อบ: `"minecraft:loot": { "table": "loot_tables/ruby.json" }`
- คำสั่ง: `/loot give @s loot "ruby"`

ตารางที่มีที่อยู่เดียวกับของเกมจะแทนที่ของเดิม เช่น `loot_tables/entities/zombie.json`

## แลกเปลี่ยน

ชาวบ้านอ่านตารางใน `trading/` สำหรับเซิร์ฟเวอร์ [ร้านค้าแบบเมนู](#menus)ใช้ง่ายกว่า และแสดงราคา รูป กับจำนวนเงินที่มีได้

## อ้างอิง

- [Bedrock Wiki: สูตร](https://wiki.bedrock.dev/loot/recipes)
- [Bedrock Wiki: loot table](https://wiki.bedrock.dev/loot/loot-tables)
- [Bedrock Wiki: ตารางแลกเปลี่ยน](https://wiki.bedrock.dev/loot/trade-tables)
