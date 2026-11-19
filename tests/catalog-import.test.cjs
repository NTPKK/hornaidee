const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { normalize, position } = require('../scripts/collect-osm-housing.cjs')
const { build, quote } = require('../scripts/build-catalog-import.cjs')
const folder = path.join(__dirname,'../data/catalog-import/2026-11-18')
const reviewed = JSON.parse(fs.readFileSync(path.join(folder,'reviewed-listings.json')))
const candidates = JSON.parse(fs.readFileSync(path.join(folder,'osm-candidates.json')))
test('OSM queue rejects partial results and duplicate identities and does not infer rental facts', () => {
  assert.throws(()=>normalize({elements:[],remark:'timeout'}),/Incomplete/)
  const row = {type:'way',id:1,center:{lat:13.8,lon:100.5},tags:{name:'Apartment',building:'apartments',website:'javascript:alert(1)'}}
  assert.throws(()=>normalize({elements:[row,row]}),/Duplicate/)
  const [result] = normalize({elements:[row]})
  assert.equal(result.rental_verified,false)
  assert.equal(result.price_min,null)
  assert.equal(result.website,null)
  assert.deepEqual(result.amenities,[])
  assert.equal(result.position.kind,'geometry_bbox_center')
  assert.equal(position({type:'node',lat:null,lon:100}),null)
  assert.equal(position({type:'node',lat:'13',lon:100}),null)
})
test('reviewed import keeps unknown coordinates null and labels historical price and distance evidence', () => {
  const result = build(reviewed,candidates)
  assert.equal(result.listings.length,9)
  const missing = result.listings.find(r=>r.id==='baan-sritara-kmutt')
  assert.equal(missing.latitude,null)
  assert.equal(missing.longitude,null)
  assert.equal(missing.source_metadata.location_source_url,null)
  for(const row of result.listings) {
    assert.equal(row.source_metadata.current_rate_confirmed,false)
    assert.equal(row.source_metadata.availability_confirmed,false)
    assert.ok(row.source_metadata.distance_note)
  }
  assert.equal(result.listings.find(r=>r.id==='grand-nivadee-ku').source_metadata.price_source_year,2024)
  const listing = result.listings.find(r=>r.id==='bangmod-place-kmutt')
  assert.equal(listing.source_metadata.price_source_year,null)
  assert.match(listing.source_metadata.note,/ไม่ระบุปี/)
  assert.equal(listing.source_metadata.distance_basis,'listing_published_reference')
  assert.equal(result.listings.find(r=>r.id==='loft-17-residence-kmutt').source_metadata.source_type,'rental_listing')
  assert.match(result.sql,/on conflict \(id\) do nothing/)
  assert.doesNotMatch(result.sql,/insert into public\.(profiles|users|reviews|favorites)\b/i)
  assert.doesNotMatch(result.sql,/\b(drop|delete|truncate|disable row level security)\b/i)
  assert.equal(result.sql,build(reviewed,candidates).sql)
})
test('review gate rejects incomplete prices, source URLs, distances and unmatched OSM evidence', () => {
  for(const [key,value] of [['price_min',null],['price_min',-1],['price_max',1],['source_url','javascript:alert(1)'],['distance_km',null],['osm_id','osm-way-0']]) {
    const input = structuredClone(reviewed)
    input.listings[0][key] = value
    assert.throws(()=>build(input,candidates),undefined,key)
  }
  assert.equal(quote("O'Brien"),"'O''Brien'")
})
test('new daily evidence has its own check date without changing historic listing dates', () => {
  const input = structuredClone(reviewed)
  input.listings[3].checked_at = '2027-01-02'
  input.listings[3].price_source_year = 2027
  const result = build(input,candidates)
  assert.equal(result.listings[3].source_metadata.checked_at,'2027-01-02')
  assert.equal(result.listings[0].source_metadata.checked_at,'2026-11-18')
  input.listings[3].checked_at = '2027-02-30'
  assert.throws(()=>build(input,candidates),/check date/)
})
