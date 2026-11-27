const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
function app(location = { pathname: '/dorm.html', search: '?id=one' }) {
  const sandbox = { URL, URLSearchParams, AbortController, setTimeout, clearTimeout, fetch, location }
  vm.createContext(sandbox)
  for (const file of ['catalog-api.js', 'catalog-actions.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox)
  return sandbox.Hornaidee
}
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' }
test('reads every API page including short server-limited pages and maps relationships without mock reviews', async () => {
  const api = app()
  const tables = {
    universities: [{ id: 'u', name: 'University', short_name: 'U' }],
    amenities: [{ id: 'wifi', label: 'Wi-Fi' }],
    dorms: [1, 2, 3].map(n => ({ id: String(n), name: 'Dorm ' + n, type: 'dorm', price_min: 100, price_max: 200, is_sample: true })),
    dorm_universities: [{ dorm_id: '1', university_id: 'u', distance_km: '0.500' }],
    dorm_amenities: [{ dorm_id: '1', amenity_id: 'wifi' }], dorm_images: [],
  }
  const offsets = []
  const reader = api.catalogApi.createReader(config, async (url, options) => {
    const u = new URL(url), table = u.pathname.split('/').pop(), offset = Number(u.searchParams.get('offset'))
    assert.equal(options.headers.apikey, config.publishableKey)
    assert.equal(options.headers.Authorization, undefined)
    if (table === 'dorms') offsets.push(offset)
    return { ok: true, json: async () => tables[table].slice(offset, offset + 2) }
  })
  const data = await reader.load()
  assert.deepEqual(offsets, [0, 2, 3])
  assert.equal(data.dorms.length, 3)
  assert.equal(data.dorms[0].distances.u, 0.5)
  assert.equal(data.dorms[0].amenities[0], 'wifi')
  assert.equal(data.dorms[0].reviews.length, 0)
  assert.equal(data.dorms[0].reviewsAvailable, false)
  assert.equal(data.universities[0].shortName, 'U')
  const sandbox = { Hornaidee: { ...data }, URLSearchParams }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8'), sandbox)
  const values = sandbox.Hornaidee.readFilters(new URLSearchParams('university=u&amenity=wifi&max=150&sort=distance'))
  const results = sandbox.Hornaidee.filterDorms(data.dorms, values)
  assert.equal(results.length, 1)
  assert.equal(results[0].id, '1')
  assert.equal(sandbox.Hornaidee.ratingSummary(results[0]).unavailable, true)
})
test('rejects secret keys and propagates HTTP failures instead of falling back to mock data', async () => {
  const api = app()
  assert.throws(() => api.catalogApi.createReader({ ...config, publishableKey: 'sb_secret_test' }))
  assert.throws(() => api.catalogApi.createReader({ ...config, url: 'http://example.com' }))
  const reader = api.catalogApi.createReader(config, async () => ({ ok: false, status: 403 }))
  await assert.rejects(reader.load(), /403/)
})
test('signs private image paths and rejects a signed URL on another origin', async () => {
  const api = app()
  let requested
  const reader = api.catalogApi.createReader(config, async (url, options) => {
    requested = url
    assert.equal(JSON.parse(options.body).expiresIn, 3600)
    return { ok: true, json: async () => ({ signedURL: '/object/sign/dorm-images/one/front.webp?token=test' }) }
  })
  assert.match(await reader.imageUrl('one/front.webp'), /^https:\/\/example.supabase.co\/storage\/v1\/object\/sign\//)
  assert.match(requested, /\/object\/sign\/dorm-images\/one\/front.webp$/)
  const bad = api.catalogApi.createReader(config, async () => ({ ok: true, json: async () => ({ signedURL: 'https://other.example/image' }) }))
  await assert.rejects(bad.imageUrl('x'))
})

test('public database reviews supply actual scores and preserve timestamps without auth', async () => {
  const api = app()
  const tables = {
    universities: [], amenities: [], dorm_universities: [], dorm_amenities: [], dorm_images: [],
    dorms: [{ id: 'room', name: 'Room', type: 'condo', price_min: 100, price_max: 200 }],
    public_reviews: [{ id: 1, dorm_id: 'room', rating: 5, title: 'Title', body: '<Review>', author_name: 'Member', created_at: '2026-11-17T05:00:00+00:00' }],
  }
  const data = await api.catalogApi.createReader(config, async url => {
    const u = new URL(url)
    return { ok: true, json: async () => Number(u.searchParams.get('offset')) ? [] : tables[u.pathname.split('/').pop()] }
  }).load()
  assert.equal(data.dorms[0].reviewsAvailable, true)
  assert.equal(data.dorms[0].reviews[0].author, 'Member')
  assert.equal(data.dorms[0].reviews[0].rating, 5)
  assert.equal(data.dorms[0].reviews[0].date, '2026-11-17')
  assert.equal(data.dorms[0].reviews[0].createdAt, '2026-11-17T05:00:00+00:00')
})
function button(action) {
  return { dataset: { action, dormId: 'one' }, disabled: false, textContent: 'Original', attrs: {},
    setAttribute(k, v) { this.attrs[k] = v }, removeAttribute(k) { delete this.attrs[k] } }
}
test('favorite checks login, reads latest state and changes UI only after confirmed persistence', async () => {
  const api = app(), messages = [], writes = []
  api.ui = { showInfo: (...args) => messages.push(args) }
  api.integrations = { checkLogin: async () => true, getFavorite: async () => true, setFavorite: async (...args) => { writes.push(args); return false } }
  const b = button('favorite')
  await api.catalogActions.run(b)
  assert.deepEqual(writes, [['one', false]])
  assert.equal(b.attrs['aria-pressed'], 'false')
  api.integrations.setFavorite = async () => { throw new Error('offline') }
  b.textContent = 'Original'
  await api.catalogActions.run(b)
  assert.equal(b.textContent, 'Original')
  assert.equal(b.disabled, false)
  assert.equal(messages.length, 1)
  api.integrations.checkLogin = async () => false
  await api.catalogActions.run(b)
  assert.equal(writes.length, 1)
})

test('a second favorite click is blocked while the shared auth module is loading', async () => {
  const api = app(), b = button('favorite')
  let release, writes = 0
  api.waitForAuth = () => new Promise(resolve => { release = resolve })
  api.ui = { showInfo() {} }
  api.integrations = { checkLogin: async () => true, getFavorite: async () => false, setFavorite: async () => { writes++; return true } }
  const first = api.catalogActions.run(b)
  await api.catalogActions.run(b)
  assert.equal(b.disabled, true)
  assert.equal(writes, 0)
  release()
  await first
  assert.equal(writes, 1)
  assert.equal(b.disabled, false)
})
test('review navigation passes dorm context and safe local return path; missing teammate hooks never simulate success', async () => {
  const api = app(), messages = []
  api.ui = { showInfo: (...args) => messages.push(args) }
  await api.catalogActions.run(button('favorite'))
  assert.equal(messages.length, 1)
  let received
  api.integrations.openReviews = async ctx => { received = ctx }
  await api.catalogActions.run(button('reviews'))
  assert.equal(received.dormId, 'one')
  assert.equal(received.returnTo, '/dorm.html?id=one')
})
test('the write action opens the protected form for the selected dorm without a sign-in modal', async () => {
  const location = { pathname: '/dorm.html', search: '?id=one' }
  const api = app(location)
  api.integrations.checkLogin = async () => assert.fail('The form performs the auth check')
  api.ui = { showInfo: () => assert.fail('Expected navigation to the protected form') }
  await api.catalogActions.run(button('write-review'))
  assert.equal(location.href, 'writereview.html?id=one')
})
test('restores favorite state on page load without creating a write', async () => {
  const api = app(), b = button('favorite')
  api.integrations = { checkLogin: async () => true, getFavorite: async () => true }
  await api.catalogActions.syncFavorite(b)
  assert.equal(b.attrs['aria-pressed'], 'true')
  assert.equal(b.disabled, false)
})
async function renderLiveCatalog({ page, search, dorms, hostname, localListings = [], universities }) {
  const nodes = {}
  const element = () => ({
    innerHTML: '', textContent: '', dataset: {}, nextElementSibling: {},
    getAttribute: () => null, setAttribute() {}, removeAttribute() {}, prepend() {}, addEventListener() {}, querySelectorAll: () => [],
  })
  nodes['home-search'] = { ...element(), elements: { university: { ...element(), value: 'u' }, q: {} } }
  const document = {
    body: { dataset: { page } },
    createElement: element,
    getElementById: id => nodes[id] ||= element(),
    querySelector: selector => selector === '.stats' ? element() : null,
    querySelectorAll: () => [],
    addEventListener() {},
  }
  const fetchPreview = async url => {
    assert.equal(hostname, 'localhost')
    assert.equal(url, 'outputs/rental-photos/reviewed-local-previews.js')
    return { ok: true, json: async () => localListings }
  }
  const sandbox = { URL, URLSearchParams, AbortSignal, fetch: fetchPreview, location: { search, hostname }, Hornaidee: {
    dorms: [], universities: [], amenityNames: {}, integrations: {}, catalogConfig: { mode: 'supabase' },
    catalogApi: { ...app().catalogApi, createReader: () => ({ load: async () => ({ dorms, universities, amenityNames: { wifi: '<Wi-Fi>' } }) }) },
  } }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8'), sandbox)
  sandbox.document = document
  for (const file of ['catalog-map.js', 'catalog.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox)
  }
  await sandbox.Hornaidee.catalogReady
  return nodes
}
async function renderLiveDetails(dorm, hostname = '', localListings = []) {
  const nodes = await renderLiveCatalog({
    page: 'dorm', search: '?id=real&university=u', dorms: [dorm], hostname, localListings,
    universities: [{ id: 'u', name: 'U', shortName: 'U' }],
  })
  return nodes['dorm-details'].innerHTML
}

test('home chooses displayable photos, with an accurately labeled cross-campus fallback', async () => {
  const base = { type: 'dorm', min: null, max: null, amenities: [], reviews: [] }
  const withoutPhoto = { ...base, id: 'a', name: 'No photo', distances: { u: 0.1 }, images: [] }
  const previewOnly = { ...base, id: 'b', name: 'Local photo', distances: { u: 0.2 }, images: [],
    sourceMetadata: { photos: [{ local_preview_path: 'outputs/rental-photos/preview.jpg', reuse_status: 'not_verified', watermark_review: 'not_visible' }] },
  }
  const stored = { ...base, id: 'c', name: 'Stored photo', distances: { v: 0.5 },
    images: [{ storage_path: 'real/front.jpg', alt_text: 'Exterior' }],
    sourceMetadata: { authorized_photos: { 'real/front.jpg': { reuse_status: 'verified', credit: 'Photo contributor' } } },
  }
  const secondStored = { ...stored, id: 'd', name: 'Second stored photo' }
  const catalog = { page: 'home', search: '?university=u', dorms: [withoutPhoto, previewOnly, stored, secondStored],
    universities: [{ id: 'u', name: 'Campus U', shortName: 'U' }, { id: 'v', name: 'Campus V', shortName: 'V' }],
  }
  const hosted = await renderLiveCatalog({ ...catalog, hostname: 'example.com' })
  const cards = hosted.recommended.innerHTML.match(/<article[^>]*>.*?<\/article>/g)
  assert.equal(cards.length, 3)
  assert.match(cards[0], /data-image-path="real\/front.jpg"/)
  assert.match(cards[0], /0.5 กม\. จาก V/)
  assert.match(cards[1], /Second stored photo/)
  assert.match(cards[2], /ยังไม่มีรูปหอพัก/)
  assert.match(cards[2], /id=a&amp;university=u/)
  assert.doesNotMatch(hosted.recommended.innerHTML, /Local photo|data-source-preview|เครดิตภาพ|Photo contributor/)
  assert.equal(hosted['recommended-description'].textContent, 'หอพักใกล้ Campus U และมหาวิทยาลัยอื่น')
  assert.equal(hosted['view-all'].href, 'search.html')
  assert.equal(hosted['header-university'].textContent, 'U')

  const local = await renderLiveCatalog({ ...catalog, hostname: 'localhost' })
  assert.match(local.recommended.innerHTML, /data-source-preview/)
  assert.match(local.recommended.innerHTML, /Local photo.*No photo.*Stored photo/)
  assert.doesNotMatch(local.recommended.innerHTML, /Second stored photo/)

  const noPublishedPhotos = await renderLiveCatalog({ ...catalog, dorms: [withoutPhoto, previewOnly], hostname: 'example.com' })
  assert.match(noPublishedPhotos.recommended.innerHTML, /No photo/)
  assert.doesNotMatch(noPublishedPhotos.recommended.innerHTML, /data-source-preview/)
  assert.equal(noPublishedPhotos['view-all'].href, 'search.html?university=u')
})
test('listing details keep price ranges and localhost-only photos without source notes', async () => {
  const dorm = {id:'real',name:'Project',type:'condo',address:'District',description:'Description',min:11000,max:12000,distances:{u:0.8},amenities:[],images:[],reviews:[],sourceMetadata:{
    source_type:'rental_listing',source_url:'https://propertyhub.in.th/projects/example',price_scope:'observed_listing_range',checked_at:'2026-11-18',
    sources:[{source_url:'https://propertyhub.in.th/listings/one',price_min:11000,price_max:11000},{source_url:'https://propertyhub.in.th/listings/two',price_min:12000,price_max:12000},{source_url:'javascript:alert(1)',price_min:1,price_max:1}],
    photos:[{reuse_status:'not_verified',watermark_review:'not_visible',local_preview_path:'outputs/rental-photos/example.jpg',source_name:'PropertyHub'}]
  }}
  const local = await renderLiveDetails(dorm,'localhost')
  assert.match(local,/ช่วงราคา ฿11,000–฿12,000/)
  assert.match(local,/src="outputs\/rental-photos\/example.jpg"/)
  assert.doesNotMatch(local,/catalog-source|ราคาที่พบจาก|ดูประกาศที่ใช้เทียบราคา|ตัวอย่างในเครื่อง/)
  assert.doesNotMatch(local,/javascript:/)
  const hosted=await renderLiveDetails(dorm,'example.com')
  assert.doesNotMatch(hosted,/data-source-preview|ตัวอย่างในเครื่อง/)
})
test('detail gallery renders only available slots and counts approved overflow photos', async () => {
  const dorm = { id: 'real', name: 'Project', type: 'dorm', min: null, max: null, distances: { u: 0.8 }, amenities: [], images: [], reviews: [] }
  const previews = Array.from({ length: 7 }, (_, i) => ({
    local_preview_path: 'outputs/rental-photos/example-' + i + '.jpg', reuse_status: 'not_verified', watermark_review: 'not_visible',
  }))
  for (let count = 0; count <= previews.length; count++) {
    const source = { photos: [...previews.slice(0, count), { ...previews[6], watermark_review: 'visible' }] }
    const html = await renderLiveDetails({ ...dorm, sourceMetadata: source }, 'localhost')
    assert.match(html, new RegExp('class="gallery" data-count="' + Math.min(count, 5) + '"'))
    assert.equal([...html.matchAll(/data-gallery="/g)].length, Math.min(count, 5))
    const overlay = html.match(/class="gallery-more" aria-hidden="true">\+(\d+)/)
    assert.equal(overlay ? Number(overlay[1]) : 0, Math.max(0, count - 5))
  }
  const hosted = await renderLiveDetails({ ...dorm, images: [{ storage_path: 'known/front.webp', alt_text: 'Front' }], sourceMetadata: { photos: previews } }, 'example.com')
  assert.match(hosted, /class="gallery" data-count="1"/)
  assert.match(hosted, /data-image-path="known\/front.webp"/)
  assert.doesNotMatch(hosted, /data-source-preview/)
})

test('a restored watermarked preview fills a local gallery slot with the full frame', async () => {
  const dorm = { id: 'real', name: 'Project', type: 'dorm', min: null, max: null, distances: {}, amenities: [], images: [], reviews: [] }
  const listing = { id: dorm.id, name: dorm.name, photos: [{
    local_preview_path: 'outputs/rental-photos/real-original.jpg', reuse_status: 'not_verified',
    watermark_review: 'visible', identity_review: 'matched_source_project', sha256: 'a'.repeat(64),
  }] }
  const local = await renderLiveDetails(structuredClone(dorm), 'localhost', [listing])
  assert.match(local, /data-source-preview data-preserve-frame src="outputs\/rental-photos\/real-original.jpg"/)
  const hosted = await renderLiveDetails(structuredClone(dorm), 'example.com', [listing])
  assert.doesNotMatch(hosted, /data-source-preview/)
})
test('licensed gallery photos show their attribution, keep watermarked frames, and cap the viewer at 15', async () => {
  const images = Array.from({ length: 17 }, (_, i) => ({ storage_path: 'real/photo-' + i + '.jpg', alt_text: 'รูปหอพัก' }))
  const approval = {
    reuse_status: 'verified', watermark: 'preserved', credit: 'Photo by <Member>',
    source_url: 'https://example.org/photo', rights_label: 'CC BY 4.0',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
  }
  const dorm = {
    id: 'real', name: 'Project', type: 'dorm', min: null, max: null, distances: { u: 0.8 }, amenities: [], images, reviews: [],
    sourceMetadata: { authorized_photos: {
      'real/photo-0.jpg': approval,
      'real/photo-1.jpg': { ...approval, credit: 'Unsafe link', source_url: 'javascript:alert(1)' },
      'real/photo-2.jpg': { ...approval, credit: 'Unreviewed', reuse_status: 'not_verified' },
      'real/photo-3.jpg': { ...approval, credit: 'Map contributor', source_url: 'https://www.mapillary.com/app/?pKey=123' },
      'real/photo-14.jpg': { ...approval, credit: 'Viewer only photo' },
      'real/photo-15.jpg': { ...approval, credit: 'Outside viewer' },
    } },
  }
  const html = await renderLiveDetails(dorm, 'example.org')
  assert.match(html, /data-image-path="real\/photo-0\.jpg" data-preserve-frame/)
  assert.match(html, /class="gallery-more" aria-hidden="true">\+10/)
  assert.match(html, /<details class="photo-sources muted"><summary>แหล่งที่มาของรูป<\/summary>/)
  assert.match(html, /href="https:\/\/example\.org\/photo"[^>]*>Photo by &lt;Member&gt;/)
  assert.match(html, /href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/"[^>]*>CC BY 4\.0/)
  assert.match(html, /href="https:\/\/www\.mapillary\.com\/app\/\?pKey=123"[^>]*>Map contributor <img[^>]*alt="Mapillary"/)
  assert.match(html, /ภาพที่ 15[^<]*<a[^>]*>Viewer only photo/)
  assert.doesNotMatch(html, /javascript:|Unreviewed|Outside viewer/)
})
test('live details render database fields, escape text and distinguish unavailable reviews from zero reviews', async () => {
  const dorm = { id: 'real', name: '<Real Dorm>', type: 'dorm', address: 'Database address', description: 'Description', min: 1200, max: 1500, distances: { u: 0.4 }, amenities: ['wifi'], images: [], reviews: [], reviewsAvailable: false }
  dorm.sourceMetadata = { price_source_year: 2024, source_url: 'https://kuic.ku.ac.th/source.pdf', distance_basis: 'university_published_reference', location_license: 'ODbL-1.0' }
  const html = await renderLiveDetails(dorm)
  assert.match(html, /&lt;Real Dorm&gt;/)
  assert.match(html, /&lt;Wi-Fi&gt;/)
  assert.match(html, /Database address/)
  const frame = html.match(/<iframe class="detail-map" title="แผนที่ตำแหน่งของ &lt;Real Dorm&gt;" src="([^"]+)" loading="lazy"/)
  assert.ok(frame)
  const mapURL = new URL(frame[1].replaceAll('&amp;', '&'))
  assert.equal(mapURL.origin, 'https://www.google.com')
  assert.equal(mapURL.searchParams.get('q'), '<Real Dorm>, Database address')
  assert.match(html, /เปิดใน Google Maps/)
  assert.doesNotMatch(html, /class="map-placeholder"/)
  assert.match(html, /data-dorm-id="real"/)
  assert.match(html, /โหลดรีวิวไม่สำเร็จ/)
  assert.match(html, /data-action="write-review"/)
  assert.doesNotMatch(html, /ยังไม่มีรีวิว/)
  assert.doesNotMatch(html, /ผู้ใช้ตัวอย่าง/)
  assert.doesNotMatch(html, /ราคาอ้างอิงปี|ยังไม่ได้ยืนยันราคาปัจจุบันและห้องว่าง|catalog-source|https:\/\/kuic\.ku\.ac\.th\/source.pdf/)
  assert.match(html, /0.4 กม. จาก U \(อ้างอิงเอกสาร\)/)
})
test('mapped details show reviews and write actions with missing prices and photos',async()=>{
  const html = await renderLiveDetails({id:'real',name:'Mapped place',isMappedPlace:true,type:null,address:null,description:null,min:null,max:null,distances:{u:0.4},amenities:[],images:[],reviews:[],reviewsAvailable:true})
  assert.match(html,/ยังไม่มีข้อมูลราคา/)
  assert.match(html,/ยังไม่มีข้อมูลที่อยู่/)
  assert.match(html,/class="map-placeholder"/)
  assert.match(html,/ยังไม่มีข้อมูลตำแหน่งสำหรับแสดงแผนที่/)
  assert.doesNotMatch(html,/<iframe class="detail-map"/)
  assert.match(html,/ยังไม่มีข้อมูลรายละเอียดหอพัก/)
  assert.match(html,/ยังไม่มีรีวิว/)
  assert.match(html,/ยังไม่มีรูปหอพัก/)
  assert.match(html,/data-action="write-review" data-dorm-id="real"/)
  assert.match(html,/data-action="reviews" data-dorm-id="real"/)
  assert.doesNotMatch(html,/฿0|฿null|฿NaN|>null<|ยังไม่เปิดรับรีวิว|data-action="favorite"/)
})
test('write eligibility needs only an existing property ID and name', async () => {
  const requested = []
  const reader = app().catalogApi.createReader(config, async url => {
    const request = new URL(url)
    requested.push(request.pathname)
    assert.equal(request.searchParams.get('select'), 'id,name')
    const id = request.searchParams.get('id').slice(3)
    return { ok: true, json: async () => id === 'missing' ? [] : [{ id, name: id }] }
  })
  assert.equal((await reader.getReviewDorm('rental-no-price')).id, 'rental-no-price')
  assert.equal((await reader.getReviewDorm('map-only')).id, 'map-only')
  assert.equal(await reader.getReviewDorm('missing'), null)
  assert.deepEqual(requested, Array(3).fill('/rest/v1/dorms'))
})
test('write page gets the dorm without embedding a named foreign key', async () => {
  let distanceUnavailable = false
  const reader = app().catalogApi.createReader(config, async url => {
    const request = new URL(url)
    if (request.pathname === '/rest/v1/dorms') {
      assert.equal(request.searchParams.get('select'), 'id,name,type,catalog_status,price_min,price_max')
      return { ok: true, json: async () => [{ id: 'mapped', name: 'Mapped', catalog_status: 'mapped', price_min: null }] }
    }
    assert.equal(request.pathname, '/rest/v1/dorm_universities')
    assert.equal(request.searchParams.get('dorm_id'), 'eq.mapped')
    if (distanceUnavailable) return { ok: false, status: 400 }
    return { ok: true, json: async () => [{ distance_km: 1.8, university: { short_name: 'U' } }] }
  })
  const dorm = await reader.getReviewDorm('mapped', { includeSummary: true })
  assert.equal(dorm.catalog_status, 'mapped')
  assert.equal(dorm.price_min, null)
  assert.equal(dorm.dorm_universities[0].distance_km, 1.8)
  distanceUnavailable = true
  const withoutDistance = await reader.getReviewDorm('mapped', { includeSummary: true })
  assert.equal(withoutDistance.id, 'mapped')
  assert.equal(withoutDistance.dorm_universities.length, 0)
})
test('one accommodation table preserves null rents and returns real reviews for mapped records',async()=>{
  const api=app()
  const tables={universities:[{id:'u',name:'U',short_name:'U'}],amenities:[],dorm_universities:[{dorm_id:'place-osm-way-2',university_id:'u',distance_km:0.4}],dorm_amenities:[],dorm_images:[],
    public_reviews:[{id:4,dorm_id:'place-osm-way-2',rating:4,title:'',body:'ประสบการณ์จากอาคาร',created_at:'2026-11-19T00:00:00Z',author_name:'สมาชิก'}],
    dorms:[{id:'known',name:'Known',type:'dorm',catalog_status:'rental_listing',price_min:null,price_max:null,source_metadata:{location_source_url:'https://www.openstreetmap.org/way/1'}},
      {id:'place-osm-way-2',name:'Place 2',type:null,catalog_status:'mapped',latitude:13.8,longitude:100.5,address:null,price_min:null,price_max:null,source_metadata:{source_url:'https://www.openstreetmap.org/way/2',legacy_housing_place_id:'osm-way-2',rental_confirmed:false}}]}
  const requested=[]
  const request=async url=>{const u=new URL(url),table=u.pathname.split('/').pop();requested.push(table);assert.notEqual(table,'housing_places');return{ok:true,json:async()=>Number(u.searchParams.get('offset'))?[]:tables[table]}}
  const reader=api.catalogApi.createReader(config,request)
  const plain=await reader.load()
  assert.equal(plain.dorms.length,1)
  assert.equal(plain.dorms[0].min,null)
  assert.equal(plain.dorms[0].max,null)
  const expanded=await reader.load({includePlaces:true})
  assert.equal(expanded.dorms.length,2)
  const mapped=expanded.dorms[1]
  assert.equal(mapped.id,'place-osm-way-2')
  assert.equal(mapped.isMappedPlace,true)
  assert.equal(mapped.min,null)
  assert.equal(mapped.max,null)
  assert.equal(mapped.type,null)
  assert.equal(mapped.sourceMetadata.rental_confirmed,false)
  assert.equal(mapped.catalogStatus,'mapped')
  assert.equal(mapped.distances.u,0.4)
  assert.equal(mapped.reviewsAvailable,true)
  assert.equal(mapped.reviews.length,1)
  assert.equal(mapped.reviews[0].rating,4)
  assert.equal(mapped.reviews[0].text,'ประสบการณ์จากอาคาร')
  const html=await renderLiveDetails({...mapped,id:'real'})
  assert.match(html,/4\.0 <small>\(1 รีวิว\)/)
  assert.match(html,/ประสบการณ์จากอาคาร/)
  assert.equal((await reader.loadPlaces())[0].id,'osm-way-2')
  assert.ok(!requested.includes('housing_places'))
})

test('mapped records cannot masquerade as rentals or carry invented prices and unsafe sources',async()=>{
  const api=app(),base={id:'place-osm-way-1',name:'Place',type:null,catalog_status:'mapped',price_min:null,price_max:null,latitude:13.8,longitude:100.5,source_metadata:{source_url:'https://www.openstreetmap.org/way/1',rental_confirmed:false}}
  for(const patch of [{catalog_status:'unknown'},{catalog_status:'rental_listing'},{price_min:0},{source_metadata:{...base.source_metadata,rental_confirmed:true}},{source_metadata:{...base.source_metadata,source_url:'javascript:alert(1)'}}]){
    const reader=api.catalogApi.createReader(config,async url=>{const u=new URL(url);return{ok:true,json:async()=>u.pathname.endsWith('/dorms')&&!Number(u.searchParams.get('offset'))?[{...base,...patch}]:[]}})
    await assert.rejects(()=>reader.load({includePlaces:true}))
  }
})
