เสียงคือไฟล์ `.ogg`, `.wav` หรือ `.mp3` ใน `sounds/` และ `sounds/sound_definitions.json` ตั้งชื่อให้:

```json
{
  "format_version": "1.20.20",
  "sound_definitions": {
    "shop.buy": { "category": "ui", "sounds": ["sounds/shop/buy"] }
  }
}
```

ลากไฟล์มาวางบน Sponge หรือเลือก **นำเข้าไฟล์** จากเครื่องหมายบวกเหนือไฟล์ ทั้งสองทางทำให้ครบในครั้งเดียว

{{sounds}}

## เล่นเสียง

- **ในเมนู:** ใส่ `"sound_name": "shop.buy"` ที่ปุ่ม **ลองใช้** จะเล่นให้ฟัง
- **จากเซิร์ฟเวอร์:** เล่นตามชื่อ ถ้าเซิร์ฟเวอร์นั้นทำได้ ดูตารางด้านล่าง แบบคำสั่งคือ `/playsound shop.buy @s`

## ควรรู้

- เสียงสั้นกว่าหนึ่งวินาทีเหมาะกับเมนูที่สุด
- ถ้าตั้งชื่อเหมือนเสียงของเกม จะแทนที่เสียงนั้น
- ไฟล์ OGG เล็กและใช้ได้ทุกเครื่อง

{{support sound}}

## อ้างอิง

- [Microsoft: เสียง](https://learn.microsoft.com/en-us/minecraft/creator/documents/addcustomsounds)
