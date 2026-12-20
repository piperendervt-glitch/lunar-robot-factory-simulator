// Commissioned hardware fixture. The air, proof, cargo, rotations and
// consecutive 365 days on the clock are real. See base30 for construction.
import {init,advanceTicks,executeCommand} from '../src/sim.mjs'
import {habitatQuote,finishHabitat,readiness} from '../src/habitat.mjs'
import {flareNotice} from '../src/safety.mjs'
import {crewQuote} from '../src/crew.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const preset=process.argv[2],D=86400
const w=init({tier:'heavy',seed:554,items:{reactor:1,battery:1,rover:1,spares:1,earthWater:2,tank:1,rails:1,builder:1,processor:1},realism:{preset}})
if(w.realism.remote)w.fission={ready:true,running:true,x:-300,y:-400,length:530,volt:2000,shield:800,modules:8,line:[]}
w.oxygen=60
function issue(cmd,...args){
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,credit:w.credits}))
}
function until(stop,seconds=12*D){
 if(!stop())advanceTicks(w,Math.ceil(seconds*30),undefined,()=>stop()||caution())
 function caution(){return w.tip||w.crew.reports.length||w.crew.transfer?.blocked}
 assert.ok(stop()&&!caution(),JSON.stringify({stop:String(stop),t:w.t,transfer:w.crew.transfer,reports:w.crew.reports,rooms:w.habitats.map(h=>[h.id,h.pressure,h.kelvin,h.hole,h.on,h.wear,h.scrubber,h.tested])}))
}
const wait=s=>{const t=w.t+s;until(()=>w.t>=t-1e-8,s)}
const bay=p=>{
 const q=habitatQuote(w,{mode:'oxygen',shell:'glass',method:'adit',depth:2,support:true,y:-19,extended:true,patch:true,...p})
 assert.equal(q.err,'',JSON.stringify(q))
 return finishHabitat(w,q)
}
const rooms=['lock','tunnel','pod','pod','pod'].map((kind,i)=>bay({kind,x:-2-2*i,
 ...(i===2?{shell:'iron',mm:2}:{}),use:i===4?'refuge':'home'}))
const store=bay({kind:'pod',method:'cut',x:-3,y:-7,use:'store'})
store.replaced=12000
for(const h of rooms)issue('habitat',h.id,'heatOnly')
until(()=>rooms.every(h=>h.kelvin>=285))
for(const h of rooms)issue('habitat',h.id,'start')
until(()=>rooms.every(h=>h.tested||h.hole))
for(const h of rooms)if(h.hole)issue('habitat',h.id,'patch')
until(()=>rooms.every(h=>h.tested))
issue('habitat',rooms[2].id,'proof')
until(()=>w.accounts.paid.proof)
issue('town',{kind:'stow',x:store.x,y:store.y,processor:1})
until(()=>!w.lineWork&&w.accounts.paid.buried&&!rooms[2].relief)
issue('crew','plan',{count:4,days:98,shift:8,backup:true,recycle:true})
function book(){
 const q=crewQuote(w)
 console.log('crew',preset,w.t/D,w.credits,q.err,readiness(w,{...w.crew.plan,...q}).checks)
 issue('crew','book')
}
book()
until(()=>w.crew.arrivals&&!w.crew.transfer)
const start=w.t-w.crew.permanent
const notice=()=>flareNotice(w)&&!w.crew.transfer&&!w.crew.sheltering
const backup=()=>rooms.find(h=>h.scrubber>=.8)
const inspect=()=>rooms.some(h=>h.wear>=.5)
const due=()=>!w.crew.flight&&!w.crew.transfer&&w.t>=w.crew.ship.arrived+83*D
while(!w.accounts.paid.deepYear){
 until(()=>w.accounts.paid.deepYear||notice()||backup()||inspect()||due(),100*D)
 if(notice()){
  issue('crew','shelter',rooms.at(-1).id)
  until(()=>!w.crew.transfer,300)
  until(()=>!flareNotice(w),6000)
  issue('crew','resume')
  until(()=>!w.crew.transfer,300)
 }
 if(backup())issue('safety','backup',backup().id)
 if(inspect()){
  for(const [i,h] of rooms.slice(1).entries()){issue('habitat',h.id,'open',rooms[i].id);wait(3)}
  for(const h of rooms)issue('safety','inspect',h.id)
  until(()=>rooms.every(h=>!h.inspection),1200)
  for(const [i,h] of rooms.slice(1).entries()){issue('habitat',h.id,'close',rooms[i].id);wait(3)}
 }
 if(due())book()
 assert.ok(w.t<start+366*D)
}
assert.equal(w.crew.arrivals,5)
assert.equal(w.crew.reports.length,0)
assert.ok(w.crew.deepStay>=365*D)
const data={preset,start,t:w.t,deepStay:w.crew.deepStay,missions:w.crew.missions,contracts:w.accounts.paid,credits:w.credits,
 doses:[...w.crew.returned.map(a=>a.people),w.crew.people].flat().map(p=>p.dose)}
mkdirSync('logs/deep30',{recursive:true})
writeFileSync('logs/deep30/'+preset+'-year.json',JSON.stringify(data,null,2))
console.log('PASS',data)
