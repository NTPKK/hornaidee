const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const {build,distance} = require('../scripts/build-housing-places.cjs')
const {mappedAccommodation}=require('../scripts/mapped-accommodation.cjs')
const campus = [{id:'ku',latitude:13.84,longitude:100.57}]
const candidate = (id,name,extra={})=>({id:'osm-way-'+id,osm_url:'https://www.openstreetmap.org/way/'+id,name,kind:'housing_candidate',areas:['ku'],building:'apartments',position:{latitude:13.845,longitude:100.57,kind:'geometry_bbox_center'},...extra})
const snapshot = rows=>({retrieved_at:'2026-11-18T00:00:00Z',candidates:rows})

test('manual mapped imports use the unified catalog, preserve legacy URLs and never invent type or price',()=>{
  const source={id:'osm-way-42',name:'Place',address:null,university_id:'ku',latitude:13.8,longitude:100.5,distance_km:0.5,source_url:'https://www.openstreetmap.org/way/42',observed_at:'2026-11-18T00:00:00Z',source_metadata:{objects:[{id:'osm-way-42'}]}}
  const record=mappedAccommodation(source)
  assert.equal(record.id,'place-osm-way-42')
  assert.equal(record.catalog_status,'mapped')
  assert.equal(record.type,null)
  assert.equal(record.price_min,null)
  assert.equal(record.price_max,null)
  assert.equal(record.primary_university_id,'ku')
  assert.deepEqual(record.source_metadata.housing_place_original,{...source,rental_confirmed:false})
  assert.throws(()=>mappedAccommodation({...source,rental_confirmed:true}),/confirmation/)
  assert.throws(()=>mappedAccommodation({...source,source_url:'https://www.openstreetmap.org/way/99'}),/mismatch/)
})
test('bulk place selection excludes unnamed blocks and businesses and merges neighboring towers without inventing rents',()=>{
  const rows=[candidate(1,'อาคาร A'),candidate(2,'A'),candidate(3,'สวนกล้วยไม้'),candidate(4,'Residence cafe',{amenity:'cafe'}),candidate(5,'Plum condo ตึก A'),candidate(6,'Plum condo ตึก B')]
  const result=build(snapshot(rows),{listings:[]},campus)
  assert.equal(result.places.length,1)
  assert.equal(result.rejected.length,4)
  assert.equal(result.places[0].source_metadata.objects.length,2)
  assert.equal(result.places[0].source_metadata.price_known,false)
  assert.equal(result.places[0].price_min,undefined)
  assert.equal(result.places[0].source_metadata.rental_confirmed,false)
  assert.equal(result.places[0].distance_km,0.556)
  assert.equal(distance(campus[0],campus[0]),0)
})
test('reviewed catalog IDs do not become extra places and untrusted source mismatches fail even on a merged tower',()=>{
  const row=candidate(1,'Known Residence')
  assert.equal(build(snapshot([row]),{listings:[{osm_id:row.id}]},campus).places.length,0)
  assert.throws(()=>build(snapshot([row,candidate(2,'Known Residence',{osm_url:'javascript:alert(1)'})]),{listings:[]},campus),/mismatch/)
})
test('places are distinct from rental records, escape stored markup and hide duplicates after catalog promotion',()=>{
  const scope={URLSearchParams}
  vm.createContext(scope)
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../catalog-places.js'),'utf8'),scope)
  const api=scope.Hornaidee.housingPlaces
  const row={id:'osm-way-1',name:'<Place>',university_id:'ku',source_url:'https://www.openstreetmap.org/way/1',distance_km:0.5,rental_confirmed:false}
  assert.equal(api.filterPlaces([row],'ku','place').length,1)
  assert.equal(api.filterPlaces([row],'kmutt','').length,0)
  assert.equal(api.filterPlaces([row],'ku','',[{sourceMetadata:{location_source_url:row.source_url}}]).length,0)
  assert.equal(api.filterPlaces([{...row,source_url:'javascript:alert(1)'}],'','').length,0)
  const html=api.markup(row,s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;'))
  assert.match(html,/&lt;Place&gt;/)
  assert.match(html,/ยังไม่มีข้อมูลค่าเช่า/)
  assert.doesNotMatch(html,/฿0|data-dorm-id|เขียนรีวิว/)
})
