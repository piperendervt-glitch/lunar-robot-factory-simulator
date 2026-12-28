// Every challenge is solved here in at least two different ways, at each level
// of realism, with ordinary orders. It also loses when nothing is done.
//   node tests/challenge.mjs [challenge] [level]     all, 8 at a time
//   node tests/challenge.mjs --one <challenge> <way> <level>
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {availableParallelism} from 'node:os'
import {beginChallenge,challenges,challengeOf,progress,defaultWish,daysFor,paces,deadline} from '../src/challenge.mjs'
import {positionWorld} from '../src/starts/index.mjs'
import {advanceTicks,restorePower} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {capacity} from '../src/rover.mjs'
import {player} from './challenge-play.mjs'

// In Realistic the small crater is soon too poor to reach the goal in time.
const unfit=(id,way,level)=>id==='ice'&&way==='near'&&level==='realistic'
const presets=['intro','standard','realistic']
const end=p=>p.until(p.over,60)
const half=r=>r.kwh>=.5*capacity(r)
// Rovers fill up in turns at the one charger by the hopper.
const chargeAll=p=>{p.start('charge');end(p)}
const land=(p,tier,items,at)=>{p.order('order',[tier,items,null,at]);p.until(()=>!p.w.order,5)}
const fire=(kg,g)=>p=>{
 while(!p.over()){
  p.order('driver',['fire',{target:'orbit',kg,g}])
  p.until(()=>!p.w.driver.shot&&!p.w.driver.flying?.length,2)
 }
}
const beam=p=>{if(!p.over())p.task('make/beam',9)},cable=p=>{if(!p.over())p.task('make/cable',9)}
function trip(p,i){
 const r=p.w.rovers[i]
 p.order('target',[i,'ice'],i);p.until(()=>r.load>0&&!r.goal&&!r.dig,2,5)
 p.order('target',[i,'dock'],i);p.until(()=>!r.load&&!r.goal&&!r.unloading,2,5)
}
const ways={
 dig:{
  handed(p){p.start('soil');end(p)},
  // The second rover is only switched off.
  both(p){p.order('configure',['rover1',1,'all'],1);p.start('soil');end(p)},
  byHand(p){
   const r=p.w.rovers[0]
   while(!p.over()){
    p.order('target',[0,'rock'],0);p.until(()=>r.load>0&&!r.goal&&!r.dig,1,3)
    p.order('target',[0,'dock'],0);p.until(()=>!r.load&&!r.goal&&!r.unloading,1,3)
   }
  }},
 rescue:{
  handed(p){
   p.start('mend');p.until(()=>p.w.rovers[1].kwh>.02&&!p.w.maintenance.active,1);p.stop('mend')
   p.start('charge');end(p)
  },
  jump(p){
   p.order('maintain',[{actor:'rover0',target:'rover1',action:'jump'}])
   p.until(()=>!p.w.maintenance.active&&!p.w.maintenance.queue.length,1)
   p.order('field',[1,{kind:'charge'}],1);end(p)
  }},
 fleet:{
  bought(p){p.task('bring/rover',6);if(!p.over())chargeAll(p)},
  built(p){p.start('soil');p.task('bring/spares',6);p.stop('soil');p.task('rover',5);if(!p.over())chargeAll(p)}},
 metal:{beamFirst(p){beam(p);cable(p);end(p)},cableFirst(p){cable(p);beam(p);end(p)}},
 ice:{
  near(p){while(!p.over())p.task('ice',3)},
  // The large crater is a long way off, but one load from it holds as much as
  // many from the small one. Earth may be out of sight of its floor, and then
  // the order to come home waits.
  // One after the other. The rover at home keeps clear of the charger, which
  // lets the other one come back by itself when Earth cannot reach it.
  far(p){
   const charge=i=>{p.order('field',[i,{kind:'charge'}],i);p.until(()=>p.full(i),1)}
   for(let i=0;!p.over();i=1-i){
    trip(p,i)
    if(p.over())return
    charge(i);p.order('field',[i,{kind:'move',x:3,y:-6}],i);p.until(()=>p.idle(i),1)
    charge(1-i)
   }
  },
  both(p){
   for(const i of [0,1])p.order('target',[i,'ice'],i)
   const home=new Set
   while(!p.over()){
    p.wait(.01)
    for(const i of [0,1]){
     const r=p.w.rovers[i]
     if(r.goal||r.dig||r.unloading)continue
     if(r.load>0&&!home.has(i)){p.order('target',[i,'dock'],i);home.add(i)}
     else if(!r.load&&home.has(i)){p.order('target',[i,'ice'],i);home.delete(i)}
    }
   }
  }},
 visitor:{
  plant(p){p.start('oxygen');p.start('visitor');end(p)},
  // Molten electrolysis frees oxygen as well as metal.
  melt(p){
   const {w}=p
   p.start('oxygen');p.start('visitor')
   while(!p.over()){
    if(!w.metal.job&&p.attempt('metal',['melt'])==='slag')p.attempt('metal',['dump'])
    p.wait(.1)
   }
  }},
 plume:{
  far(p){land(p,'large',{spares:3,battery:1},{x:-10,y:-40});p.start('haul');end(p)},
  small(p){for(let i=0;i<3;i++)land(p,'small',{spares:1,...(i?{}:{battery:1})},{x:-8,y:-44-8*i});p.start('haul');end(p)}},
 night:{
  cycle(p){p.order('winter',['fuel','cycle']);p.order('winter',['sand','cycle']);p.order('winter',['recover',true]);end(p)},
  warmCell(p){p.order('winter',['fuel','cycle']);p.order('winter',['recover',true]);end(p)}},
 crew:{
  two(p){p.task('invite',12);end(p)},
  four(p){
   const {w}=p,lock=w.habitats.find(h=>h.kind==='lock').id
   p.start('rooms')
   p.order('crew',['plan',{count:4,days:10,lock,backup:true,recycle:true,shift:8}]);p.wait(1)
   p.order('crew',['book']);end(p)
  }},
 orbit:{light:fire(4,300),heavy:fire(6,260),middle:fire(5,280)}
}
async function open(id,level,wish={}){
 const w=beginChallenge(await positionWorld(challengeOf(id).start),id,{...defaultWish(level),...wish})
 return player(w,{log:process.env.LOG})
}
const report=p=>progress(p.w).map(g=>g.name[0]+' '+(+(+g.now).toFixed(2))+'/'+g.want).join(', ')
async function one(id,way,level){
 const p=await open(id,level),a=challengeOf(id),{w}=p
 // The player sees the report from the Moon. It must carry every reading.
 const same=()=>JSON.stringify(progress(earthDisplay(w)).map(g=>[g.name[0],g.want]))===JSON.stringify(progress(w).map(g=>[g.name[0],g.want]))
 assert.ok(same(),'report lacks a reading')
 if(way==='idle')p.until(p.over,daysFor(a,defaultWish(level))+1)
 else ways[id][way](p)
 const c=w.challenge,d=((c.won||c.lost)?.t-c.from)/86400
 assert.ok(same())
 console.log(id,level,way,c.won?'won':'lost '+c.lost?.why,'in',d.toFixed(3),'of',daysFor(a,defaultWish(level)),'d ·',c.won?.spent.toFixed(1)??'','Cr ·',report(p))
 assert.ok(way==='idle'?c.lost:c.won,id+' '+way+' '+level)
}
// The result may not depend on the speed the player chooses, a saved game has
// to carry on, and the clock must stop at the exact deadline.
async function rules(){
 assert.equal(new Set(challenges.map(a=>a.id)).size,challenges.length)
 for(const a of challenges){
  assert.ok(Object.keys(ways[a.id]).length>=2,a.id)
  for(const k of ['name','scene','aim','clue'])assert.ok(a[k]?.length===2&&a[k].every(Boolean),a.id+k)
  if(!a.hold)for(const L of presets)assert.ok(daysFor(a,{preset:L,pace:'tight'})<daysFor(a,{preset:L,pace:'calm'}))
 }
 assert.ok(paces.some(([k])=>k==='none'))
 const ends=[]
 for(const size of [30,7777,1e9]){
  const {w}=await open('dig','standard')
  while(!w.challenge.lost)advanceTicks(w,Math.min(size,3e6),undefined,()=>!!w.challenge.lost)
  ends.push(w.challenge.lost.t);assert.equal(w.challenge.lost.why,'time')
  if(size===30)assert.ok(Math.abs(w.challenge.lost.t-w.challenge.end)<=1/30+1e-6)
 }
 assert.ok(ends.every(t=>Math.abs(t-ends[0])<1e-6),ends.join())
 const {w}=await open('dig','realistic'),limit=deadline(w)
 const v=restorePower(JSON.parse(JSON.stringify(w)))
 assert.deepEqual(v.challenge,w.challenge)
 let out,n=0
 do out=simulate(v,{ticks:1e6,steer:[0,0],speed:600,off:{}});while(!out.reason?.startsWith('challenge')&&++n<200)
 assert.equal(out.reason,'challengeLost')
 assert.ok(v.t*30>=limit-1)
 // Without a deadline nothing is lost by waiting.
 const free=await open('dig','intro',{pace:'none'})
 free.wait(2);assert.ok(!free.w.challenge.lost&&free.w.challenge.end===null)
 // Free settings reach the world, and more money is more money.
 const rich=await open('metal','standard',{multipliers:{budget:2,income:1,price:.5},wear:false})
 assert.equal(rich.w.credits,2*challengeOf('metal').funds);assert.equal(rich.w.realism.wear,false)
 console.log('rules ok')
}
const args=process.argv.slice(2)
if(process.argv[1]===fileURLToPath(import.meta.url)&&args[0]==='--one')await (args[1]==='rules'?rules():one(...args.slice(1)))
else{
 const [id,level]=process.argv[1]===fileURLToPath(import.meta.url)?args:[]
 const jobs=id?[]:[['rules']]
 for(const a of challenges)if(!id||id===a.id)for(const L of presets)if(!level||L===level)for(const k of [...Object.keys(ways[a.id]),'idle'])if(!unfit(a.id,k,L))jobs.push([a.id,k,L])
 // The slow ones first, so that the last process does not run alone.
 jobs.sort((a,b)=>(b[2]==='realistic')-(a[2]==='realistic'))
 const bad=[],run=job=>new Promise(done=>{
  const from=Date.now()
  execFile(process.execPath,[fileURLToPath(import.meta.url),'--one',...job],{timeout:600000},(err,out,text)=>{
   process.stdout.write(out.trimEnd()+'  '+((Date.now()-from)/1000).toFixed(0)+' s\n')
   if(err){bad.push(job.join(' '));console.log('FAIL',job.join(' '),text.match(/^\w*Error.*$/m)?.[0]||err.message.slice(0,200))}
   done()
  })
 })
 await Promise.all(Array.from({length:Math.max(2,Math.min(10,availableParallelism()-4))},async()=>{while(jobs.length)await run(jobs.shift())}))
 assert.deepEqual(bad,[])
 console.log('Challenges: every way through holds')
}
