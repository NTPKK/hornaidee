// Manual public-image review downloads. Never edits originals or writes the database.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto')
const root=path.join(__dirname,'..')
async function main(){
 const plan=JSON.parse(await fs.readFile(path.join(root,'data/photo-research/additional-photo-download-plan.json'),'utf8'))
 const excluded=new Set(JSON.parse(await fs.readFile(path.join(root,'data/photo-research/excluded-photo-fingerprints.json'),'utf8')).images.map(x=>x.url_sha256))
 let previous=[]
 try{previous=JSON.parse(await fs.readFile(path.join(root,'data/photo-research/additional-downloaded-photos.json'),'utf8')).images}catch{}
 const records=previous.filter(p=>!plan.images.some(next=>next.key===p.key))
 await fs.mkdir(path.join(root,'outputs/photo-expansion'),{recursive:true})
 for(let offset=0;offset<plan.images.length;offset+=3){
  const batch=await Promise.all(plan.images.slice(offset,offset+3).map(async p=>{
   try{
    const url=new URL(p.url)
    if(url.protocol!=='https:'||url.username||url.password||!/^[-a-z0-9]+$/.test(p.key)||excluded.has(crypto.createHash('sha256').update(url.href).digest('hex')))throw Error('Unapproved candidate URL/key')
    const r=await fetch(url,{signal:AbortSignal.timeout(20000)})
    const ext={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[r.headers.get('content-type')?.split(';')[0]]
    if(!r.ok||!ext)throw Error('Image unavailable: '+r.status)
    const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length>8*1024*1024)throw Error('Image too large')
    const file='outputs/photo-expansion/'+p.key+ext
    await fs.writeFile(path.join(root,file),bytes)
    return {...p,file,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,status:'downloaded'}
   }catch(e){return {...p,status:'unavailable',error:e.message}}
  }))
  records.push(...batch)
 }
 await fs.writeFile(path.join(root,'data/photo-research/additional-downloaded-photos.json'),JSON.stringify({checked_at:plan.checked_at,images:records},null,2)+'\n')
 console.log(JSON.stringify({downloaded:records.filter(x=>x.status==='downloaded').length,failed:records.filter(x=>x.status!=='downloaded').map(x=>({key:x.key,error:x.error}))}))
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
