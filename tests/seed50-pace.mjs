// Timing fixture only. The paid, command-only experiment is seed50-through.
// --worlds also writes the identical starting states for Chrome.
// --compare checks against the immediately preceding Node timings and
// keeps that baseline beside the new results if all 12 replays match.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {init,command,advanceTicks,restorePower,frameMass,foundation,balance,pose,specs,FOOT,compaction} from '../src/sim.mjs'
import {footing,MOON} from '../src/physics.mjs'
import {lineIds,bill} from '../src/machines.mjs'
import {quantities} from '../src/growth.mjs'

const ticks=900
const save=w=>JSON.stringify(w)
const resume=w=>restorePower(JSON.parse(save(w)))
const digest=w=>createHash('sha256').update(save(w)).digest('hex')
const shops=w=>[w,...(w.factories||[])]
function fixture(factories,rovers){
 const w=init()
 w.free=true
 Object.assign(w.equipment,{mre:1,lathe:1,extruder:1,ebm:1,glassworks:1})
 w.feed=2*factories
 const body=pose(balance(w))
 function add(k,x,y){
  const c={id:w.uid++,x,y,z:1.18,h:1.18,k}
  if(lineIds.includes(k)){
   c.machine=bill(k)
   w.metal.proven[k]=c.machine.local
  }
  // Size each support from the local contact springs under dead load.
  // Round to a selectable frame height, then let the full deck settle.
  let lo=.3,hi=1.5
  for(let i=0;i<18;i++){
   c.h=(lo+hi)/2
   const force=foundation(c,w,body).points.reduce((s,p)=>
    s+footing(FOOT.r)*compaction(p.x,p.y,w)*Math.max(0,-p.gap),0)
   if(force<(frameMass(c.h)+specs[k].mass)*MOON.g)lo=c.h
   else hi=c.h
  }
  c.h=Math.round(c.h*100)/100
  c.cost=frameMass(c.h)
  w.cells.push(c)
  return c.id
 }
 add('coil',1,0)
 for(let i=0;i<factories-1;i++){
  const ids={}
  for(const [j,k] of lineIds.entries()){
   const row=1+Math.floor(i/2)*3+Math.floor(j/4)
   ids[k]=add(k,j%4,i%2?-row:row)
  }
  assert.equal(command(w,'factory',['connect',0,ids]),'')
 }
 w.rev++
 const lead=w.rovers[0]
 for(let i=1;i<rovers;i++)w.rovers.push({...structuredClone(lead),x:20+3*(i%6),y:3*Math.floor(i/6),standby:true})
 Object.assign(lead,{x:-8,y:-8,load:150})
 assert.equal(command(w,'metal',['mold']),'')
 for(const f of w.factories||[])assert.equal(command(w,'factory',['order',f.id,'mold']),'')
 // Finish all transfers so the test includes simultaneous sintering.
 advanceTicks(w,30*180)
 assert.equal(command(w,'target',[0,'point',null,{x:-8,y:-90}]),'')
 assert.ok(shops(w).every(f=>f.metal.job?.stage==='sinter'&&f.metal.job.p>0))
 assert.equal(quantities(w)[0],factories)
 return resume(w)
}
const dir='logs/seed50'
mkdirSync(dir,{recursive:true})
const baseline=process.argv.includes('--compare')&&JSON.parse(readFileSync(dir+'/pace-node.json','utf8'))
const worlds=[]
for(const factories of [1,2,4,8])for(const rovers of [9,18,36]){
 worlds.push({factories,rovers,ticks,w:fixture(factories,rovers)})
}
if(process.argv.includes('--worlds'))writeFileSync(dir+'/pace-worlds.json',JSON.stringify(worlds))
function run({w:initial,factories,rovers}){
 const w=resume(initial)
 let intervals=0,mechanical=0
 const start=performance.now()
 advanceTicks(w,ticks,undefined,(_,fast)=>{intervals++;if(fast)mechanical++})
 const us=(performance.now()-start)*1000/ticks
 assert.equal(mechanical,ticks)
 assert.equal(intervals,ticks)
 assert.ok(!w.tip&&!w.rovers[0].stalled&&!w.broken.length)
 assert.ok(w.rovers[0].y<initial.rovers[0].y-20&&w.rovers[0].load===150)
 assert.ok(w.rovers.slice(1).every((r,i)=>r.x===initial.rovers[i+1].x&&r.y===initial.rovers[i+1].y))
 assert.equal(w.rovers.length,rovers)
 assert.equal(quantities(w)[0],factories)
 const before=shops(initial)
 assert.ok(shops(w).every((f,i)=>f.metal.job?.p>before[i].metal.job.p))
 return {factories,rovers,ticks,intervals,mechanical,us,speed:1e6/(30*us),hash:digest(w)}
}

run(worlds[0]);run(worlds.at(-1))
const data=[]
for(const world of worlds){
 // Resume partway through a loaded run. Compare the entire serialized
 // simulation, including active work, receipts and growth history.
 const a=resume(world.w)
 advanceTicks(a,331)
 const b=resume(a)
 advanceTicks(b,ticks-331)
 const hash=digest(b)
 const samples=Array.from({length:3},()=>run(world)).sort((a,b)=>a.us-b.us)
 for(const sample of samples)assert.equal(sample.hash,hash)
 data.push(samples[1])
 console.log(JSON.stringify(samples[1]))
}
if(baseline){
 const replay=({us,speed,...world})=>world
 assert.deepEqual(data.map(replay),baseline.map(replay))
 writeFileSync(dir+'/pace-node-before.json',JSON.stringify(baseline,null,2)+'\n')
 console.log('All 12 outputs match the previous measurements')
}
writeFileSync(dir+'/pace-node.json',JSON.stringify(data,null,2)+'\n')
