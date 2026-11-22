# รวม Accommodation — 18 พ.ย. 2026

ผู้ใช้สั่งรวม `housing_places` กับ `dorms` แล้ว ข้อมูลแอปปัจจุบันใช้ `public.dorms` ตารางเดียว ตรงกับ Accommodation ใน ER เดิม

- `catalog_status=rental_listing`: 62 รายการที่มีแหล่งประกาศ/เอกสารอ้างอิง ไม่ได้หมายความว่ายืนยันราคาปัจจุบันหรือห้องว่างแล้ว
- `catalog_status=mapped`: 47 สถานที่จาก OpenStreetMap ที่ยังไม่ยืนยันการให้เช่า ราคาและtypeที่ไม่ทราบเป็นnull ไม่แทนด้วย0หรือเดาชนิดที่พัก
- รวม109รายการ เชื่อมมหาวิทยาลัยผ่าน `dorm_universities`109คู่ สิ่งอำนวยความสะดวก526คู่ไม่เปลี่ยน
- รักษาIDที่หน้าเว็บใช้เดิม `place-osm-node/way/relation-…` ลิงก์เก่ายังเปิดรายละเอียดได้; เก็บIDตารางเดิมใน `source_metadata.legacy_housing_place_id`
- เก็บทุกฟิลด์ของแถวเดิมใน `source_metadata.housing_place_original` รวมobserved_atและmetadataทั้งหมด พร้อมmetadataที่ตัวอ่านแผนที่เดิมใช้

`public.housing_places` ถูกย้ายเป็น `catalog_archive.housing_places_20261118` ซึ่งไม่เปิดผ่านPostgREST และanon/authenticatedไม่มีสิทธิ์ใช้schema/อ่านตารางสำรอง ไม่มีDROP/CASCADE ตารางเก่า และไม่ได้ลบข้อมูล62รายการเดิม

ตรวจชื่อและsourceURLตรงกันไม่พบรายการซ้ำข้ามสองตาราง พบ4อาคารใกล้Grand Nivadeeแต่ชื่อคนละชื่อ จึงเก็บแยกและไม่เดาว่าเป็นที่เดียวกัน

Migration: `supabase/migrations/202611180003_merge_housing_places.sql` ผ่านdry run +constraints +role permission checks +rollback แล้วจึงบันทึกจริง ผลRESTตรวจซ้ำอยู่ `verification.json` ตรวจว่าราคา รูป และmetadataของ62รายการเดิมไม่เปลี่ยน และข้อมูล47แถวเดิมตรงกับสำเนาทุกฟิลด์

RLSอ่านcatalogยังเปิดตามเดิม ไม่ให้frontendเขียนcatalog เพิ่มrestrictive policiesป้องกันinsert/updateรีวิวและinsertfavoritesของรายการmapped โดยคงowner policiesเดิม ทดสอบการเขียนที่ต้องถูกปฏิเสธในdry runโดยไม่สร้างสมาชิก/รีวิว/รายการโปรดจริง `supabase/tests/catalog-consolidation.sql`

สำรองก่อนแก้: `outputs/housing-merge/before/*.json`, `schema-before.json`; ขั้นตอนย้อนคืน `outputs/restore-housing-merge.sql` ต้องตรวจว่าสภาพข้อมูลยังเหมาะกับการย้อนก่อนรัน ไฟล์outputsถูกignore ไม่ถือเป็นแหล่งนำเข้าอัตโนมัติ

ตัวอ่าน `catalog-api.js` อ่านdormsตารางเดียว `load({includePlaces:true})` ให้109รายการสำหรับcatalog และ `load()` ให้เฉพาะ62rental recordsสำหรับหน้าสมาชิก/รีวิวตามพฤติกรรมเดิม `loadPlaces()` ที่เก็บไว้รองรับโค้ดเก่าก็อ่านจากdorms ไม่มีการเรียกendpoint housing_placesแล้ว

ชุดนำเข้าจากแผนที่ใช้ `scripts/mapped-accommodation.cjs` และ `scripts/build-housing-places.cjs` เขียนdorms+ความสัมพันธ์ ไม่สร้างhousing_placesกลับ การเก็บ/นำเข้าข้อมูลยังทำเมื่อผู้ใช้สั่งเท่านั้น ไม่มีautomation

`supabase-schema.sql` เป็นsnapshotปัจจุบันสำหรับbootstrap ส่วนmigrationเก่าคงเป็นประวัติ ห้ามรันlegacy schema/seedทับฐานข้อมูลจริงโดยอัตโนมัติ ไม่มีcommit/pushในรอบนี้
