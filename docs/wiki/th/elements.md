`type` บอกว่าองค์ประกอบคืออะไร นี่คือทุกชนิดที่เกมรู้จัก:

{{types}}

## สี่ชนิดที่ใช้บ่อยที่สุด

- **panel** รวมสิ่งต่าง ๆ ไว้ด้วยกันและกำหนดที่อยู่
- **stack_panel** เรียงเป็นแถวหรือคอลัมน์ คุณจึงไม่ต้องนับพิกเซล
- **image** แสดงรูป ใช้ `"texture": "textures/ui/White"` กับ `color` จะได้พื้นสีเรียบ
- **label** แสดงข้อความ

## เกมวาดให้

ชนิด `custom` มี `renderer` ซึ่งเกมจะวาดสิ่งที่รูปทำไม่ได้:

| Renderer | แสดง |
|---|---|
| `live_player_renderer` | ผู้เล่นที่กำลังดูเมนู |
| `inventory_item_renderer` | ไอเทมหรือบล็อก |
| `gradient_renderer` | ไล่จากสีหนึ่งไปอีกสี |
| `hover_text_renderer` | ข้อความข้างเมาส์ |

ทั้งหมดอยู่ในคลังชิ้นส่วน พร้อมใช้

{{support pack}}

## อ้างอิง

- [Bedrock Wiki: ชนิดขององค์ประกอบ](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
