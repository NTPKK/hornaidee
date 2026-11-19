const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {extract}=require('../scripts/research-owner-photos.cjs')
const {shortlist}=require('../scripts/prepare-owner-photo-review.cjs')
const folder=path.join(__dirname,'../data/photo-research')
test('photo discovery resolves public image references without evaluating scripts or accepting unsafe origins',()=>{
 const d=extract('<img src="/room.jpg" alt="Room"><img src="javascript:bad()"><img src="https://user:pass@bad.example/a.jpg"><img src="/logo.png"><a href="/gallery.jpg">Photo</a>','https://owner.example/project/')
 assert.ok(d.images.some(x=>x.url==='https://owner.example/room.jpg'))
 assert.ok(d.images.some(x=>x.url==='https://owner.example/gallery.jpg'))
 assert.ok(d.images.every(x=>x.url.startsWith('https:')&&!x.url.includes('@')&&!x.url.includes('logo')))
})
test('third-party photo shortlist stays within the matched apartment ID, excluding recommended properties',()=>{
 const d={id:'renthub-67423-ku',images:[{url:'https://images.thaiapartment.com/Apartment/12708/room.jpg'},{url:'https://images.thaiapartment.com/Apartment/99999/room.jpg'}]}
 assert.equal(shortlist(d).length,1)
 assert.match(shortlist(d)[0].url,/12708/)
})
test('reviewed photos retain identity, source, unchanged-original hashes and unverified reuse status',()=>{
 const d=JSON.parse(fs.readFileSync(path.join(folder,'reviewed-photo-manifest.json')))
 assert.equal(d.properties,16);assert.equal(d.images,34)
 for(const r of d.listings)for(const p of r.photos){
  assert.equal(p.watermark_review,'not_visible');assert.equal(p.identity_review,'matched_source_project')
  assert.equal(p.original_unchanged,true);assert.equal(p.reuse_status,'not_verified')
  assert.match(p.sha256,/^[a-f0-9]{64}$/);assert.ok(p.source_url.startsWith('https://'))
 }
 const sql=fs.readFileSync(path.join(folder,'import-photos.sql'),'utf8')
 assert.doesNotMatch(sql,/\b(?:insert|delete|drop|alter|grant|revoke|truncate)\b/i)
 assert.doesNotMatch(sql,/set\s+(?:price_min|price_max|name|address)/i)
 assert.equal((sql.match(/update public\.dorms set source_metadata=jsonb_set/g)||[]).length,16)
})
