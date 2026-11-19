// Read-only backup of public catalog data before consolidating housing_places.
const fs=require('node:fs/promises'),vm=require('node:vm'),path=require('node:path');
async function main(){
 const root=path.join(__dirname,'..'),folder=path.join(root,'outputs/housing-merge/before');
 try { await fs.access(path.join(root,'outputs/housing-merge/before-summary.json')); throw Error('Pre-merge backup already exists; refusing to overwrite it') } catch(error) { if(error.code!=='ENOENT')throw error }
 await fs.mkdir(folder,{recursive:true});
 const scope={window:{},setTimeout,clearTimeout};vm.runInNewContext(await fs.readFile(path.join(root,'supabase-config.js'),'utf8'),scope);const config=scope.window.SUPABASE_CONFIG;
 const tables=['universities','amenities','dorms','dorm_universities','dorm_amenities','dorm_images','housing_places'];
 const results=await Promise.all(tables.map(async table=>{const rows=[];for(let offset=0;;){const order=table==='dorm_universities'?'dorm_id,university_id':table==='dorm_amenities'?'dorm_id,amenity_id':'id';const q=new URLSearchParams({select:'*',order,offset:String(offset),limit:'500'});const r=await fetch(config.url+'/rest/v1/'+table+'?'+q,{headers:{apikey:config.publishableKey},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(table+' HTTP '+r.status);const page=await r.json();if(!Array.isArray(page))throw Error('Unexpected response');if(!page.length)break;rows.push(...page);offset+=page.length}await fs.writeFile(path.join(folder,table+'.json'),JSON.stringify(rows,null,2)+'\n');return[table,rows]}));
 const data=Object.fromEntries(results);const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
 const km=(a,b)=>{if(![a.latitude,a.longitude,b.latitude,b.longitude].every(x=>typeof x==='number'))return null;const r=x=>x*Math.PI/180,dl=r(b.latitude-a.latitude),dn=r(b.longitude-a.longitude);return 6371*2*Math.asin(Math.sqrt(Math.sin(dl/2)**2+Math.cos(r(a.latitude))*Math.cos(r(b.latitude))*Math.sin(dn/2)**2))};
 const candidates=[];for(const p of data.housing_places)for(const d of data.dorms){const distance=km(p,d),nameMatch=normalize(p.name)===normalize(d.name);const urls=new Set([d.source_metadata?.location_source_url,d.source_metadata?.source_url]);const exactSource=urls.has(p.source_url)||(p.source_metadata?.objects||[]).some(o=>urls.has(o.url));if(exactSource||nameMatch||distance!==null&&distance<.12)candidates.push({place_id:p.id,place_name:p.name,dorm_id:d.id,dorm_name:d.name,distance_km:distance,name_match:nameMatch,exact_source:exactSource})}
 const summary={backed_up_at:new Date().toISOString(),counts:Object.fromEntries(results.map(([t,v])=>[t,v.length])),duplicate_candidates:candidates};await fs.writeFile(path.join(root,'outputs/housing-merge/before-summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary,null,2));
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
