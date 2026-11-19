// Public HTML research only. Does not alter images, write the database, or assert a reuse license.
const fs=require('node:fs/promises'),path=require('node:path')
const root=path.join(__dirname,'..'),folder=path.join(root,'data/photo-research')
function decode(s){return s.replaceAll('&amp;','&').replaceAll('&#038;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'")}
function extract(html,base){
 const images=new Map(),links=[]
 const add=(v,context,kind)=>{
  try{const u=new URL(decode(v),base);if(u.protocol!=='https:'||u.username||u.password||!(/\.(?:jpe?g|png|webp)(?:$|\?)/i.test(u.href)))return
   if(/(?:logo|icon|sprite|favicon|pixel|placeholder|floorplan|unitplan|map[-_.]|\.gif)/i.test(u.href))return
   if(!images.has(u.href))images.set(u.href,{url:u.href,context:context.slice(0,220),kind})
  }catch{}
 }
 for(const m of html.matchAll(/<meta\b[^>]*(?:property|name)=["']og:image["'][^>]*>/gi)){const v=m[0].match(/content=["']([^"']+)/i);if(v)add(v[1],m[0],'og:image')}
 for(const m of html.matchAll(/<img\b[^>]*>/gi)){
  const tag=m[0],alt=tag.match(/alt=["']([^"']*)/i)?.[1]||''
  for(const a of tag.matchAll(/(?:src|data-src|data-lazy-src)=["']([^"']+)/gi))add(a[1],alt,'img')
  for(const a of tag.matchAll(/(?:srcset|data-srcset)=["']([^"']+)/gi))for(const p of a[1].split(','))add(p.trim().split(/\s+/)[0],alt,'srcset')
 }
 for(const m of html.matchAll(/url\(["']?([^\s)"']+)["']?\)/gi))add(m[1],'CSS background','background')
 for(const m of html.matchAll(/(?:href|data-image|data-bg)=["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/gi))add(m[1],'Public gallery link','gallery')
 for(const m of html.matchAll(/https?:\\?\/\\?\/[^\s"'<>\\]+?\.(?:jpe?g|png|webp)(?=[\s"'<>\\?])/gi))add(m[0].replaceAll('\\/','/'),'Public page image reference','reference')
 for(const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  try{const u=new URL(decode(m[1]),base);const label=m[2].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();if(u.protocol==='https:'&&label)links.push({url:u.href,label:label.slice(0,150)})}catch{}
 }
 return {images:[...images.values()],links}
}
async function main(){
 const config=JSON.parse(await fs.readFile(path.join(folder,'owner-sources.json'),'utf8'))
 const only=process.argv.slice(2)
 let previous=[];try{previous=JSON.parse(await fs.readFile(path.join(folder,'owner-photo-candidates.json'),'utf8')).results}catch{}
 const targets=config.sources.filter(s=>!only.length||only.includes(s.id))
 const results=previous.filter(s=>!targets.some(t=>t.id===s.id))
 for(const s of targets){
  try{
   const r=await fetch(s.url,{signal:AbortSignal.timeout(20000)})
   if(!r.ok)throw new Error('HTTP '+r.status)
   const html=await r.text(),parsed=extract(html,r.url)
   const title=decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'').replace(/<[^>]+>/g,'')
   results.push({...s,resolved_url:r.url,title,status:'read',...parsed})
   console.log(s.id,parsed.images.length,title.slice(0,75))
  }catch(e){results.push({...s,status:'unavailable',error:e.message});console.log(s.id,e.message)}
 }
 await fs.writeFile(path.join(folder,'owner-photo-candidates.json'),JSON.stringify({checked_at:config.checked_at,results},null,2)+'\n')
}
module.exports={extract}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
