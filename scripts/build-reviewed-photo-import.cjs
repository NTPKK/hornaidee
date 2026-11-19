// Copy reviewed originals byte-for-byte and prepare bounded metadata-only updates. Does not execute SQL.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto')
const {quote}=require('./build-catalog-import.cjs')
const root=path.join(__dirname,'..'),folder=path.join(root,'data/photo-research')
async function main(){
 const review=JSON.parse(await fs.readFile(path.join(folder,'visual-selections.json'),'utf8'))
 const candidates=JSON.parse(await fs.readFile(path.join(folder,'downloaded-shortlist.json'),'utf8')).images
 const names=[...JSON.parse(await fs.readFile(path.join(root,'data/catalog-import/renthub-review/reviewed-catalog.json'),'utf8')).listings,...JSON.parse(await fs.readFile(path.join(root,'data/catalog-import/2026-11-18/reviewed-listings.json'),'utf8')).listings]
 const rows=[]
 for(const s of review.selections){
  const property=names.find(x=>x.id===s.id);if(!property)throw new Error('Unmatched property')
  const photos=[]
  for(const [order,index] of s.indices.entries()){
   const c=candidates.find(x=>x.id===s.id&&x.index===index);if(!c)throw new Error('Missing reviewed original')
   const details=s.overrides?.[index]||s
   const watermark=details.watermark_review??s.watermark_review??'not_visible'
   if(!['visible','not_visible'].includes(watermark))throw new Error('Missing watermark review')
   const bytes=await fs.readFile(path.join(root,c.file)),hash=crypto.createHash('sha256').update(bytes).digest('hex')
   if(hash!==c.sha256)throw new Error('Original changed since download')
   const target='outputs/rental-photos/'+s.id+'-clean-'+(order+1)+path.extname(c.file)
   await fs.copyFile(path.join(root,c.file),path.join(root,target))
   photos.push({image_url:c.image_url,source_url:c.source_url,source_name:c.source_name,local_preview_path:target,
    alt_text:property.name+' · '+details.caption,caption:details.caption,image_kind:details.kind,watermark_review:watermark,identity_review:'matched_source_project',
    reviewed_at:review.checked_at,reuse_status:'not_verified',sha256:hash,original_unchanged:true})
  }
  rows.push({id:s.id,name:property.name,photos})
 }
 const sql=['-- Metadata updates for visually reviewed source images. No prices, schema or permissions changed.','begin;',"set local lock_timeout='5s';"]
 for(const r of rows){
  sql.push(`do $guard$ begin if not exists(select 1 from public.dorms where id=${quote(r.id)} and name=${quote(r.name)}) then raise exception 'Photo property identity mismatch'; end if; end $guard$;`)
  sql.push(`update public.dorms set source_metadata=jsonb_set(source_metadata,'{photos}',${quote(JSON.stringify(r.photos))}::jsonb,true) where id=${quote(r.id)} and name=${quote(r.name)};`)
 }
 sql.push('set constraints all immediate;','commit;')
 await fs.writeFile(path.join(folder,'reviewed-photo-manifest.json'),JSON.stringify({checked_at:review.checked_at,properties:rows.length,images:rows.reduce((n,r)=>n+r.photos.length,0),rights:review.rights,listings:rows},null,2)+'\n')
 await fs.writeFile(path.join(folder,'import-photos.sql'),sql.join('\n')+'\n')
 await fs.writeFile(path.join(folder,'dry-run-photos.sql'),sql.slice(0,-1).join('\n')+'\nrollback;\nselect \'photo_dry_run_rolled_back\' as result;\n')
 console.log(JSON.stringify({properties:rows.length,images:rows.reduce((n,r)=>n+r.photos.length,0),names:rows.map(x=>x.name)},null,2))
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
