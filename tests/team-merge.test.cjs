const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.join(__dirname, '..')
test('all nine pages load existing assets and new review scripts wait for DOM', () => {
  for (const file of fs.readdirSync(root).filter(f => f.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, file), 'utf8')
    for (const match of html.matchAll(/(?:src|href)="([^"?#]+\.(?:js|css|html))(?:[?#][^"]*)?"/g)) {
      assert.ok(fs.existsSync(path.join(root, match[1])), file + ': ' + match[1])
    }
    assert.doesNotMatch(html, /href="\/(?:search|login|reviews|dorms\/)[^"]*"/, file)
  }
  assert.match(fs.readFileSync(path.join(root, 'writereview.html'), 'utf8'), /src="writeReview.js" defer/)
})
async function reviewPage(id, liveDorms) {
  const nodes = {}
  const element = () => ({ textContent: '', innerHTML: '', events: {}, addEventListener(k, f) { this.events[k] = f } })
  const sandbox = { URL, URLSearchParams, location: { search: id === null ? '' : '?' + new URLSearchParams({ id }) },
    document: { getElementById: key => nodes[key] ||= element() }, console: { error() {} },
    fetch: async () => { throw new Error('Unexpected legacy API call') } }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(root, 'catalog-data.js'), 'utf8'), sandbox)
  vm.runInContext(fs.readFileSync(path.join(root, 'script.js'), 'utf8').replace("if (typeof document === 'undefined') return", 'return'), sandbox)
  sandbox.Hornaidee.catalogConfig = { mode: liveDorms ? 'supabase' : 'mock' }
  if (liveDorms) {
    vm.runInContext(fs.readFileSync(path.join(root, 'catalog-api.js'), 'utf8'), sandbox)
    sandbox.Hornaidee.catalogApi.createReader = () => ({ load: async ({ includePlaces }) => {
      assert.equal(includePlaces, true)
      return { dorms: liveDorms }
    } })
  }
  vm.runInContext(fs.readFileSync(path.join(root, 'dormReview.js'), 'utf8'), sandbox)
  await new Promise(resolve => setImmediate(resolve))
  return nodes
}
test('review page uses selected dorm and its sample reviews, retaining original render functions', async () => {
  const nodes = await reviewPage('baan-rianroo')
  assert.match(nodes['dorm-card'].innerHTML, /บ้านเรียนรู้/)
  assert.match(nodes['dorm-card'].innerHTML, /writereview.html\?id=baan-rianroo/)
  assert.match(nodes['review-list'].innerHTML, /ผู้ใช้ตัวอย่าง 9/)
  assert.doesNotMatch(nodes['review-list'].innerHTML, /ผู้ใช้ตัวอย่าง 1</)
  assert.match(nodes['page-title'].textContent, /ตัวอย่าง/)
  assert.match(nodes['review-description'].textContent, /ไม่ใช่ข้อมูลผู้พักจริง/)
})
test('review navigation without dorm asks user to select a dorm', async () => {
  const nodes = await reviewPage(null)
  assert.match(nodes['page-title'].textContent, /เลือกหอพัก/)
  assert.match(nodes['review-list'].innerHTML, /search.html/)
})
test('unknown review dorm does not show an unrelated hardcoded dorm', async () => {
  const nodes = await reviewPage('missing')
  assert.match(nodes['page-title'].textContent, /ไม่พบหอพัก/)
})
test('live catalog does not present sample reviews as real reviews', async () => {
  const nodes = await reviewPage('baansuan', [{ id: 'baansuan', name: 'บ้านสวน', reviewsAvailable: false }])
  assert.match(nodes['review-description'].textContent, /โหลดรีวิวไม่สำเร็จ/)
  assert.match(nodes['dorm-card'].innerHTML, /writereview.html\?id=baansuan/)
  assert.equal(nodes['review-results'].hidden, true)
  assert.equal(nodes['review-list'], undefined)
})

