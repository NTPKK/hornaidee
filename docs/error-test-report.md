# ผลตรวจกรณีผิดพลาด — 11 พฤศจิกายน 2026

รัน Node test suite รวม 73 ข้อ ผ่านทั้งหมด และตรวจ syntax JavaScript ที่เปลี่ยนกับ `git diff --check` ผ่าน ผลนี้เป็นการทดสอบในเครื่องด้วย API/DOM จำลอง ไม่ใช่การรับรองว่าไม่มี error ทุกแบบหรือผ่าน Supabase จริง

## ขอบเขตที่ตรวจ

| ส่วน | กรณี |
|---|---|
| API | HTTP 400/401/403/404/429/500/503, offline, timeout/abort, JSON เสีย, payload null/ไม่ใช่ array, แถว null |
| การโหลดหลายหน้า | หน้าเล็กกว่าขนาดที่ขอ, ข้อมูลว่าง, API ส่งแถวซ้ำระหว่างหน้า |
| ข้อมูลหอ | ราคาติดลบ/null/ไม่ใช่ตัวเลข/ช่องว่าง/boolean, สูงสุดน้อยกว่าต่ำสุด, ชื่อว่าง, ประเภทไม่รองรับ |
| รูป | path ว่าง/มี dot segments/มี backslash, signed URL หาย/null/ว่าง/ต่าง origin/javascript scheme |
| ปุ่มเชื่อมทีม | ไม่มี hook, ไม่ได้ login, login/read/write/navigation throw, favorite ไม่คืน boolean, กดซ้ำขณะกำลังทำรายการ |
| หน้ารายละเอียด | โหลดล้มเหลว, ปุ่มลองใหม่, ล้าง busy state, ไม่พบ ID, ลิงก์กลับผ่านตัวกรองที่อนุญาต, escape ข้อความ |
| รีวิว | adapter ล้มเหลว, map ขาดรหัสหอ, ดาวผิดช่วง, วันที่ผิดรูปแบบ, response null, แยกไม่มีรีวิวจริงออกจากอ่านรีวิวไม่ได้ |
| ตัวกรอง/สมาชิกเดิม | ราคาไม่ถูกต้อง, ไม่พบผลลัพธ์, ค่าที่ไม่อนุญาตใน URL, ตรวจฟอร์มว่างและมหาวิทยาลัยที่ปลอมค่า รวมชุดทดสอบเดิม |

## การแก้ไขจากรอบตรวจ

- หยุดโหลดพร้อมแจ้ง error หาก API ส่งแถวซ้ำ แทนการวนอ่านต่อไม่สิ้นสุด
- ตรวจราคาและระยะทางก่อนแปลงเป็นข้อมูลหน้าเว็บ ไม่ให้ค่าเสียกลายเป็น NaN หรือ 0 โดยเงียบ
- ปฏิเสธ path รูปที่มีส่วนว่าง, `.`/`..` หรือ backslash ก่อนส่ง request
- ป้องกันการเรียก action ซ้ำบนปุ่มที่กำลัง disabled

## สิ่งที่ยังไม่ได้ยืนยัน

- SQL constraints, RLS และ Storage policies บน Supabase จริง: ยังไม่มีโปรเจกต์/credentials ให้ทดสอบ ใช้ `supabase/tests/catalog.sql` หลังตั้งโปรเจกต์ และตรวจผู้เยี่ยมชม/บัญชีสมาชิกจริงเพิ่มเติม
- รูปที่อัปโหลดจริง, session หมดอายุ, ระบบรีวิว/favorites/Auth จริง และสิทธิ์ข้ามบัญชี: รอ implementation ของเพื่อน
- desktop/mobile, keyboard/focus และ network failure ในเบราว์เซอร์จริง: เครื่องมือเบราว์เซอร์รอบก่อนเข้า localhost ไม่ถึง รอบนี้ใช้ DOM จำลองตรวจข้อความและ event เท่านั้น
- Hook ของเพื่อนที่ไม่ resolve/reject เลยยังต้องมี timeout/cancellation ภายใน implementation ของเพื่อน การทดสอบรอบนี้ตรวจ rejection และค่าที่ผิดรูปแบบ ส่วน REST reader ของตั๋มมี timeout 15 วินาที

## รันซ้ำ

```powershell
node --test tests/catalog.test.cjs tests/integration.test.cjs tests/catalog-api.test.cjs tests/error-cases.test.cjs
node --check catalog-api.js
node --check catalog-actions.js
git diff --check
```
