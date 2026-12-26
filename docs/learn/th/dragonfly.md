Dragonfly คือเซิร์ฟเวอร์ที่เขียนด้วย Go และทำงานกลับด้านกับตัวอื่น: ไม่มีปลั๊กอิน คุณเขียนโปรแกรมของตัวเองและ Dragonfly เป็นไลบรารีในนั้น เหมาะกับคนที่รู้ Go และอยากได้เซิร์ฟเวอร์เร็ว ๆ สำหรับเกมเดียวโดยเฉพาะ

## เปิดเซิร์ฟเวอร์

1. ติดตั้ง Go หน้าของ Dragonfly บอกว่าต้องใช้เวอร์ชันไหน
2. ดึงตัวอย่างมาแล้วรัน:

```sh
git clone https://github.com/df-mc/dragonfly
cd dragonfly
go run main.go
```

3. เข้าด้วยที่อยู่ของเครื่องและพอร์ต 19132

สำหรับโปรเจกต์ของคุณเอง: ใช้ `go mod init` พร้อมชื่อ แล้ว `go get github.com/df-mc/dragonfly` และคัดลอก `main.go` จากตัวอย่าง

## ใส่รีซอร์สแพ็ก

วางแพ็กในโฟลเดอร์ที่ `config.toml` ระบุ แล้วเริ่มเซิร์ฟเวอร์ใหม่:

{{file dragonfly/config.toml}}

`AutoBuildPack` ให้ Dragonfly สร้างแพ็กที่สองเองสำหรับไอเทมและบล็อกที่คุณเพิ่มในโค้ด

## คำสั่งที่เปิดเมนู

{{file dragonfly/command.go}}

เรียก `menus.Register()` ใน `main.go` ก่อน `srv.Listen()`

## เมนู

{{code menu go}}

## ข้อความบนจอ

{{code screen go}}

## ควรรู้

- Dragonfly บอกปุ่ม ไม่ได้บอกหมายเลข ปุ่มแต่ละปุ่มจึงต้องมีข้อความต่างกัน ไม่อย่างนั้นจะแยกไม่ออก ใส่รหัสสีต่อท้ายก็พอ: `Play§a` กับ `Play§b` หน้าตาเหมือนกัน
- ใน `form.NewInput` ค่าเริ่มต้นมาก่อนคำใบ้ ที่อื่นสลับกัน
- `Submit` ได้ transaction ของโลก ใช้มันกับทุกอย่างที่เปลี่ยนในโลก และอย่าเก็บไว้ใช้ทีหลัง
- `Close` จะถูกเรียกเฉพาะเมื่อ type ของคุณมีฟังก์ชันนี้

## อ้างอิง

- [Dragonfly บน GitHub](https://github.com/df-mc/dragonfly)
- [Dragonfly: วิกิ](https://github.com/df-mc/dragonfly/wiki)
- [Go: แพ็กเกจสำหรับฟอร์ม](https://pkg.go.dev/github.com/df-mc/dragonfly/server/player/form)
