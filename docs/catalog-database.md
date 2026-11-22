# ฐานข้อมูลส่วนตั๋ม

## สถานะล่าสุด 18 พ.ย. 2026: รวม Accommodation แล้ว

ผู้ใช้สั่งรวม `housing_places` เข้า `dorms` และย้ายจริงเรียบร้อย ปัจจุบันแอปใช้ `public.dorms` **109รายการ**: `catalog_status=rental_listing`62 และ `catalog_status=mapped`47 ตารางเชื่อมมหาวิทยาลัย109คู่ รายการmappedที่ไม่ทราบtype/address/ราคาเก็บnull พร้อมเก็บแหล่งข้อมูล พิกัด ระยะ และทุกฟิลด์เดิมในmetadata ไม่ยืนยันการให้เช่าหรือห้องว่างจากข้อมูลแผนที่

`Accommodation`/`accom` ในERตรงกับ `dorms` ตารางเดียว ตารางเดิมย้ายเป็น `catalog_archive.housing_places_20261118` นอกpublic ไม่เปิดผ่านAPIและappอ่านไม่ได้ มี9ตารางแอปหลักในpublicตามER ไม่สร้างhousing_placesกลับ

โค้ดcatalogอ่านจากdormsตารางเดียวและรักษาIDลิงก์เก่า `place-osm-…`; default readerสำหรับหน้าสมาชิก/รีวิวคืนเฉพาะrental_listing ส่วนHome/Searchใช้includePlacesเพื่อรวมmapped มีrestrictive RLSป้องกันreview/favoriteของmappedเพิ่มเติมจากowner policyเดิม โดยไม่ให้frontendเขียนcatalog รายละเอียด migration/backup/ผลตรวจอยู่ [data/catalog-merge/README.md](../data/catalog-merge/README.md)

ข้อความการออกแบบ/ตัวเลขเก่าด้านล่างเป็นประวัติ ให้ยึดสถานะล่าสุดนี้ก่อน ไม่รันbootstrap/seed/migrationเก่าทับฐานข้อมูลจริงโดยอัตโนมัติ

รายชื่อฟังก์ชันทั้งทีมและการเทียบชื่อเดิม/ใหม่อัปเดตใน [team-functions.md](team-functions.md) จุดเชื่อม 6 ฟังก์ชันด้านล่างตรงกับโค้ดผู้เรียกของตั๋มแล้ว แต่ยังรอ implementation และข้อตกลงจากเพื่อน

สถานะ: เตรียม SQL ในเครื่องแล้ว **ยังไม่ได้รันใน Supabase หรือเชื่อมเว็บจริง** หน้าเว็บยังใช้ `catalog-data.js` ตามเดิม ไม่ต้องติดตั้ง dependencies เพิ่ม

## วิธีเริ่มร่วมกับฟลุ๊ค

1. ให้ฟลุ๊คสร้าง Supabase โปรเจกต์พัฒนาของทีมและเชิญเข้าร่วม ใช้โปรเจกต์เดียวกัน ตรวจว่ามีตารางหรือ bucket ชื่อซ้ำหรือไม่ก่อนรัน SQL หากมีแล้วให้เปรียบเทียบ schema ห้ามลบของเดิมเพื่อรันไฟล์นี้
2. เปิด SQL Editor รัน `supabase/migrations/202611110001_catalog.sql` ทั้งไฟล์ครั้งเดียว ไฟล์มี transaction และจะหยุดหากชื่อชนกับของเดิม
3. เฉพาะโปรเจกต์พัฒนาที่ต้องการข้อมูลทดลอง รัน `supabase/seed-catalog.sql` ทั้งไฟล์ครั้งเดียว ข้อมูลมาจาก mock เดิม 5 หอ 2 มหาวิทยาลัย และ 10 สิ่งอำนวยความสะดวก ทุกหอระบุ `is_sample = true` ไม่ใช่ข้อมูลหอที่ตรวจสอบแล้ว ไม่มีการสร้างผู้ใช้หรือรีวิว
4. รัน `supabase/tests/catalog.sql` หลัง seed เพื่อตรวจ constraints และสิทธิ์เบื้องต้น การทดสอบ rollback ข้อมูลทั้งหมดที่สร้างระหว่างตรวจ
5. เมื่อตารางพร้อม ให้ฟลุ๊คส่ง project URL และ publishable key สำหรับเชื่อมหน้าเว็บ ห้ามส่ง service-role/secret key เข้า frontend จากนั้นจึงทำตัวอ่านข้อมูลและสถานะ loading/error แทน mock เป็นขั้นต่อไป

ยังไม่มีข้อมูลจริง พิกัด หรือไฟล์รูปที่ยืนยันสิทธิ์ใช้ ต้องรวบรวมและตรวจสอบก่อนนำเข้า การรัน seed ซ้ำจะติด primary key โดยตั้งใจ ไม่เขียนทับข้อมูลเดิม

## ตารางและจุดเชื่อม

