# วิธีทำงานร่วมกันหลังรวม branch

## ก่อนเริ่มแก้ไฟล์

บันทึกไฟล์ใน editor แล้วดู `git status` หากมีงานค้างให้ commit งานของตัวเองก่อน อย่าสลับ branch หรือ pull ทับงานที่ยังไม่ได้เก็บ

อยู่ใน branch ของตัวเอง (เช่น `Add-SignIn-SignUp-Edit` หรือ `revie-page`) แล้วรันทีละคำสั่ง:

```powershell
git branch --show-current
git status
git fetch origin
git merge origin/main
```

หลังรอบรวมนี้ main มีไฟล์ CSS/JS ที่แยกใหม่ ทุกคนต้อง merge main ก่อนทำงานต่อ ถ้ามี conflict ให้ตรวจและรวมเนื้อหาในไฟล์ ไม่เลือกเก็บทั้งฝั่งโดยไม่อ่าน ถ้าไม่แน่ใจและยังไม่พร้อมรวม ใช้ `git merge --abort` เพื่อกลับก่อน merge แล้วคุยกับเจ้าของไฟล์

## ขอบเขตไฟล์

- ตั๋ม: `index.html`, `search.html`, `dorm.html`, `catalog.css`, `catalog.js`, `catalog-data.js`
- ฟลุ๊ค: `login.html`, `register.html`, `edit-profile.html`, `auth.css`, `auth.js`
- ป่าน: หน้าของ Reviews / Write Review / Profile และไฟล์ `reviews.css` / `reviews.js` ที่จะส่งมา พร้อมฟังก์ชัน favorites ตามที่ทีมตกลง
- ส่วนกลาง `style.css` และ `script.js`: แจ้งทีมก่อนแก้ เพราะใช้ร่วมกันหลายหน้า แก้เฉพาะส่วนที่จำเป็น ไม่คัดลอกไฟล์เก่าทั้งไฟล์มาทับ

ใช้ selector ที่จำกัดบริเวณของตัวเอง เช่น `.auth-form ...` หรือ `.profile-card ...` ไม่เพิ่มกฎกว้างอย่าง `button { ... }` ใน CSS เฉพาะหน้า JS ของหน้าอื่นต้องไม่ถูกเรียกจากทุกหน้า; helper ที่แชร์ใช้ `Hornaidee.ui`

## ส่งงานให้รวม

ก่อน push ทดสอบหน้าเว็บ ตรวจ Node และ `git diff --check` ตาม README แล้วเพิ่มเฉพาะไฟล์ที่ตั้งใจส่ง เช่นงานฟลุ๊ค:

```powershell
git add login.html register.html edit-profile.html auth.css auth.js
git commit -m "Update member page forms"
git fetch origin
git merge origin/main
node --test tests/*.test.cjs
git push origin HEAD
```

เปิด Pull Request จาก branch ตัวเองเข้า `main` ให้ตั๋มตรวจและรวมทีละ PR หลังมี PR อื่นรวมแล้ว คนถัดไปต้องเอา main ล่าสุดเข้า branch และตรวจอีกครั้ง ไม่ใช้ force push หรือแก้ main พร้อมกันหลายคน การแยกไฟล์ช่วยลด conflict แต่ยังต้องตรวจการเรียกข้ามหน้าและ CSS ที่ใช้ร่วมกัน

## จุดเชื่อมที่ต้องตกลงกันก่อนเพิ่มระบบจริง

- ป่านส่งฟังก์ชันบันทึก/ยกเลิกบันทึกหอพักและข้อมูลรีวิวให้ตั๋มเรียกจากหน้ารายละเอียด ระบุชื่อฟังก์ชัน พารามิเตอร์ และผลลัพธ์ก่อนต่อ
- ฟลุ๊คดูแล Supabase/Auth/session และฟังก์ชันเช็กล็อกอินที่ทุกคนใช้ร่วมกัน ปัจจุบันยังไม่มีบริการเหล่านี้ใน repo
- ปุ่ม `data-action="favorite"`, `"write-review"`, `"reviews"`, `"profile"` ใน `script.js` ยังแสดงกล่องแจ้งต้นแบบ ต้องเปลี่ยนการเรียกส่วนกลางเมื่อหน้าจริงพร้อม เพื่อไม่ให้ listener เดิมดักการคลิกซ้ำ
- อย่าใช้ผลตรวจฟอร์มเป็นหลักฐานว่า login หรือบันทึกสำเร็จ และห้ามเก็บ service-role/secret key ใน frontend การเชื่อมข้อมูลจริงต้องมี RLS/constraints/Storage policies ตามสิทธิ์
