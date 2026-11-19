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

test('publisher photo previews stay on localhost and reject external/traversal image paths', () => {
  const d={sourceMetadata:{photos:[{local_preview_path:'outputs/rental-photos/renthub-1.jpg',reuse_status:'not_verified',watermark_review:'not_visible'}]}}
  assert.ok(app.sourcePhotoPreview(d,0,'localhost'))
  assert.ok(app.sourcePhotoPreview(d,0,'127.0.0.1'))
  assert.equal(app.sourcePhotoPreview(d,0,'hornaidee.example'),null)
  assert.equal(app.sourcePhotoPreview(d,0,undefined),null)
  const old=structuredClone(d)
  delete old.sourceMetadata.photos[0].watermark_review
  assert.equal(app.sourcePhotoPreview(old,0,'localhost'),null)
  for(const p of ['../secret.jpg','outputs/rental-photos/../../secret.jpg','https://external.example/photo.jpg']){
    d.sourceMetadata.photos[0].local_preview_path=p
    assert.equal(app.sourcePhotoPreview(d,0,'localhost'),null)
  }
})

test('restores reviewed legacy covers without allowing unrelated, changed or rejected photos', () => {
  const reviewed = require('../data/photo-research/restored-legacy-photos.json').images
  assert.equal(reviewed.length, 24)
  for (const photo of reviewed) {
    const { watermark_review, ...legacy } = photo
    const d = { id: photo.id, sourceMetadata: { photos: [legacy] } }
    assert.ok(app.sourcePhotoPreview(d, 0, 'localhost'), photo.id)
    assert.equal(app.sourcePhotoPreview(d, 0, 'hornaidee.example'), null)
    assert.equal(app.sourcePhotoPreview({ ...d, id: 'another-property' }, 0, 'localhost'), null)
    legacy.image_url += '?changed'
    assert.equal(app.sourcePhotoPreview(d, 0, 'localhost'), null)
    legacy.image_url = photo.image_url
    legacy.watermark_review = 'visible'
    assert.equal(app.sourcePhotoPreview(d, 0, 'localhost'), null)
  }
})

test('local restoration accepts reviewed watermarks and respects identities, duplicates and capacity', () => {
  const photo = (index) => ({
    local_preview_path: 'outputs/rental-photos/test-' + index + '.jpg',
    image_url: 'https://example.com/' + index + '.jpg',
    reuse_status: 'not_verified',
    identity_review: 'matched_source_project',
    watermark_review: 'visible',
    sha256: String(index).padStart(64, '0'),
  })
  const existing = photo(1)
  const restored = photo(2)
  const dorm = { id: 'test', name: 'Test dorm', images: [{ storage_path: 'test/1.jpg' }], sourceMetadata: { photos: [existing] } }
  const row = { id: dorm.id, name: dorm.name, photos: [photo(1), { ...photo(3), sha256: restored.sha256 }, restored, ...Array.from({ length: 16 }, (_, i) => photo(i + 4))] }
  row.photos[1].image_url = restored.image_url
  app.mergeLocalPhotoPreviews([dorm], [{ ...row, name: 'Different building' }], 'localhost')
  app.mergeLocalPhotoPreviews([dorm], [row], 'example.com')
  assert.equal(dorm.sourceMetadata.photos.length, 1)
  app.mergeLocalPhotoPreviews([dorm], [row], 'localhost')
  assert.equal(dorm.sourceMetadata.photos.length, 14)
  assert.equal(dorm.sourceMetadata.photos[0], existing)
  assert.equal(new Set(dorm.sourceMetadata.photos.map(entry => entry.sha256)).size, 14)
  assert.equal(app.sourcePhotoPreview(dorm, 1, 'localhost').watermark_review, 'visible')
  assert.equal(app.sourcePhotoPreview(dorm, 1, 'example.com'), null)
  assert.equal(app.sourcePhotoPreview({sourceMetadata:{photos:[{...restored, identity_review: undefined}]}}, 0, 'localhost'), null)
})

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

