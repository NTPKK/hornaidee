const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' }
function setup(overrides = {}) {
  const sandbox = { URL, URLSearchParams, AbortController, setTimeout, clearTimeout, fetch,
    location: { pathname: '/dorm.html', search: '?id=test' }, ...overrides }
  vm.createContext(sandbox)
  for (const file of ['catalog-data.js', 'script.js', 'catalog-api.js', 'catalog-actions.js', 'catalog.js', 'auth.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox)
  }
  return sandbox.Hornaidee
}
for (const status of [400, 401, 403, 404, 429, 500, 503]) {
  test('HTTP ' + status + ' rejects catalog load', async () => {
    await assert.rejects(setup().catalogApi.createReader(config, async () => ({ ok: false, status })).load(), new RegExp(String(status)))
  })
}
for (const [label, request] of [
  ['offline', async () => { throw new TypeError('Failed to fetch') }],
  ['invalid JSON', async () => ({ ok: true, json: async () => { throw new SyntaxError('Invalid JSON') } })],
  ['null payload', async () => ({ ok: true, json: async () => null })],
  ['object instead of rows', async () => ({ ok: true, json: async () => ({ error: 'bad' }) })],
  ['null row', async () => ({ ok: true, json: async () => [null] })],
]) {
  test(label + ' rejects without returning mock records', async () => {
    await assert.rejects(setup().catalogApi.createReader(config, request).load())
  })
}
test('request timeout aborts and cleans up timer', async () => {
  let cleaned = 0
  const api = setup({ setTimeout: callback => { queueMicrotask(callback); return 1 }, clearTimeout: () => cleaned++ })
  const reader = api.catalogApi.createReader(config, async (_, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
  }))
  await assert.rejects(reader.load(), /aborted/)
  assert.equal(cleaned, 6)
})
test('repeated server pages stop with error instead of looping forever', async () => {
  let calls = 0
  const reader = setup().catalogApi.createReader(config, async () => {
    if (++calls > 12) throw new Error('TEST_LIMIT')
    return { ok: true, json: async () => [{ id: 'same' }] }
  })
  await assert.rejects(reader.load(), /ข้อมูลซ้ำ/)
})
test('empty database returns empty collections', async () => {
  const data = await setup().catalogApi.createReader(config, async () => ({ ok: true, json: async () => [] })).load()
  assert.equal(data.dorms.length, 0)
  assert.equal(data.universities.length, 0)
})
for (const patch of [{ price_min: -1 }, { price_min: undefined }, { price_min: 'bad' }, { price_min: ' ' }, { price_min: true }, { price_max: 0 }, { type: 'other' }, { name: '' }]) {
  test('invalid database dorm rejected: ' + JSON.stringify(patch), async () => {
    const dorm = { id: 'test', name: 'Test', type: 'dorm', price_min: 1, price_max: 10, ...patch }
    const request = async url => ({ ok: true, json: async () => {
      const u = new URL(url)
      return u.pathname.endsWith('/dorms') && u.searchParams.get('offset') === '0' ? [dorm] : []
    } })
    await assert.rejects(setup().catalogApi.createReader(config, request).load(), /ข้อมูลหอพัก/)
  })
}
for (const storagePath of ['', '../secret', 'a/../b', '/a', 'a//b', 'a\\b']) {
  test('invalid storage path rejected: ' + JSON.stringify(storagePath), async () => {
    let requested = false
    const reader = setup().catalogApi.createReader(config, async () => { requested = true })
    await assert.rejects(reader.imageUrl(storagePath))
    assert.equal(requested, false)
  })
}
for (const payload of [{}, { signedURL: '' }, { signedURL: 'javascript:alert(1)' }, { signedURL: '//evil.example/x' }, null]) {
  test('bad signed URL rejected: ' + JSON.stringify(payload), async () => {
    const reader = setup().catalogApi.createReader(config, async () => ({ ok: true, json: async () => payload }))
    await assert.rejects(reader.imageUrl('test/a.webp'))
  })
}
function button(action = 'favorite') {
  return { dataset: { action, dormId: 'test' }, textContent: 'Original', disabled: false, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v }, removeAttribute(k) { delete this.attrs[k] } }
}
for (const fault of ['checkLogin', 'getFavorite', 'setFavorite', 'invalidRead', 'invalidWrite', 'openReviews', 'writeReview']) {
  test('adapter error recovers button: ' + fault, async () => {
    const api = setup(), messages = []
    api.ui = { showInfo: (...args) => messages.push(args) }
    api.integrations = { checkLogin: async () => true, getFavorite: async () => false, setFavorite: async () => true,
      openReviews: async () => {}, writeReview: async () => {} }
    if (fault === 'invalidRead') api.integrations.getFavorite = async () => null
    else if (fault === 'invalidWrite') api.integrations.setFavorite = async () => undefined
    else api.integrations[fault] = async () => { throw new Error('failure') }
    const b = button(fault === 'openReviews' ? 'reviews' : fault === 'writeReview' ? 'write-review' : 'favorite')
    await api.catalogActions.run(b)
    assert.equal(b.disabled, false)
    assert.equal(b.textContent, 'Original')
    assert.equal(b.attrs['aria-busy'], undefined)
    assert.equal(messages.length, 1)
  })
}
test('rapid double click starts only one write', async () => {
  const api = setup(), b = button()
  let writes = 0, release
  api.integrations = { checkLogin: async () => true, getFavorite: async () => false,
    setFavorite: () => { writes++; return new Promise(resolve => { release = resolve }) } }
  const first = api.catalogActions.run(b)
  await api.catalogActions.run(b)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(writes, 1)
  release(true)
  await first
  assert.equal(b.disabled, false)
})
test('invalid filter URL values and empty results remain safe', () => {
  const api = setup()
  for (const query of ['min=NaN', 'max=1e999', 'min=-Infinity', 'min=20&max=10']) {
    const filters = api.readFilters(new URLSearchParams(query))
    assert.ok(api.validateFilters(filters))
    assert.equal(api.filterDorms(api.dorms, filters).length, 0)
  }
  assert.equal(api.filterDorms(api.dorms, api.readFilters(new URLSearchParams('q=DOES_NOT_EXIST'))).length, 0)
})
test('empty member forms and tampered optional university are rejected', () => {
  const api = setup()
  for (const mode of ['login', 'register', 'profile']) assert.ok(Object.keys(api.auth.validateAuthValues(mode, {})).length)
  assert.ok(api.auth.validateAuthValues('profile', { username: 'valid', display: 'Name', status: 'general', university: 'unknown' }).university)
})

