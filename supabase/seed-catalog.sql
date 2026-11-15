-- SAMPLE DATA ONLY: generated from catalog-data.js; not verified real listings.
-- Run once in development after the catalog migration. No users/reviews or fake image paths.
begin;

insert into public.universities (id, name, short_name) values
('kmutt', 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี', 'มจธ. (บางมด)'),
('ku', 'มหาวิทยาลัยเกษตรศาสตร์', 'ม.เกษตรศาสตร์ (บางเขน)');
insert into public.amenities (id, label) values
('bathroom', 'ห้องน้ำในตัว'),
('fan', 'พัดลม'),
('ac', 'เครื่องปรับอากาศ'),
('wifi', 'Wi-Fi'),
('laundry', 'เครื่องซักผ้า'),
('parking', 'ที่จอดรถ'),
('gym', 'ฟิตเนส'),
('keycard', 'คีย์การ์ด'),
('cctv', 'กล้องวงจรปิด'),
('common', 'พื้นที่ส่วนกลาง');
insert into public.dorms (id, name, type, description, address, price_min, price_max, primary_university_id, is_sample) values
('baansuan', 'บ้านสวนเรสซิเดนซ์', 'dorm', 'หอพักใกล้มหาวิทยาลัยในระยะเดินถึง เหมาะกับนักศึกษาที่ต้องการความสะดวกในการเดินทาง มีห้องพักหลายระดับราคาและสิ่งอำนวยความสะดวกพื้นฐาน พร้อมพื้นที่ส่วนกลางสำหรับพักผ่อน', 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง', '4200', '5900', 'kmutt', 'true'),
('the-corner', 'เดอะคอร์เนอร์ เพลส', 'condo', 'คอนโดสำหรับคนที่มองหาความเป็นส่วนตัว ห้องเป็นสัดส่วน พร้อมฟิตเนสและพื้นที่ส่วนกลาง อยู่ใกล้ร้านอาหารและเส้นทางเดินทางไปมหาวิทยาลัย', 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง', '6500', '8500', 'kmutt', 'true'),
('greenhouse', 'กรีนเฮาส์ 24', 'dorm', 'หอพักราคาสบายกระเป๋า ใกล้ร้านอาหารและร้านสะดวกซื้อ มีตัวเลือกห้องพัดลม เหมาะกับผู้ที่อยากประหยัดค่าใช้จ่ายระหว่างเรียน', 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง', '3800', '4800', 'kmutt', 'true'),
('baan-rianroo', 'บ้านเรียนรู้', 'dorm', 'หอพักตัวอย่างใกล้มหาวิทยาลัยเกษตรศาสตร์ เดินทางสะดวก มีอินเทอร์เน็ตและเครื่องซักผ้า เหมาะกับชีวิตนักศึกษา', 'ย่านบางเขน กรุงเทพมหานคร · ที่ตั้งตัวอย่าง', '4500', '6200', 'ku', 'true'),
('campus-place', 'แคมปัส เพลส', 'condo', 'คอนโดตัวอย่างสำหรับผู้ที่อยากได้พื้นที่ใช้สอยและสิ่งอำนวยความสะดวกเพิ่มเติม มีที่จอดรถ ฟิตเนส และพื้นที่ส่วนกลาง', 'ย่านบางเขน กรุงเทพมหานคร · ที่ตั้งตัวอย่าง', '7000', '9500', 'ku', 'true');
insert into public.dorm_universities (dorm_id, university_id, distance_km) values
('baansuan', 'kmutt', '0.5'),
('the-corner', 'kmutt', '1.2'),
('greenhouse', 'kmutt', '0.8'),
('baan-rianroo', 'ku', '0.7'),
('campus-place', 'ku', '1.5');
insert into public.dorm_amenities (dorm_id, amenity_id) values
('baansuan', 'bathroom'),
('baansuan', 'ac'),
('baansuan', 'wifi'),
('baansuan', 'laundry'),
('baansuan', 'parking'),
('baansuan', 'cctv'),
('baansuan', 'keycard'),
('baansuan', 'common'),
('the-corner', 'bathroom'),
('the-corner', 'ac'),
('the-corner', 'wifi'),
('the-corner', 'parking'),
('the-corner', 'gym'),
('the-corner', 'keycard'),
('the-corner', 'cctv'),
('greenhouse', 'bathroom'),
('greenhouse', 'fan'),
('greenhouse', 'wifi'),
('greenhouse', 'laundry'),
('greenhouse', 'keycard'),
('baan-rianroo', 'bathroom'),
('baan-rianroo', 'ac'),
('baan-rianroo', 'wifi'),
('baan-rianroo', 'laundry'),
('baan-rianroo', 'keycard'),
('campus-place', 'bathroom'),
('campus-place', 'ac'),
('campus-place', 'wifi'),
('campus-place', 'parking'),
('campus-place', 'gym'),
('campus-place', 'cctv'),
('campus-place', 'keycard'),
('campus-place', 'common');

commit;
