// The tall control tower and its closed way to the base: where the way
// runs, what it costs, that air stays in, and that people get up there.
import assert from 'node:assert/strict'
import {command,advanceTicks} from '../src/sim.mjs'
import {ground} from '../src/terrain.mjs'
import {heavyQuote,serving} from '../src/heavy-build.mjs'
import {shopKit,kitKg} from '../src/heavy-shop.mjs'
import {heavyContact} from '../src/heavy-space.mjs'
import {finishHabitat,readiness} from '../src/habitat.mjs'
import {pressureCase} from '../src/habitat-physics.mjs'
import {hatchRoute} from '../src/crew.mjs'
import {towered} from '../src/depot.mjs'
import {HIGH,WAY,settleTower,settleWay,wayPlan,alongWay,wayLength,wayFloor} from '../src/tower.mjs'
import {world,close,home,copy,DAY,supply} from './base71-site.mjs'

export function tower(w,x,y){
 const t={id:w.uid++,kind:'tower',x,y,a:0,ready:true,phase:'ready',progress:1,installed:{},installedKg:1,parts:{}}
 ;(w.heavy??=[]).push(t);settleTower(w,t);w.rev++
 return t
}
export function way(w,t){
 const q=serving(w,{kind:'passage',x:t.x,y:t.y})
 assert.equal(q.why,'',q.why)
 const p={id:w.uid++,...q,kind:'passage',a:0,ready:true,phase:'ready',progress:1,installed:{},installedKg:1,parts:{}}
 w.heavy.push(p);settleWay(w,p);w.rev++
 return p
}
const base=w=>[['pod',4,-14],['pod',6,-14],['tunnel',8,-14],['pod',10,-14],['lock',4,-16]].map(([kind,x,y])=>Object.assign(finishHabitat(w,{kind,x,y,mode:'base',rot:kind==='lock'?1:0}),{inflate:1}))
{
 // By hand: 70.3 kPa on 3.75 m and 8 mm: 263.6 kN/m, 33 MPa.
 const c=pressureCase('cab','base'),l=pressureCase('passage','base',undefined,20)
 close(c.hoop,263.6,.1);close(c.stress,32.95,.02);assert.equal(l.volume,50)
 // The horizon from 29.2 m: sqrt(2 × 1,737,400 × 29.2) = 10,073 m.
 close(Math.sqrt(2*1737400*HIGH.eye),10073,1)
 assert.equal(kitKg(shopKit('tower')),26000);assert.equal(kitKg(shopKit('passage')),480)
}
{
 const w=world();base(w)
 const q=heavyQuote(w,{kind:'tower',x:30.3,y:-20})
 console.log('tower',q.err,q.kg-q.imported,q.imported,q.cr,q.trips)
 assert.equal(q.err,'');assert.equal(q.at.x,30);assert.equal(q.kg-q.imported,26000)
 assert.equal(heavyQuote(w,{kind:'passage',x:30,y:-20}).err,'tower')
 for(const [x,y] of [[30,-14],[30,-22],[28,-30],[10,-30],[16,-24],[40,-40]]){
  const v=copy(w),t=tower(v,x,y),p=wayPlan(v,t)
  console.log(x,y,p.err,p.points?.map(a=>a.join()).join(' '),p.metres,p.to)
  assert.equal(p.err,'')
  assert.equal(wayLength(p.points)<=WAY.max,true)
  for(const [i,z] of p.floor.entries())if(i)assert.ok(Math.abs(z-p.floor[i-1])<=WAY.slope*1.001)
 }
}
{
 const w=world(),rooms=base(w),t=tower(w,30,-20),p=way(w,t)
 const q=heavyQuote(copy(w),{kind:'passage',x:30,y:-20});assert.equal(q.err,'linked')
 const gate=w.habitats.find(h=>h.room==='gate'),cab=w.habitats.find(h=>h.room==='cab'),tube=w.habitats.find(h=>h.room==='passage')
 const from=w.habitats.find(h=>h.id===p.to)
 assert.deepEqual(hatchRoute(w,from.id,cab.id).length,4)
 close(cab.z-gate.z,27.6,1e-9)
 // Rovers go round it. A point beside it is free.
 const m=alongWay(p.points,wayLength(p.points)/2);assert.equal(heavyContact(w,m.x,m.y,.5)?.kind,'passage');assert.ok(!heavyContact(w,m.x+2,m.y+2,.5))
 // Switched off, the tower does not count against the base.
 const before=readiness(w).checks
 assert.equal(command(w,'heavy',[{work:'life',id:t.id,on:true}]),'')
 for(const h of rooms)assert.equal(command(w,'habitat',[h.id,'start']),'')
 supply(w,30);w.oxygen=2000;w.habNitrogen=2000;w.habWater=900
 for(let i=0;i<20;i++){advanceTicks(w,30*3600*6);if(i%4===3)console.log(i,w.habitats.map(h=>(h.room||h.kind)+' '+h.pressure.toFixed(1)+' '+(h.kelvin-273).toFixed(1)+' '+h.kw.toFixed(2)+(h.tested?'T':'')).join(' | '),w.gen,w.draw)}
 for(const h of [gate,cab,tube]){close(h.pressure,70.3,1.5);assert.ok(h.kelvin>285&&h.kelvin<300);assert.ok(h.tested)}
 assert.ok(t.lit)
 console.log(readiness(w).checks,before)
 more(w,t,rooms,cab)
}
function more(w,t,rooms,cab){
 // One person on duty climbs through closed hatches, each opened in turn.
 // Nobody needs a suit. By eye and radio they can still part two ships.
 const c=w.crew;c.enabled=true;c.food=c.water=c.oxygen=400
 const person=id=>({id,name:'P'+id,role:'r',room:rooms[0].id,home:rooms[0].id,health:'well',dose:0,annual:0,shift:24,start:0,fatigue:0})
 c.people=[person(1),person(2)];c.ship={id:1,x:0,y:-32,tier:'large',port:false,arrived:w.t,available:true,due:w.t+1e7,until:w.t+30*DAY,kits:2,battery:3}
 const cold=copy(w);cold.habitats.find(h=>h.room==='shaft').hole=true
 assert.equal(command(cold,'crew',['watch',t.id]),'cold')
 assert.equal(command(w,'crew',['watch',999]),'state')
 assert.equal(command(w,'crew',['watch',t.id]),'')
 advanceTicks(w,30*120)
 const at=()=>w.crew.people.map(p=>p.room)
 assert.deepEqual(at(),[cab.id,rooms[0].id]);assert.equal(w.crew.transfer,null)
 assert.ok(w.habitats.every(h=>h.doors.every(d=>!d.open)))
 w.heavy.find(a=>a.id===t.id).lit=false;assert.ok(towered(w,{x:200,y:-300}));assert.ok(!towered(w,{x:600,y:-600}))
 w.crew.people[0].room=rooms[0].id;assert.ok(!towered(w,{x:200,y:-300}));w.crew.people[0].room=cab.id
 // Kept in one piece: gas is only moved, never made.
 const same=copy(w);advanceTicks(w,30*4000);for(let i=0;i<40;i++)advanceTicks(same,30*100)
 for(const [i,h] of w.habitats.entries())close(h.o,same.habitats[i].o,1e-6)
 assert.equal(command(w,'crew',['resume']),'');advanceTicks(w,30*120)
 assert.deepEqual(at(),[rooms[0].id,rooms[0].id])
}
console.log('PASS 70 tall control tower, its closed way to the base and the person on watch')
