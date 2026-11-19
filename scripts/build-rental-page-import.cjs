// Offline review builder. New catalog rows only; no schema, security or member changes.
const fs=require('node:fs/promises'),path=require('node:path')
const {quote}=require('./build-catalog-import.cjs')
const folder=path.join(__dirname,'../data/catalog-import/renthub-review')
const reviewedPhotos = require('../data/photo-research/reviewed-photo-manifest.json').listings
const reviewedLegacy = require('../data/photo-research/restored-legacy-photos.json').images
function km(a,b){const rad=x=>x*Math.PI/180;const dlat=rad(b.lat-a.lat),dlng=rad(b.lng-a.lng);return 6371*2*Math.asin(Math.sqrt(Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlng/2)**2))}
const validPrice=n=>Number.isSafeInteger(n)&&n>0&&n<=2147483647
function groupCondos(listings){
  const groups=new Map()
  for(const x of listings){
    const price=x.price?.forRent?.monthly
    if(x.postType!=='FOR_RENT'||x.propertyType!=='CONDO'||price?.type!=='AMOUNT'||!validPrice(price.price)||!x.project?.id)continue
    const g=groups.get(x.project.id)||{project:x.project,listings:new Map()}
    if(g.project.slug!==x.project.slug)throw new Error('Conflicting project identity')
    g.listings.set(x.id,x);groups.set(x.project.id,g)
  }
  return [...groups.values()].map(g=>({...g,listings:[...g.listings.values()],min:Math.min(...[...g.listings.values()].map(x=>x.price.forRent.monthly.price)),max:Math.max(...[...g.listings.values()].map(x=>x.price.forRent.monthly.price))}))
}
const canonicalNames={
 '30303':'Best Place','68168':'Zense Residence','66678':'กรีนไลฟ์เพลส (Greenlife Place)',
 '12133':'S60 สุขสวัสดิ์ 60','49468':'ยู อพาร์ทเมนท์ สุขสวัสดิ์','15419':'ริณวรา อพาร์ทเม้นท์ (Rinwara Apartment)',
 '36658':'พลอยจีน อพาร์ทเมนท์ ตึก 2–3','23953':'Portico Residence','11156':'Tuscany Avenue Service Apartment',
 '43296':'โฮมแมนชั่น 2 ลาดพร้าววังหิน 82','1908':'วรรธนสิน เพลส (Wanthanasin Place)',
 '67423':'SpaceLab Studio','48136':'Playground Studio',
}
function metadata(url,source,refs,basis,photo){return {
 source_url:url,source_type:'rental_listing',source_name:source,checked_at:'2026-11-18',price_source_year:null,
 price_basis:'THB/month/room',price_scope:'observed_listing_range',listing_count:refs.length,
 current_rate_confirmed:false,availability_confirmed:false,distance_basis:basis,
 distance_note:basis==='straight_line_to_campus_reference'?'ระยะเส้นตรงจากพิกัดโครงการถึงจุดอ้างอิงมหาวิทยาลัย ไม่ใช่ระยะเดินทาง':'ระยะทางตามประกาศ RentHub ไม่ใช่เส้นทางที่คำนวณสด',
 sources:refs,photos:photo?[photo]:[],
}}
function photo(id,url,sourceUrl,sourceName){
 const replacement=reviewedPhotos.find(row=>row.id===id)?.photos[0]
 if(replacement)return {...replacement}
 const approved=reviewedLegacy.find(p=>p.id===id&&p.image_url===url)
 if(!approved)return null
 return {image_url:url,source_url:sourceUrl,source_name:sourceName,local_preview_path:approved.local_preview_path,reuse_status:'not_verified',watermark_review:approved.watermark_review,identity_review:'matched_source_project',sha256:approved.sha256,alt_text:approved.alt_text}
}
async function main(){
 const original=JSON.parse(await fs.readFile(path.join(folder,'../2026-11-18/public-catalog.json'),'utf8'))
 const projects=JSON.parse(await fs.readFile(path.join(folder,'projects.json'),'utf8')).projects
 const rows=[],held=[]
 for(const u of ['kmutt','ku']){
  const campus=original.universities.find(x=>x.id===u),point={lat:campus.latitude,lng:campus.longitude}
  const pages=JSON.parse(await fs.readFile(path.join(folder,u+'-pages.json'),'utf8')).pages
  const seen=new Set()
  for(const x of pages.flatMap(p=>p.listings)){
   if(seen.has(x.id))continue;seen.add(x.id)
   const p=x.price?.monthly
   if(!Number.isFinite(x.distance)||x.distance>3000||x.distance<0||p?.type!=='AMOUNT'||!validPrice(p.minPrice)||!validPrice(p.maxPrice)||p.maxPrice<p.minPrice)continue
   if(['71841','46800'].includes(x.id)){held.push({source_id:x.id,name:x.name,reason:'ต้องยืนยันประเภทคอนโด/ชื่อโครงการก่อน ไม่ใช้ประเภท APARTMENT จากหน้ารวมโดยอัตโนมัติ'});continue}
   const id='renthub-'+x.id+'-'+u,url='https://www.renthub.in.th/'+x.slug
   const address=[x.houseNumber,x.street?'ซอย'+x.street:'',x.road?'ถนน'+x.road:'',x.subdistrict,x.district,x.province].filter(Boolean).join(' ')
   const refs=[{source_url:url,source_id:x.id,price_min:p.minPrice,price_max:p.maxPrice,price_basis:'THB/month/room',source_updated_at:x.updatedAt,source_modified_at:x.modifiedAt}]
   rows.push({id,name:canonicalNames[x.id]||x.name.trim(),type:'dorm',address,university_id:u,price_min:p.minPrice,price_max:p.maxPrice,distance_km:x.distance/1000,latitude:null,longitude:null,
    description:'ที่พักรายเดือนตามประกาศ RentHub ช่วงราคาเป็นราคาห้องที่พบในประกาศ ไม่รวมการยืนยันห้องว่างหรือราคาปัจจุบัน กรุณาตรวจสอบเงื่อนไขสัญญาและค่าใช้จ่ายกับผู้ให้เช่า',
    source_metadata:metadata(url,'RentHub',refs,'listing_published_reference',x.coverPicture?photo(id,'https://bcdn.renthub.in.th'+x.coverPicture,url,'RentHub'):null)})
  }
  const c=JSON.parse(await fs.readFile(path.join(folder,u+'-condos.json'),'utf8'))
  for(const g of groupCondos([...c.listings,...pages.flatMap(p=>p.condos)])){
   const p=projects.find(x=>x.id===g.project.id&&x.university_id===u)
   if(!p||!Number.isFinite(p.location?.lat)||!Number.isFinite(p.location?.lng))continue
   const distance=km(point,p.location)
   if(distance>3)continue
   const id='propertyhub-'+p.id+'-'+u
   const refs=g.listings.map(x=>({source_url:'https://propertyhub.in.th/listings/'+x.slug+'---'+x.id,source_id:x.id,price_min:x.price.forRent.monthly.price,price_max:x.price.forRent.monthly.price,price_basis:'THB/month/room',source_updated_at:x.updatedAt,source_modified_at:x.modifiedAt,room:x.roomInformation}))
   const m=metadata(p.source_url,'PropertyHub',refs,'straight_line_to_campus_reference',p.coverPicture?photo(id,'https://bcdn.propertyhub.in.th'+p.coverPicture,p.source_url,'PropertyHub'):null)
   m.project_id=p.id;m.location_source_url=p.source_url;m.location_kind='project_published_coordinate'
   rows.push({id,name:p.name,type:'condo',address:p.address,university_id:u,price_min:g.min,price_max:g.max,distance_km:Math.round(distance*1000)/1000,latitude:p.location.lat,longitude:p.location.lng,
    description:'รวมประกาศเช่าที่ตรวจพบของโครงการ '+p.name+' เป็นรายการเดียว ช่วงราคาครอบคลุมห้องหลายขนาดและเงื่อนไขสัญญาในชุดประกาศที่เก็บมา ไม่ใช่ราคาทุกห้องในโครงการและไม่รับรองห้องว่าง ที่อยู่แสดงตามข้อมูลระดับเขตจากหน้าโครงการ',source_metadata:m})
  }
 }
 const identities=new Set()
 for(const r of rows){
  const key=r.university_id+'|'+r.name.normalize('NFKC').toLowerCase().replace(/[\s.()–-]/g,'')
  if(identities.has(key))throw new Error('Duplicate identity needs review: '+r.name)
  identities.add(key)
 }
 const sql=['-- Reviewed public listing facts. Local photo previews are not a reuse license.','begin;',"set local lock_timeout='5s';"]
 for(const r of rows){
  sql.push(`do $guard$ begin if exists(select 1 from public.dorms where id=${quote(r.id)} and (name<>${quote(r.name)} or address<>${quote(r.address)})) then raise exception 'Existing listing identity conflict'; end if; end $guard$;`)
  sql.push(`insert into public.dorms(id,name,type,address,description,price_min,price_max,primary_university_id,latitude,longitude,is_sample,source_metadata) values (${[r.id,r.name,r.type,r.address,r.description].map(quote).join(',')},${r.price_min},${r.price_max},${quote(r.university_id)},${r.latitude??'null'},${r.longitude??'null'},false,${quote(JSON.stringify(r.source_metadata))}::jsonb) on conflict(id) do nothing;`)
  sql.push(`insert into public.dorm_universities(dorm_id,university_id,distance_km) values(${quote(r.id)},${quote(r.university_id)},${r.distance_km}) on conflict(dorm_id,university_id) do nothing;`)
 }
 sql.push('set constraints all immediate;','commit;')
 await fs.writeFile(path.join(folder,'reviewed-catalog.json'),JSON.stringify({checked_at:'2026-11-18',scope:'Within 3 km; apartments use published distance, condos straight line; observed source ranges only',listings:rows,held},null,2)+'\n')
 await fs.writeFile(path.join(folder,'import-reviewed.sql'),sql.join('\n')+'\n')
 await fs.writeFile(path.join(folder,'dry-run.sql'),sql.slice(0,-1).join('\n')+'\nrollback;\nselect \'dry_run_rolled_back\' as result;\n')
 console.log(JSON.stringify({prepared:rows.length,apartments:rows.filter(x=>x.type==='dorm').length,condo_projects:rows.filter(x=>x.type==='condo').length,condo_ads:rows.filter(x=>x.type==='condo').reduce((n,x)=>n+x.source_metadata.listing_count,0),held,rows:rows.filter(x=>x.type==='condo').map(x=>[x.name,x.price_min,x.price_max,x.source_metadata.listing_count,x.distance_km])},null,2))
}
module.exports={groupCondos,km,photo}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
