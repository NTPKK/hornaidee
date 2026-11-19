// Manual public-page collection only. Never infer amenities from photos or property type.
const fs=require('node:fs/promises'),path=require('node:path');
const {pageData}=require('./collect-rental-pages.cjs');
function publicProjectData(html){
 const text=[...html.matchAll(/self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g)].map(m=>{try{return JSON.parse(m[1])[1]}catch{return ''}}).filter(v=>typeof v==='string').join('');
 const m=text.match(/"facilities":(\{[^{}]+\})/);if(!m)throw Error('No public project facilities');
 // Project identity is checked against the page canonical URL by the caller.
 return JSON.parse(m[1]);
}
async function main(){
 const root=path.join(__dirname,'..'),folder=path.join(root,'data/amenity-research');await fs.mkdir(folder,{recursive:true});
 const current=JSON.parse(await fs.readFile(path.join(root,'outputs/amenity-review/dorms-before.json'),'utf8'));
 const additional=JSON.parse(await fs.readFile(path.join(folder,'additional-sources.json'),'utf8'));
 const queue=current.filter(d=>/^(renthub|propertyhub)-/.test(d.id)).concat(additional.map(s=>{const d=current.find(x=>x.id===s.id);if(!d)throw Error('Additional property missing');return {...d,source_override:s}})),results=[],failures=[];
 async function worker(){while(queue.length){const d=queue.shift();try{
  const url=d.source_override?.source_url||d.source_metadata.source_url,u=new URL(url);if(!['www.renthub.in.th','propertyhub.in.th'].includes(u.hostname))throw Error('Unexpected source');
  const r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('HTTP '+r.status);if(new URL(r.url).pathname!==u.pathname)throw Error('Source redirected to another property');
  const h=await r.text();let flags,description='';
  if(u.hostname==='www.renthub.in.th'){const p=pageData(h).listing;if(String(p.id)!==(d.source_override?.source_id||d.id.split('-')[1])||(d.source_override&&p.name!==d.source_override.expected_name))throw Error('Listing identity mismatch');flags=Object.fromEntries(Object.entries(p.amenities).filter(([k,v])=>typeof v==='boolean'));description=(p.description||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ')}
  else {const canonical=h.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/);if(!canonical||new URL(canonical[1]).pathname!==u.pathname)throw Error('Project canonical mismatch');flags=publicProjectData(h)}
  const bathroomEvidence=[...description.matchAll(/.{0,35}(?:ห้องน้ำในตัว|ห้องน้ำส่วนตัว|ห้องน้ำและระเบียงส่วนตัว).{0,70}/g)].map(x=>x[0]);
  results.push({id:d.id,name:d.name,source_url:url,source_name:d.source_override?.source_name||d.source_metadata.source_name,checked_at:new Date().toISOString(),scope:u.hostname==='www.renthub.in.th'?'property_listing_options':'project_common_facilities',flags,bathroom_evidence:bathroomEvidence});
 }catch(e){failures.push({id:d.id,error:e.message})}}}
 await Promise.all([worker(),worker(),worker()]);results.sort((a,b)=>a.id.localeCompare(b.id));
 await fs.writeFile(path.join(folder,'public-page-evidence.json'),JSON.stringify({collected_at:new Date().toISOString(),policy:'Only explicit true source flags; room amenities describe listing options, not every available unit. No inference for unknown/map-only places.',listings:results,failures},null,2)+'\n');
 console.log(JSON.stringify({properties:results.length,failures,flagNames:[...new Set(results.flatMap(r=>Object.keys(r.flags)))],bathrooms:results.filter(r=>r.bathroom_evidence.length).map(r=>({id:r.id,evidence:r.bathroom_evidence}))},null,2));
}
module.exports={publicProjectData};if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