| ตาราง | หน้าที่ |
|---|---|
| `universities` | มหาวิทยาลัย: `id`, `name`, `short_name` |
| `dorms` | หอ: `id`, `name`, `type`, `description`, `address`, `price_min`, `price_max`, `primary_university_id`, `is_sample`, `created_at` |
| `dorm_universities` | คู่หอ–มหาวิทยาลัยและ `distance_km` |
| `amenities` | รหัสสิ่งอำนวยความสะดวกและ `label` |
| `dorm_amenities` | คู่หอ–สิ่งอำนวยความสะดวก |
| `dorm_images` | `storage_path`, `alt_text`, `sort_order` ของรูปแต่ละหอ |

ใช้ ID แบบ text ตามเว็บเดิม เช่น `baansuan`, `kmutt`, `wifi` ป่านควรอ้าง `reviews.dorm_id` และ `favorites.dorm_id` เป็น text FK ไป `public.dorms(id)` ส่วน user ID ให้ตกลงกับฟลุ๊คตาม Supabase Auth ไม่สร้าง users/reviews/favorites ในงานชุดนี้

แต่ละหอต้องมีมหาวิทยาลัยอย่างน้อยหนึ่งแห่ง ฐานข้อมูลบังคับด้วย `primary_university_id` และ composite foreign key แบบ deferred ไปยัง `dorm_universities` จึงต้องเพิ่มหอและความสัมพันธ์ **ใน transaction เดียวกัน** เช่น seed ที่ให้ไว้ ถ้าจะเปลี่ยนมหาวิทยาลัยหลัก ให้เพิ่มคู่ใหม่แล้วแก้ `primary_university_id` ก่อนลบคู่เดิมใน transaction เดียวกัน ไม่จำกัดว่าหอมีได้เพียงมหาวิทยาลัยเดียว

ราคาเป็นบาทเต็มต่อเดือน ระยะทางเป็นกิโลเมตรอ้างอิงที่นำเข้า ไม่ใช่ระยะเส้นทางที่คำนวณจริง FK ป้องกันรหัสที่ไม่มีอยู่ ราคาไม่ติดลบและสูงสุดต้องไม่น้อยกว่าต่ำสุด คู่ความสัมพันธ์ซ้ำไม่ได้ การลบหอลบข้อมูลเชื่อมและ metadata รูปตามไปด้วย แต่ไม่ลบไฟล์ Storage อัตโนมัติ ต้องให้ผู้ดูแลจัดการไฟล์ด้วย

ชื่อฟิลด์ที่ต้องแปลงเมื่อเชื่อมกับเว็บเดิม: `price_min → min`, `price_max → max`, `short_name → shortName`; รวม `dorm_universities` เป็น `distances` และ `dorm_amenities` เป็นรายการรหัส amenities ห้ามนำรีวิว mock มาประกอบข้อมูลจริง คะแนนจริงต้องรอ API ของป่าน

## สิทธิ์และรูปหอ

ทุกตารางเปิด RLS และให้ `anon`/`authenticated` อ่านเท่านั้น ไม่มีสิทธิ์เพิ่ม/แก้/ลบผ่านหน้าเว็บ การจัดการข้อมูลหอเป็นหน้าที่ผู้ดูแลผ่าน Dashboard หรือช่องทางที่เชื่อถือได้ ตรวจ policies เดิมด้วยหากนำไปใช้ในโปรเจกต์ที่มีงานอยู่แล้ว

bucket `dorm-images` เป็น private จำกัด JPEG/PNG/WebP ขนาดไม่เกิน 5 MB อ่านได้เฉพาะ path ที่มีใน `dorm_images` สมาชิกทั่วไปอัปโหลด/เปลี่ยน/ลบไม่ได้ ผู้ดูแลอัปโหลดไฟล์ก่อนแล้วเพิ่ม metadata เช่น path `baansuan/front.webp` พร้อมคำบรรยายจริง เมื่อเชื่อมเว็บให้ขอ signed URL หรือใช้ authenticated download ตาม API ของทีม ไม่ใช้ public URL ของ private bucket ไม่มีการ seed path รูปที่ยังไม่มีไฟล์จริง

