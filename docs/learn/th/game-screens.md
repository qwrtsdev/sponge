แพ็กเปลี่ยนหน้าจอที่เกมมีอยู่แล้วได้ด้วย เช่นหัวใจ สกอร์บอร์ด หรือเมนูหยุดเกม ใช้ไฟล์ชื่อเดียวกันในที่เดียวกัน แต่ใส่เฉพาะสิ่งที่คุณเปลี่ยน

โหลดไฟล์ของเกมก่อน: **การตั้งค่า**, **ที่เก็บข้อมูล** แล้ว Sponge จะแสดงในตัวอย่าง และบอกว่าชิ้นไหนมาจากเกม

## เปลี่ยนคุณสมบัติ

`ui/hud_screen.json` ในแพ็กของคุณ:

```json
{
  "namespace": "hud",
  "hud_actionbar_text": { "size": ["100%c + 16px", "100%c + 8px"] }
}
```

อย่างอื่นของชิ้นนั้นยังเหมือนเดิม ถ้าอยู่ในชิ้นอื่น ให้เขียนเส้นทางไปหามัน: `"scoreboard_sidebar/main": { … }`

## เพิ่มบางอย่าง

รายการอย่าง `controls` จะถูกแทนทั้งก้อน ถ้าอยากเพิ่มแค่ชิ้นเดียวให้ใช้ `modifications`:

```json
"root_panel": {
  "modifications": [
    { "array_name": "controls", "operation": "insert_back", "value": [{ "logo@pieces.logo": {} }] }
  ]
}
```

## ระวัง

- ผิดจุดเดียวใน `modifications` เกมจะข้ามทั้งไฟล์ เกมไม่บอก แต่ Sponge บอก
- อย่าคัดลอกทั้งไฟล์ของเกม ไฟล์เปลี่ยนทุกเวอร์ชัน และฉบับเก่าทำให้หน้าจอพัง
- บางหน้าจอไม่ใช่ JSON UI แล้ว เช่นหน้าเริ่มเกมและหน้าตั้งค่า แพ็กเปลี่ยนไม่ได้

{{support pack}}

## อ้างอิง

- [ไฟล์ของเกม โดย Mojang](https://github.com/Mojang/bedrock-samples)
- [Bedrock Wiki: แนวทางที่ดี](https://wiki.bedrock.dev/json-ui/best-practices)
- [Bedrock Wiki: เพิ่มสิ่งใหม่บนจอ](https://wiki.bedrock.dev/json-ui/add-hud-elements)
