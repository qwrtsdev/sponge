พรีวิวใน Sponge แสดงคำตัวอย่าง แต่ในเกม ทุกคำมาจากเซิร์ฟเวอร์ของคุณในตอนที่ส่งฟอร์ม ดีไซน์เดียวจึงแสดงต่างกันได้สำหรับผู้เล่นแต่ละคน และเปลี่ยนใหม่ได้ทุกครั้งที่เปิด

{{live values}}

## ใครทำอะไร

| แพ็ก เหมือนเดิมเสมอ | เซิร์ฟเวอร์ ส่งใหม่ทุกครั้ง |
|---|---|
| ตำแหน่ง ขนาด กรอบ และสี | ชื่อเมนู ข้อความ และคำบนปุ่ม |
| สิ่งที่เกิดเมื่อชี้เมาส์ และการเคลื่อนไหว | มีปุ่มกี่ปุ่ม |
| ตัวไฟล์รูป | ปุ่มไหนใช้รูปไหน โดยส่งเป็นที่อยู่ไฟล์ |

แพ็กไม่รู้ว่ากำลังแสดงเหรียญของใคร และเซิร์ฟเวอร์ไม่รู้ว่าเมนูหน้าตาเป็นอย่างไร จึงแก้ฝั่งหนึ่งได้โดยไม่ต้องแตะอีกฝั่ง

## จากตัวอย่างเป็นค่าจริง

1. ในตัวแก้ไข เขียนชื่อในวงเล็บปีกกาลงในข้อความ: `You have {coins} coins` แล้วใส่ตัวอย่าง เช่น 340
2. **โค้ดสำหรับเซิร์ฟเวอร์** จะมีบรรทัดของค่านี้: `coins = 340`
3. ใส่ค่าของคุณเองแทน: `coins = coinsOf(player)`

เงื่อนไขอย่าง `is_staff` และรายการของ **ทำซ้ำตามรายการ** ก็อยู่ตรงนั้นเช่นกัน อ่านต่อ: [เชื่อมเมนูและแสดงตัวเลข](#flow)

## ใส่ค่าในข้อความ

โปรไฟล์ที่มีชื่อ เหรียญ และพลังชีวิตของคนที่เปิดเมนู:

{{code value}}

ตัวอย่างในหน้านี้ใช้ `Menu` ซึ่งเป็นคลาสเล็ก ๆ ด้านบนของโค้ดที่ Sponge เขียนให้สำหรับ[หลายเมนู](#server-code/more-than-one-menu) ให้วางไว้ใต้คลาสนั้น Sponge เขียนเฉพาะสิ่งที่เห็นในตัวแก้ไข ส่วนตัวอย่างเหล่านี้คัดลอกไปแก้เอง

## ค่าต่าง ๆ มาจากไหน

| เซิร์ฟเวอร์ | ชื่อ | พลังชีวิต | ไอเทมในมือ | โลก | มีสิทธิ์ไหม |
|---|---|---|---|---|---|
| :script: Script API | `player.name` | `getComponent('minecraft:health')` | `getComponent('minecraft:equippable')` | `player.dimension.id` | `player.hasTag('vip')` |
| :pocketmine: PocketMine | `getName()` | `getHealth()` | `getInventory()->getItemInHand()` | `getWorld()->getFolderName()` | `hasPermission("my.vip")` |
| :powernukkitx: PowerNukkitX | `getName()` | `getHealthCurrent()` | `getInventory().getItemInMainHand()` | `getLevel().getName()` | `hasPermission("my.vip")` |
| :nukkit: Nukkit | `getName()` | `getHealth()` | `getInventory().getItemInHand()` | `getLevel().getName()` | `hasPermission("my.vip")` |
| :endstone: Endstone | `player.name` | `player.health` | `player.inventory.item_in_main_hand` | `player.dimension.name` | `player.has_permission("my.vip")` |
| :levilamina: LeviLamina | `player.realName` | `player.health` | `player.getHand()` | `player.pos.dim` | `player.hasTag('vip')` |
| :dragonfly: Dragonfly | `p.Name()` | `p.Health()` | `p.HeldItems()` | `p.Tx().World().Name()` | รายชื่อที่คุณเก็บเอง |
| :geyser: Paper กับ Geyser | `getName()` | `getHealth()` | `getInventory().getItemInMainHand()` | `getWorld().getName()` | `hasPermission("my.vip")` |

เหรียญ ยศ และเลเวลเป็นสิ่งที่ตัวเกมไม่รู้จัก ค่าเหล่านี้มาจากปลั๊กอินอื่น หรือคุณเก็บเอง

## ค่าของคุณเอง

แค่นี้ก็เก็บตัวเลขของผู้เล่นแต่ละคนได้แล้ว:

{{code save}}

## ดีไซน์เดียว หลายเนื้อหา

ทั้งสองร้านนี้ใช้ดีไซน์และเครื่องหมายเดียวกัน ต่างกันแค่ตาราง ร้านที่สามก็แค่เพิ่มอีกหนึ่งรายการ:

{{code shops}}

สิ่งที่เกิดหลังกดปุ่มอยู่ใน[ตัวอย่างสำหรับเซิร์ฟเวอร์](#server-examples)

## มีเท่าไรก็มีปุ่มเท่านั้น

{{code players}}

เมนูแบบรายการยาวตามจำนวนปุ่ม ส่วนเมนูที่ช่องตายตัวแสดงได้เท่าที่มีช่อง ดู[เมนูพร้อมใช้](#menus)

## ตัวเลขที่อยู่บนจอตลอด

{{code hud}}

ถ้าอยากได้กล่องในหน้าตาของคุณเอง ให้เลือกชิ้นจาก **เพิ่ม**, **องค์ประกอบ HUD** แล้วใส่เครื่องหมายของชิ้นนั้นไว้หน้าข้อความ หน้า[องค์ประกอบ HUD](#screen) มีโค้ดให้

## ควรรู้

- ฟอร์มที่เปิดอยู่จะไม่เปลี่ยนแล้ว ให้ส่งใหม่หลังกดปุ่ม หรือใช้[ฟอร์มแบบ data-driven](#data-forms)
- คำที่ผู้เล่นพิมพ์อาจมี `§` และการขึ้นบรรทัดใหม่ ลบออกก่อนใส่ในชื่อเมนู ไม่อย่างนั้นสีจะเพี้ยนไปทั้งหมด
- ข้อความยาวเกินช่องจะถูกตัดท้าย ลองใส่ชื่อที่ยาวที่สุดเท่าที่นึกออกในพรีวิว
- ตัวเลขอ่านง่ายขึ้นเมื่อมีตัวคั่น: 12,500 แทน 12500

{{support buttons fields actionbar}}

## อ้างอิง

- [เซิร์ฟเวอร์ส่งอะไรได้บ้าง](#servers)
- [Microsoft: ทุกอย่างที่สคริปต์รู้เกี่ยวกับผู้เล่น](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/player)
- [PocketMine: คลาสทั้งหมด](https://apidoc.pmmp.io/)
- [Endstone](https://endstone.dev/latest/)
- [Paper: ค่าที่เก็บไว้กับผู้เล่น](https://docs.papermc.io/paper/dev/pdc/)
