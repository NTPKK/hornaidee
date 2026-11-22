# ดัชนีภาพ UI และข้อสังเกตจาก Figma

ภาพอ้างอิงเดิมครบ 9 ภาพจากไฟล์แนบถูกเก็บไว้ใน references ด้วยชื่อเดิม เป็น raster exports ไม่ใช่ชุด components/design tokens ที่ sync กับ Figma

อัปเดตบริบท 11 พ.ย. 2026: ผู้ใช้ส่ง [Figma](https://www.figma.com/design/IprQULbTqWwocH4MfGkue1/Untitled?node-id=100-75) และเลือกแนวสีฟ้า–เหลือง Blue & Sunshine โดยขอทำแบบใหม่แยกจากของเก่า ภาพใน references ยังเป็นชุดเดิม โค้ดที่รวมรอบ 5a36d51 ยังไม่ได้เปลี่ยนตามธีมนี้ หากจะทำ UI ตามแบบล่าสุด ต้องตรวจ frame ปลายทางจริงก่อน ไม่ถือว่าภาพเก่าหรือ URL นี้ยืนยันสถานะปัจจุบันของทุก frame

| หน้า | ภาพต้นฉบับ | สิ่งที่เห็น |
|---|---|---|
| Home | [Landing page(1).png](references/Landing%20page%281%29.png) | Hero/ฟอร์ม 2 ช่อง, ภาพแผนผังมหาวิทยาลัย, สถิติ, หอแนะนำ 3 cards, 3 ขั้นตอน |
| Search | [Section-7.png](references/Section-7.png) | Sidebar ราคา/ประเภท/ระยะทาง/amenities, ปุ่มใช้ตัวกรอง, รายการแบบแนวนอน |
| Dorm Details | [Section-6.png](references/Section-6.png) | Gallery 1+4, เกี่ยวกับหอ, amenities, ราคา/คะแนน, รีวิวบางส่วน, map placeholder |
| Reviews | [Section-5.png](references/Section-5.png) | ค่าเฉลี่ย/กราฟดาว, sort, รีวิวมีหัวข้อ, การ์ดหอด้านข้าง |
| Write Review | [Section-4.png](references/Section-4.png) | ดาวจำเป็น, หัวข้อไม่ติดจำเป็น, รายละเอียดจำเป็น, checkbox ยืนยัน, คำแนะนำ |
| Login | [Section-1.png](references/Section-1.png) | Auth layout 2 ฝั่ง, email/password, social login, forgot password |
| Register | [Section(1).png](references/Section%281%29.png) | username/email/password/confirm, มหาวิทยาลัย, สถานะ 2 แบบ, ข้อความยอมรับเงื่อนไข |
| Profile | [Section-3.png](references/Section-3.png) | Cover/avatar, @username, สถิติ, tabs, รีวิวและ favorites, มหาวิทยาลัย |
| Edit Profile | [Section-2.png](references/Section-2.png) | Sidebar, avatar upload, display name/username/email/university/status |

## หลักภาพรวม

- Logo ตัว “ห” และชื่อ “หอไหนดี”; สีหลักเป็นน้ำเงินเทา พื้นขาว/เทาอ่อน ตัวหนังสือเข้ม เส้นขอบบาง มุมโค้ง
- Navbar มี Home/Search/Reviews และบริบทมหาวิทยาลัย; footer มีข้อความเกี่ยวกับ/ติดต่อ/ความเป็นส่วนตัว แต่ยังไม่มีเนื้อหาจริงหรือหน้าพวกนี้ใน 9 หน้า
- การ์ดหอมีภาพ ประเภท ราคาเริ่มต้นและช่วงราคา ระยะทาง คะแนน จำนวนรีวิว และ CTA ดูรายละเอียด
- รูปหอ แผนที่ และบางตัวเลขเป็นข้อมูลใน mockup ใช้ placeholder อย่างเปิดเผยได้ ไม่เปลี่ยนเป็นคำอ้างข้อมูลจริง
- ภาพเป็น desktop ทั้งหมด การจัดวางมือถือ สีที่แน่นอน ฟอนต์ และ spacing tokens ต้องเลือก/ตรวจเพิ่มเมื่อพัฒนา

## จุดที่ต้องใช้ข้อกำหนดแทนการคัดลอกภาพตรง ๆ

1. Navbar ในบางภาพมี Login และ avatar พร้อมกัน ให้แสดงตาม session จริง
2. มหาวิทยาลัยในภาพมีค่าถูกเลือก แต่ข้อกำหนดระบุ optional ต้องมีไม่ระบุ/ทุกมหาวิทยาลัย
3. Social Login, ลืมรหัสผ่าน และแผนที่เป็น optional ตามบทสนทนา ไม่เพิ่ม scope เพียงเพราะเห็นปุ่ม
4. หัวข้อรีวิวมีในภาพแต่ไม่ติดจำเป็น กำหนด optional ในค่าเริ่มต้น ส่วน checkbox ยืนยันให้ใช้เป็นข้อเสนอเริ่มต้นที่บังคับเผยแพร่ ไม่อ้างว่าเป็นการพิสูจน์การเข้าพัก
5. Email ใน Edit Profile ไม่ได้ระบุ flow เปลี่ยนบัญชี จึงเสนอ read-only ใน MVP
6. “โปรไฟล์สาธารณะ” ใน sidebar ไม่ได้ยืนยันหน้าที่สิบ ใช้ Profile ของตนเองและข้อมูลผู้เขียนขั้นต่ำบนรีวิวก่อน
7. ไม่มีหน้ารวมรีวิวทุกหอและหน้าเงื่อนไข/ความเป็นส่วนตัวที่ยืนยันแล้ว อย่าสร้างข้อความกฎหมายหรือหน้าเพิ่มโดยอ้างว่ามาจาก Figma
8. มีที่จอดรถ/กล้องวงจรปิด/พื้นที่ส่วนกลางใน Details เพิ่มเติมจาก filter list ให้จัดข้อมูล amenities กลาง ไม่ใช้รายชื่อแยกขัดกัน

คำตัดสินและรายละเอียดพฤติกรรมอยู่ใน [requirements.md](requirements.md) หากมีไฟล์ Figma จริงภายหลังให้ตรวจเทียบก่อนเปลี่ยนค่าที่อ้างอิงภาพ