test('direct review URLs show map-only ratings and keep empty rentals open for writing', async () => {
  const dorms = [
    { id: 'map-only', name: 'อาคาร', isMappedPlace: true, reviews: [{ rating: 4, author: 'สมาชิก', text: 'ประสบการณ์ที่อาคารนี้', date: '2026-11-19' }], reviewsAvailable: true },
    { id: 'rental', name: 'หอพัก', min: null, reviews: [], reviewsAvailable: true },
  ]
  const mapped = await reviewPage('map-only', dorms)
  assert.match(mapped['dorm-card'].innerHTML, /dorm.html\?id=map-only/)
  assert.match(mapped['dorm-card'].innerHTML, /writereview.html\?id=map-only/)
  assert.match(mapped['score'].innerHTML, /4\.0/)
  assert.match(mapped['list-title'].textContent, /รีวิวทั้งหมด 1/)
  assert.match(mapped['review-list'].innerHTML, /ประสบการณ์ที่อาคารนี้/)

  const rental = await reviewPage('rental', dorms)
  assert.match(rental['review-list'].innerHTML, /ยังไม่มีรีวิว/)
  assert.match(rental['dorm-card'].innerHTML, /writereview.html\?id=rental/)
})

async function writePage({ mapped = false, signedIn = true } = {}) {
  const id = mapped ? 'map-only' : 'rental'
  const feedback = {}, submit = { disabled: true }, nodes = {}
  const form = {
    hidden: true,
    querySelector: () => submit,
    addEventListener(name, handler) { this[name] = handler },
    append() {},
  }
  const fields = { rating: '5', body: ' เข้าพักแล้ว ', consent: 'on' }
  const writes = [], authChecks = []
  const location = { search: '?' + new URLSearchParams({ id }) }
  const node = selector => nodes[selector] ||= {}
  const sandbox = {
    URLSearchParams, location,
    FormData: function () { return Object.entries(fields) },
    document: {
      getElementById: key => key === 'review-status' ? feedback : node(key),
      querySelector: selector => selector === '.review-form' ? form : node(selector),
      querySelectorAll: () => [node('.dormDetail a'), node('.back-link')],
    },
    Hornaidee: {
      catalogConfig: { mode: 'supabase' },
      waitForAuth: async () => ({ requireAuth: async () => {
        authChecks.push(id)
        if (signedIn) return { id: 'member' }
        location.href = 'login.html?' + new URLSearchParams({ returnTo: 'writereview.html?id=' + id })
        return null
      } }),
      integrations: { checkLogin: async () => signedIn, submitReview: async value => writes.push(value) },
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(root, 'catalog-api.js'), 'utf8'), sandbox)
  sandbox.Hornaidee.catalogApi.createReader = () => ({ getReviewDorm: async (selectedId, { includeSummary }) => {
    assert.equal(selectedId, id)
    assert.equal(includeSummary, true)
    return { id, name: 'ที่พัก', catalog_status: mapped ? 'mapped' : 'rental_listing',
      price_min: mapped ? null : 3500, price_max: mapped ? null : 4000,
      dorm_universities: [
        { distance_km: 2, university: { short_name: 'มหาวิทยาลัยอื่น' } },
        { distance_km: 0.797, university: { short_name: 'มจธ. (บางมด)' } },
      ],
    }
  } })
  await vm.runInContext(fs.readFileSync(path.join(root, 'writeReview.js'), 'utf8'), sandbox)
  return { form, submit, feedback, fields, writes, authChecks, location, summary: nodes['.dorm-summary p'] }
}

test('direct write URLs require sign-in and preserve the selected property as return destination', async () => {
  for (const mapped of [true, false]) {
    const id = mapped ? 'map-only' : 'rental'
    const page = await writePage({ mapped, signedIn: false })
    assert.deepEqual(page.authChecks, [id])
    assert.equal(page.submit.disabled, true)
    assert.equal(page.form.hidden, true)
    assert.equal(new URLSearchParams(page.location.href.split('?')[1]).get('returnTo'), 'writereview.html?id=' + id)
  }
})

test('eligible members can submit from the protected form after validation', async () => {
  const page = await writePage({ mapped: true })
  assert.equal(page.form.hidden, false)
  assert.equal(page.submit.disabled, false)
  assert.equal(page.feedback.textContent, '')
  assert.equal(page.summary.textContent, 'อาคารพักอาศัยจากแผนที่ · 0.8 กม. จาก มจธ. (บางมด) · ยังไม่มีข้อมูลราคา')
  page.fields.consent = ''
  await page.form.submit({ preventDefault() {} })
  assert.deepEqual(page.writes, [])
  assert.match(page.feedback.textContent, /ยืนยันประสบการณ์/)
  page.fields.consent = 'on'
  await page.form.submit({ preventDefault() {} })
  assert.equal(page.writes.length, 1)
  assert.equal(page.writes[0].dormId, 'map-only')
  assert.equal(page.writes[0].body, 'เข้าพักแล้ว')
  assert.equal(page.writes[0].experienceConfirmed, true)
  assert.equal(page.location.href, 'dormReview.html?id=map-only')
})
