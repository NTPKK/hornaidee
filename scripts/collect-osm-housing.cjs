// Run with Node 22+: node scripts/collect-osm-housing.cjs [--refresh] [--scheduled] [--backup]
// Collects a small offline review queue only. Never writes to Supabase or imports prices.
const fs = require('node:fs/promises')
const path = require('node:path')
const dataRoot = path.join(__dirname, '..', 'data', 'catalog-import')
const endpoint = process.argv.includes('--backup') ? 'https://overpass.private.coffee/api/interpreter' : 'https://overpass-api.de/api/interpreter'
const areas = [
  { id: 'kmutt', label: 'KMUTT Bangmod search area', bbox: [13.625, 100.475, 13.685, 100.525] },
  { id: 'ku', label: 'KU Bangkhen search area', bbox: [13.82, 100.54, 13.885, 100.61] },
]
const clauses = areas.flatMap(area => [
  `nwr(${area.bbox.join(',')})[amenity=university];`,
  `nwr(${area.bbox.join(',')})[building~"^(dormitory|hall_of_residence|apartments)$"];`,
  `nwr(${area.bbox.join(',')})[amenity=student_accommodation];`,
  `nwr(${area.bbox.join(',')})[~"^name(:th|:en)?$"~"หอพัก|อพาร์|อพาท|แมนชั่น|เรสซิ|คอนโด|apartment|residence|mansion|dormitory",i];`,
])
const query = `[out:json][timeout:25][maxsize:16777216];(${clauses.join('')});out center tags;`

