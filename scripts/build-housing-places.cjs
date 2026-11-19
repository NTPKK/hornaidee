// No credentials or database writes: create an honest, deduplicated bulk import.
const fs = require('node:fs/promises')
const path = require('node:path')
const { quote } = require('./build-catalog-import.cjs')
const root = path.join(__dirname,'..')
const directory = path.join(root,'data/catalog-import')
const generic = /^(?:[a-z]\d*|[0-9๐-๙]+|(?:อาคาร|ตึก|แฟลต|tower|building)\s*[a-z0-9๐-๙. ]*|ตึก\s*\.{2,})$/iu
function canonicalName(name) {
  return name.normalize('NFKC').trim().toLocaleLowerCase('th').replace(/\s*(?:เฟส\s*\d+\s*)?(?:(?:ตึก|อาคาร|tower|building)\s*[a-z0-9๐-๙]+)?\s*$/iu,'').replace(/\s+/g,' ')
}
function distance(a,b) {
  const rad = Math.PI/180
  const lat = (b.latitude-a.latitude)*rad, lon = (b.longitude-a.longitude)*rad
  const h = Math.sin(lat/2)**2 + Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(lon/2)**2
  return 6371.0088*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)))
}
function build(payload, reviewed, campuses) {
  if (!Array.isArray(payload.candidates) || !Number.isFinite(Date.parse(payload.retrieved_at))) throw new Error('Invalid snapshot')
  const approvedIds = new Set(reviewed.listings.map(r=>r.osm_id).filter(Boolean))
  const places = [], rejected = [], ids = new Set()
  for (const c of payload.candidates) {
    if (ids.has(c.id)) throw new Error('Duplicate OSM ID')
    ids.add(c.id)
    const name = typeof c.name === 'string' ? c.name.trim() : ''
    const p = c.position
    const residential = ['apartments','dormitory','hall_of_residence'].includes(c.building) || c.amenity === 'student_accommodation' || /หอพัก|อพาร์|อพาท|แมนชั่น|เรสซิ|คอนโด|apartment|residence|mansion|dormitory/i.test(name)
    if (c.kind !== 'housing_candidate' || !name || generic.test(name) || /สวนกล้วยไม้|โรงแรม|\bhotel\b/i.test(name) || !residential || c.shop || c.office || (c.amenity && c.amenity !== 'student_accommodation') || (c.tourism && c.tourism !== 'apartment') || !p || !Number.isFinite(p.latitude) || !Number.isFinite(p.longitude) || Math.abs(p.latitude)>90 || Math.abs(p.longitude)>180 || !/^osm-(node|way|relation)-\d+$/.test(c.id)) {
      rejected.push({id:c.id,name,reason:'Not a clearly named mapped residential place with usable coordinates'})
      continue
    }
    const key = canonicalName(name)
    const sourceUrl = 'https://www.openstreetmap.org/' + c.id.replace('osm-','').replace('-', '/')
    if (c.osm_url !== sourceUrl) throw new Error('OSM identity/source mismatch')
    const campus = campuses.filter(u=>c.areas?.includes(u.id)).sort((a,b)=>distance(p,a)-distance(p,b))[0]
    if (!campus) { rejected.push({id:c.id,name,reason:'Outside selected areas'}); continue }
    const existing = places.find(row=>row.name_key===key && distance(row,p)<0.5)
    const evidence = {id:c.id,name,url:c.osm_url,already_in_catalog:approvedIds.has(c.id)}
    if (existing) { existing.source_metadata.objects.push(evidence); continue }
    const address = Object.values(c.address || {}).filter(v=>typeof v==='string'&&v.trim()).join(' ') || null
    places.push({id:c.id,name,name_key:key,university_id:campus.id,latitude:p.latitude,longitude:p.longitude,
      distance_km:Number(distance(p,campus).toFixed(3)),address,source_url:sourceUrl,observed_at:payload.retrieved_at,
      source_metadata:{objects:[evidence],location_kind:p.kind,source_timestamp:c.source_timestamp,
        attribution:'© OpenStreetMap contributors',license:'ODbL-1.0',distance_basis:'straight_line_to_campus_reference',
        rental_confirmed:false,price_known:false,note:'สถานที่จากแผนที่ ยังไม่ยืนยันการให้เช่า ค่าเช่า หรือห้องว่าง ระยะทางเป็นเส้นตรงถึงจุดอ้างอิงมหาวิทยาลัย ไม่ใช่เส้นทางเดินทาง'},
    })
  }
  // Confirmed listings stay in dorms. Deduplicate multi-building projects before counting.
  const visible = places.filter(p=>!p.source_metadata.objects.some(o=>o.already_in_catalog))
  return {places:visible,rejected,merged_objects:places.reduce((sum,p)=>sum+p.source_metadata.objects.length-1,0)}
}
async function main() {
  const read = async file=>JSON.parse(await fs.readFile(file,'utf8'))
  const baseline = path.join(directory,'2026-11-18')
  let snapshotPath = path.join(baseline,'osm-candidates.json')
  try {
    const latest = await read(path.join(directory,'collected/latest.json'))
    if (!/^\d{4}-\d{2}-\d{2}$/.test(latest.date)) throw new Error('Invalid latest date')
    snapshotPath = path.join(directory,'collected',latest.date,'osm-candidates.json')
  } catch(error) { if(error.code!=='ENOENT')throw error }
  const payload = await read(snapshotPath), reviewed = await read(path.join(baseline,'reviewed-listings.json'))
  const campusData = await read(path.join(baseline,'public-catalog.json'))
  const result = build(payload,reviewed,campusData.universities)
  const {mappedAccommodation}=require('./mapped-accommodation.cjs')
  const sql = ['-- Manual mapped-record import into unified dorms; requires the consolidation migration.','begin;',"set local lock_timeout='5s';"]
  for(const row of result.places) {
    const d=mappedAccommodation(row)
    sql.push(`insert into public.dorms(id,name,type,description,address,price_min,price_max,primary_university_id,latitude,longitude,is_sample,catalog_status,source_metadata) select ${[d.id,d.name].map(quote).join(',')},null,${[d.description,d.address].map(quote).join(',')},null,null,${quote(d.primary_university_id)},${d.latitude},${d.longitude},false,'mapped',${quote(JSON.stringify(d.source_metadata))}::jsonb where not exists(select 1 from public.dorms where source_metadata->>'location_source_url'=${quote(row.source_url)}) on conflict(id) do nothing;`)
    sql.push(`insert into public.dorm_universities(dorm_id,university_id,distance_km) select ${[d.id,row.university_id].map(quote).join(',')},${row.distance_km} where exists(select 1 from public.dorms where id=${quote(d.id)} and catalog_status='mapped') on conflict(dorm_id,university_id) do nothing;`)
  }
  sql.push('commit;')
  const out = path.join(directory,'bulk-places')
  await fs.mkdir(out,{recursive:true})
  const summary = {snapshot:snapshotPath,input:payload.candidates.length,places:result.places.length,by_university:Object.fromEntries(campusData.universities.map(u=>[u.id,result.places.filter(p=>p.university_id===u.id).length])),merged_objects:result.merged_objects,rejected:result.rejected.length,note:'Prepared SQL; not proof of database import. No prices, photos or rental availability are inferred.'}
  await fs.writeFile(path.join(out,'import-places.sql'),sql.join('\n')+'\n')
  await fs.writeFile(path.join(out,'housing-places.json'),JSON.stringify({...summary,license:'https://www.openstreetmap.org/copyright',listings:result.places,rejections:result.rejected},null,2)+'\n')
  await fs.writeFile(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n')
  console.log(JSON.stringify(summary,null,2))
}
module.exports = { build, canonicalName, distance }
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1})
