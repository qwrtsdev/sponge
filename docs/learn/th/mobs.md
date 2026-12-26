ม็อบเขียนด้วยสองไฟล์ที่มีชื่อเดียวกัน: behavior pack บอกว่ามันใช้ชีวิตอย่างไร รีซอร์สแพ็กบอกว่าหน้าตาเป็นอย่างไร หน้านี้ทำไกด์: คนที่ยืนอยู่ในล็อบบี้ ทำร้ายไม่ได้ และเปิดเมนูให้

## พฤติกรรม

{{file addon/behavior/entities/guide.json}}

ทุกอย่างที่มีคำว่า `behavior` ในชื่อคือสิ่งที่มันอยากทำ เช่นมองผู้เล่น เดินไปมา หรือโจมตี ถ้าอยากทำสองอย่างพร้อมกัน ตัวที่ `priority` ต่ำที่สุดชนะ ไกด์คนนี้มีแค่อย่างเดียวจึงยืนอยู่กับที่

## หน้าตา

{{file addon/resource/entity/guide.entity.json}}

ไฟล์นี้เชื่อมรูปกับโมเดล `spawn_egg` ให้ไข่ในช่องเก็บของโหมดสร้างสรรค์ ชื่อของมันอยู่ใน `texts/en_US.lang`:

```lang texts/en_US.lang
entity.my:guide.name=Guide
item.spawn_egg.entity.my:guide.name=Spawn guide
```

## โมเดล

รูปทรงวาดใน **Blockbench** ซึ่งฟรีและใช้ในเบราว์เซอร์ได้ด้วย

1. **New**, **Bedrock Entity** ช่อง identifier เขียน `guide` ไฟล์จะใช้ชื่อ `geometry.guide`
2. ต่อจากกล่อง ผู้เล่นหนึ่งคนสูง 32 พิกเซล
3. กล่องที่ขยับไปด้วยกันให้อยู่ในกลุ่มเดียวกัน เช่นแขน กลุ่มคือกระดูกสำหรับแอนิเมชัน
4. ระบายรูปในนั้น หรือใน[ตัวแก้ไขพิกเซล](#pixel-editor)ของ Sponge
5. **File**, **Export**, **Bedrock Geometry** ไปที่ `models/entity/guide.geo.json` ส่วนรูปไปที่ `textures/entity/guide.png`

Blockbench ทำแอนิเมชันได้ด้วย ไฟล์อยู่ใน `animations/` และไฟล์ด้านบนอ้างชื่อของมัน

## เปิดเมนูเมื่อมีคนคลิก

{{file addon/behavior/scripts/guide.js}}

วางด้วย `/summon my:guide` หรือไข่ของมัน และตั้งชื่อด้วย `/summon my:guide "§eMira" ~ ~ ~`

## ถ้าไม่มี behavior pack

บนเซิร์ฟเวอร์อย่าง PocketMine, PowerNukkitX หรือ Nukkit ปลั๊กอินเป็นตัวสร้าง NPC มักใช้สกินของผู้เล่น มีปลั๊กอินสำเร็จรูปให้ใช้ ดู[ชื่อของการคลิก](#server-code/what-opens-a-menu)ในแต่ละตัว

## อ้างอิง

- [Bedrock Wiki: เอนทิตีแรก](https://wiki.bedrock.dev/guide/custom-entity)
- [Bedrock Wiki: เอนทิตีในรีซอร์สแพ็ก](https://wiki.bedrock.dev/entities/entity-intro-rp)
- [Blockbench](https://www.blockbench.net/)
- [Microsoft: โมเดลและแอนิเมชันของเอนทิตี](https://learn.microsoft.com/en-us/minecraft/creator/documents/entitymodelingandanimation)
