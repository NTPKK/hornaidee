const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { collect, normalize, bangkokDay } = require('../scripts/collect-osm-housing.cjs')
const payload = name => ({ elements:[{type:'node',id:1,lat:13.8,lon:100.5,tags:{name,building:'apartments'}}] })
async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'hornaidee-schedule-'))
  t.after(()=>fs.rm(dir,{recursive:true,force:true}))
  await fs.mkdir(path.join(dir,'2026-11-18'))
  await fs.writeFile(path.join(dir,'2026-11-18','osm-candidates.json'),JSON.stringify({candidates:normalize(payload('Original'))}))
  return dir
}
test('daily collector uses Bangkok date and preserves reviewed baseline, comparing refreshed data correctly', async t => {
  assert.equal(bangkokDay(new Date('2026-11-18T18:00:00Z')),'2026-11-19')
  const rootDirectory = await fixture(t)
  const original = await fs.readFile(path.join(rootDirectory,'2026-11-18','osm-candidates.json'),'utf8')
  let calls = 0
  const options = {rootDirectory,scheduled:true,now:new Date('2026-11-18T20:00:00Z'),request:async()=>{calls++;return{ok:true,text:async()=>JSON.stringify(payload('Updated'))}}}
  const first = await collect(options)
  assert.equal(first.date,'2026-11-19')
  assert.deepEqual(first.changes.changed,['osm-node-1'])
  const second = await collect(options)
  assert.equal(second.fetched,false)
  assert.equal(calls,1)
  const third = await collect({...options,refresh:true,request:async()=>({ok:true,text:async()=>JSON.stringify(payload('Updated again'))})})
  assert.deepEqual(third.changes.changed,['osm-node-1'])
  assert.equal(await fs.readFile(path.join(rootDirectory,'2026-11-18','osm-candidates.json'),'utf8'),original)
})
test('failed scheduled fetch does not replace latest successful pointer and does not retry', async t => {
  const rootDirectory = await fixture(t)
  await collect({rootDirectory,scheduled:true,now:new Date('2026-11-19T00:00:00Z'),request:async()=>({ok:true,text:async()=>JSON.stringify(payload('Good'))})})
  const latest = path.join(rootDirectory,'collected','latest.json')
  const before = await fs.readFile(latest,'utf8')
  let calls = 0
  await assert.rejects(collect({rootDirectory,scheduled:true,now:new Date('2026-11-20T00:00:00Z'),request:async()=>{calls++;return{ok:true,text:async()=>JSON.stringify({elements:[],remark:'timeout'})}}}),/Incomplete/)
  assert.equal(calls,1)
  assert.equal(await fs.readFile(latest,'utf8'),before)
})
