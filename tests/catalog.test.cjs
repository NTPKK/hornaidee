// รันด้วย node --test tests/catalog.test.cjs โดยไม่ต้องติดตั้งแพ็กเกจ
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const sandbox = { URLSearchParams }
vm.createContext(sandbox)
for (const file of ['catalog-data.js', 'catalog.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox)
}
const app = sandbox.Hornaidee
const filters = (query = '') => app.readFilters(new URLSearchParams(query))
const ids = (items) => Array.from(items, (dorm) => dorm.id)

test('ค้นหาโดยไม่เลือกมหาวิทยาลัยได้ และ trim คำค้น', () => {
  assert.equal(app.filterDorms(app.dorms, filters()).length, 5)
  assert.deepEqual(ids(app.filterDorms(app.dorms, filters('q= บ้านสวน '))), ['baansuan'])
})

test('การเลือกมหาวิทยาลัยใช้ระยะทางของมหาวิทยาลัยนั้น', () => {
  assert.deepEqual(ids(app.filterDorms(app.dorms, filters('university=kmutt&sort=distance'))), ['baansuan', 'greenhouse', 'the-corner'])
  assert.deepEqual(ids(app.filterDorms(app.dorms, filters('university=ku&distance=1'))), ['baan-rianroo'])
})

test('ข้ามกลุ่มตัวกรองเป็น AND ประเภทเป็น OR และ amenities ต้องครบ', () => {
  const selected = filters('university=kmutt&max=5000&distance=1&type=dorm&type=condo&amenity=wifi&amenity=ac')
  assert.deepEqual(ids(app.filterDorms(app.dorms, selected)), ['baansuan'])
  assert.equal(app.filterDorms(app.dorms, filters('amenity=fan&amenity=gym')).length, 0)
})

test('ช่วงราคาทับซ้อนงบและรวมค่าที่ตรงขอบเขต', () => {
  assert.deepEqual(ids(app.filterDorms(app.dorms, filters('university=kmutt&min=5900&max=5900'))), ['baansuan'])
  assert.equal(app.validateFilters(filters('min=0&max=0')), '')
})

test('ราคาที่ติดลบ ไม่ใช่ตัวเลข ไม่ finite หรือ min มากกว่า max ต้องถูกปฏิเสธ', () => {
  for (const query of ['min=-1', 'max=abc', 'max=Infinity', 'min=9000&max=1000']) {
    const values = filters(query)
    assert.ok(app.validateFilters(values), query)
    assert.equal(app.filterDorms(app.dorms, values).length, 0, query)
  }
})

test('เรียงราคาต่ำ/สูงและคะแนนได้ โดยไม่เปลี่ยนลำดับข้อมูลต้นฉบับ', () => {
  const original = ids(app.dorms)
  assert.deepEqual(ids(app.filterDorms(app.dorms, filters('university=kmutt&sort=price'))), ['greenhouse', 'baansuan', 'the-corner'])
  assert.deepEqual(ids(app.filterDorms(app.dorms, filters('university=kmutt&sort=price-desc'))), ['the-corner', 'baansuan', 'greenhouse'])
  assert.deepEqual(ids(app.filterDorms(app.dorms, filters('university=kmutt&sort=rating'))), ['baansuan', 'the-corner', 'greenhouse'])
  assert.deepEqual(ids(app.dorms), original)
})

test('serialize/parse รักษาตัวกรอง ชื่อภาษาไทย และราคา 0', () => {
  const original = filters('q=บ้าน สวน&university=kmutt&min=0&max=6000&type=dorm&type=condo&distance=1&amenity=wifi&amenity=ac&sort=price')
  const restored = app.readFilters(app.serializeFilters(original))
  assert.equal(JSON.stringify(restored), JSON.stringify(original))
})

test('URL ที่มีตัวกรองไม่รองรับไม่กลายเป็นค่าที่ใช้ค้นหา', () => {
  const values = filters('university=unknown&type=other&type=dorm&type=dorm&amenity=__proto__&amenity=wifi&distance=1&sort=distance')
  assert.equal(values.university, '')
  assert.equal(values.distance, '')
  assert.equal(values.sort, 'recommended')
  assert.deepEqual(Array.from(values.types), ['dorm'])
  assert.deepEqual(Array.from(values.amenities), ['wifi'])
})

test('คะแนนคำนวณจากรีวิวทั้งหมดและรองรับหอที่ยังไม่มีรีวิว', () => {
  const dorm = app.dorms.find((dorm) => dorm.id === 'baansuan')
  assert.equal(app.ratingSummary(dorm).average.toFixed(1), '4.7')
  assert.equal(app.ratingSummary(dorm).count, 3)
  const unrated = app.ratingSummary(app.dorms.find((dorm) => dorm.id === 'campus-place'))
  assert.equal(unrated.average, null)
  assert.equal(unrated.count, 0)
})
