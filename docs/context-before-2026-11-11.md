# Project Context: หอไหนดี

เอกสารบริบทสำหรับ Codex และผู้พัฒนา อัปเดต 11 พฤศจิกายน 2026

## คำสั่งล่าสุด — รวมงานทีมและแยกไฟล์ CSS/JS

ผู้ใช้สั่งรวมไฟล์จากแต่ละ branch และจัด CSS/JS เพื่อทำงานต่อร่วมกัน รอบนี้รวม Home/Search/Dorm Details ของตั๋ม กับ Login/Register/Edit Profile จาก `Add-SignIn-SignUp-Edit` ของฟลุ๊ค รวม 6 หน้า `revie-page` ยังเท่ากับ main เดิม จึงยังไม่มีหน้าของป่านให้รวม

แยก `style.css` / `script.js` เป็นส่วนกลาง, `catalog-data.js` เป็นข้อมูลตัวอย่าง, `catalog.css` / `catalog.js` เป็นส่วนตั๋ม และ `auth.css` / `auth.js` เป็นส่วนฟลุ๊ค ไฟล์ auth ทั้งสองเดิมถูก HTML อ้างถึงแต่ยังไม่มีใน branch จึงเติมรูปแบบและตัวตรวจฟอร์มให้ทดลองได้ โดยไม่เพิ่ม backend/Auth จริง

ยังใช้ HTML/CSS/JavaScript ธรรมดา ไม่มี framework/dependencies/Supabase ไม่เก็บบัญชีหรือรหัสผ่านจำลอง หน้าแก้โปรไฟล์เป็นข้อมูลตัวอย่างและยังไม่มี Auth guard ปุ่มรีวิว/บันทึก/โปรไฟล์แจ้งว่ายังไม่เปิดใช้ อ่าน [วิธีแบ่งไฟล์และรวมงาน](docs/team-workflow.md) ก่อนทำงานต่อ ทุกคนต้อง merge main ล่าสุดเข้า branch ตัวเองก่อนแก้

เนื้อหาสถานะ 7 พฤศจิกายนด้านล่างเป็นประวัติ ส่วนแผน React/Supabase และ 9 หน้าเป็นแผนระยะถัดไป ไม่ใช่สิ่งที่ทำเสร็จใน repo ตอนนี้ ห้ามเริ่มพัฒนางานของเพื่อนเพิ่มโดยไม่ได้รับคำสั่ง

## งานของตั๋ม — เป้าหมาย 7 ธันวาคม

ทำ UI ทั้ง 3 หน้าและการทดลองด้วยข้อมูลตัวอย่าง: Home, Search, Dorm Details เพิ่มตัวกรองตามภาพ เรียงราคา/คะแนน/ระยะทาง กลับผลค้นหาพร้อมตัวกรองเดิม เปิดดูรูปประกอบ รองรับมือถือและกรณีไม่พบหอ ข้อมูลตัวอย่างมี 5 หอ 2 มหาวิทยาลัย 9 รีวิว ยังไม่เชื่อมฐานข้อมูล

การแบ่งงาน: ตั๋มทำ Home/Search/Dorm Details; ป่านทำ Reviews/Write Review/Profile; ฟลุ๊คทำ Login/Register/Edit Profile ปุ่มที่ไปส่วนของเพื่อนแจ้งว่ายังไม่เปิดใช้งานไว้ก่อน ไม่ถือว่ารีวิวหรือสมาชิกเสร็จแล้ว

## ขอบเขตก่อนรวมงานทีม — 7 พฤศจิกายน

ผู้ใช้เลือกทำเฉพาะ 3 หน้าในภาพ: Home, Search และ Dorm Details ส่วนที่เหลือให้เพื่อนทำ และกำหนดใหม่ให้ใช้ **HTML + CSS + JavaScript ธรรมดา** ทำเพียงโครงเล็ก ๆ ให้ใส่ repo ได้ก่อน ไม่เพิ่ม framework หรือระบบเต็ม

สถานะล่าสุด: มี index.html, search.html, dorm.html, style.css และ script.js เปิด index.html ได้โดยตรง มีข้อมูลตัวอย่างสำหรับค้นหา/กรอง/เรียง/ดูรายละเอียด ปุ่มสมาชิก บันทึก และรีวิวเพียงแจ้งว่ายังไม่เปิดใช้งาน ยังไม่เชื่อม Supabase เอกสารส่วนถัดไปเก็บแผนเต็มเดิมไว้ให้ทีมอ้างอิง ไม่ใช่ scope ที่ต้องทำทั้งหมดครั้งนี้

