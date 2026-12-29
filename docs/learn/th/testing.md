แก้ไฟล์ ส่งออก นำเข้า เปิดเกม: ทำแบบนี้รอบที่ยี่สิบช้าเกินไป มีทางที่สั้นกว่า

## ทำงานในโฟลเดอร์ของเกม

Minecraft มีสองโฟลเดอร์สำหรับแพ็กที่ยังทำอยู่ ทุกครั้งที่เข้าโลกเกมจะอ่านใหม่ ไม่ต้องเพิ่มเวอร์ชันและไม่ต้องนำเข้า

| เครื่อง | `com.mojang` อยู่ที่ไหน |
|---|---|
| Windows | `%APPDATA%\Minecraft Bedrock\Users\Shared\games\com.mojang` |
| Android | `Android/data/com.mojang.minecraftpe/files/games/com.mojang` |
| iPhone, iPad | ในแอป Files: บนเครื่องของฉัน, Minecraft, `games/com.mojang` |

```tree
com.mojang/
  development_resource_packs/
    MyPack/  รีซอร์สแพ็กที่แตกไฟล์แล้ว
  development_behavior_packs/
    MyAddon/  behavior pack ของคุณ
```

ใน Sponge **เปิดโฟลเดอร์แพ็ก** เปิดแพ็กจากตรงนั้นได้เลย ในแอป และใน Chrome กับ Edge แล้ว **บันทึก** จะเขียนลงไปตรง ๆ ไม่ต้องส่งออก

## ดูผล

- `/reload` โหลดฟังก์ชันและสคริปต์ใหม่
- `/reload all` โหลดแพ็กใหม่ด้วย ทุกคนจะหลุดจากโลกชั่วครู่
- เมนูเปลี่ยนหลังออกจากโลกแล้วเข้าใหม่

## อ่านสิ่งที่เกมบอก

Settings, Creator: เปิด **content log** ทั้งบนจอและลงไฟล์ มันบอกชื่อไฟล์ที่ผิด และสิ่งที่สคริปต์เขียนด้วย `console.warn` เรื่องเมนูมันบอกน้อยมาก จึงมี[รายการข้อผิดพลาด](#checks)ใน Sponge

## เซิร์ฟเวอร์บนเครื่องของคุณเอง

[Bedrock Dedicated Server](#bds) บนเครื่องเดียวกันคือการทดสอบที่ดีที่สุดก่อนให้คนอื่นเห็น: เข้าเล่นแบบเดียวกับที่ผู้เล่นจะเข้าจริง [บริดจ์](#bridge)ส่งแพ็กไปให้ในคลิกเดียว

## ก่อนให้คนอื่นดู

- มือถือ คอมพิวเตอร์ และถ้าทำได้ก็คอนโซล **ทุกขนาดจอ** ใน Sponge แสดงเมนูได้ แต่ไม่บอกว่านิ้วกดถนัดไหม
- ผู้เล่นคนที่สอง: แต่ละคนเห็นตัวเลขของตัวเองไหม
- ชื่อที่ยาวที่สุด ตัวเลขที่มากที่สุด รายการว่าง
- คนที่ไม่มีแพ็ก
- ตั้งภาษาอื่นในเกม

## อ้างอิง

- [Bedrock Wiki: แก้ปัญหา](https://wiki.bedrock.dev/guide/troubleshooting)
- [Bedrock Wiki: โฟลเดอร์ com.mojang](https://wiki.bedrock.dev/guide/project-setup)
- [Microsoft: content log](https://learn.microsoft.com/en-us/minecraft/creator/documents/contenterrorlog)
