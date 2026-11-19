const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {reviewedAmenities}=require('../scripts/build-amenity-import.cjs');
const {publicProjectData}=require('../scripts/collect-catalog-amenities.cjs');
const definitions=require('../data/amenity-research/definitions.json');
test('amenities require an explicit true flag in the correct source scope',()=>{
 const row={scope:'property_listing_options',flags:{hasFan:true,hasAir:false,hasRefrigerator:null,hasPool:'true',pool:true}};
 assert.deepEqual(reviewedAmenities(row,definitions).map(x=>x.id),['fan']);
 assert.deepEqual(reviewedAmenities({scope:'project_common_facilities',flags:{hasAir:true,pool:true}},definitions).map(x=>x.id),['pool']);
 assert.deepEqual(reviewedAmenities({scope:'property_listing_options',flags:{}},definitions),[]);
});
test('public project facilities are parsed as JSON without executing page scripts',()=>{
 const text='1:{"facilities":{"pool":true,"keycard":false}}';
 const html='<script>self.__next_f.push('+JSON.stringify([1,text])+')</script>';
 assert.deepEqual(publicProjectData(html),{pool:true,keycard:false});
 assert.throws(()=>publicProjectData('<script>throw new Error("never execute")</script>'),/No public project facilities/);
});
test('reviewed import is additive and retains source evidence, prices and photos',()=>{
 const review=require('../data/amenity-research/reviewed-amenities.json');
 const evidence=require('../data/amenity-research/public-page-evidence.json').listings;
 for(const row of review.listings){
  assert.deepEqual(row.amenities,reviewedAmenities(evidence.find(x=>x.id===row.id),definitions));
  assert.ok(/^https:\/\/(?:www\.renthub|propertyhub)\.in\.th\//.test(row.source_url));
 }
 const sql=fs.readFileSync('data/amenity-research/import.sql','utf8');
 assert.match(sql,/on conflict\(dorm_id,amenity_id\) do nothing/);
 assert.doesNotMatch(sql,/\b(?:delete|drop|truncate|alter)\b/i);
 assert.doesNotMatch(sql,/set\s+(?:price_|photos|source_metadata\s*=\s*')/i);
 assert.match(sql,/\{amenity_evidence\}/);
});
test('unknown amenity IDs use a safe local pictogram and cannot inject markup',()=>{
 const sandbox={URLSearchParams};vm.createContext(sandbox);for(const file of ['catalog-data.js','catalog.js'])vm.runInContext(fs.readFileSync(file,'utf8'),sandbox);
 assert.match(sandbox.Hornaidee.amenityIcon('" onload="alert(1)'),/sprite\.svg#squares-four/);
 assert.doesNotMatch(sandbox.Hornaidee.amenityIcon('<script>'),/<script|✓/);
 const sprite=fs.readFileSync('assets/amenities/sprite.svg','utf8');
 for(const d of definitions)assert.ok(sprite.includes('id="'+d.icon+'"'));
});
