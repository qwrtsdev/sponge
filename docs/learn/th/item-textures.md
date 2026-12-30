แพ็กที่ง่ายที่สุด: รูปที่มาแทนรูปของเกม ไม่ต้องมีโค้ด เซิร์ฟเวอร์ หรือ behavior pack ใช้ได้ในทุกโลกและทุกเซิร์ฟเวอร์

## เปลี่ยนรูป

ไฟล์ที่มีที่อยู่เดียวกับของเกมจะชนะ ดาบเพชรของคุณเองจึงใช้แค่ไฟล์เดียว:

```tree
MyPack/
  manifest.json
  textures/
    items/
      diamond_sword.png  ดาบเพชรทุกเล่มหน้าตาแบบนี้
    blocks/
      stone.png  และหินทุกก้อนเป็นแบบนี้
    entity/
      creeper/
        creeper.png
```

1. ใน Sponge: เครื่องหมายบวกเหนือไฟล์ เลือก **รูปภาพ** แล้วเลือก **ไอเทม** หรือ **บล็อก** หาในรายการ Sponge สร้างไฟล์ให้ เช่น `textures/items/diamond_sword.png`
2. วาด 16 x 16 พิกเซลเหมือนในเกม 32 หรือ 64 ละเอียดกว่า
3. ส่งออกแพ็กแล้วเปิดใช้

ถ้าไม่ใช้ Sponge ชื่อของรูปทั้งหมดอยู่ในไฟล์ของ Mojang ลิงก์ด้านล่าง บางชื่อชวนงง: ที่ขุดทองชื่อ `gold_pickaxe` และไม้กระดานชื่อ `planks_oak`

## บล็อกที่มีหกด้าน

บล็อกอย่างโต๊ะคราฟต์มีรูปแยกแต่ละด้าน: `crafting_table_top`, `crafting_table_side`, `crafting_table_front` เปลี่ยนทีละรูป

## รูปที่วางต่อกัน

พื้นใช้รูปเดิมซ้ำเป็นพันครั้ง ถ้าขอบไม่ต่อกันจะเห็นเป็นตาราง **พรีวิวแบบต่อกัน** ใน[ตัวแก้ไขพิกเซล](#pixel-editor)แสดงรูปเก้าครั้งระหว่างที่วาด

บล็อกเลือกจากหลายรูปได้ด้วย จะได้ไม่ดูซ้ำ ใน `textures/terrain_texture.json` ค่า `weight` บอกว่าใช้บ่อยแค่ไหน:

```json textures/terrain_texture.json
{
  "resource_pack_name": "my",
  "texture_name": "atlas.terrain",
  "texture_data": {
    "stone": {
      "textures": {
        "variations": [
          { "path": "textures/blocks/stone", "weight": 8 },
          { "path": "textures/blocks/stone_crack", "weight": 1 }
        ]
      }
    }
  }
}
```

## หลายรูปพร้อมกัน

คลิกขวาที่โฟลเดอร์ เลือก **เปลี่ยนสีรูป** จะเปลี่ยนสีหนึ่งกลุ่มในทุกรูป: เครื่องมือทองทุกชิ้นกลายเป็นสีแดงพร้อมเงาเดิม

## ควรรู้

- ใบไม้ หญ้า และน้ำเป็นสีเทาในไฟล์ เกมลงสีตามภูมิประเทศ
- ไอเทมที่วาดด้วยโมเดล เช่นโล่และหีบ มีรูปอยู่ใน `textures/entity`
- แสง โลหะ และความลึกใน Vibrant Visuals ใช้ไฟล์ `.texture_set.json` วางข้างรูป

## อ้างอิง

- [Mojang: รูปทั้งหมดและชื่อ](https://github.com/Mojang/bedrock-samples/tree/main/resource_pack/textures)
- [Bedrock Wiki: แทนที่ไฟล์ของเกม](https://wiki.bedrock.dev/concepts/overwriting-assets)
- [Bedrock Wiki: บล็อกที่มีหลายรูป](https://wiki.bedrock.dev/blocks/block-texture-variation)
