# ชื่อฟังก์ชันทีม “หอไหนดี”

อัปเดต 15 พฤศจิกายน 2026 ใช้ HTML/CSS/JavaScript + Supabase ตามเดิม เอกสารนี้รวมชื่อปัจจุบันและข้อเสนอสำหรับคุยกับทีม ไม่ได้หมายความว่าทุกฟังก์ชันเขียนเสร็จหรือเพื่อนยืนยันชื่อแล้ว

## กติกาเชื่อมงาน

- ฟังก์ชันที่ตั๋มเรียกข้ามส่วนลงทะเบียนบน `globalThis.Hornaidee.integrations` ได้แก่ `checkLogin`, `loadReviews`, `openReviews`, `writeReview`, `getFavorite`, `setFavorite` ชุดนี้ตรงกับโค้ดผู้เรียกแล้ว แต่ implementation รอเพื่อน
- ฟังก์ชันข้อมูลของแต่ละส่วนอื่น ๆ เป็นชื่อเสนอ ยังไม่ export หรือบังคับ namespace ในโค้ดจริง เพื่อนสามารถใช้ชื่อภายในต่างกันแล้วทำ adapter ให้ตรงชุดข้างบน
- งานฐานข้อมูลเป็น async คืน Promise; หากล้มเหลวให้ throw Error ห้ามส่งผลสำเร็จจำลอง ส่วนตรวจฟอร์มเป็น synchronous คืน object ข้อผิดพลาด `{field: message}`; `{}` หมายถึงผ่านการตรวจรูปแบบเท่านั้น
- `dormId` เป็น text อ้าง `dorms.id`; user ID ใช้ Supabase Auth UUID อ่านเจ้าของจาก session ไม่รับ userId จากฟอร์มมาเป็นสิทธิ์เขียนข้อมูล
- ฟังก์ชันข้อมูลต้องคืนข้อมูลที่ render เป็น text ได้ ไม่ส่ง HTML ผู้ใช้เข้าสู่หน้าเว็บโดยตรง ไม่มี email หรือข้อมูลส่วนตัวในข้อมูลผู้เขียนรีวิวสาธารณะ

## ตั๋ม — ค้นหา/รายละเอียด/ข้อมูลหอ

| ชื่อปัจจุบัน | หน้าที่ / ผลลัพธ์ | สถานะ |
|---|---|---|
| `Hornaidee.readFilters(params)` | รับ URLSearchParams คืนตัวกรองที่ยอมรับ | มีแล้ว |
| `Hornaidee.serializeFilters(filters)` | คืน URLSearchParams สำหรับ URL ค้นหา/กลับจากรายละเอียด | มีแล้ว |
| `Hornaidee.validateFilters(filters)` | คืนข้อความ error หรือ `''` | มีแล้ว |
| `Hornaidee.filterDorms(items, filters)` | ค้นชื่อ กรอง และเรียง คืน array ใหม่ | มีแล้ว |
| `Hornaidee.ratingSummary(dorm)` | คืน `{count, average}`; เพิ่ม `unavailable: true` เมื่อยังอ่านรีวิวไม่ได้ | มีแล้ว |
| `Hornaidee.catalogApi.createReader(config)` | สร้างตัวอ่าน REST จาก URL/publishable key | มีแล้ว |
| `reader.load()` | Promise ของ `{dorms, universities, amenityNames}` จากทุกหน้า API | มีแล้ว ยังไม่เชื่อมบริการจริง |
| `reader.imageUrl(storagePath)` | Promise ของ signed URL รูป private bucket | มีแล้ว ยังไม่ทดสอบ Storage จริง |
| `renderHome()` / `renderSearch()` / `renderDetails()` | แสดงหน้าหลังโหลดข้อมูล | มีแล้ว เป็นฟังก์ชันภายใน ไม่ใช่ API ข้ามส่วน |

ชื่อแนวคิดเดิม `searchDorm`, `applyFilters`, `sortDorms` รวมอยู่ใน `filterDorms`; `selectUniversity` ใช้ form และ `readFilters`; `getDormDetails` ใช้ข้อมูลจาก `reader.load()` กับ `renderDetails`; `calculateAverageRating` ใช้ `ratingSummary` ไม่ต้องสร้างฟังก์ชันชื่อซ้ำเพื่อทำงานเดิม

