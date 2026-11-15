const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
function app() {
  const sandbox = { URL, URLSearchParams, AbortController, setTimeout, clearTimeout, fetch, location: { pathname: '/dorm.html', search: '?id=one' } }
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
test('restores favorite state on page load without creating a write', async () => {
  const api = app(), b = button('favorite')
  api.integrations = { checkLogin: async () => true, getFavorite: async () => true }
  await api.catalogActions.syncFavorite(b)
  assert.equal(b.attrs['aria-pressed'], 'true')
  assert.equal(b.disabled, false)
})
test('live details render database fields, escape text and distinguish unavailable reviews from zero reviews', async () => {
  const nodes = {}
  const element = () => ({ innerHTML: '', textContent: '', setAttribute() {}, removeAttribute() {}, prepend() {}, addEventListener() {} })
  const document = {
    body: { dataset: { page: 'dorm' } },
    createElement: element,
    getElementById: id => nodes[id] ||= element(),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
  }
  const dorm = { id: 'real', name: '<Real Dorm>', type: 'dorm', address: 'Database address', description: 'Description', min: 1200, max: 1500, distances: { u: 0.4 }, amenities: ['wifi'], images: [], reviews: [], reviewsAvailable: false }
  const sandbox = { URLSearchParams, location: { search: '?id=real&university=u' }, Hornaidee: {
    dorms: [], universities: [], amenityNames: {}, integrations: {}, catalogConfig: { mode: 'supabase' },
    catalogApi: { createReader: () => ({ load: async () => ({ dorms: [dorm], universities: [{ id: 'u', name: 'U', shortName: 'U' }], amenityNames: { wifi: '<Wi-Fi>' } }) }) },
  } }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8'), sandbox)
  sandbox.document = document
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8'), sandbox)
  await new Promise(resolve => setImmediate(resolve))
  const html = nodes['dorm-details'].innerHTML
  assert.match(html, /&lt;Real Dorm&gt;/)
  assert.match(html, /&lt;Wi-Fi&gt;/)
  assert.match(html, /Database address/)
  assert.match(html, /data-dorm-id="real"/)
  assert.match(html, /ยังไม่เชื่อมข้อมูลรีวิว/)
  assert.doesNotMatch(html, /ยังไม่มีรีวิวสำหรับหอพักนี้/)
  assert.doesNotMatch(html, /ผู้ใช้ตัวอย่าง/)
})