async function details({ id = 'real', loadError = false, reviews } = {}) {
  const nodes = {}, statuses = []
  const loadingRegion = { append(node) { statuses.push(node); node.parent = loadingRegion } }
  let reloads = 0
  const element = () => ({ innerHTML: '', textContent: '', attrs: {}, events: {},
    setAttribute(k, v) { this.attrs[k] = v }, removeAttribute(k) { delete this.attrs[k] },
    prepend(node) { node.parent = this }, addEventListener(k, f) { this.events[k] = f } })
  const doc = { body: { dataset: { page: 'dorm' } }, createElement: element,
    getElementById: key => nodes[key] ||= element(),
    querySelector: selector => selector === '[data-catalog-loading]' ? loadingRegion : null,
    querySelectorAll: () => [], addEventListener() {} }
  const sandbox = { URL, URLSearchParams, location: { search: '?id=' + id + '&from=' + encodeURIComponent('q=test&university=bad'), reload: () => reloads++ } }
  vm.createContext(sandbox)
  for (const file of ['catalog-data.js', 'script.js', 'catalog-map.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox)
  const api = sandbox.Hornaidee
  api.catalogConfig = { mode: 'supabase' }
  api.integrations = reviews ? { loadReviews: reviews } : {}
  api.catalogApi = { createReader: () => ({ load: async () => {
    if (loadError) throw new Error('offline')
    return { dorms: [{ id: 'real', name: 'Database dorm', type: 'dorm', address: 'Address', description: 'Description', min: 1, max: 10,
      distances: {}, amenities: [], images: [], reviews: [], reviewsAvailable: false }], universities: [], amenityNames: {} }
  } }) }
  sandbox.document = doc
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'catalog.js'), 'utf8'), sandbox)
  await new Promise(resolve => setImmediate(resolve))
  return { nodes, statuses, loadingRegion, ready: api.catalogReady, reloads: () => reloads }
}
test('page load failure removes busy state, shows retry and reloads on retry', async () => {
  const { nodes, reloads } = await details({ loadError: true })
  assert.match(nodes['main-content'].innerHTML, /โหลดข้อมูลหอพักไม่สำเร็จ/)
  assert.equal(nodes['main-content'].attrs['aria-busy'], undefined)
  nodes['catalog-retry'].events.click()
  assert.equal(reloads(), 1)
  assert.equal(nodes['dorm-details'], undefined)
})
test('missing dorm renders not-found with sanitized search backlink', async () => {
  const { nodes } = await details({ id: 'missing' })
  assert.match(nodes['dorm-details'].innerHTML, /ไม่พบหอพักนี้/)
  assert.match(nodes['dorm-details'].innerHTML, /search.html\?q=test/)
  assert.doesNotMatch(nodes['dorm-details'].innerHTML, /university=bad/)
})
for (const [label, reviews] of [
  ['rejected', async () => { throw new Error('offline') }],
  ['missing dorm entry', async () => ({})],
  ['invalid rating', async () => ({ real: [{ rating: 6, date: '2026-11-11', author: 'A', text: 'B' }] })],
  ['invalid date', async () => ({ real: [{ rating: 5, date: 'bad', author: 'A', text: 'B' }] })],
  ['null response', async () => null],
]) {
  test('review adapter ' + label + ' preserves details and labels review data unavailable', async () => {
    const { nodes, statuses } = await details({ reviews })
    assert.match(nodes['dorm-details'].innerHTML, /Database dorm/)
    assert.match(nodes['dorm-details'].innerHTML, /โหลดรีวิวไม่สำเร็จ/)
    assert.match(statuses[0].textContent, /โหลดรีวิวไม่สำเร็จ/)
    assert.equal(statuses[0].parent, nodes['main-content'])
    assert.equal(nodes['main-content'].attrs['aria-busy'], undefined)
  })
}
test('successful zero-review response is distinct from an adapter failure', async () => {
  const { nodes } = await details({ reviews: async () => ({ real: [] }) })
  assert.match(nodes['dorm-details'].innerHTML, /ยังไม่มีรีวิว/)
  assert.doesNotMatch(nodes['dorm-details'].innerHTML, /โหลดรีวิวไม่สำเร็จ/)
})
test('catalog keeps its loading message inside the loading region until reviews finish', async () => {
  let finishReviews
  const reviews = new Promise(resolve => { finishReviews = resolve })
  const { nodes, statuses, loadingRegion, ready } = await details({ reviews: () => reviews })
  assert.equal(nodes['main-content'].attrs['aria-busy'], 'true')
  assert.equal(statuses[0].textContent, 'กำลังโหลดข้อมูลหอพัก…')
  assert.notEqual(statuses[0].hidden, true)
  assert.equal(statuses[0].parent, loadingRegion)

  finishReviews({ real: [] })
  await ready
  assert.equal(nodes['main-content'].attrs['aria-busy'], undefined)
  assert.equal(statuses[0].hidden, true)
})
