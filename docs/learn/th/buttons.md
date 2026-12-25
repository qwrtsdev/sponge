## ปุ่ม

วิธีที่ง่ายที่สุดคือสร้างต่อจากปุ่มของเกม:

```json
"buy@common.button": {
  "size": [90, 26],
  "$pressed_button_name": "button.form_button_click",
  "bindings": [{ "binding_type": "collection_details", "binding_collection_name": "form_buttons" }],
  "controls": [
    { "default": { "type": "image", "texture": "textures/ui/menus/button" } },
    { "hover": { "type": "image", "texture": "textures/ui/menus/button_hover" } },
    { "pressed": { "type": "image", "texture": "textures/ui/menus/button_pressed" } }
  ]
}
```

ปุ่มแสดงลูกหนึ่งในสามชิ้น: `default` ปกติ `hover` เมื่อเมาส์ชี้ และ `pressed` เมื่อกด มือถือไม่มีเมาส์ จึงอย่าใส่สิ่งสำคัญไว้ใน `hover` ที่เดียว

| ชื่อการทำงาน | ทำอะไร |
|---|---|
| `button.form_button_click` | บอกเซิร์ฟเวอร์ว่ากดปุ่มไหน |
| `button.submit_custom_form` | ส่งฟอร์มกรอกข้อมูล |
| `button.menu_exit` | ปิดเมนู |

## สวิตช์และแท็บ

`toggle` เปิดหรือปิดได้ ชิ้นอื่นอ่านค่านี้แล้วแสดงเฉพาะตอนเปิด จึงทำแท็บและป๊อปอัปได้โดยไม่ใช้เซิร์ฟเวอร์:

```json
"bindings": [{
  "binding_type": "view",
  "source_control_name": "first_tab",
  "source_property_name": "#toggle_state",
  "target_property_name": "#visible"
}]
```

ถ้ามี `"radio_toggle_group": true` จะเปิดได้ทีละหนึ่งในกลุ่ม toggle มีแปดหน้าตา และเกมไม่แสดงอะไรเลยถ้าขาดอันใดอันหนึ่ง **แท็บ**, **สวิตช์** และ **ป๊อปอัป** ในคลังมีครบแล้ว

เซิร์ฟเวอร์ไม่รู้เรื่องสวิตช์เหล่านี้ ถ้าต้องการคำตอบให้ใช้ฟอร์มกรอกข้อมูล

## เสียง

`"sound_name": "random.click"` เล่นเสียงตอนกด [ใช้เสียงของคุณเอง](#sounds)

{{support pack}}

## อ้างอิง

- [Bedrock Wiki: ปุ่มและ toggle](https://wiki.bedrock.dev/json-ui/buttons-and-toggles)
