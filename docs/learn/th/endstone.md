Endstone เพิ่มระบบปลั๊กอินให้เซิร์ฟเวอร์ของ Mojang ผู้เล่นได้เกมจริงครบทุกอย่าง ส่วนคุณเขียนปลั๊กอินด้วย Python หรือ C++ คล้ายกับที่คนอื่นเขียนให้ Paper

## เปิดเซิร์ฟเวอร์

1. ติดตั้ง Python 3.11 หรือใหม่กว่า
2. ในเทอร์มินัล: `pip install endstone`
3. ไปที่โฟลเดอร์ว่างแล้วพิมพ์ `endstone` ครั้งแรกจะดาวน์โหลดเซิร์ฟเวอร์ของ Mojang ให้ตอบ `y`
4. เข้าด้วยที่อยู่ของเครื่องและพอร์ต 19132

ถ้าใช้ Docker อิมเมจชื่อ `endstone/endstone`

## ใส่รีซอร์สแพ็ก

ข้างใต้คือเซิร์ฟเวอร์ของ Mojang จึงใส่แพ็ก[แบบเดียวกัน](#bds/add-your-resource-pack): แตกไฟล์ใน `resource_packs` ใส่ชื่อใน `world_resource_packs.json` และตั้ง `texturepack-required=true` สคริปต์ใน behavior pack ก็ใช้ร่วมกับปลั๊กอินได้

## ปลั๊กอินที่เปิดเมนู

Sponge ทำให้ได้เลย: กด **โค้ดสำหรับเซิร์ฟเวอร์** เหนือพรีวิว เลือก **Endstone** แล้วกด **ดาวน์โหลดปลั๊กอิน** วางไฟล์ `.whl` ใน `plugins` รีสตาร์ตเซิร์ฟเวอร์ แล้วพิมพ์ `/menu` ในเกม ถ้าอยากเขียนปลั๊กอินเอง ไฟล์จะหน้าตาแบบนี้:

```tree
endstone-my-menus/  โปรเจกต์ของคุณ
  pyproject.toml  ชื่อ เวอร์ชัน ปลั๊กอินอยู่ที่ไหน
  src/
    endstone_my_menus/
      __init__.py  ตัวปลั๊กอิน
      menu.py  โค้ดจาก Sponge
bedrock_server/  สร้างด้วยคำสั่ง endstone
  resource_packs/
  plugins/
    endstone_my_menus-0.1.0-py3-none-any.whl  ปลั๊กอินที่สร้างแล้ว
```

ปลั๊กอินคือแพ็กเกจของ Python ชื่อต้องขึ้นต้นด้วย `endstone-`

{{file endstone/pyproject.toml}}

{{file endstone/src/endstone_my_menus/__init__.py}}

รันได้สองแบบ:

- **ระหว่างเขียน:** `pip install --editable .` ในโฟลเดอร์ของมัน แก้แล้วแค่ `/reload`
- **เมื่อเสร็จ:** `pipx run build --wheel` แล้ววางไฟล์ `.whl` ใน `plugins` ของเซิร์ฟเวอร์

## เมนู

บันทึกโค้ดจาก Sponge เป็น `menu.py` ข้าง `__init__.py`:

{{code menu python}}

## ข้อความบนจอ

{{code screen python}}

## ตัวเลขจริง ร้านค้า และอื่น ๆ

[ใส่ค่าของคุณเอง](#real-values) อธิบายการใส่เหรียญ ชื่อ และรายการลงในเมนู ส่วน[ตัวอย่างสำหรับเซิร์ฟเวอร์](#server-examples) มีร้านค้า การตั้งค่าที่จำไว้ และเมนูเดินทาง ทั้งสองหน้ามีโค้ดของเซิร์ฟเวอร์นี้

## ควรรู้

- `api_version` ต้องตรงกับ Endstone ของคุณ: `0.11` สำหรับ 0.11.18
- ที่นี่ฟอร์มกรอกข้อมูลชื่อ `ModalForm` และคำถามสองปุ่มชื่อ `MessageForm` ที่อื่นคำว่า "modal" หมายถึงคำถาม
- คำตอบของฟอร์มกรอกข้อมูลมาเป็นข้อความ JSON ใช้ `json.loads` แปลงเป็นรายการ
- ถ้าไม่มี `on_close` จะไม่เกิดอะไรขึ้นเมื่อผู้เล่นปิดฟอร์ม ซึ่งไม่เป็นปัญหา

## อ้างอิง

- [Endstone: เอกสาร](https://endstone.dev/latest/)
- [Endstone: ปลั๊กอินแรก](https://endstone.dev/latest/tutorials/create-your-first-plugin/)
- [Endstone บน GitHub](https://github.com/EndstoneMC/endstone)
