แอนิเมชันเขียนเหมือนองค์ประกอบ แต่ใช้ `anim_type` แล้วชิ้นที่ต้องการเรียกชื่อมันใน `anims`:

```json
"window": { "type": "panel", "anims": ["@menus.fade_in"] },
"fade_in": { "anim_type": "alpha", "easing": "out_cubic", "duration": 0.2, "from": 0, "to": 1 }
```

{{animations}}

## ต่อกันหลายอัน

`"next": "@menus.wait"` เล่นอันต่อไปเมื่อจบ ข้อความจึงเลื่อนเข้า รอ และเลื่อนออกได้: `offset`, `wait`, `offset` ถ้าอันสุดท้ายชี้กลับไปอันแรกจะวนไม่หยุด

`"destroy_at_end": "hud_title_text"` เอาชิ้นนั้นออกเมื่อจบ

## รูปที่เคลื่อนไหว

`flip_book` แสดงทีละเฟรมจากแถบภาพ โดยใช้ `fps` และ `frame_count` ในตัวแก้ไขพิกเซล **เพิ่มเฟรม** สร้างแถบภาพให้

## การเคลื่อนไหวที่ดี

- สั้น: 0.15 ถึง 0.25 วินาที นานกว่านี้จะรู้สึกช้าเมื่อเปิดเมนูบ่อย
- `out_cubic` สำหรับสิ่งที่เข้ามา `in_cubic` สำหรับสิ่งที่ออกไป
- เลื่อนและจางได้ แต่ให้ข้อความในเมนูอยู่นิ่ง

ใน Sponge **แอนิเมชัน** ในแผงด้านขวาใช้สร้างและเล่นดู

## จังหวะทั้งหมด

{{easings}}

{{support pack}}

## อ้างอิง

- [Bedrock Wiki: แอนิเมชัน](https://wiki.bedrock.dev/json-ui/json-ui-documentation)
- [Bedrock Wiki: แอนิเมชันจาก Aseprite](https://wiki.bedrock.dev/json-ui/aseprite-animations)
- [Easings](https://easings.net/) แสดงจังหวะเป็นเส้นกราฟ
