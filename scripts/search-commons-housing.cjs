// Public Wikimedia Commons search metadata only. No unverified image is attached to a property.
const fs=require('node:fs/promises'),path=require('node:path')
const root=path.join(__dirname,'..'),folder=path.join(root,'data/photo-research')
async function main(){
 const current=JSON.parse(await fs.readFile(path.join(root,'data/catalog-import/renthub-review/reviewed-catalog.json'),'utf8')).listings
 const old=JSON.parse(await fs.readFile(path.join(root,'data/catalog-import/2026-11-18/reviewed-listings.json'),'utf8')).listings
 const mapped=JSON.parse(await fs.readFile(path.join(root,'data/catalog-import/bulk-places/housing-places.json'),'utf8')).listings.map(x=>({...x,id:'place-'+x.id}))
 const records=[],queue=[...old,...current,...mapped]
 let stopReason=null
 async function worker(){while(queue.length&&!stopReason){
  const row=queue.shift(),search='intitle:"'+row.name.replaceAll('"','')+'"'
  const params=new URLSearchParams({action:'query',format:'json',generator:'search',gsrsearch:search,gsrnamespace:'6',gsrlimit:'2',prop:'imageinfo',iiprop:'url|extmetadata'})
  try{
   const r=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'HornaideePhotoResearch/1.0 (educational local review)'}})
   if([403,429,503].includes(r.status))stopReason='Source unavailable (HTTP '+r.status+'); no retries'
   if(!r.ok)throw new Error('HTTP '+r.status)
   const d=await r.json();if(d.error)throw new Error(d.error.info)
   records.push({id:row.id,name:row.name,query:search,status:'searched',candidates:Object.values(d.query?.pages||{}).map(x=>({title:x.title,url:x.imageinfo?.[0]?.url,description_url:x.imageinfo?.[0]?.descriptionurl,license:x.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value,license_url:x.imageinfo?.[0]?.extmetadata?.LicenseUrl?.value,artist:x.imageinfo?.[0]?.extmetadata?.Artist?.value}))})
  }catch(e){records.push({id:row.id,name:row.name,query:search,status:'failed',error:e.message,candidates:[]})}
 }}
 await Promise.all([worker(),worker()])
 for(const row of queue)records.push({id:row.id,name:row.name,status:'not_attempted',error:stopReason,candidates:[]})
 await fs.writeFile(path.join(folder,'commons-search.json'),JSON.stringify({checked_at:'2026-11-18',scope:'Exact title search only; candidates require identity and license review',results:records},null,2)+'\n')
 console.log(JSON.stringify({searched:records.filter(x=>x.status==='searched').length,failed:records.filter(x=>x.status==='failed').length,matches:records.filter(x=>x.candidates.length)},null,2))
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
