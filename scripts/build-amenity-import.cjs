// Build an additive import from public, explicit facility flags. Does not execute SQL.
const fs=require('node:fs/promises'),path=require('node:path');
const {quote}=require('./build-catalog-import.cjs');
function reviewedAmenities(row,definitions){
 const source=row.scope==='project_common_facilities'?'project':'renthub';
 const amenities=definitions.filter(d=>d[source].some(k=>row.flags[k]===true)).map(d=>({id:d.id,source_fields:d[source].filter(k=>row.flags[k]===true)}));
 if(row.bathroom_evidence?.length)amenities.push({id:'bathroom',source_fields:['explicit_private_bathroom_description'],evidence:row.bathroom_evidence});
 return amenities;
}
async function main(){
 const root=path.join(__dirname,'..'),folder=path.join(root,'data/amenity-research');
 const definitions=JSON.parse(await fs.readFile(path.join(folder,'definitions.json'))),evidence=JSON.parse(await fs.readFile(path.join(folder,'public-page-evidence.json')));
 const before=JSON.parse(await fs.readFile(path.join(root,'outputs/amenity-review/dorms-before.json'))),oldLinks=JSON.parse(await fs.readFile(path.join(root,'outputs/amenity-review/dorm_amenities-before.json'))),oldDefinitions=JSON.parse(await fs.readFile(path.join(root,'outputs/amenity-review/amenities-before.json')));
 const rows=evidence.listings.map(row=>{const old=before.find(x=>x.id===row.id);if(!old||old.name!==row.name)throw Error('Identity mismatch '+row.id);return {...row,amenities:reviewedAmenities(row,definitions)}}).filter(r=>r.amenities.length);
 for(const d of definitions)await fs.access(path.join(root,'assets/amenities',d.icon+'.svg'));
 const sql=['-- Add only facilities explicitly present in reviewed public pages. No prices, images, RLS or schema changed.','begin;',"set local lock_timeout='5s';"];
 sql.push('insert into public.amenities(id,label,icon) values\n'+definitions.map(d=>'('+[d.id,d.label,d.icon].map(quote).join(',')+')').join(',\n')+'\non conflict(id) do update set label=excluded.label,icon=excluded.icon;');
 for(const r of rows){const old=before.find(x=>x.id===r.id);sql.push(`do $guard$ begin if not exists(select 1 from public.dorms where id=${quote(r.id)} and name=${quote(r.name)} and source_metadata=${quote(JSON.stringify(old.source_metadata))}::jsonb) then raise exception 'Amenity property or metadata changed: ${r.id}'; end if; end $guard$;`);
 const metadata={source_url:r.source_url,source_name:r.source_name,checked_at:r.checked_at,scope:r.scope,items:r.amenities};
 sql.push(`update public.dorms set source_metadata=jsonb_set(coalesce(source_metadata,'{}'::jsonb),'{amenity_evidence}',${quote(JSON.stringify(metadata))}::jsonb,true) where id=${quote(r.id)};`);
 }
 const links=rows.flatMap(r=>r.amenities.map(a=>({dorm_id:r.id,amenity_id:a.id})));
 sql.push('insert into public.dorm_amenities(dorm_id,amenity_id) values\n'+links.map(l=>'('+[l.dorm_id,l.amenity_id].map(quote).join(',')+')').join(',\n')+'\non conflict(dorm_id,amenity_id) do nothing;','set constraints all immediate;');
 const summary=`select count(*) as facility_links,count(distinct dorm_id) as properties_with_facilities from public.dorm_amenities;`;
 await fs.writeFile(path.join(folder,'import.sql'),sql.join('\n')+'\ncommit;\n'+summary+'\n');
 await fs.writeFile(path.join(folder,'dry-run.sql'),sql.join('\n')+'\n'+summary+"\nrollback;\nselect 'amenities_dry_run_rolled_back' as result;\n");
 const added=links.filter(l=>!oldLinks.some(a=>a.dorm_id===l.dorm_id&&a.amenity_id===l.amenity_id));
 const restore=['-- Exact task backup: use only if reverting this amenity import.','begin;'];
 for(const r of rows){const old=before.find(x=>x.id===r.id);restore.push(old.source_metadata.amenity_evidence?`update public.dorms set source_metadata=jsonb_set(source_metadata,'{amenity_evidence}',${quote(JSON.stringify(old.source_metadata.amenity_evidence))}::jsonb,true) where id=${quote(r.id)};`:`update public.dorms set source_metadata=source_metadata-'amenity_evidence' where id=${quote(r.id)};`)}
 restore.push('delete from public.dorm_amenities where (dorm_id,amenity_id) in ('+added.map(l=>'('+[l.dorm_id,l.amenity_id].map(quote).join(',')+')').join(',')+');');
 for(const d of definitions){const old=oldDefinitions.find(a=>a.id===d.id);restore.push(old?`update public.amenities set label=${quote(old.label)},icon=${old.icon===null?'null':quote(old.icon)} where id=${quote(d.id)};`:`delete from public.amenities where id=${quote(d.id)} and not exists(select 1 from public.dorm_amenities where amenity_id=${quote(d.id)});`)}
 restore.push('commit;');await fs.writeFile(path.join(root,'outputs/amenity-review/restore.sql'),restore.join('\n')+'\n');
 await fs.writeFile(path.join(folder,'reviewed-amenities.json'),JSON.stringify({checked_at:evidence.collected_at,definitions:definitions.length,properties:rows.length,links:links.length,added_links:added.length,listings:rows},null,2)+'\n');
 console.log({definitions:definitions.length,properties:rows.length,links:links.length,added_links:added.length,keycard:links.filter(l=>l.amenity_id==='keycard').length});
}
module.exports={reviewedAmenities};if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
