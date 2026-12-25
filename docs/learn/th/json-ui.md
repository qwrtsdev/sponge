JSON UI คือรูปแบบที่ Minecraft Bedrock ใช้บรรยายเมนู ไฟล์หนึ่งคือรายการขององค์ประกอบ แต่ละชิ้นมีชื่อและคุณสมบัติ และซ้อนอยู่ในชิ้นอื่นได้

```json
{
  "namespace": "shop",
  "window": {
    "type": "panel",
    "size": [200, 100],
    "controls": [
      { "title": { "type": "label", "text": "Shop", "anchor_from": "top_middle", "anchor_to": "top_middle" } }
    ]
  }
}
```

`namespace` คือชื่อของไฟล์สำหรับไฟล์อื่น จากข้างนอก หน้าต่างนี้ชื่อ `shop.window` ส่วน `controls` เก็บสิ่งที่อยู่ข้างใน เรียงจากหลังไปหน้า

ไฟล์ใหม่ต้องมีชื่อใน `ui/_ui_defs.json` ไม่อย่างนั้นเกมจะไม่อ่านเลย Sponge ใส่ให้เอง

## ใช้ของเดิมซ้ำ

`@` รับทุกอย่างของชิ้นอื่นมา สิ่งที่คุณเขียนเองจะชนะ:

```json
"big_window@shop.window": { "size": [300, 200] }
```

## ตัวแปร

ชื่อที่ขึ้นต้นด้วย `$` คือค่าที่เลือกใหม่ได้ทุกครั้งที่ใช้:

```json
"row": { "type": "panel", "$height|default": 20, "size": ["100%", "$height"] },
"high_row@shop.row": { "$height": 40 }
```

`|default` คือค่าเมื่อไม่มีใครเลือกค่าอื่น ชิ้นข้างในอ่านตัวแปรของชิ้นที่ครอบอยู่ได้

## ตัดบางอย่างออก

`"ignored": true` เอาชิ้นนั้นออก ถ้าใช้ตัวแปรจะขึ้นกับเครื่อง: `"ignored": "$pocket_screen"` ไม่มีบนมือถือ `"ignored": "$desktop_screen"` ไม่มีบนคอมพิวเตอร์

## สิ่งที่ทำไม่ได้

JSON UI แค่แสดงผล ไม่มีการวนซ้ำ ไม่มีความจำ และถามเซิร์ฟเวอร์ไม่ได้ หน้าจอใหม่ ๆ ของเกมทำด้วยอีกวิธีที่ชื่อ Ore UI ซึ่งแพ็กเปลี่ยนไม่ได้ สำหรับเซิร์ฟเวอร์มีแบบหนึ่งที่ใส่เนื้อหาได้อิสระ คือ [ฟอร์มแบบ data-driven](#data-forms)

{{support pack}}

## อ้างอิง

- [Bedrock Wiki: JSON UI ตั้งแต่เริ่มต้น](https://wiki.bedrock.dev/json-ui/json-ui-intro)
- [Bedrock Wiki: แนวทางที่ดี](https://wiki.bedrock.dev/json-ui/best-practices)
- [MCBE Dev Wiki](https://wiki.mcbe.dev/en/) มีกฎที่วัดจากในเกมจริง
