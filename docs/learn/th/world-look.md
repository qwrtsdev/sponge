สิ่งแรกที่ผู้เล่นเห็นไม่ใช่ล็อบบี้ของคุณ แต่เป็นหน้าจอเริ่มเกม และสิ่งที่ใหญ่ที่สุดบนจอคือท้องฟ้า รีซอร์สแพ็กเปลี่ยนได้ทั้งคู่

## ท้องฟ้า

| ไฟล์ | คืออะไร |
|---|---|
| `textures/environment/sun.png` | ดวงอาทิตย์ |
| `textures/environment/moon_phases.png` | ดวงจันทร์แปดแบบในรูปเดียว |
| `textures/environment/clouds.png` | เมฆ มองจากด้านบน |
| `textures/environment/end_sky.png` | ท้องฟ้าของ The End |

## หมอก

หมอกให้บรรยากาศกับสถานที่: สีส้มยามเย็น สีเขียวในหนองน้ำ เป็นไฟล์ใน `fogs/`:

{{file addon/resource/fogs/evening.json}}

`render` นับเป็นสัดส่วนของระยะที่ผู้เล่นมองเห็น ส่วน `fixed` นับเป็นบล็อก เซิร์ฟเวอร์เปิดให้คนเดียวหรือทั้งสนามได้:

- `/fog @a push my:evening arena`
- `/fog @a remove arena`

## หน้าจอเริ่มเกม

สิ่งเหล่านี้แสดงเฉพาะเมื่อเปิดแพ็กไว้ทุกที่ใน Global Resources เซิร์ฟเวอร์เปลี่ยนให้ไม่ได้

| ไฟล์ | คืออะไร |
|---|---|
| `textures/ui/title.png` | โลโก้ใหญ่ |
| `textures/ui/panorama_0.png` ถึง `panorama_5.png` | ภูมิทัศน์ที่หมุนอยู่ด้านหลัง: สี่ด้าน บน และล่าง |
| `splashes.json` | ข้อความสีเหลือง |

```json splashes.json
{
  "canMerge": true,
  "splashes": ["Also try the lobby!", "§bBuilt with a sponge"]
}
```

`canMerge` ทำให้ข้อความของเกมยังอยู่ด้วย

## หน้าจอโหลด

สิ่งที่ผู้เล่นเห็นระหว่างเข้าเซิร์ฟเวอร์ออกแบบเองได้: **เพิ่ม**, **สไตล์ HUD เดิมของเกม**, **หน้าจอโหลด** [อ่านเพิ่มเรื่องหน้าจอของเกม](#game-screens)

## อ้างอิง

- [Microsoft: หมอกในรีซอร์สแพ็ก](https://learn.microsoft.com/en-us/minecraft/creator/documents/foginresourcepacks)
- [Bedrock Wiki: ข้อความบนหน้าจอเริ่มเกม](https://wiki.bedrock.dev/text/splashes)
- [Mojang: ไฟล์ของเกม](https://github.com/Mojang/bedrock-samples/tree/main/resource_pack)
