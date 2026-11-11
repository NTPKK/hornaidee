# แนวทางสำหรับ Codex

- อ่าน [CONTEXT.md](CONTEXT.md) ก่อนวางแผนหรือแก้โค้ดโปรเจกต์ “หอไหนดี”
- อ่านรายละเอียดใน [docs/requirements.md](docs/requirements.md) และ [docs/design-reference.md](docs/design-reference.md) แล้วเปิดภาพที่เกี่ยวข้องใน docs/references/ ก่อนทำ UI
- CONTEXT.md เก็บสถานะ workspace ปัจจุบัน ส่วน requirements เก็บรายละเอียดเชิงพฤติกรรม แยกข้อเสนอเริ่มต้นออกจากข้อกำหนดที่ยืนยันแล้ว หากขัดกับคำสั่งล่าสุดให้ยึดคำสั่งผู้ใช้และปรับเอกสารที่เกี่ยวข้อง
- คำสั่งล่าสุด 11 พ.ย.: รวมงานที่มีอยู่ในแต่ละ branch และแยก CSS/JS ตามส่วน โดยยังใช้ HTML + CSS + JavaScript ธรรมดา ไม่เพิ่ม framework, dependencies, ระบบสมาชิกจริง หรือฐานข้อมูล ข้อกำหนด Stack เดิมเป็นแผนก่อนเปลี่ยน scope
- ตรวจไฟล์เดิมและ Git status ก่อนแก้ รักษางานของผู้ใช้ ไม่สมมติว่ามี remote, Supabase project หรือ credentials แล้ว
- ตรวจสิทธิ์ด้วย RLS/constraints/Storage policies ด้วย ไม่พึ่งเฉพาะ frontend และห้ามใส่ service-role/secret key ใน frontend
- ตัวเลขคะแนน/จำนวน/สถิติต้องมาจากข้อมูลจริง ระบุ mock/seed ชัดเจน ไม่อ้างผลทดสอบหรือการเชื่อมบริการที่ไม่ได้ทำ
- สถานะหลังรวม: Home/Search/Dorm Details ของตั๋ม และ Login/Register/Edit Profile จากฟลุ๊ค รวม 6 หน้า สมาชิกเป็น UI พร้อมตรวจฟอร์มเท่านั้น ยังไม่มี Auth หรือบันทึกข้อมูลจริง branch revie-page ยังไม่มีงานใหม่ อย่าอ้างว่าครบ 9 หน้า
- แบ่งไฟล์: style.css/script.js ส่วนกลาง, catalog-data.js ข้อมูลตัวอย่าง, catalog.css/catalog.js ของตั๋ม, auth.css/auth.js ของฟลุ๊ค อ่าน docs/team-workflow.md และรักษาลำดับโหลดไฟล์ ไม่ย้ายโค้ดเฉพาะหน้ากลับไปรวมในไฟล์กลาง
- การแบ่งงาน: ป่านทำ Reviews/Write Review/Profile; ฟลุ๊คทำ Login/Register/Edit Profile อย่าเริ่มทำส่วนของเพื่อนโดยไม่ได้รับคำสั่ง