function position(element) {
  const point = element.type === 'node' ? element : element.center
  if (!point || typeof point.lat !== 'number' || typeof point.lon !== 'number' || !Number.isFinite(point.lat) || !Number.isFinite(point.lon) || Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180) return null
  return { latitude: point.lat, longitude: point.lon, kind: element.type === 'node' ? 'mapped_node' : 'geometry_bbox_center' }
}
function website(tags) {
  const input = tags.website || tags['contact:website']
  if (!input) return null
  try { const url = new URL(input); return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null } catch { return null }
}
function normalize(payload) {
  if (!payload || !Array.isArray(payload.elements) || payload.remark) throw new Error('Incomplete Overpass response; no candidates published')
  const seen = new Set()
  return payload.elements.map(element => {
    if (!['node','way','relation'].includes(element.type) || !Number.isSafeInteger(element.id)) throw new Error('Invalid OSM identity')
    const id = `osm-${element.type}-${element.id}`
    if (seen.has(id)) throw new Error('Duplicate OSM identity')
    seen.add(id)
    const tags = element.tags || {}, point = position(element)
    const name = tags['name:th'] || tags.name || tags['name:en'] || null
    const campus = tags.amenity === 'university'
    return {
      id, osm_url: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      source: 'OpenStreetMap', source_license: 'ODbL-1.0', source_timestamp: payload.osm3s?.timestamp_osm_base || null,
      kind: campus ? 'university_candidate' : 'housing_candidate', name,
      areas: areas.filter(area => point && point.latitude >= area.bbox[0] && point.latitude <= area.bbox[2] && point.longitude >= area.bbox[1] && point.longitude <= area.bbox[3]).map(area => area.id),
      position: point, website: website(tags), building: tags.building || null,
      amenity: tags.amenity || null, tourism: tags.tourism || null, shop: tags.shop || null, office: tags.office || null,
      address: Object.fromEntries(Object.entries(tags).filter(([key]) => key.startsWith('addr:'))),
      price_min: null, price_max: null, amenities: [], images: [],
      status: 'needs_review',
      missing: [...(!name ? ['name'] : []), ...(!point ? ['coordinates'] : []), ...(campus ? [] : ['verified_monthly_rent','rental_type','verified_address','university_distance'])],
      // Apartments include owner-occupied buildings. Do not assume that they offer rentals.
      rental_verified: false,
    }
  })
}
function bangkokDay(now) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error('Invalid collection date')
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}
function changes(previous, current) {
  const before = new Map(previous.map(row => [row.id,row]))
  const after = new Map(current.map(row => [row.id,row]))
  const facts = row => JSON.stringify([row.name,row.kind,row.position,row.website,row.building,row.address,row.amenity,row.tourism,row.shop,row.office])
  return {
    added: current.filter(row => !before.has(row.id)).map(row => row.id),
    changed: current.filter(row => before.has(row.id) && facts(before.get(row.id)) !== facts(row)).map(row => row.id),
    removed: previous.filter(row => !after.has(row.id)).map(row => row.id),
  }
}
async function collect({ scheduled = false, refresh = false, now = new Date(), request = fetch, rootDirectory = dataRoot } = {}) {
  // Scheduled snapshots never overwrite the reviewed baseline or SQL files.
  const day = bangkokDay(now)
  const output = path.join(rootDirectory, ...(scheduled ? ['collected', day] : ['2026-11-18']))
  const latestPath = path.join(rootDirectory,'collected','latest.json')
  let previous
  if (scheduled) {
    try {
      const latest = JSON.parse(await fs.readFile(latestPath,'utf8'))
      if (!/^\d{4}-\d{2}-\d{2}$/.test(latest.date)) throw new Error('Invalid previous snapshot date')
      previous = JSON.parse(await fs.readFile(path.join(rootDirectory,'collected',latest.date,'osm-candidates.json'),'utf8')).candidates
    } catch (error) { if (error.code !== 'ENOENT') throw error }
    if (!previous) previous = JSON.parse(await fs.readFile(path.join(rootDirectory,'2026-11-18','osm-candidates.json'),'utf8')).candidates
  }
  await fs.mkdir(output, { recursive: true })
  const rawPath = path.join(output, 'osm-response.json')
  let payload, fetched = false
  if (!refresh) {
    try { payload = JSON.parse(await fs.readFile(rawPath, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  if (!payload) {
    const response = await request(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Hornaidee-Catalog-Research/1.0 (bounded daily campus housing research)' }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(45000) })
    if (!response.ok) throw new Error(`Overpass HTTP ${response.status}; no automatic retries`)
    const text = await response.text()
    if (text.length > 8 * 1024 * 1024) throw new Error('Overpass response exceeds local size limit')
    payload = JSON.parse(text)
    normalize(payload)
    await fs.writeFile(rawPath, JSON.stringify(payload, null, 2) + '\n')
    fetched = true
  }
  const candidates = normalize(payload)
  const result = {
    retrieved_at: fetched ? now.toISOString() : (await fs.stat(rawPath)).mtime.toISOString(), endpoint, query, areas,
    attribution: '© OpenStreetMap contributors', license: 'https://www.openstreetmap.org/copyright',
    note: 'Review queue only; not verified rentals. No prices, photos, amenities or campus matches are inferred. Building centers are not entrances. See source URLs before using records.',
    candidates,
  }
  await fs.writeFile(path.join(output, 'osm-candidates.json'), JSON.stringify(result, null, 2) + '\n')
  const summary = {
    date: day, time_zone: 'Asia/Bangkok', fetched, retrieved_at: result.retrieved_at,
    candidates: candidates.length, namedHousing: candidates.filter(c => c.kind === 'housing_candidate' && c.name).length,
    output, source_timestamp: payload.osm3s?.timestamp_osm_base || null,
  }
  if (scheduled) {
    summary.changes = changes(previous,candidates)
    await fs.writeFile(path.join(output,'collection-summary.json'),JSON.stringify(summary,null,2)+'\n')
    // Publish the pointer only after a complete validated snapshot is saved.
    const temporary = latestPath + '.tmp'
    await fs.writeFile(temporary,JSON.stringify(summary,null,2)+'\n')
    await fs.rename(temporary,latestPath)
  }
  return summary
}
module.exports = { position, normalize, areas, query, collect, bangkokDay, changes }
if (require.main === module) collect({ scheduled: process.argv.includes('--scheduled'), refresh: process.argv.includes('--refresh') }).then(result=>console.log(JSON.stringify(result,null,2))).catch(error => { console.error(error.message); process.exitCode = 1 })
