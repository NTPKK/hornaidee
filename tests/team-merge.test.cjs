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
async function reviewPage(id, live = false) {
  const nodes = {}
  const element = () => ({ textContent: '', innerHTML: '', events: {}, addEventListener(k, f) { this.events[k] = f } })
  const sandbox = { URLSearchParams, location: { search: id === null ? '' : '?' + new URLSearchParams({ id }) },
    document: { getElementById: key => nodes[key] ||= element() }, console: { error() {} },
    fetch: async () => { throw new Error('Unexpected legacy API call') } }
  vm.createContext(sandbox)
  vm.runInContext(fs.readFileSync(path.join(root, 'catalog-data.js'), 'utf8'), sandbox)
  sandbox.Hornaidee.catalogConfig = { mode: live ? 'supabase' : 'mock' }
  if (live) sandbox.Hornaidee.catalogApi = { createReader: () => ({ load: async () => sandbox.Hornaidee }) }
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
  const nodes = await reviewPage('baansuan', true)
  assert.match(nodes['list-title'].textContent, /ยังไม่เชื่อม/)
  assert.equal(nodes['review-list'], undefined)
})
