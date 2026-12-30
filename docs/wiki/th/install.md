## บนเครื่องของคุณเอง

ส่งออกแพ็กแล้วเปิดไฟล์ `.mcpack` Minecraft จะเปิดขึ้นและนำเข้าให้ จากนั้นเปิดใช้แพ็ก:

- **ทุกที่:** Settings, Global Resources, My Packs, Activate
- **ในโลกเดียว:** การตั้งค่าของโลกนั้น, Resource Packs

เมนูจะขึ้นก็ต่อเมื่อเซิร์ฟเวอร์ส่งฟอร์มของมันมา ถ้าอยากดูโดยไม่มีเซิร์ฟเวอร์ ใช้ไฟล์จาก[ทดสอบใน Minecraft](#testing) ส่วนชิ้นบนจอจะแสดงทันทีที่มีอะไรส่งค่ามาให้

## บนเซิร์ฟเวอร์

ผู้เล่นจะได้แพ็กตอนเข้าเซิร์ฟเวอร์

| เซิร์ฟเวอร์ | วางแพ็กที่ไหน | บังคับให้ทุกคนใช้ |
|---|---|---|
| :geyser: Geyser | โฟลเดอร์ `packs` ของ Geyser | `force-resource-packs` ในไฟล์ config |
| :pocketmine: PocketMine | โฟลเดอร์ `resource_packs` และใส่ชื่อไฟล์ใน `resource_packs.yml` | `force_resources: true` ในไฟล์เดียวกัน |
| :powernukkitx: PowerNukkitX | โฟลเดอร์ `resource_packs` | `forceResources` ในการตั้งค่า |
| :nukkit: Nukkit | โฟลเดอร์ `resource_packs` | `force-resources=true` ใน `server.properties` |
| :script: Bedrock Dedicated Server, :endstone: Endstone, :levilamina: LeviLamina | แตกไฟล์ไว้ใน `resource_packs` และใส่ชื่อใน `world_resource_packs.json` ของโลก | `texturepack-required=true` ใน `server.properties` |
| :dragonfly: Dragonfly | โฟลเดอร์ที่ระบุใต้ `Resources` ใน config | `Required` ที่เดียวกัน |

เสร็จแล้วเริ่มเซิร์ฟเวอร์ใหม่

## หลังแก้ไข

Minecraft จะดาวน์โหลดแพ็กอีกครั้งก็ต่อเมื่อเลขเวอร์ชันสูงขึ้น ใช้ **ส่งออกเวอร์ชันใหม่** ซึ่งเพิ่มเลขให้เอง

## อ้างอิง

- [Geyser: รีซอร์สแพ็ก](https://geysermc.org/wiki/geyser/packs/)
- [Microsoft: Bedrock Dedicated Server](https://learn.microsoft.com/en-us/minecraft/creator/documents/bedrockserver/getting-started)
