const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
function setup(extra = {}) {
  const sandbox = { URL, URLSearchParams, SUPABASE_CONFIG: { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' }, ...extra }
  vm.createContext(sandbox)
  for (const file of ['catalog-data.js', 'catalog-config.js', 'catalog-map-markers.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox)
  return sandbox.Hornaidee
}
const item = { id: 'test', name: '<Test>', latitude: 13.8, longitude: 100.5, min: 4200, distances: { ku: 0.5 }, reviews: [{ rating: 4 }, { rating: 5 }] }
test('only validated coordinates and correct university can produce marker data', () => {
  const api = setup().mapMarkers
  assert.equal(api.markerData({ ...item, latitude: null }, 'ku'), null)
  assert.equal(api.markerData({ ...item, latitude: '13.8' }, 'ku'), null)
  assert.equal(api.markerData({ ...item, latitude: 91 }, 'ku'), null)
  assert.equal(api.markerData(item, 'kmutt'), null)
  const data = api.markerData(item, 'ku')
  assert.equal(data.average, 4.5)
  assert.equal(data.count, 2)
  assert.equal(data.price, 4200)
  assert.equal(data.distance, 0.5)
})
test('unavailable reviews never reuse mock rating, and invalid prices are not displayed', () => {
  const data = setup().mapMarkers.markerData({ ...item, min: NaN, reviewsAvailable: false }, 'ku')
  assert.equal(data.average, null)
  assert.equal(data.count, null)
  assert.equal(data.price, null)
})
test('card uses text nodes, actual calculated rating/price and sample disclosure', () => {
  const api = setup().mapMarkers
  const doc = { createElement: () => ({ children: [], append(...items) { this.children.push(...items) } }) }
  const card = api.buildCard(api.markerData({ ...item, isSample: true }, 'ku'), doc)
  assert.equal(card.children[0].textContent, '★ 4.5 <Test>')
  assert.match(card.children[1].textContent, /500 ม.*4,200/)
  assert.match(card.children[2].textContent, /2 รีวิว.*ข้อมูลตัวอย่าง/)
  assert.equal(card.innerHTML, undefined)
})
test('no key means no SDK load, leaving existing iframe available', async () => {
  const nodes = { 'dorm-map': {}, 'map-marker-status': {} }
  const api = setup({ document: { getElementById: id => nodes[id], createElement() { throw new Error('Must not load SDK') } } })
  await api.mapMarkers.render(api.universities[1])
  assert.equal(nodes['dorm-map'].hidden, true)
  assert.match(nodes['map-marker-status'].textContent, /API key/)
})
test('SDK markers use real coordinate data and click opens corresponding dorm details', async () => {
  const nodes = { 'dorm-map': {}, 'map-marker-status': {}, 'university-map': {} }, created = [], location = {}
  const doc = { getElementById: id => nodes[id], createElement: () => ({ append() {} }) }
  const google = { maps: {
    Map: class { fitBounds() {} }, LatLngBounds: class { extend() {} }, event: { addListenerOnce() {} },
    marker: { AdvancedMarkerElement: class { constructor(options) { Object.assign(this, options); created.push(this) } addEventListener(_, fn) { this.click = fn } } },
  } }
  const api = setup({ document: doc, google, location })
  api.catalogConfig.googleMapsApiKey = 'test-not-real'
  api.dorms = [item]
  await api.mapMarkers.render(api.universities[1])
  assert.equal(created.length, 1)
  assert.equal(created[0].position.lat, 13.8)
  assert.equal(nodes['university-map'].hidden, true)
  created[0].click()
  assert.equal(location.href, 'dorm.html?id=test&university=ku')
  await api.mapMarkers.render(null)
  assert.equal(created[0].map, null)
  assert.equal(nodes['dorm-map'].hidden, true)
})
