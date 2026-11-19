// Offline SQL/report generator only. It never has database credentials or executes SQL.
const fs = require('node:fs/promises')
const path = require('node:path')
const folder = path.join(__dirname, '..', 'data', 'catalog-import', '2026-11-18')
const quote = value => value == null ? 'null' : "'" + String(value).replaceAll("'", "''") + "'"
const slug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value)
function source(url) {
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('Source must use HTTPS')
  return parsed.href
}
function build(reviewed, candidates) {
  const lookup = new Map(candidates.candidates.map(c => [c.id, c]))
  const universities = new Map(), ids = new Set(), amenities = new Set(reviewed.amenities.map(a => a.id))
  for (const row of reviewed.universities) {
    if (!slug(row.id) || universities.has(row.id) || !row.name || !row.short_name || !row.address) throw new Error('Invalid university')
    source(row.source_url)
    const point = row.osm_id ? lookup.get(row.osm_id)?.position : row
    if (!point || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude)) throw new Error('Missing verified campus coordinate')
    universities.set(row.id, { ...row, latitude: point.latitude, longitude: point.longitude })
  }
  const listings = reviewed.listings.map(row => {
    if (!slug(row.id) || ids.has(row.id)) throw new Error('Invalid/duplicate listing ID')
    ids.add(row.id)
    if (!row.name?.trim() || !row.address?.trim() || !row.description?.trim() || !['dorm','condo'].includes(row.type) || !universities.has(row.university_id)) throw new Error('Incomplete reviewed listing')
    const checkedAt = row.checked_at || reviewed.reviewed_at
    if (typeof checkedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(checkedAt) || !Number.isFinite(Date.parse(checkedAt)) || new Date(checkedAt).toISOString().slice(0,10) !== checkedAt) throw new Error('Invalid listing check date')
    if (![row.price_min,row.price_max].every(n => Number.isSafeInteger(n) && n > 0 && n <= 2147483647) || row.price_max < row.price_min || row.price_basis !== 'THB/month/room') throw new Error('Invalid monthly rental price or unit')
    if (!(row.price_source_year === null && row.source_type === 'rental_listing') && (!Number.isInteger(row.price_source_year) || row.price_source_year < 2000 || row.price_source_year > Number(checkedAt.slice(0,4)))) throw new Error('Missing price source year')
    if (!Number.isFinite(row.distance_km) || row.distance_km < 0 || row.distance_km > 99999 || !['university_published_reference','listing_published_reference','listing_straight_line'].includes(row.distance_basis)) throw new Error('Unverified university distance')
    const sourceType = row.source_type || 'university_document'
    if (!['university_document','rental_listing'].includes(sourceType)) throw new Error('Invalid source type')
    if (row.amenity_ids.some(a => !amenities.has(a))) throw new Error('Unknown amenity')
    const osm = row.osm_id ? lookup.get(row.osm_id) : null
    if (row.osm_id && (!osm?.position || osm.kind !== 'housing_candidate')) throw new Error('Missing OSM location evidence')
    const note = `ราคาอ้างอิง${sourceType === 'rental_listing' ? 'ประกาศ' : 'เอกสาร'}${row.price_source_year === null ? ' (ไม่ระบุปี)' : 'ปี ' + (row.price_source_year + 543)} · กรุณายืนยันราคากับผู้ให้เช่า`
    return { ...row, latitude: osm?.position.latitude ?? null, longitude: osm?.position.longitude ?? null, source_metadata: {
      source_url: source(row.source_url), source_page: row.source_page, source_type: sourceType,
      checked_at: checkedAt, price_source_year: row.price_source_year, price_basis: row.price_basis,
      current_rate_confirmed: false, availability_confirmed: false, note,
      distance_basis: row.distance_basis, distance_note: row.distance_basis === 'university_published_reference' ? 'ระยะทางอ้างอิงเอกสารมหาวิทยาลัย ไม่ใช่เส้นทางที่คำนวณสด' : row.distance_basis === 'listing_straight_line' ? 'ระยะเส้นตรงตามประกาศ ไม่ใช่ระยะเดินทาง' : 'ระยะทางอ้างอิงประกาศ ไม่ใช่เส้นทางที่คำนวณสด',
      location_source_url: osm?.osm_url ?? null, location_kind: osm?.position.kind ?? null,
      location_attribution: osm ? '© OpenStreetMap contributors' : null,
      location_license: osm ? 'ODbL-1.0' : null,
    } }
  })
  const sql = [
    '-- Generated from reviewed-listings.json. No users, profiles, reviews or favorites are inserted.',
    '-- Sources and source-year notes are mandatory. OSM coordinates: © OpenStreetMap contributors, ODbL.',
    'begin;', "set local lock_timeout='5s';",
    "alter table public.dorms add column if not exists source_metadata jsonb not null default '{}'::jsonb;",
  ]
  for (const u of universities.values()) sql.push(`insert into public.universities(id,name,short_name,address,latitude,longitude) values (${[u.id,u.name,u.short_name,u.address].map(quote).join(',')},${u.latitude},${u.longitude}) on conflict (id) do nothing;`)
  for (const a of reviewed.amenities) sql.push(`insert into public.amenities(id,label) values (${quote(a.id)},${quote(a.label)}) on conflict (id) do nothing;`)
  for (const row of listings) {
    // Never overwrite an existing listing with the same ID but a different identity.
    sql.push(`do $guard$ begin if exists(select 1 from public.dorms where id=${quote(row.id)} and (name<>${quote(row.name)} or address<>${quote(row.address)})) then raise exception 'Existing listing identity conflicts: %', ${quote(row.id)}; end if; end $guard$;`)
    sql.push(`insert into public.dorms(id,name,type,address,description,price_min,price_max,primary_university_id,latitude,longitude,is_sample,source_metadata) values (${[row.id,row.name,row.type,row.address,row.description].map(quote).join(',')},${row.price_min},${row.price_max},${quote(row.university_id)},${row.latitude ?? 'null'},${row.longitude ?? 'null'},false,${quote(JSON.stringify(row.source_metadata))}::jsonb) on conflict (id) do nothing;`)
    sql.push(`insert into public.dorm_universities(dorm_id,university_id,distance_km) values (${quote(row.id)},${quote(row.university_id)},${row.distance_km}) on conflict (dorm_id,university_id) do nothing;`)
    for (const a of row.amenity_ids) sql.push(`insert into public.dorm_amenities(dorm_id,amenity_id) values (${quote(row.id)},${quote(a)}) on conflict (dorm_id,amenity_id) do nothing;`)
  }
  sql.push("notify pgrst, 'reload schema';", 'commit;')
  const imported = new Set(listings.map(r => r.osm_id).filter(Boolean))
  const pending = candidates.candidates.filter(c => c.kind === 'housing_candidate' && !imported.has(c.id))
  return { sql: sql.join('\n')+'\n', listings, universities: [...universities.values()], pending }
}
async function main() {
  const reviewed = JSON.parse(await fs.readFile(path.join(folder,'reviewed-listings.json'),'utf8'))
  const candidates = JSON.parse(await fs.readFile(path.join(folder,'osm-candidates.json'),'utf8'))
  const result = build(reviewed,candidates)
  await fs.writeFile(path.join(folder,'import-reviewed.sql'),result.sql)
  const publicData = { checked_at: reviewed.reviewed_at, attribution: 'Coordinates © OpenStreetMap contributors', license: 'https://www.openstreetmap.org/copyright', note: reviewed.review_scope, universities:result.universities, listings:result.listings }
  await fs.writeFile(path.join(folder,'public-catalog.json'),JSON.stringify(publicData,null,2)+'\n')
  const summary = {
    collected: candidates.candidates.length, housing_candidates: candidates.candidates.filter(c=>c.kind==='housing_candidate').length,
    named_housing_candidates: candidates.candidates.filter(c=>c.kind==='housing_candidate'&&c.name).length,
    ready_for_import: result.listings.map(r=>({id:r.id,name:r.name,university:r.university_id,price_min:r.price_min,price_max:r.price_max,source_year:r.price_source_year,has_coordinates:r.latitude!==null})),
    pending_housing: result.pending.length, held: reviewed.held_for_review,
    note: 'Prepared SQL, not proof of database import. Re-running the collector uses its cached response unless --refresh is supplied.',
  }
  await fs.writeFile(path.join(folder,'review-summary.json'),JSON.stringify(summary,null,2)+'\n')
  console.log(JSON.stringify(summary,null,2))
}
module.exports = { build, quote }
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1})