## ฟลุ๊ค — สมาชิก/แก้โปรไฟล์

| ชื่อที่ใช้หรือเสนอ | รับ → ส่งกลับ | สถานะ |
|---|---|---|
| `checkLogin()` | ไม่มี → Promise<boolean>; รอ session initialization ก่อนตอบ | จุดเชื่อมที่ตั๋มรอ |
| `registerUser(values)` | ข้อมูลสมัคร → Promise<{userId, requiresEmailConfirmation}>; อิงการตั้งค่า Auth จริง | เสนอ รอระบบจริง |
| `loginUser({email, password})` | ข้อมูลเข้าใช้ → Promise<void> เมื่อ session พร้อม | เสนอ รอระบบจริง |
| `logoutUser()` | ไม่มี → Promise<void>; ล้างข้อมูลบัญชีใน UI/cache หลังออกสำเร็จ | เสนอ รอระบบจริง |
| `Hornaidee.auth.validateAuthValues(mode, values)` | mode `login/register/profile` → errors object | มีแล้ว ตรวจฟอร์มเท่านั้น |
| `updateProfile(values)` | username/displayName/universityId/status → Promise ของโปรไฟล์ที่บันทึกแล้ว | เสนอ รอระบบจริง |
| `uploadProfileImage(file)` | File → Promise<string> ของ storage path; จำกัดเจ้าของ/ชนิด/ขนาด | เสนอ รอระบบจริง |

`validateRegister`, `validateLogin`, `validateProfile` ในรายการเดิมใช้ตัวตรวจร่วม `validateAuthValues` แทนได้ การตรวจ email/username ซ้ำต้องให้ Auth/unique constraint และการตอบกลับจากบริการตัดสิน ไม่ใช่อ้างว่าตรวจฟอร์มแล้วไม่ซ้ำแน่นอน

ฟลุ๊คดูแลการตั้งค่า Supabase ร่วมทีม การเริ่ม session และ returnTo หลัง login ต้องตรวจเป็นหน้าภายในที่อนุญาต ห้ามรับ URL ภายนอกมา redirect โดยตรง `checkLogin()` คืน false เฉพาะเมื่อยืนยันว่าไม่ได้ล็อกอิน ถ้าอ่าน session ล้มเหลวให้ throw

## ป่าน — รีวิว/บันทึกหอ/หน้าโปรไฟล์

| ชื่อที่ใช้หรือเสนอ | รับ → ส่งกลับ | สถานะ |
|---|---|---|
| `loadReviews(dormIds)` | array text IDs → Promise ของ map `{[dormId]: ReviewPreview[]}` ครบทุกหน้า; หอไม่มีรีวิวส่ง `[]` | จุดเชื่อมที่ตั๋มรอ |
| `openReviews({dormId, returnTo})` | เปิดหน้ารีวิว; dormId อาจ null จาก navbar ต้องจัดการกรณีนี้ก่อนใช้ | จุดเชื่อมที่ตั๋มรอ |
| `writeReview({dormId, returnTo})` | เปิดหน้าเขียนรีวิวของหอ; ต้องมี dormId และตรวจ login | จุดเชื่อมที่ตั๋มรอ |
| `getFavorite(dormId)` | รหัสหอ → Promise<boolean> สถานะของบัญชีปัจจุบัน | จุดเชื่อมที่ตั๋มรอ |
| `setFavorite(dormId, desiredState)` | รหัสหอ + boolean → Promise<boolean> สถานะที่ฐานข้อมูลยืนยัน | จุดเชื่อมที่ตั๋มรอ |
| `getDormReviews(dormId, options)` | รหัสหอ + ตัวเลือกแบ่งหน้า/เรียง → Promise<{items, total}> ของหน้าที่ขอ | เสนอ สำหรับหน้ารีวิวของป่าน |
| `selectRating(value)` | integer 1–5 → ปรับค่าดาวในฟอร์ม | เสนอ งาน UI ภายใน |
| `validateReview(values)` | rating/body และช่องอื่นที่ตกลง → errors object | เสนอ ต้องตรวจดาว/ข้อความหลัง trim |
| `submitReview({dormId, rating, title, body})` | ข้อมูลรีวิว → Promise ของรีวิวที่เพิ่มแล้ว | เสนอ รอระบบจริง |
| `editReview(reviewId, values)` | ID + ค่าที่แก้ → Promise ของรีวิวที่บันทึกแล้ว | เสนอ เฉพาะเจ้าของ |
| `deleteReview(reviewId)` | ID → Promise<void> หลังลบสำเร็จ | เสนอ เฉพาะเจ้าของ |
| `sortReviews(items, sort)` | array + ลำดับ → array ใหม่; หากแบ่งหน้าต้องเรียง query ทั้งชุด | เสนอ งานภายใน |
| `getFavoriteDorms()` | ไม่มี → Promise ของรายการหอที่บัญชีปัจจุบันบันทึก | เสนอ สำหรับ Profile |
| `getUserProfile()` | ไม่มี → Promise ของโปรไฟล์บัญชีปัจจุบัน | เสนอ ประสาน schema กับฟลุ๊ค |
| `getUserReviews()` | ไม่มี → Promise ของรีวิวบัญชีปัจจุบัน | เสนอ สำหรับ Profile |
| `getUserStats()` | ไม่มี → Promise<{reviewCount, favoriteCount}> จากข้อมูลจริง | เสนอ สำหรับ Profile |

