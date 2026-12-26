Script API ให้คุณเขียนโปรแกรมด้วย JavaScript ใน behavior pack ทำงานได้ในโลกของคุณเอง บน Realms และบน [Bedrock Dedicated Server](#bds) กับทุกตัวที่สร้างต่อจากมัน โลกของคุณเองก็เปิดเมนูได้ด้วยวิธีนี้

## สคริปต์ต้องมีอะไร

behavior pack ที่ manifest ระบุสคริปต์และโมดูลที่ใช้ กับตัวสคริปต์เอง ทั้งสองอยู่ในหน้า [Bedrock Dedicated Server](#bds/a-behavior-pack-with-a-script) พร้อมให้คัดลอก

## สามวิธีทำงาน

สคริปต์เกือบทั้งหมดประกอบด้วยสามอย่างนี้: บางอย่างเกิดขึ้น บางอย่างทำซ้ำ และบางอย่างถูกจำไว้

{{file addon/behavior/scripts/coins.js}}

- `afterEvents` บอกสิ่งที่เกิดขึ้นแล้ว `beforeEvents` มาก่อนและห้ามได้ด้วย `cancel = true` แต่ห้ามเปลี่ยนอะไรในโลกจนกว่ามันจะจบ ให้ใส่ใน `system.run`
- `system.runInterval` นับเป็น tick: 20 คือหนึ่งวินาที
- `getDynamicProperty` เก็บตัวเลข ข้อความ และใช่หรือไม่ ไว้ในโลกเลย ไม่ต้องมีฐานข้อมูล

## ซื้อของ

ตัวอย่างจากหน้า[จากการกดสู่การทำงาน](#server-code) เขียนเป็นสคริปต์:

```js scripts/shop.js
import { ItemStack } from '@minecraft/server'
import { addCoins, coinsOf } from './coins.js'

export function buy(player, item, count, price) {
  if (coinsOf(player) < price) return player.sendMessage('§cNot enough coins')
  const left = player.getComponent('minecraft:inventory').container.addItem(new ItemStack(item, count))
  if (left) player.dimension.spawnItem(left, player.location) // no room: it falls to the ground
  addCoins(player, -price)
  player.playSound('random.orb')
}
```

## เมื่อมันไม่ทำงาน

- Settings, Creator, content log: ในนั้นมีบรรทัดที่ผิด
- `console.warn('here', value)` เขียนลงในนั้นได้ด้วย
- `/reload` โหลดสคริปต์ใหม่โดยไม่ต้องออกจากโลก
- "Native object bound to prototype does not exist" หรือ "not a function" มักแปลว่าโมดูลใน manifest เก่ากว่าสิ่งที่เรียกใช้

## เขียนแบบมีตัวช่วย

Visual Studio Code รู้จักคำสั่งทั้งหมดหลังรัน `npm install @minecraft/server @minecraft/server-ui` ในโฟลเดอร์ของคุณ ใช้เวอร์ชันเดียวกับใน manifest

## อ้างอิง

- [Bedrock Wiki: เริ่มเขียนสคริปต์](https://wiki.bedrock.dev/scripting/scripting-intro)
- [Microsoft: Script API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/)
- [Microsoft: ตัวอย่างสคริปต์](https://github.com/microsoft/minecraft-scripting-samples)
