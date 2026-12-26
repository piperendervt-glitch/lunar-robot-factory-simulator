// Count calls in a private Node process. No counters enter the distributed
// code, the save, or the time measurements in pace44.mjs.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {before67} from './additions67.mjs'

const live=new URL('../src/',import.meta.url)
const archive=new URL('../logs/pace44/before/src/',import.meta.url)
const targets={
 sim:['moving','interval','integrate','drive','pathBetween'],
 power:['rates','lunarPanel'],
 'rover-field':['roverSolar','receiver'],
 solar:['trackingLight','trackerMask','aperture','sight','mirrorBeam'],
 physics:['sky','horizon','rayMask','terrainLight','wheel'],
 terrain:['ground','terrainDelta'],
 habitat:['habitatInterval']
}
const ticks=60*30
// Measured with the same hooks after the routing fix and before part A.
const reference={
 hash:'657977fbe75fbe9e74b8904e1ac396a691a8fb00a18bfda44b02a72d0669b144',
 calls:{
  moving:1800,interval:1800,integrate:1800,drive:1800,pathBetween:0,
  rates:3600,lunarPanel:14400,roverSolar:18000,receiver:18000,
  trackingLight:14400,trackerMask:14400,aperture:14400,sight:3692,mirrorBeam:3600,
  sky:3662,horizon:43464,rayMask:374,terrainLight:36140,wheel:1800,
  ground:205988,terrainDelta:205988,habitatInterval:1800
 }
}
// Request 61 fires a shell for the cargo and lets a builder load it, so the
// same command ends 263 s later. Before that change the bytes matched the
// archive, and worlds without a shot still match the previous release.
// Node 22 and 24 round the last digit of two rover temperatures differently.
const shell=['1147f4f45a2349114a5bfe782df7e6763481b1c8211896f783efed889bfe651a',
 'e939635944ad2afaa6f7795630a5683c224683abf5c8995ddd3c259b74b0bfac']
function instrument(url,context,next){
 const result=next(url,context)
 if(!url.startsWith(live.href)&&!url.startsWith(archive.href))return result
 const names=targets[url.split('/').at(-1).replace(/\.mjs$/,'')]
 if(!names)return result
 let source=Buffer.from(result.source).toString('utf8')
 for(const name of names){
  const declaration=new RegExp('^(?:export )?function '+name+'\\([^\\n)]*\\)\\{','gm')
  assert.equal(source.match(declaration)?.length,1,url+' '+name)
  source=source.replace(declaration,'$& globalThis.pace44Calls.'+name+'++;')
 }
 return {...result,source}
}
async function count(src){
 const zero=()=>Object.fromEntries(Object.values(targets).flat().map(name=>[name,0]))
 globalThis.pace44Calls=zero()
 const {command,advanceTicks,restorePower}=await import(new URL('sim.mjs',src))
 const {advanced33}=await import('./advanced33.mjs')
 const w=advanced33(restorePower),r=w.rovers[0]
 assert.equal(command(w,'driver',['fire',{}]),'')
 advanceTicks(w,3600*30,undefined,()=>!w.driver.shot)
 assert.equal(w.driver.sections[0].broken.mode,'slide')
 Object.assign(w.equipment,{coilKit:10,pulser:1,rotorBank:1})
 assert.equal(command(w,'driver',['build',{work:'repair',at:0,supports:2}]),'')
 advanceTicks(w,3600*30,undefined,()=>w.lineWork.phase==='unload'&&r.v>0)
 assert.equal(r.load,177)
 globalThis.pace44Calls=zero()
 let mechanical=0
 advanceTicks(w,ticks,undefined,(_,fast)=>{if(fast)mechanical++})
 assert.equal(mechanical,ticks)
 assert.ok(!r.stalled&&!w.tip)
 // Verify the two new meters before comparing all older fields byte for byte.
 assert.equal(w.v,src===live?40:38)
 const {growth,waitLog,...previous}=w
 if(src===live){
  const pv=4*1361*6*.045/1000
  assert.deepEqual(growth,{samples:[
   [2232932048/30,1,7,pv,185799.24931952637],[2232946158/30,1,7,pv,146727.79728823935]]})
  assert.deepEqual(waitLog,{runs:[[2232932048,2232948173,'idle']],totals:{idle:16125}})
 }
 const bytes=JSON.stringify(src===live?before67({...previous,v:38}):w)
 return {hash:createHash('sha256').update(bytes).digest('hex'),calls:globalThis.pace44Calls}
}
async function compare(){
 const hook=registerHooks({load:instrument})
 try{
  const after=await count(live)
  const measured=existsSync(new URL('sim.mjs',archive))
  const before=measured?await count(archive):reference
  assert.deepEqual(before,reference,'archived 0 baseline')
  assert.ok(shell.includes(after.hash),'all save bytes after the first 60 s on wheels: '+after.hash)
  for(const [name,n] of Object.entries(before.calls)){
   const m=after.calls[name]
   assert.ok(m<=n,name+' call count increased')
   if(['moving','interval','integrate','drive','wheel','habitatInterval'].includes(name))assert.equal(m,ticks,name)
   if(['rates','lunarPanel','trackingLight','roverSolar','mirrorBeam'].includes(name))assert.equal(m,n/2,name)
   if(['ground','sight','aperture'].includes(name))assert.ok(m<n,name+' calls did not decrease')
   if(process.argv.includes('--report'))console.log(name,n,m,n/ticks,m/ticks)
  }
  console.log('PASS 44',ticks,'mechanical ticks,',Object.keys(before.calls).length,
   'call counts against',measured?'archived source':'recorded baseline')
 }finally{
  hook.deregister()
  delete globalThis.pace44Calls
 }
}
// The suite can have already imported the entire simulation graph.
if(process.argv[1]===fileURLToPath(import.meta.url))await compare()
else execFileSync(process.execPath,[fileURLToPath(import.meta.url)],{stdio:'inherit'})
