บล็อกของคุณเองเขียนแบบเดียวกับ[ไอเทม](#custom-items): หนึ่งไฟล์ที่มี component ใน behavior pack หนึ่งรูปที่มีชื่อย่อ และหนึ่งบรรทัดสำหรับชื่อ

## ตัวบล็อก

{{file addon/behavior/blocks/ruby_block.json}}

- `minecraft:geometry` คือรูปทรง `minecraft:geometry.full_block` คือลูกบาศก์ธรรมดา รูปทรงอื่นวาดเป็น[โมเดล](#mobs/a-model)ใน Blockbench
- `minecraft:material_instances` บอกว่ารูปไหนอยู่ด้านไหน `*` คือทุกด้าน ส่วน `up`, `down`, `north`, `east`, `south` และ `west` คือทีละด้าน

## รูปและชื่อ

รูปอยู่ที่ `textures/blocks/ruby_block.png` ในรีซอร์สแพ็ก และชื่อย่ออยู่ในรายการนี้:

{{file addon/resource/textures/terrain_texture.json}}

```lang texts/en_US.lang
tile.my:ruby_block.name=Ruby block
```

ลองดู: `/give @s my:ruby_block`

## รูปที่เคลื่อนไหว

วาดเฟรมเรียงลงมาในรูปเดียว 16 x 32 สำหรับสองเฟรม **เพิ่มเฟรม** ใน[ตัวแก้ไขพิกเซล](#pixel-editor)ทำให้ แล้วเขียนใน `textures/flipbook_textures.json`:

```json textures/flipbook_textures.json
[
  {
    "flipbook_texture": "textures/blocks/ruby_block",
    "atlas_tile": "my:ruby_block",
    "ticks_per_frame": 10
  }
]
```

## ควรรู้

- บล็อกของเกมเปลี่ยนการทำงานไม่ได้ เปลี่ยนได้แค่[หน้าตา](#item-textures)
- รูปที่โปร่งใสต้องมี `"render_method": "alpha_test"` ข้าง `texture` หรือ `"blend"` สำหรับกระจกสี
- ถ้าเอาบล็อกออกจากแพ็ก โลกที่เคยใช้มันจะเหลือเป็นรู

## อ้างอิง

- [Bedrock Wiki: เริ่มทำบล็อก](https://wiki.bedrock.dev/blocks/blocks-intro)
- [Bedrock Wiki: component ทั้งหมดของบล็อก](https://wiki.bedrock.dev/blocks/block-components)
- [Microsoft: ทำบล็อกลูกเต๋า](https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomdieblock)