## โปรเจกต์นี้คืออะไร

“หอไหนดี” เป็นเว็บภาษาไทยสำหรับค้นหาและรีวิวหอพัก/คอนโดใกล้มหาวิทยาลัย ช่วยเปรียบเทียบราคา ระยะทาง สิ่งอำนวยความสะดวก และประสบการณ์ผู้พัก ผู้ใช้ค้นหาและอ่านข้อมูลได้โดยไม่ต้องเข้าสู่ระบบ ส่วนสมาชิกเขียนรีวิว บันทึกหอพัก และจัดการโปรไฟล์ได้

บริบทมาจากบทสนทนา [สรุปฟังก์ชันเว็บรีวิวหอพัก](chatgpt-conversation://6ae74bc9-4a94-83ec-86ce-771df95f7d06) และภาพ UI จาก Figma ทั้ง 9 ภาพที่เปิดตรวจดูแล้ว รายละเอียดเต็มอยู่ใน [docs/requirements.md](docs/requirements.md) และ [ดัชนีภาพ](docs/design-reference.md)

## สถานะปัจจุบัน

- Workspace: `C:\Users\User\Documents\ChatGPT\WebPro`
- ตรวจพบ Git repository ใน workspace นี้ ก่อนเพิ่มบริบทยังไม่มีไฟล์โค้ดแอปหรือ package.json
- มีเว็บ HTML/CSS/JS 6 หน้า: ตั๋ม 3 หน้า และหน้าสมาชิกต้นแบบของฟลุ๊ค 3 หน้า ไม่ต้องติดตั้ง dependencies ยังไม่เชื่อม Supabase หรือ deploy
- Git remote: https://github.com/xztumzx/hornaidee.git (repo ส่วนตัว)
- ยังไม่มี Supabase URL/key หรือไฟล์ Figma ที่อ่าน components/tokens ได้ ภาพที่มีเป็น raster exports

## Stack ที่กำหนด

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React |
| Build | Vite |
| Styling | Tailwind CSS |
| Routing | React Router |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| File storage | Supabase Storage |

**Express และ Next.js ไม่จำเป็น** เว้นแต่งานหรืออาจารย์กำหนดให้เขียน Backend เอง อย่าเพิ่ม framework ฝั่งเซิร์ฟเวอร์เพียงเพื่อทำ CRUD ที่ Supabase รองรับอยู่แล้ว เลือกเวอร์ชัน dependencies ที่เข้ากันเมื่อเริ่มสร้างแอปและเก็บ lockfile

## หน้าจอทั้ง 9 หน้า

URL ต่อไปนี้เป็นข้อเสนอเริ่มต้น ปรับให้เข้ากับโครงสร้างจริงได้ โดยไม่เพิ่มขอบเขตหน้าจอโดยไม่จำเป็น

| หน้า | Route ที่เสนอ | หน้าที่และฟังก์ชันหลัก |
|---|---|---|
| Home | `/` | เลือกมหาวิทยาลัยแบบไม่บังคับ ค้นชื่อหอ แสดงหอแนะนำ สถิติจริง และ navbar ตาม session: `searchDorm`, `selectUniversity`, `getRecommendedDorms`, `checkLogin` |
| Search | `/search` | ค้นชื่อ กรองราคา/ประเภท/ระยะทาง/amenities หลายเงื่อนไข เรียงผล ล้างตัวกรอง และเปิดรายละเอียด: `applyFilters`, `sortDorms`, `resetFilters` |
| Dorm Details | `/dorms/:dormId` | รูป ข้อมูลหอ ราคา amenities ระยะทาง คะแนน/รีวิวบางส่วน บันทึกหอและไปเขียนรีวิว: `getDormDetails`, `getDormReviews`, `calculateAverageRating`, `isFavorite`, `toggleFavorite` |
| Reviews | `/dorms/:dormId/reviews` | รีวิวทั้งหมดของหอนั้น คะแนนเฉลี่ย จำนวน/สัดส่วนดาว เรียงใหม่ล่าสุดหรือคะแนน และปุ่มเขียนรีวิว: `getDormReviews`, `sortReviews`, `navigateToWriteReview` |
| Write Review | `/dorms/:dormId/review` | ฟอร์มสร้าง/แก้รีวิว ดาว หัวข้อ รายละเอียด และยืนยันประสบการณ์จริง: `selectRating`, `validateReview`, `checkExistingReview`, `submitReview`, `editReview`, `deleteReview` |
| Login | `/login` | email/password ตรวจข้อมูล ติดตาม session และกลับปลายทางเดิม: `validateLogin`, `loginUser`, `checkLogin`; `logoutUser` อยู่ในเมนูผู้ใช้ |
| Register | `/register` | username/email/password/confirm มหาวิทยาลัย optional และสถานะ: `validateRegister`, `validatePassword`, `checkUsernameExists`, `registerUser`; ให้ Auth จัดการ email ซ้ำ |
| Profile | `/profile` | โปรไฟล์ตนเอง รีวิวที่เขียน หอที่บันทึก สถิติและลิงก์แก้ไข: `getUserProfile`, `getUserReviews`, `getFavoriteDorms`, `getUserStats` |
| Edit Profile | `/profile/edit` | แก้ชื่อที่แสดง username มหาวิทยาลัย สถานะและรูป: `validateProfile`, `updateProfile`, `uploadProfileImage`, `saveProfileChanges` |

ชื่อฟังก์ชันเป็นแนวคิดสำหรับจัดงาน ปรับชื่อและรวมฟังก์ชันตามโครงโค้ดได้ ไม่ต้องสร้างหนึ่งฟังก์ชันต่อหนึ่งปุ่ม

## กติกาและ validation ที่ต้องมี

- มหาวิทยาลัยไม่บังคับตอนสมัคร ค้นหา และแก้ไขโปรไฟล์ ค้นหาได้แม้ไม่เลือกมหาวิทยาลัย
- รีวิวต้องมีทั้งดาวจำนวนเต็ม 1–5 และรายละเอียดที่ trim แล้วไม่ว่าง ส่งแค่ดาวหรือข้อความอย่างเดียวไม่ได้
- หนึ่งบัญชีรีวิวหนึ่งหอได้หนึ่งรายการ แก้ไขหรือลบได้เฉพาะของตนเอง บังคับ unique constraint ด้วยเพื่อกันการส่งพร้อมกัน
- ต้องเข้าสู่ระบบก่อนเขียนรีวิว บันทึกหอพัก และเข้าหรือแก้โปรไฟล์ส่วนตัว
- ตัวกรองต้องทำงานหลายเงื่อนไขร่วมกัน แสดงกรณีไม่พบผลลัพธ์และล้างตัวกรองได้
- ตรวจ email รูปแบบถูกต้อง รหัสผ่าน/ยืนยันตรงกัน ความยาวตามนโยบาย Auth โดยภาพระบุขั้นต่ำ 8 ตัวอักษร
- username ต้องไม่ซ้ำ ตรวจซ้ำที่ฐานข้อมูลด้วย ไม่ดึงรายชื่อ email ผู้ใช้ทั้งหมดมาเช็กใน browser
- คะแนนเฉลี่ย จำนวนรีวิว สัดส่วนดาว และสถิติโปรไฟล์ต้องมาจากฐานข้อมูลจริง ไม่ใช่ค่าคงที่จากภาพ และไม่คำนวณเฉพาะหน้าที่โหลดมา
- ไม่มีรีวิวให้แสดง “ยังไม่มีรีวิว” ไม่อ้างว่าได้คะแนน 0 ดาว
- ทุกหน้าต้องรองรับ loading, empty, error และ not found การบันทึกล้มเหลวไม่ล้างฟอร์มหรือแสดงสำเร็จ ปุ่มส่งมี pending state

## สิทธิ์และความปลอดภัยของข้อมูล

- Route guard และการซ่อนปุ่มช่วย UI แต่ต้องใช้ Supabase RLS/constraints ตรวจสิทธิ์ฝั่งข้อมูลด้วย
- บุคคลทั่วไปอ่านหอ มหาวิทยาลัย รีวิว และข้อมูลผู้เขียนที่เปิดเผยได้
- สมาชิกอ่าน/เปลี่ยน favorites และโปรไฟล์ฉบับเต็มเฉพาะของตน แก้ไข/ลบรีวิวและ avatar ของตนเท่านั้น
- สมาชิกทั่วไปแก้ข้อมูลหอ มหาวิทยาลัย หรือรูปหอไม่ได้ ข้อมูลส่วนนี้ใช้ seed/ช่องทางผู้ดูแลที่เชื่อถือได้ ไม่มี Admin UI ใน MVP
- ตรวจ owner จาก session ห้ามเชื่อ user_id ที่ส่งจาก frontend และห้ามเปลี่ยนเจ้าของหรือหอของรีวิวด้วย update
- ใช้ Supabase Auth จัดการบัญชีและรหัสผ่าน ไม่สร้างตารางเก็บ password/password hash เอง ไม่เปิด email หรือข้อมูล auth ในหน้ารีวิวสาธารณะ
- สถานะนักศึกษา/ผู้ใช้งานทั่วไปเป็นข้อมูลโปรไฟล์ ไม่ใช่สิทธิ์ admin
- Storage policies ต้องจำกัด avatar path ตาม user id แยกสิทธิ์จากตารางแอป และตรวจชนิด/ขนาดรูปที่บริการด้วย
- Frontend ใช้ project URL และ publishable key เท่านั้น ห้าม service-role/secret key ใน bundle หรือ repository
- ตรวจปลายทางหลัง Login เป็น path ภายในที่ยอมรับได้ ป้องกัน redirect ไปเว็บอื่น และล้าง cache ส่วนตัวเมื่อ logout/สลับบัญชี

## User flows

1. **ค้นหา:** Home → เลือกมหาวิทยาลัยหรือข้าม → Search → ใช้ตัวกรอง/เรียง → Dorm Details → ย้อนกลับผลค้นหาเดิม
2. **เขียนรีวิว:** Details/Reviews → เขียนรีวิว → ถ้ายังไม่ login ไป Login → กลับฟอร์มหอเดิม → ใส่ดาว+รายละเอียด → ตรวจข้อมูล → บันทึก → Reviews ที่อัปเดตแล้ว
3. **บันทึกหอ:** Details → บันทึก → ถ้ายังไม่ login ไป Login → กลับหอเดิม → กดบันทึกอีกครั้ง → ดูใน Profile; กดซ้ำเพื่อยกเลิก
4. **สมัคร:** Register → กรอก/ตรวจข้อมูล → Auth+profile → หากเปิดยืนยัน email ให้แจ้งตรวจอีเมล → Login/session → Home หรือปลายทางเดิม ห้ามถือว่ามี session ทันทีทุกการตั้งค่า
5. **โปรไฟล์:** Profile → Edit Profile → เปลี่ยนข้อมูล/รูป → ตรวจและบันทึก → กลับ Profile
6. **อ่านรีวิว:** Details → Reviews → เรียง/อ่าน/โหลดเพิ่ม โดยไม่ต้อง login
7. **จัดการรีวิว:** รีวิวของฉัน → ฟอร์มรีวิวเดิม → แก้ไขหรือลบ → คะแนน จำนวน และโปรไฟล์อัปเดต

## โครงสร้างข้อมูลที่เสนอ

ยังไม่ได้สร้างตารางจริง แบบนี้ใช้เป็นจุดเริ่มออกแบบ migrations:

- `auth.users`: บัญชีและ credentials ที่ Supabase ดูแล
- `profiles`: id อ้าง auth user, username ไม่ซ้ำ, display_name, university_id nullable, status, avatar_path, timestamps
- `universities`: ชื่อมหาวิทยาลัยและพิกัดถ้ามี
- `dorms`: ชื่อ ประเภท รายละเอียด ที่อยู่ ช่วงราคา พิกัด และ timestamps
- `dorm_universities`: เชื่อมหอกับมหาวิทยาลัยและ distance_km ของคู่นั้น ไม่ใช้ระยะของมหาวิทยาลัยหนึ่งแทนอีกแห่ง
- `amenities`, `dorm_amenities`: สิ่งอำนวยความสะดวกและความสัมพันธ์
- `dorm_images`: รูปหอใน Storage และลำดับภาพ
- `reviews`: user_id, dorm_id, rating, title optional, body, experience_confirmed, timestamps; unique(user_id,dorm_id)
- `favorites`: user_id, dorm_id, created_at; unique(user_id,dorm_id)

ต้องมี FK, checks, indexes ที่เหมาะสม และข้อมูลผู้เขียนสาธารณะขั้นต่ำสำหรับหน้ารีวิวโดยไม่เปิดข้อมูลส่วนตัวของ profiles

## ข้อเสนอเริ่มต้นที่ยังไม่ใช่คำยืนยันจากต้นทาง

- ข้ามกลุ่มตัวกรองใช้ AND; ประเภทหลายตัวใช้ OR; amenities ต้องมีครบที่เลือก
- ช่วงราคาหอที่ทับซ้อนงบถือว่าตรงเงื่อนไข ตรวจราคาไม่ติดลบและ min ≤ max เก็บตัวกรองที่ใช้ใน URL
- ถ้าไม่เลือกมหาวิทยาลัย ปิดเฉพาะ filter/sort ระยะทางพร้อมคำอธิบาย แต่ค้นหาอย่างอื่นได้
- username ใช้ a-z/0-9/_ 3–30 ตัว lowercase; display name เป็น Unicode 1–80 ตัว
- หัวข้อรีวิว optional ≤120 ตัว; เนื้อหา 1–5,000 หลัง trim; checkbox ยืนยันประสบการณ์จริงต้องเลือกก่อนเผยแพร่ แต่ไม่ใช่การพิสูจน์ผู้พักจริง
- รูป avatar เป็น JPEG/PNG/WebP ≤5 MB; ไม่ลบรูปเก่าก่อนบันทึกรูปใหม่สำเร็จ
- Email ใน Edit Profile แสดง read-only ก่อน การเปลี่ยนอีเมลต้องเป็น flow ของ Auth หากเพิ่มภายหลัง
- Profile ใน MVP เป็นหน้าของตนเอง ยังไม่มีหน้าโปรไฟล์สาธารณะแยก

## UI และภาพอ้างอิง

ใช้ภาษาไทย โทนขาว/เทาอ่อน/น้ำเงินเทา ขอบบาง มุมโค้ง และ card layout ตามภาพใน [docs/references/](docs/references/) ภาพเป็น desktop จึงต้องปรับให้ใช้งานบนมือถือและคีย์บอร์ดได้ ไม่อ้างว่ามี mobile design หรือฟอนต์/สีที่ยืนยันแล้ว

จับคู่ภาพ: Home = Landing page(1).png; Search = Section-7.png; Details = Section-6.png; Reviews = Section-5.png; Write Review = Section-4.png; Profile = Section-3.png; Edit Profile = Section-2.png; Login = Section-1.png; Register = Section(1).png

ปรับ navbar ตาม session จริง แม้ภาพบางหน้าแสดง Login กับ avatar พร้อมกัน ตัวเลข/รีวิว/รูปใน mockup ไม่ใช่หลักฐานว่ามีข้อมูลจริงในระบบ หากใช้ seed/mock ให้บอกชัดเจน

## ขอบเขตและลำดับเริ่มพัฒนา

Google/Facebook Login, แผนที่โต้ตอบ และลืมรหัสผ่านเป็นฟีเจอร์เสริม ทำหลัง MVP ไม่มีระบบจอง/ชำระเงิน/หน้าเจ้าของหอ/Admin ในขอบเขตปัจจุบัน ไม่แต่งเนื้อหาเงื่อนไขหรือความเป็นส่วนตัวแล้วอ้างว่าได้รับอนุมัติ

เมื่อผู้ใช้สั่งให้เริ่มพัฒนา ให้ดำเนินการดังนี้:

1. สำรวจไฟล์/กติกาปัจจุบันและข้อกำหนดอาจารย์ รักษางานเดิม
2. สร้างโครง Vite/React, routing, shared layout/components และ Supabase client
3. ออกแบบ migrations, constraints, RLS, Storage policies และ seed ที่ทำซ้ำได้
4. ทำ Auth → Home/Search/Details → Reviews/Write/Edit/Delete → Favorites → Profile/Edit/avatar
5. ตรวจ user flows, validation, คะแนนจริง, responsive และสิทธิ์ระดับข้อมูลด้วยผู้เยี่ยมชมและสมาชิกอย่างน้อย 2 บัญชี รวมถึงการเรียก API ตรง
6. รัน build/lint/การทดสอบที่เกี่ยวข้องตาม setup จริง สรุปผลที่รันจริงและส่วนที่ยังต้องตั้งค่า

ถ้ายังไม่มี Supabase configuration ให้ทำโครง UI และ migrations ต่อได้ แยก mock ออกจากข้อมูลจริง ห้ามอ้างว่าบันทึกฐานข้อมูลหรือ deploy สำเร็จแล้ว งานเขียนบริบทนี้ยังไม่ใช่คำสั่งเริ่มสร้างแอป