`ReviewPreview` ที่ `loadReviews` ส่งให้ตั๋มต้องมี `{author: string, rating: integer 1–5, date: 'YYYY-MM-DD', text: string}` ทุกหอที่ขอต้องมี entry แม้ไม่มีรีวิว ถ้าโหลดหน้าใดพลาดให้ throw แทนส่งชุดไม่ครบ มิฉะนั้นคะแนน/จำนวนจะผิด ห้ามอ่านข้อมูลส่วนตัวของผู้เขียนมาให้คนทั่วไป

ชื่อเดิม `isFavorite` ใช้ `getFavorite` แทน ส่วน `toggleFavorite` แยกเป็นอ่านสถานะและ `setFavorite` ตามสถานะปลายทางที่ต้องการ เพื่อไม่ให้การเรียกซ้ำสลับผลโดยไม่ตั้งใจ หากเพื่อนมีชื่อเดิมอยู่แล้วให้ทำ adapter ไม่ต้องรื้อโค้ดทั้งหมด

`getDormReviews` สำหรับหน้าที่แบ่งหน้าและ `loadReviews` สำหรับคะแนนทั้งชุดเป็นคนละสัญญา หากใช้แหล่งข้อมูลเดียวกันสามารถเรียกต่อกันภายในได้ แต่ห้ามคำนวณคะแนนจากแค่หน้าแรก `calculateAverageRating` ฝั่งตั๋มใช้ `ratingSummary` แล้ว ฝั่งรีวิวอาจใช้ helper เดียวกันเมื่อข้อมูลครบ หรือ query summary จากฐานข้อมูลตามที่ทีมตกลง

## เงื่อนไขร่วมและงานถัดไป

1. ล็อกอินก่อนเขียนรีวิว บันทึกหอ หรือแก้โปรไฟล์ บังคับสิทธิ์ด้วย RLS/constraints/Storage policies ด้วย
2. รีวิวต้องมีดาวและข้อความ ผู้ใช้แก้/ลบได้เฉพาะของตัวเอง ส่วนราคา/หอ/มหาวิทยาลัยสมาชิกทั่วไปอ่านอย่างเดียว
3. ไม่บังคับเลือกมหาวิทยาลัยในการค้นหา คะแนน/จำนวนมาจากข้อมูลครบจริง ค้นหาไม่พบต้องมี empty state และแยก API error ออกให้ชัดเจน
4. ให้ฟลุ๊คเตรียมโปรเจกต์ทีม แล้วเทียบ SQL catalog ก่อนรัน ป่านและฟลุ๊คตกลง schema โปรไฟล์ร่วมกัน และแจ้งชื่อไฟล์หน้าจริงให้ตั๋มเชื่อม
5. Google/Facebook, แผนที่จริง และลืมรหัสผ่านเป็นฟีเจอร์เสริม ยังไม่รวมเป็นงานที่เสร็จแล้ว

ลำดับโหลด adapter และรายละเอียด Supabase อยู่ใน [catalog-database.md](catalog-database.md) และ [team-workflow.md](team-workflow.md) งานรอบนี้อัปเดตเอกสาร ไม่ได้ implement ระบบเพื่อนหรือเปลี่ยนชื่อ API ในโค้ดโดยพลการ
