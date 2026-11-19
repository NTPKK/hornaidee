const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {groupCondos,km}=require('../scripts/build-rental-page-import.cjs')
const {objectAt,projectData}=require('../scripts/collect-condo-projects.cjs')
const {rentHubGallery}=require('../scripts/collect-rental-pages.cjs')
const folder=path.join(__dirname,'../data/catalog-import/renthub-review')
test('import never restores excluded photos and preserves reviewed replacements',()=>{
 const {photo}=require('../scripts/build-rental-page-import.cjs')
 const crypto=require('node:crypto')
 const excluded=new Set(require('../data/photo-research/excluded-photo-fingerprints.json').images.map(p=>p.url_sha256))
 const rows=require('../data/catalog-import/renthub-review/reviewed-catalog.json').listings
 for(const r of rows)for(const p of r.source_metadata.photos){
  assert.equal(p.watermark_review,'not_visible')
  assert.ok(!excluded.has(crypto.createHash('sha256').update(p.image_url).digest('hex')))
 }
 assert.equal(photo('renthub-62664-kmutt','https://example.com/unreviewed.jpg','',''),null)
 assert.match(photo('propertyhub-4476-ku','https://example.com/old-cover.jpg','','').local_preview_path,/-clean-1/)
})
function ad(id,price,options={}){return {id,project:{id:'1',slug:'same-project'},postType:'FOR_RENT',propertyType:'CONDO',price:{forRent:{monthly:{type:'AMOUNT',price}}},...options}}
test('condo ranges group exact project IDs, deduplicate ads and exclude sales/daily/invalid rates',()=>{
 const groups=groupCondos([ad('a',9000),ad('a',9000),ad('b',15000),ad('c',2000000,{postType:'FOR_SALE'}),ad('d',null),ad('e',-1),ad('f',800,{price:{forRent:{daily:{price:800}}}})])
 assert.equal(groups.length,1);assert.equal(groups[0].listings.length,2);assert.equal(groups[0].min,9000);assert.equal(groups[0].max,15000)
 assert.throws(()=>groupCondos([ad('a',1),ad('b',2,{project:{id:'1',slug:'different-project'}})]),/identity/)
})
test('project evidence parser handles nested and quoted braces without evaluating JavaScript',()=>{
 assert.deepEqual(objectAt('{"a":"}\\\"","b":{"c":2}}tail',0),{a:'}"',b:{c:2}})
 assert.throws(()=>objectAt('{"a":1',0),/Incomplete/)
 const publicJson='row:["x",{"project":{"id":"1","location":{"lat":13,"lng":100}}}]'
 const html='<script>self.__next_f.push('+JSON.stringify([1,publicJson])+')</script>'
 assert.equal(projectData(html).id,'1');assert.throws(()=>projectData('<html/>'),/not found/)
})
test('RentHub gallery queues only matching, unique originals and preserves publisher watermark flags', () => {
 const property={
  id:'renthub-62664-kmutt',name:'Apartment',source_metadata:{source_name:'RentHub',source_url:'https://www.renthub.in.th/apartment',
    photos:[{image_url:'https://bcdn.renthub.in.th/listing_picture/active.jpg'}]},
 }
 const history=require('../data/catalog-import/renthub-review/kmutt-pages.json')
 const rejected=history.pages.flatMap(page=>page.listings).find(row=>row.id==='62664').coverPicture
 const pictures=[
  {position:1,pictureUrl:rejected,watermark:true},
  {position:2,pictureUrl:'/listing_picture/active.jpg',watermark:false},
  {position:3,pictureUrl:'/listing_picture/new.jpg',watermark:true},
  {position:4,pictureUrl:'/listing_picture/new.jpg',watermark:true},
  {position:5,pictureUrl:'https://another.example/listing_picture/new.jpg'},
  ...Array.from({length:16},(_,i)=>({position:i+6,pictureUrl:'/listing_picture/photo-'+i+'.jpg'})),
 ]
 const html=id=>'<script id="__NEXT_DATA__">'+JSON.stringify({props:{pageProps:{listing:{id,coverPicture:rejected,pictures}}}})+'</script>'
 const result=rentHubGallery(html('62664'),property)
 assert.equal(result.previouslyExcluded,1)
 assert.equal(result.listings[0].photos.length,14)
 assert.equal(result.listings[0].photos[0].image_url,'https://bcdn.renthub.in.th/listing_picture/new.jpg')
 assert.equal(result.listings[0].photos[0].publisher_watermark,true)
 assert.equal(result.listings[0].photos[0].watermark_review,undefined)
 assert.throws(()=>rentHubGallery(html('12345'),property),/listing ID mismatch/)
})
test('prepared catalog keeps evidence, paired coordinates, readable identities and only monthly source prices',()=>{
 const d=JSON.parse(fs.readFileSync(path.join(folder,'reviewed-catalog.json'))),ids=new Set()
 assert.equal(d.listings.length,53)
 for(const r of d.listings){
  assert.ok(!ids.has(r.id));ids.add(r.id)
  assert.ok(Number.isInteger(r.price_min)&&r.price_min>0&&r.price_max>=r.price_min)
  assert.ok(r.distance_km>=0&&r.distance_km<=3)
  assert.equal(r.latitude===null,r.longitude===null)
  assert.equal(r.source_metadata.availability_confirmed,false)
  assert.equal(r.source_metadata.price_source_year,null)
  const refs=r.source_metadata.sources
  assert.equal(r.price_min,Math.min(...refs.map(x=>x.price_min)))
  assert.equal(r.price_max,Math.max(...refs.map(x=>x.price_max)))
  assert.ok(refs.every(x=>x.price_basis==='THB/month/room'&&x.source_url.startsWith('https://')))
 }
 const sql=fs.readFileSync(path.join(folder,'import-reviewed.sql'),'utf8')
 assert.doesNotMatch(sql,/\b(?:drop|delete|truncate|alter|grant|revoke)\b/i)
 assert.doesNotMatch(sql,/insert into public\.(users|profiles|reviews|favorites)\b/i)
 assert.match(sql,/on conflict\(id\) do nothing/)
 assert.match(fs.readFileSync(path.join(folder,'dry-run.sql'),'utf8'),/rollback;/)
})
test('photo manifest keeps source attribution, unverified rights and bounded local asset paths',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(folder,'photo-preview-manifest.json')))
 assert.equal(manifest.images.filter(x=>x.downloaded).length,25)
 for(const x of manifest.images){
  assert.equal(x.reuse_status,'not_verified')
  assert.match(x.local_preview_path,/^outputs\/rental-photos\/[a-z0-9-]+\.jpg$/)
  assert.match(x.sha256,/^[a-f0-9]{64}$/)
  assert.ok(x.bytes>0&&x.bytes<=5*1024*1024)
  assert.ok(x.source_url.startsWith('https://'))
 }
})
test('straight-line calculation uses verified coordinates in kilometers',()=>{
 assert.equal(km({lat:13,lng:100},{lat:13,lng:100}),0)
 assert.ok(Math.abs(km({lat:0,lng:0},{lat:0,lng:1})-111.195)<0.01)
})
