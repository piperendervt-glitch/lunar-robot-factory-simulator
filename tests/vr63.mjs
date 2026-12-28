// The spacewalk trial: its world, what goes on around the wearer in the first
// minutes, room to walk, the way back, and the card before VR.
import assert from 'node:assert/strict'
import {trials,startWorld} from '../src/starts/index.mjs'
import {command,advanceTicks} from '../src/sim.mjs'
import {advance,answered,runsOf} from '../src/easy.mjs'
import {evaStatus} from '../src/eva.mjs'
import {preferences} from '../src/graphics.mjs'
import {departure} from '../src/departure.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {simulateHere,pressureChanges} from '../src/sim-bridge.mjs'
import {changedNodes} from '../src/terrain.mjs'
import {headsetPictures,vrCard} from '../src/vr-demo.mjs'

const fresh=()=>startWorld('moonwalk')
function play(w,seconds,step=5,until=()=>false){
 for(let t=0;t<seconds&&!until();t+=step){
  const {run,order}=advance(w,w)
  if(order)answered(w,w,run,order,command(w,...order.do))
  advanceTicks(w,30*step)
 }
}
let w=await fresh(),e=w.crew.eva
assert.equal(trials.find(t=>t.id==='moonwalk').day,Math.floor(w.t/86400))
assert.ok(e.phase==='outside'&&e.suited&&!e.fallen&&!e.error&&!w.accounts.adjusted)
assert.equal(w.crew.people.length,2)
assert.ok(w.sun.vis===1&&w.sun.earthDir[2]>.05)
assert.ok(evaStatus(w).remaining>4*3600,'hours of air, water and power')

// A rover drives and the mass driver fires while the wearer looks on.
assert.deepEqual(runsOf(w).map(r=>r.id).sort(),['ice','shot','soil'])
let driven=0,at={...w.rovers[0]}
for(let n=0;n<60;n++){
 play(w,10)
 const r=w.rovers[0]
 driven+=Math.hypot(r.x-at.x,r.y-at.y);at={x:r.x,y:r.y}
}
assert.ok(driven>60,'rover drove '+driven)
assert.ok(!runsOf(w).some(r=>r.id==='shot'||r.id==='ice'),'both jobs are done in ten minutes')
assert.ok(!w.crew.eva.fallen,'nothing hits a wearer who stands still')

// Ten metres are free in most directions from the start.
let free=0
for(let k=0;k<8;k++){
 w=await fresh();e=w.crew.eva
 const a=k*Math.PI/4,from={x:e.x,y:e.y}
 assert.equal(command(w,'eva',['move',{x:Math.cos(a),y:Math.sin(a)}]),'')
 advanceTicks(w,30*12)
 if(Math.hypot(w.crew.eva.x-from.x,w.crew.eva.y-from.y)>9)free++
 assert.ok(!w.crew.eva.fallen,'no fall at '+k)
}
assert.ok(free>=4,'free directions '+free)

// The B button: back through the airlock and out of the suit.
w=await fresh()
assert.equal(command(w,'eva',['return']),'')
play(w,3600,5,()=>w.crew.eva?.phase!=='outside'&&w.crew.eva?.phase!=='enter')
assert.ok(w.crew.people.every(p=>p.health==='well'&&p.room))

// Noting what a tick changed, so that a view need not read the whole base
// again, must not change the world. The notes must hold every change.
w=await fresh()
const plain=await fresh(),request={ticks:1,steer:[0,0],speed:1,off:{},helmet:true}
const seen={track:w.terrain.trackRev,rev:w.terrain.rev,pressure:{...w.terrain.pressure},dz:{...w.terrain.dz}}
let noted=0,whole=0
for(let n=0;n<30*150;n++){
 if(n%30===0)for(const a of [w,plain]){
  const {run,order}=advance(a,a)
  if(order)answered(a,a,run,order,command(a,...order.do))
 }
 simulate(plain,request);simulateHere(w,request)
 const t=w.terrain,c=pressureChanges.get(t.pressure)
 if(t.trackRev!==seen.track){
  if(c.from===seen.track&&c.to===t.trackRev){
   noted++
   for(const k of c.deletes)delete seen.pressure[k]
   Object.assign(seen.pressure,c.writes)
  }else{whole++;seen.pressure={...t.pressure}}
  seen.track=t.trackRev
 }
 if(t.rev!==seen.rev){
  const cuts=changedNodes(t,seen.rev)
  if(cuts){noted++;Object.assign(seen.dz,cuts)}
  else{whole++;seen.dz={...t.dz}}
  seen.rev=t.rev
 }
}
assert.deepEqual(seen.pressure,w.terrain.pressure)
assert.deepEqual(seen.dz,w.terrain.dz)
assert.equal(JSON.stringify(w),JSON.stringify(plain),'the same world')
assert.ok(noted>100&&whole<5,'noted '+noted+', read whole '+whole)

const ui=ja=>({ja,D:(en,jp)=>ja?jp:en,ico:()=>'',button:(id,s,css='')=>'<button data-key="'+id+'" class="'+css+'">'+s+'</button>'})
for(const [k,make] of Object.entries(headsetPictures)){
 const g=make()
 assert.deepEqual(preferences(g),g,k+' survives as a saved profile')
 assert.equal(g.cap,0)
}
for(const ja of [true,false])for(const ready of [undefined,false,true])for(const begun of [false,true]){
 const html=vrCard(ui(ja),{ready,begun,picture:'smooth',error:''})
 assert.ok(!/undefined|NaN/.test(html))
 assert.match(html,/vrDemo:enter/);assert.match(html,/vrDemo:flat/)
 assert.equal(html.includes('vrSteps'),!ready,'connection steps only without a headset')
 if(!ja)assert.ok(!/[ぁ-んァ-ヶ一-龠]/.test(html))
 // The finer settings are a page of their own, with one button to it and back.
 const fine=vrCard(ui(ja),{ready,begun,picture:'smooth',error:'',more:true})
 assert.ok(!html.includes('vrWalk:')&&!html.includes('vrDemo:smooth')&&html.includes('vrDemo:more'))
 assert.ok(fine.includes('vrWalk:')&&fine.includes('vrDemo:smooth')&&fine.includes('vrDemo:more')&&!fine.includes('vrDemo:enter'))
}
assert.match(departure(true,ui(true),[],trials,'visit'),/startBase:moonwalk[^]*月面を歩く/)
console.log('PASS 63 · spacewalk trial: rover drove',driven.toFixed(0),'m,',free,'of 8 directions free')