test('range filters keep the legacy upper-distance URL and include both exact distance endpoints', () => {
  const base = app.dorms[0]
  const rows = [0.499, 0.5, 1, 1.001, null].map((distance, i) => ({
    ...base, id: String(i), distances: { kmutt: distance },
  }))
  const selected = filters('university=kmutt&distanceMin=0.5&distance=1')
  assert.deepEqual(ids(app.filterDorms(rows, selected)), ['1', '2'])
  assert.deepEqual(ids(app.filterDorms(rows, filters('university=kmutt&distance=1'))), ['0', '1', '2'])
  assert.equal(app.serializeFilters(selected).get('distanceMin'), '0.5')
  assert.equal(app.serializeFilters(selected).get('distance'), '1')
  for (const query of ['distanceMin=2&distance=1', 'distance=invalid', 'distanceMin=-1']) {
    assert.ok(app.validateFilters(filters('university=kmutt&' + query)))
  }
})

test('price slider bounds include the actual highest endpoint and ignore unknown prices', () => {
  const rows = [{ min: null, max: null }, { min: 1650, max: null }, { min: 42000, max: 58001 }]
  assert.deepEqual(Array.from(app.priceBounds(rows)), [1650, 58001])
  assert.equal(app.priceBounds([{ min: null, max: null }]), null)
})

test('slider bounds stay on the requested steps and cover the complete dataset', () => {
  assert.deepEqual(Array.from(app.alignRangeBounds([1650, 58000], 10)), [1650, 58000])
  assert.deepEqual(Array.from(app.alignRangeBounds([1651, 58001], 10)), [1650, 58010])
  assert.deepEqual(Array.from(app.alignRangeBounds([0, 1.751], 0.01)), [0, 1.76])
  assert.deepEqual(Array.from(app.alignRangeBounds([0, 1.1], 0.01)), [0, 1.1])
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
test('null prices have missing-data labels, stay last in both price sorts and are excluded from budget filters',()=>{
  const base = app.dorms[0]
  const rows = [{...base,id:'missing',min:null,max:null},{...base,id:'high',min:5000,max:6000},{...base,id:'low',min:1000,max:2000}]
  assert.equal(app.priceRangeText(rows[0]),'ยังไม่มีข้อมูลราคา')
  assert.match(app.priceRangeText({...base,min:null,max:6000}),/ยังไม่มีข้อมูลราคาเริ่มต้น/)
  assert.match(app.priceRangeText({...base,min:1000,max:null}),/ยังไม่มีข้อมูลราคาสูงสุด/)
  assert.deepEqual(ids(app.filterDorms(rows,filters('sort=price'))),['low','high','missing'])
  assert.deepEqual(ids(app.filterDorms(rows,filters('sort=price-desc'))),['high','low','missing'])
  assert.deepEqual(ids(app.filterDorms(rows,filters('max=1500'))),['low'])
  assert.equal(app.hasPrice(null),false)
  assert.equal(app.hasPrice(0),true)
})

test('card prices show one value for equal bounds, a range for different bounds and explicit missing bounds',()=>{
  assert.equal(app.cardPriceSummary({min:22000,max:42000}).amount,'฿22,000–฿42,000')
  assert.equal(app.cardPriceSummary({min:2000,max:2000}).amount,'฿2,000')
  assert.match(app.cardPriceSummary({min:2000,max:null}).note,/ยังไม่มีข้อมูลราคาสูงสุด/)
  assert.match(app.cardPriceSummary({min:null,max:6000}).note,/ยังไม่มีข้อมูลราคาเริ่มต้น/)
  assert.equal(app.cardPriceSummary({min:null,max:null}).amount,null)
})

test('distance names the selected university or nearest linked university without inventing missing distances',()=>{
  const d={distances:{kmutt:1.8,ku:0.5},sourceMetadata:{distance_basis:'straight_line_to_campus_reference'}}
  assert.equal(app.distanceLabel(d,''),'0.5 กม. จาก ม.เกษตรศาสตร์ (บางเขน) (เส้นตรง)')
  assert.equal(app.distanceLabel(d,'kmutt'),'1.8 กม. จาก มจธ. (บางมด) (เส้นตรง)')
  assert.match(app.distanceLabel({distances:{ku:null}},'ku'),/ยังไม่มีข้อมูลระยะทางจาก ม.เกษตรศาสตร์/)
  assert.equal(app.distanceLabel({distances:{unknown:1}},''),'ยังไม่มีข้อมูลมหาวิทยาลัยใกล้เคียง')
})
