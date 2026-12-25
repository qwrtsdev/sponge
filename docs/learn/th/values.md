เมนูรับข้อความจากเซิร์ฟเวอร์ผ่าน binding ซึ่งนำค่าหนึ่งมาใส่ในคุณสมบัติขององค์ประกอบ

## ชื่อของฟอร์ม

```json
"title": {
  "type": "label",
  "text": "#title_text",
  "bindings": [{ "binding_name": "#title_text" }]
}
```

`#title_text` คือชื่อ `#form_text` คือข้อความของฟอร์ม

## ข้อความของปุ่ม

ปุ่มทั้งหมดเป็นรายการชื่อ `form_buttons` องค์ประกอบที่อยู่ในรายการหนึ่งจะอ่านค่าของรายการนั้น:

```json
{ "binding_type": "collection", "binding_collection_name": "form_buttons", "binding_name": "#form_button_text" }
```

ตัวปุ่มเองต้องมีสิ่งนี้ด้วย ไม่อย่างนั้นเซิร์ฟเวอร์จะไม่รู้ว่ากดปุ่มไหน:

```json
{ "binding_type": "collection_details", "binding_collection_name": "form_buttons" }
```

## แสดงเฉพาะบางครั้ง

binding แบบ `view` ใช้คำนวณจากค่า อันนี้ซ่อนชิ้นที่ไม่มีข้อความ:

```json
{ "binding_type": "view", "source_property_name": "(not (#form_button_text = ''))", "target_property_name": "#visible" }
```

เรื่องวงเล็บ ข้อความ และตัวเลข อ่านต่อที่ [การคำนวณ](#calculating)

## ถามค่าบ่อยแค่ไหน

`binding_condition` เป็นตัวกำหนด ถ้าไม่เขียน เกมจะถามเมื่อเซิร์ฟเวอร์ส่งบางอย่างมา

| เขียน | ถามเมื่อ |
|---|---|
| `once` | ครั้งแรกครั้งเดียว |
| `always` | ตลอดเวลา กินแรงเครื่องที่สุด |
| `visible` | ขณะที่มองเห็น |
| `visibility_changed` | เมื่อปรากฏหรือหายไป ใช้เก็บค่าไว้ |

## ทุกส่วนของ binding

{{bindings}}

## ชื่อที่ใช้บ่อย

{{names}}

แผงด้านขวาแนะนำชื่อที่ใช้ได้ ส่วนชื่อของหน้าจออื่นอยู่ในไฟล์ของเกม

{{support pack}}

## อ้างอิง

- [Bedrock Wiki: binding ทั้งหมด](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
- [Bedrock Wiki: ข้อความและตัวเลข](https://wiki.bedrock.dev/json-ui/type-conversion)
- [MCBE Dev Wiki](https://wiki.mcbe.dev/en/) วัดว่าเกมทำงานจริงอย่างไร
