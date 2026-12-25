เซิร์ฟเวอร์เป็นผู้กำหนดว่าฟอร์มมีกี่ปุ่ม รายการจึงสร้างชิ้นเดิมซ้ำให้ครบทุกปุ่ม

## ยาวเท่าที่เซิร์ฟเวอร์ส่ง

```json
"buttons": {
  "type": "stack_panel",
  "size": ["100%", "100%c"],
  "collection_name": "form_buttons",
  "factory": { "name": "buttons", "control_ids": { "button": "@menus.line" } },
  "bindings": [{ "binding_name": "#form_button_contents", "binding_name_override": "#collection_length" }]
}
```

`collection_name` คือรายการของค่า `factory` บอกว่าสร้างชิ้นไหนต่อหนึ่งรายการ และ `#collection_length` คือจำนวน `control_ids` ใส่ชิ้นสำหรับ `header`, `label` และ `divider` ได้ด้วย

## ช่องตายตัว

ถ้าอยากให้ปุ่มที่ 3 อยู่ที่จุดหนึ่ง ให้ใส่หมายเลขกับชิ้นนั้น โดยต้องอยู่ในชิ้นที่มี `collection_name`:

```json
{ "third@menus.tile": { "collection_index": 2 } }
```

หมายเลขเริ่มจาก 0 เซิร์ฟเวอร์ต้องส่งปุ่มครบเสมอ ไม่อย่างนั้นปุ่มจะไปอยู่ผิดช่อง

## แถวและคอลัมน์

`grid` สร้าง `grid_item_template` ซ้ำตาม `grid_dimensions` เช่น `[9, 3]` สำหรับหีบ

## การเลื่อน

`common.scrolling_panel` ของเกมตัดส่วนที่ล้นออก และเลื่อนได้ด้วยล้อเมาส์ นิ้ว และแถบเลื่อน:

```json
{ "list@common.scrolling_panel": { "$scrolling_content": "menus.buttons", "size": ["100%", 120] } }
```

เนื้อหาข้างในต้องสูง `"100%c"` ในคลังชิ้นส่วนชื่อ **พื้นที่เลื่อน**

{{support buttons headings}}

## อ้างอิง

- [Bedrock Wiki: collection และ factory](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
- [ค่าจากเซิร์ฟเวอร์](#values)
