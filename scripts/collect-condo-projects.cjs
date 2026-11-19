// Manual public project-page verification; never executes page JavaScript or calls private APIs.
const fs=require('node:fs/promises'),path=require('node:path')
const folder=path.join(__dirname,'../data/catalog-import/renthub-review')
function objectAt(text,start) {
  let depth=0,string=false,escaped=false
  for(let i=start;i<text.length;i++) {
    const c=text[i]
    if(string){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')string=false}
    else if(c==='"')string=true
    else if(c==='{')depth++
    else if(c==='}'&&--depth===0)return JSON.parse(text.slice(start,i+1))
  }
  throw new Error('Incomplete public project data')
}
function projectData(html) {
  const chunks=[...html.matchAll(/self\.__next_f\.push\((.*?)\)<\/script>/gs)].map(x=>{try{return JSON.parse(x[1])[1]||''}catch{return ''}}).join('')
  const start=chunks.indexOf('"project":{"id":')
  if(start<0)throw new Error('Public project not found')
  return objectAt(chunks,start+'"project":'.length)
}
async function main(){
  const evidence=[],failures=[]
  for(const u of ['kmutt','ku']) {
    const d=JSON.parse(await fs.readFile(path.join(folder,u+'-condos.json'),'utf8'))
    const projects=[...new Map(d.listings.map(x=>[x.project.id,x.project])).values()]
    for(const p of projects){
      const url='https://propertyhub.in.th/projects/'+p.slug
      try{
        const r=await fetch(url,{signal:AbortSignal.timeout(20000)})
        if(!r.ok)throw new Error('HTTP '+r.status)
        const v=projectData(await r.text())
        if(v.id!==p.id)throw new Error('Project ID mismatch')
        evidence.push({university_id:u,source_url:url,id:v.id,name:v.name,nameEnglish:v.nameEnglish,address:v.address,location:v.location,coverPicture:v.coverPicture,checked_at:'2026-11-18'})
      }catch(e){failures.push({url,error:e.message})}
    }
    console.log(u,'projects verified',evidence.filter(x=>x.university_id===u).length)
  }
  await fs.writeFile(path.join(folder,'projects.json'),JSON.stringify({projects:evidence,failures},null,2)+'\n')
  console.log('failures',failures)
}
module.exports={objectAt,projectData}
if (require.main === module) {
  const [mode, file] = process.argv.slice(2)
  async function run() {
    if (mode === '--saved-page' && file) {
      const { id, coverPicture } = projectData(await fs.readFile(file, 'utf8'))
      console.log(JSON.stringify({ id, coverPicture }, null, 2))
    } else if (mode === '--authorized-cdn' && !file) {
      await main()
    } else {
      throw new Error('Use --saved-page FILE or, with PropertyHub collection permission, --authorized-cdn.')
    }
  }
  run().catch(error => { console.error(error.message); process.exitCode = 1 })
}
