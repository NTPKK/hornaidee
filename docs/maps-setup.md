# แผนที่พร้อมกล่องราคาและคะแนน

สถานะ 15 พ.ย.: เตรียมโค้ดแล้ว แต่ไม่มี Google Maps JavaScript API key และยังไม่มีพิกัดจริงของหอในข้อมูลตัวอย่าง จึงยังไม่เปิดหมุดราคา/คะแนนจริง ค่าเริ่มต้นยังใช้ iframe เดิม

## จุดตั้งค่า

ใน `catalog-config.js`:

```js
googleMapsApiKey: '',
googleMapsMapId: 'DEMO_MAP_ID',
```

ใส่ browser API key ของทีมเมื่อพร้อม เปิด Maps JavaScript API ใน Google Cloud และทำตามข้อกำหนด billing ของบริการ ตั้ง Application restrictions เป็น Websites/HTTP referrers สำหรับเว็บพัฒนาที่ใช้จริงและโดเมนเผยแพร่ ตั้ง API restrictions เฉพาะ Maps JavaScript API ไม่ใช้ unrestricted key หรือ backend secret ขณะพัฒนาใช้ DEMO_MAP_ID ได้ ก่อนเผยแพร่ให้ใช้ map ID ของโปรเจกต์ทีม

อ้างอิง [API key setup](https://developers.google.com/maps/documentation/javascript/get-api-key), [Advanced markers](https://developers.google.com/maps/documentation/javascript/advanced-markers/add-marker), [custom HTML markers](https://developers.google.com/maps/documentation/javascript/examples/advanced-markers-html)

## ข้อมูลหอใน JavaScript

เพิ่ม `latitude` และ `longitude` เป็นตัวเลขในหอที่ตรวจสอบพิกัดจริงแล้วใน `catalog-data.js` เช่นโครงสร้างต่อไปนี้ (ไม่ใช่ข้อมูลที่ให้นำไปปักจริง):

```js
// { ...ข้อมูลหอเดิม, latitude: พิกัดจริง, longitude: พิกัดจริง }
```

ต้องมี `distances[universityId]` เพื่อระบุว่าหอนั้นเกี่ยวข้องกับมหาวิทยาลัยใด ราคาใช้ `min` คะแนนใช้ reviews ของหอนั้นครบทุกชุด ถ้า `reviewsAvailable === false` จะแสดงว่ายังไม่เชื่อมรีวิว ไม่ใช้คะแนน mock แทน เมื่อเป็น mock หรือ isSample=true กล่องมีป้ายข้อมูลตัวอย่าง ไม่มีการนำรีวิว Google มาอ้างเป็นคะแนนในระบบเรา

`catalog-map-markers.js` ใช้ AdvancedMarkerElement ผูกกล่อง HTML กับพิกัดจริง คลิกเปิด dorm.html พร้อม id/university ถ้าไม่มี key, พิกัดไม่พร้อม หรือโหลด SDK ล้มเหลว ยังใช้ iframe เดิม ไม่สร้างหมุดที่เดาขึ้น แผนที่ Google อาจยังต้องตรวจ auth/billing ในเบราว์เซอร์จริงหลังใส่ key

ถ้าจะย้ายข้อมูลไป Supabase ต้องเพิ่ม migration พิกัดพร้อม constraints และปรับ catalog-api.js ให้อ่านคอลัมน์ใหม่ก่อน โค้ด reader ปัจจุบันยังไม่ได้อ่านพิกัดหอจากฐานข้อมูล

ทดสอบ Node รวม 87 ข้อผ่าน เป็น SDK/DOM จำลอง ยังไม่ทดสอบ Google SDK ด้วย key จริง ไม่ได้เปิดบริการหรือสร้าง billing account อัตโนมัติ
