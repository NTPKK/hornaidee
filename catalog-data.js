// ข้อมูลตัวอย่างส่วนกลาง — ตั๋มดูแลหอพัก/มหาวิทยาลัย; ป่านรับช่วงข้อมูลรีวิว
// ไม่มีบัญชีจริง รหัสผ่าน หรือการเชื่อมฐานข้อมูลในไฟล์นี้
(function (root) {
  'use strict'
  const universities = [
    {
      id: 'kmutt', name: 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี', shortName: 'มจธ. (บางมด)',
      // Published embed query from KMUTT's official contact page; no invented coordinates.
      mapQuery: "King Mongkut's University of Technology Thonburi Bangmod",
      mapSearchQuery: 'หอพักใกล้ มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี บางมด',
      mapSource: 'https://www.kmutt.ac.th/about-kmutt/contact-us/',
    },
    {
      id: 'ku', name: 'มหาวิทยาลัยเกษตรศาสตร์', shortName: 'ม.เกษตรศาสตร์ (บางเขน)',
      latitude: 13.847050, longitude: 100.571942,
      mapQuery: 'Kasetsart University Bangkhen Bangkok',
      mapSearchQuery: 'หอพักใกล้ มหาวิทยาลัยเกษตรศาสตร์ บางเขน กรุงเทพมหานคร',
      mapSource: 'https://www.ku.ac.th/en/campus-information/faculty-bangkhen',
    },
  ]
  const amenityNames = {
    bathroom: 'ห้องน้ำในตัว', fan: 'พัดลม', ac: 'เครื่องปรับอากาศ',
    wifi: 'Wi-Fi', laundry: 'เครื่องซักผ้า', parking: 'ที่จอดรถ',
    gym: 'ฟิตเนส', keycard: 'คีย์การ์ด', cctv: 'กล้องวงจรปิด', common: 'พื้นที่ส่วนกลาง',
  }
  const dorms = [
    {
      id: 'baansuan', name: 'บ้านสวนเรสซิเดนซ์', type: 'dorm', min: 4200, max: 5900,
      distances: { kmutt: 0.5 }, address: 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'laundry', 'parking', 'cctv', 'keycard', 'common'],
      description: 'หอพักใกล้มหาวิทยาลัยในระยะเดินถึง เหมาะกับนักศึกษาที่ต้องการความสะดวกในการเดินทาง มีห้องพักหลายระดับราคาและสิ่งอำนวยความสะดวกพื้นฐาน พร้อมพื้นที่ส่วนกลางสำหรับพักผ่อน',
      reviews: [
        { author: 'ผู้ใช้ตัวอย่าง 1', rating: 5, date: '2026-09-12', text: 'เดินทางไปมหาวิทยาลัยสะดวก ห้องสะอาด มีเครื่องซักผ้าและที่จอดรถ' },
        { author: 'ผู้ใช้ตัวอย่าง 2', rating: 4, date: '2026-09-04', text: 'ทำเลดี ใกล้ร้านอาหาร ช่วงเย็นอาจมีเสียงจากถนนบ้าง แต่โดยรวมพักสบาย' },
        { author: 'ผู้ใช้ตัวอย่าง 3', rating: 5, date: '2026-08-21', text: 'พื้นที่ส่วนกลางสะอาด และมีสิ่งอำนวยความสะดวกที่ใช้ได้ระหว่างเรียน' },
      ],
    },
    {
      id: 'the-corner', name: 'เดอะคอร์เนอร์ เพลส', type: 'condo', min: 6500, max: 8500,
      distances: { kmutt: 1.2 }, address: 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'parking', 'gym', 'keycard', 'cctv'],
      description: 'คอนโดสำหรับคนที่มองหาความเป็นส่วนตัว ห้องเป็นสัดส่วน พร้อมฟิตเนสและพื้นที่ส่วนกลาง อยู่ใกล้ร้านอาหารและเส้นทางเดินทางไปมหาวิทยาลัย',
      reviews: [
        { author: 'ผู้ใช้ตัวอย่าง 4', rating: 5, date: '2026-09-10', text: 'ห้องกว้าง แบ่งพื้นที่ใช้สอยดี และมีฟิตเนสให้ใช้งาน' },
        { author: 'ผู้ใช้ตัวอย่าง 5', rating: 4, date: '2026-08-19', text: 'พื้นที่ส่วนกลางสะอาด เดินทางสะดวก แต่ราคาสูงกว่าหอทั่วไป' },
      ],
    },
    {
      id: 'greenhouse', name: 'กรีนเฮาส์ 24', type: 'dorm', min: 3800, max: 4800,
      distances: { kmutt: 0.8 }, address: 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'fan', 'wifi', 'laundry', 'keycard'],
      description: 'หอพักราคาสบายกระเป๋า ใกล้ร้านอาหารและร้านสะดวกซื้อ มีตัวเลือกห้องพัดลม เหมาะกับผู้ที่อยากประหยัดค่าใช้จ่ายระหว่างเรียน',
      reviews: [
        { author: 'ผู้ใช้ตัวอย่าง 6', rating: 4, date: '2026-09-01', text: 'ค่าเช่าเหมาะสม มีร้านอาหารใกล้หอและมีเครื่องซักผ้า' },
        { author: 'ผู้ใช้ตัวอย่าง 7', rating: 4, date: '2026-08-15', text: 'ห้องพัดลมประหยัดดี บรรยากาศเรียบง่ายและเดินทางไม่ไกล' },
        { author: 'ผู้ใช้ตัวอย่าง 8', rating: 5, date: '2026-08-09', text: 'ช่วยประหยัดค่าใช้จ่ายระหว่างเรียนได้ดี มีร้านสะดวกซื้อใกล้ ๆ' },
      ],
    },
    {
      id: 'baan-rianroo', name: 'บ้านเรียนรู้', type: 'dorm', min: 4500, max: 6200,
      distances: { ku: 0.7 }, address: 'ย่านบางเขน กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'laundry', 'keycard'],
      description: 'หอพักตัวอย่างใกล้มหาวิทยาลัยเกษตรศาสตร์ เดินทางสะดวก มีอินเทอร์เน็ตและเครื่องซักผ้า เหมาะกับชีวิตนักศึกษา',
      reviews: [{ author: 'ผู้ใช้ตัวอย่าง 9', rating: 4, date: '2026-09-03', text: 'เดินทางไปเรียนสะดวก มีร้านอาหารอยู่ใกล้หอ' }],
    },
    {
      id: 'campus-place', name: 'แคมปัส เพลส', type: 'condo', min: 7000, max: 9500,
      distances: { ku: 1.5 }, address: 'ย่านบางเขน กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'parking', 'gym', 'cctv', 'keycard', 'common'],
      description: 'คอนโดตัวอย่างสำหรับผู้ที่อยากได้พื้นที่ใช้สอยและสิ่งอำนวยความสะดวกเพิ่มเติม มีที่จอดรถ ฟิตเนส และพื้นที่ส่วนกลาง',
      reviews: [],
    },
  ]

  Object.assign(root.Hornaidee ||= {}, { dorms, universities, amenityNames })
})(globalThis)
