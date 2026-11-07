# แนวทางสำหรับ Codex

- อ่าน [CONTEXT.md](CONTEXT.md) ก่อนวางแผนหรือแก้โค้ดโปรเจกต์ “หอไหนดี”
- อ่านรายละเอียดใน [docs/requirements.md](docs/requirements.md) และ [docs/design-reference.md](docs/design-reference.md) แล้วเปิดภาพที่เกี่ยวข้องใน docs/references/ ก่อนทำ UI
- CONTEXT.md เก็บสถานะ workspace ปัจจุบัน ส่วน requirements เก็บรายละเอียดเชิงพฤติกรรม แยกข้อเสนอเริ่มต้นออกจากข้อกำหนดที่ยืนยันแล้ว หากขัดกับคำสั่งล่าสุดให้ยึดคำสั่งผู้ใช้และปรับเอกสารที่เกี่ยวข้อง
- คำสั่งล่าสุด: ใช้ HTML + CSS + JavaScript ธรรมดา ทำโครงเล็ก ๆ เฉพาะ Home/Search/Dorm Details เพื่อใส่ repo ก่อน ที่เหลือเพื่อนทำ ไม่เพิ่ม framework, dependencies, ระบบสมาชิก หรือฐานข้อมูลในงานนี้ ข้อกำหนด Stack เดิมเป็นแผนก่อนเปลี่ยน scope
- ตรวจไฟล์เดิมและ Git status ก่อนแก้ รักษางานของผู้ใช้ ไม่สมมติว่ามี remote, Supabase project หรือ credentials แล้ว
- ตรวจสิทธิ์ด้วย RLS/constraints/Storage policies ด้วย ไม่พึ่งเฉพาะ frontend และห้ามใส่ service-role/secret key ใน frontend
- ตัวเลขคะแนน/จำนวน/สถิติต้องมาจากข้อมูลจริง ระบุ mock/seed ชัดเจน ไม่อ้างผลทดสอบหรือการเชื่อมบริการที่ไม่ได้ทำ
- งานปัจจุบันคือ UI ของตั๋มเป้าหมาย 7 ธ.ค. (Home/Search/Dorm Details) พร้อมข้อมูลตัวอย่าง ไม่ขยายเป็น MVP ทั้ง 9 หน้า Repo สร้างไว้แล้ว
- การแบ่งงาน: ป่านทำ Reviews/Write Review/Profile; ฟลุ๊คทำ Login/Register/Edit Profile อย่าเริ่มทำส่วนของเพื่อนโดยไม่ได้รับคำสั่ง
