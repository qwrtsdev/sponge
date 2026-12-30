เซิร์ฟเวอร์แต่ละตัวทำได้ไม่เท่ากัน แพ็กใช้อันเดียวกันได้ทั้งหมด แต่ไม่ใช่ทุกตัวที่ส่งค่าให้ได้ครบทุกส่วน

## ตัวไหนเหมาะกับคุณ

| อยากได้ | ใช้ |
|---|---|
| เกมตามปกติ เพิ่มของตัวเองนิดหน่อย | :script: [Bedrock Dedicated Server](#bds) กับสคริปต์ |
| เกมตามปกติ พร้อมปลั๊กอิน | :endstone: [Endstone](#endstone) หรือ :levilamina: [LeviLamina](#levilamina) |
| มินิเกม ล็อบบี้ ทุกอย่างทำเอง | :powernukkitx: [PowerNukkitX](#powernukkitx), :pocketmine: [PocketMine](#pocketmine) หรือ :nukkit: [Nukkit](#nukkit) |
| เกมเวอร์ชันเก่าและใหม่เล่นด้วยกัน | :nukkit: [Nukkit-MOT](#nukkit) |
| เกมเดียว เร็วที่สุด ในโปรแกรมของตัวเอง | :dragonfly: [Dragonfly](#dragonfly) |
| ผู้เล่น Java Edition และ Bedrock Edition ในเซิร์ฟเวอร์เดียว | :geyser: [Geyser](#geyser) |

แต่ละหน้าบอกวิธีเปิดเซิร์ฟเวอร์ ใส่แพ็ก เปิดเมนู และรับการกดปุ่ม

## พฤติกรรมต่างกันอย่างไร

ตัวที่อยู่บนเซิร์ฟเวอร์ของ Mojang เล่นเหมือนในเกมทุกอย่าง ส่วนตัวอื่นเขียนขึ้นใหม่ทั้งหมด: เร็วกว่าและอิสระกว่า แต่ไม่ได้มีทุกอย่างของเกม

| เซิร์ฟเวอร์ | คืออะไร | เขียนด้วย | หลังแก้โค้ด | มีอะไรจากเกมบ้าง |
|---|---|---|---|---|
| :script: Bedrock Dedicated Server | ของ Mojang เอง | JavaScript | `/reload` | ทุกอย่าง |
| :endstone: Endstone | อยู่บนของ Mojang | Python, C++ | `/reload` | ทุกอย่าง |
| :levilamina: LeviLamina | อยู่บนของ Mojang | JavaScript, Lua, Python, C++ | เริ่มใหม่ | ทุกอย่าง |
| :powernukkitx: PowerNukkitX | เขียนขึ้นใหม่ | Java | เริ่มใหม่ | เกือบทั้งหมด รวมม็อบและโลก |
| :nukkit: Nukkit-MOT | เขียนขึ้นใหม่ | Java | เริ่มใหม่ | มาก รวมม็อบ |
| :pocketmine: PocketMine | เขียนขึ้นใหม่ | PHP | เริ่มใหม่ | บล็อกและไอเทม ไม่มีม็อบที่คิดเองได้ ไม่มีเรดสโตน |
| :dragonfly: Dragonfly | เขียนขึ้นใหม่ | Go | สร้างและเริ่มใหม่ | บล็อกและไอเทม ไม่มีม็อบที่คิดเองได้ |
| :geyser: Geyser บน Paper | แปล Java Edition | Java | เริ่มใหม่ | Java Edition ตามกฎของมัน |

**สิ่งที่ผู้เล่นสังเกตได้**

- **ฟอร์มที่เปิดอยู่** จะเปิดค้างในทุกเซิร์ฟเวอร์ แม้ตัวเลขในนั้นเก่าแล้ว มีแต่[ฟอร์มแบบ data-driven](#data-forms) ที่เปลี่ยนเองได้
- **การคลิกถูกตัดสินที่ไหน:** ที่เซิร์ฟเวอร์เสมอ ถ้าอินเทอร์เน็ตช้า กดแล้วต้องรอสักครู่ ไม่ว่าจะใช้ตัวไหน
- **เกมเวอร์ชันใหม่:** เซิร์ฟเวอร์ของ Mojang พร้อมในวันเดียวกัน ตัวอื่นใช้เวลาหลายวันหรือหลายสัปดาห์ ระหว่างนั้นคนที่อัปเดตเกมแล้วจะเข้าไม่ได้ Nukkit-MOT และ Geyser รับได้หลายเวอร์ชัน
- **เมื่อโค้ดมีข้อผิดพลาด:** เซิร์ฟเวอร์ของ Mojang หยุดสคริปต์แล้วทำงานต่อ ในปลั๊กอิน ข้อผิดพลาดของอีเวนต์หนึ่งจะถูกเขียนลงคอนโซล ส่วนลูปที่ไม่จบทำให้ทุกคนค้าง
- **แพ็ก** ถูกโหลดก่อนก้าวแรกในโลก แพ็กใหญ่ทำให้เข้าช้าในทุกเซิร์ฟเวอร์

{{support}}

## โค้ดสำหรับส่ง

คุณไม่ต้องจำคำสั่ง ปุ่มรูปเซิร์ฟเวอร์เหนือตัวอย่างเขียนให้ตามตัวอย่างที่เห็น แล้วคัดลอกไปใช้

**กลับกันก็ได้** **จากโค้ดเซิร์ฟเวอร์** ใต้ตัวอย่างอ่านโค้ดที่คุณมีอยู่แล้ว และเติมตัวอย่างตามสิ่งที่โค้ดนั้นส่ง โค้ดถูกอ่านเท่านั้น ไม่ถูกรัน

{{shot servercode}}

## อ้างอิง

- [Geyser](https://geysermc.org/wiki/geyser/) และ[ข้อจำกัด](https://geysermc.org/wiki/geyser/current-limitations/)
- [Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server-ui/minecraft-server-ui)
- [PocketMine](https://doc.pmmp.io/en/rtfd/)
- [PowerNukkitX](https://github.com/PowerNukkitX/PowerNukkitX)
- [Nukkit](https://github.com/CloudburstMC/Nukkit)
- [Endstone](https://endstone.dev/latest/)
- [LeviLamina กับ LegacyScriptEngine](https://github.com/LiteLDev/LegacyScriptEngine)
- [Dragonfly](https://github.com/df-mc/dragonfly)
