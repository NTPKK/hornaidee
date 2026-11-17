const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const sandbox = { URL, URLSearchParams }
vm.createContext(sandbox)
for (const file of ['catalog-data.js', 'catalog-map.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), sandbox)
const { mapLinks, renderUniversityMap } = sandbox.Hornaidee.catalogMap

test('searches nearby dorms at KMUTT Bangmod without inventing dorm coordinates', () => {
  const links = mapLinks(sandbox.Hornaidee.universities[0])
  const embed = new URL(links.embed)
  assert.equal(embed.origin, 'https://www.google.com')
  assert.equal(embed.searchParams.get('output'), 'embed')
  assert.equal(embed.searchParams.get('q'), 'หอพักใกล้ มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี บางมด')
  assert.equal(new URL(links.external).searchParams.get('api'), '1')
})
test('retains exact Bangkhen campus dorm-search metadata for database rows', () => {
  const links = mapLinks({ id: 'ku', name: 'มหาวิทยาลัยเกษตรศาสตร์' })
  assert.equal(new URL(links.embed).searchParams.get('q'), 'หอพักใกล้ มหาวิทยาลัยเกษตรศาสตร์ บางเขน กรุงเทพมหานคร')
  assert.equal(new URL(links.external).searchParams.get('query'), new URL(links.embed).searchParams.get('q'))
})
test('missing/invalid coordinates never coerce to 0,0 and query text cannot alter origin', () => {
  assert.equal(mapLinks(null), null)
  assert.equal(mapLinks({}), null)
  for (const latitude of [null, '', '13', NaN, Infinity, 91]) {
    const link = mapLinks({ name: 'Campus & output=bad', latitude, longitude: 100 })
    const url = new URL(link.embed)
    assert.equal(url.searchParams.get('q'), 'หอพักใกล้ Campus & output=bad')
    assert.equal(url.searchParams.get('output'), 'embed')
    assert.equal(url.origin, 'https://www.google.com')
  }
})
test('selection changes map, and selecting all universities clears previous campus', () => {
  const nodes = {}
  for (const id of ['university-map', 'map-empty', 'map-university']) {
    nodes[id] = { hidden: false, attrs: {}, getAttribute(k) { return this[k] }, removeAttribute(k) { delete this[k] } }
  }
  const doc = { getElementById: id => nodes[id] }
  renderUniversityMap(sandbox.Hornaidee.universities[0], doc)
  const first = nodes['university-map'].src
  assert.equal(nodes['map-empty'].hidden, true)
  renderUniversityMap(sandbox.Hornaidee.universities[1], doc)
  assert.notEqual(nodes['university-map'].src, first)
  assert.match(nodes['university-map'].title, /บางเขน/)
  renderUniversityMap(null, doc)
  assert.equal(nodes['university-map'].hidden, true)
  assert.equal(nodes['university-map'].src, undefined)
  assert.equal(nodes['map-empty'].hidden, false)
})