อ้างอิง: [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

## แผนตั๋มที่ยืนยันล่าสุด

- 7 ธ.ค.: หน้าแรก/ค้นหา/รายละเอียดครบ ใช้ข้อมูลตัวอย่างและค้นหา/กรองได้
- 11 ธ.ค.: เตรียมข้อมูลหอ มหาวิทยาลัย ราคา รูป และสิ่งอำนวยความสะดวก พร้อมเชื่อมอ่านข้อมูลจริง
- 14 ธ.ค.: ค้นหา/กรอง/เรียง/รายละเอียดจากข้อมูลจริง และเชื่อมปุ่มรีวิว/บันทึกกับงานเพื่อน
- 17 ธ.ค.: แก้บั๊กและลิงก์ระหว่างหน้า

SQL ชุดนี้เป็นการเตรียมฐานข้อมูล ยังไม่ถือว่างานเชื่อมข้อมูลจริงวันที่ 11 เสร็จ

## โค้ดรองรับงานวันที่ 14 ธ.ค.

ตั้ง `catalog-config.js` เป็น `mode: 'supabase'` ใส่ `url` ของโปรเจกต์และ `publishableKey` ที่ขึ้นต้น `sb_publishable_` เท่านั้น ตัวอ่านใช้ REST/fetch ตาม [Supabase Data API](https://supabase.com/docs/guides/api/quickstart) ไม่เพิ่ม SDK หรือ dependencies ไม่ส่ง publishable key เป็น Bearer token และไม่ต้องใช้ session เพื่ออ่าน catalog สาธารณะ โหมด mock เป็นค่าเริ่มต้นที่เลือกไว้ชัดเจน หากตั้งโหมดจริงแล้วโหลดล้มเหลวจะขึ้น error/ลองใหม่ ไม่สลับไป mock

ตัวอ่านโหลดทุกหน้าของทั้ง 6 ตารางก่อนคำนวณจำนวน ค้นหา/กรอง/เรียงด้วยกติกาเดิมบนชุดที่โหลดครบ รูป private bucket ขอ signed URL อายุ 1 ชั่วโมงและแสดง fallback เมื่ออ่านรูปไม่ได้ กรณีเปิดหน้าค้างจน URL หมดอายุให้ reload หน้า นี่เป็นแนวทางสำหรับข้อมูลขนาดเล็กของโปรเจกต์ หากข้อมูลโตควรย้าย filter/pagination/summary ไป query ฝั่งฐานข้อมูลร่วมกัน

### Adapter ให้ป่านและฟลุ๊คต่อ

โหลดไฟล์ adapter หลัง `catalog-actions.js` และก่อน `catalog.js` ลงทะเบียนเฉพาะฟังก์ชันที่ทำงานจริงบน `globalThis.Hornaidee.integrations`:

| ฟังก์ชัน | พารามิเตอร์ / ผลลัพธ์ |
|---|---|
| `checkLogin()` | Promise<boolean> ตรวจ session จริง; ฟลุ๊คดูแล |
| `loadReviews(dormIds)` | Promise<object> map แต่ละ dorm ID ไป array รีวิว **ครบทุกหน้า** แต่ละรายการ `{author, rating, date: 'YYYY-MM-DD', text}`; หอไม่มีรีวิวส่ง `[]` ป่านดูแลข้อมูลผู้เขียนสาธารณะที่ไม่รั่ว email |
| `openReviews({dormId, returnTo})` | เปิดหน้ารีวิวจริงของป่าน; dormId อาจเป็น null เมื่อมาจาก navbar |
| `writeReview({dormId, returnTo})` | เปิดฟอร์มของหอที่เลือก หลังตรวจ login; ป่านกำหนด URL ของหน้าจริง |
| `getFavorite(dormId)` | Promise<boolean> อ่านสถานะบันทึกของบัญชีปัจจุบันจากฐานข้อมูล |
| `setFavorite(dormId, desiredState)` | Promise<boolean> บันทึก/ยกเลิกตามสถานะที่ต้องการ ส่งสถานะที่ยืนยันแล้วกลับ หรือ throw เมื่อผิดพลาด |

เมื่อไม่มี adapter หรือโหลดรีวิวล้มเหลว คะแนนแสดงว่ายังไม่เชื่อมข้อมูลรีวิว แทนการแสดงว่าไม่มีรีวิวจริง ไม่เก็บ favorite จำลองใน browser ปุ่มเปลี่ยนสถานะหลัง backend ยืนยันเท่านั้น และอ่านสถานะอีกครั้งก่อนเปลี่ยนเพื่อรองรับ reload/การเปลี่ยนสถานะจากหน้าอื่น การเรียงคะแนนใช้งานได้เมื่อ adapter ส่งรีวิวครบแล้ว; หากยังไม่มีคะแนนจะเรียงคงที่ตาม ID

`returnTo` มาจาก pathname/query ของหน้าปัจจุบัน ฟลุ๊คต้องตรวจปลายทางภายในอีกครั้งก่อน redirect หลัง login เมื่อเพิ่ม/แก้/ลบรีวิวแล้วกลับรายละเอียดให้โหลดหน้าใหม่เพื่ออ่านคะแนนล่าสุด Adapter ต้อง throw เมื่อ API พลาด และตรวจสิทธิ์เจ้าของด้วย RLS จริง สัญญานี้ยังรอทีมปรับให้ตรงกับ implementation ของเพื่อน ไม่ได้สร้างระบบรีวิวหรือสมาชิกให้แทน

### ผลตรวจรอบนี้

Node ทดสอบการอ่าน API จำลองหลายหน้า การแปลงข้อมูลและ signed URL การปฏิเสธ secret key การไม่ fallback เป็น mock และการส่ง action/จัดการ favorite ที่ล้มเหลว ร่วมกับชุดทดสอบค้นหาและสมาชิกเดิม ส่วน SQL และ RLS/Storage บน Supabase จริงยังไม่ได้รัน เบราว์เซอร์เครื่องมือเข้า localhost ไม่ถึง จึงยังไม่ยืนยันหน้าตาหรือ flow ในเบราว์เซอร์จริง
