// Download a bounded shortlist exactly as published, without cropping, retouching or watermark removal.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto')
const root=path.join(__dirname,'..'),folder=path.join(root,'data/photo-research')
const excludedPhotos = new Set(require('../data/photo-research/excluded-photo-fingerprints.json').images.map(p=>p.url_sha256))
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function shortlist(s){
 const all=(s.images||[]).filter(p=>!excludedPhotos.has(crypto.createHash('sha256').update(p.url).digest('hex')))
 let wanted=[]
 if(s.id==='propertyhub-11200-kmutt')wanted=all.filter(x=>x.kind==='background'&&/2024\/01\/(?:5|6|7|8)\.jpg$/.test(x.url))
 else if(s.id==='propertyhub-4277-ku')wanted=all.filter(x=>x.kind==='background'&&/LINE_ALBUM_/.test(x.url))
 else if(s.id==='propertyhub-4824-ku')wanted=all.filter(x=>/2026\/05\/8621/.test(x.url)&&x.kind!=='srcset')
 else if(s.id==='propertyhub-4971-ku')wanted=all.filter(x=>/project_child_gallery/.test(x.url)&&/\.jpg$/.test(x.url))
 else if(s.id==='propertyhub-4563-ku')wanted=all.filter(x=>x.kind==='reference'&&/mXrDLdf/.test(x.url))
 else if(s.id==='propertyhub-2753-ku')wanted=all
 else if(s.id==='propertyhub-4906-ku')wanted=all.filter(x=>x.kind==='img'&&/2022\/07\/(?:170167-1|6-1|8523|7412-1)\.jpg$/.test(x.url))
 else if(s.id==='renthub-23953-ku')wanted=all.filter(x=>/2020\/03\/(?:5|deluxe|GD|PM1|31)\.jpg$/.test(x.url))
 else if(s.id==='renthub-48136-ku')wanted=all.filter(x=>/static\.wixstatic\.com/.test(x.url)&&/w_960,/.test(x.url)&&!/(?:Watermark|logo|map)/i.test(x.url))
 else if(['grand-nivadee-ku','navachon-apartment-ku','the-prize-ku','vt-house-ku'].includes(s.id))wanted=all.filter(x=>x.kind==='og:image')
 else if(s.id==='renthub-67423-ku')wanted=all.filter(x=>/images\.thaiapartment\.com\/Apartment\/12708\//.test(x.url))
 else if(s.id==='renthub-67314-ku')wanted=all.filter(x=>/images\.thaiapartment\.com\/Apartment\/12701\//.test(x.url))
 else if(s.id==='renthub-57717-kmutt')wanted=all.filter(x=>/images\.thaiapartment\.com\/Apartment\/6613\//.test(x.url))
 else if(['propertyhub-3808-ku','propertyhub-4476-ku','propertyhub-3703-ku','propertyhub-3805-ku'].includes(s.id))wanted=all.filter(x=>x.kind==='rendered_dom')
 return [...new Map(wanted.map(x=>[x.url,x])).values()].slice(0,4)
}
async function main(){
 const candidates=JSON.parse(await fs.readFile(path.join(folder,'owner-photo-candidates.json'),'utf8'))
 const only=process.argv.slice(2),targets=candidates.results.filter(s=>!only.length||only.includes(s.id))
 let previous=[];try{previous=JSON.parse(await fs.readFile(path.join(folder,'downloaded-shortlist.json'),'utf8')).images}catch{}
 const records=previous.filter(s=>!targets.some(t=>t.id===s.id))
 await fs.mkdir(path.join(root,'outputs/photo-review'),{recursive:true})
 for(const s of targets){let number=0
  for(const p of shortlist(s)){number++
   try{
    const r=await fetch(p.url,{signal:AbortSignal.timeout(20000)})
    if(!r.ok)throw new Error('HTTP '+r.status)
    const mime=r.headers.get('content-type')?.split(';')[0],extension={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[mime]
    if(!extension)throw new Error('Unsupported image '+mime)
    const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length>8*1024*1024)throw new Error('Image too large')
    const file='outputs/photo-review/'+s.id+'-'+number+'.'+extension
    await fs.writeFile(path.join(root,file),bytes)
    records.push({id:s.id,index:number,source_url:s.url,source_name:s.source_name,image_url:p.url,context:p.context,file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),visual_review:'pending',reuse_status:'not_verified'})
   }catch(e){console.log(s.id,number,e.message)}
  }
 }
 await fs.writeFile(path.join(folder,'downloaded-shortlist.json'),JSON.stringify({checked_at:'2026-11-18',images:records},null,2)+'\n')
 const groups=[...new Set(records.map(x=>x.id))]
 const html='<!doctype html><html lang="th"><meta charset="utf-8"><title>ตรวจภาพต้นทาง ไม่มีการแก้ภาพ</title><style>body{font:16px sans-serif;background:#fff;color:#182f59;margin:24px}section{margin-bottom:32px}h2{font-size:20px}div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}figure{margin:0}img{width:100%;height:220px;object-fit:contain;background:#f5f5f5}figcaption{font-size:14px}a{color:#2449d8}</style><h1>ภาพต้นฉบับสำหรับตรวจลายน้ำ</h1><p>ยังไม่ยืนยันสิทธิ์เผยแพร่ และยังไม่เลือกเข้ารายการที่พัก</p>'+groups.map(id=>'<section><h2>'+escape(id)+'</h2><div>'+records.filter(x=>x.id===id).map(x=>'<figure><a href="/'+escape(x.file)+'"><img loading="lazy" src="/'+escape(x.file)+'" alt="'+escape(id+' '+x.index)+'"></a><figcaption>ภาพ '+x.index+' · '+escape(x.source_name)+'</figcaption></figure>').join('')+'</div></section>').join('')+'</html>'
 await fs.writeFile(path.join(root,'outputs/photo-review.html'),html)
 console.log(JSON.stringify({downloaded:records.length,properties:groups.length,groups},null,2))
}
module.exports={shortlist}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
