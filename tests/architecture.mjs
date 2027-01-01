import assert from 'node:assert/strict'
import {init,advanceTicks,command,target,step,dock} from '../src/sim.mjs'
import {sky} from '../src/physics.mjs'
import {presets} from '../src/manifest.mjs'
import {origin} from '../src/contracts.mjs'
import {architectureQuote,installArchitecture,architectureStep,shelter,checkBay} from '../src/architecture.mjs'
import {buildingBlocked,buildingInterference,deckGround,onDeck} from '../src/building-space.mjs'
import {townQuote,saveBlueprint,advanceDraft} from '../src/town.mjs'
import {efficiency,repairPart} from '../src/reliability.mjs'
import {sunFactor} from '../src/solar.mjs'
import {townEditor} from '../src/town-ui.mjs'
import {commissioned,completeOrder} from './rig-fixture.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
const at={x:8,y:-12}
function place(w,kind,p={}){
 const q=architectureQuote(w,{...at,kind,...p})
 assert.equal(q.err,'',kind)
 installArchitecture(w,q.pieces)
 return q
}
{
 // On the polar route to the ice field the old controller turned early
 // at (5,-14.5), hitting the hangar at (5.45,-14.54) on every retry.
 const w=init({...presets.standard,realism:{preset:'standard'}}),r=w.rovers[0]
 place(w,'hangar',{x:7,y:-13,rot:2})
 assert.ok(target(w,0,'point',null,{x:171,y:-246.5}))
 advanceTicks(w,8000,undefined,()=>{
  assert.ok(!buildingBlocked(w,r.x,r.y))
  return r.stalled||r.y< -20
 })
 assert.ok(!r.stalled&&r.y< -20,'collector clears the hangar corner on the first pass')
}
{
 const w=commissioned()
 const site={...at,kind:'hangar'}
 assert.equal(command(w,'town',[site]),'stock')
 w.feed=688
 const before=copy(w),q=townQuote(w,site)
 assert.deepEqual(copy(w),before)
 const ui={D:(en,ja)=>ja,ja:true,button:()=>'',duration:n=>n.toFixed(0)}
 const layout=townEditor(w,{...site,rot:1},ui).html
 assert.match(layout,/最大屋根荷重/)
 assert.match(layout,/進入板が急/)
 assert.ok(q.rampGrade<.2)
 // 16 × 5.5 kg roof tiles × 1.624 N/kg. 32 + 20 kg base and floor,
 // 4 × 30 kg posts, 2 × 10 kg beams, 88 × 5.5 kg cladding, 12 kg opening.
 close(q.roofLoad,142.912)
 assert.equal(q.kg,688);assert.equal(q.trips,7)
 assert.deepEqual(q.bays[0].loads.map(l=>l.kg),[132,137,137.5,137.5,138,6])
 assert.equal(command(w,'town',[site]),'')
 assert.equal(w.feed,0);assert.equal(w.buildings.length,0)
 advanceTicks(w,140000*30,undefined,()=>!!w.lineWork?.bays[0]?.staged)
 assert.ok(w.lineWork.bays[0].staged>0&&w.rovers[0].load===q.builderKg)
 assert.equal(w.buildings.length,0)
 const resumed=copy(w)
 for(const a of [w,resumed])completeOrder(a)
 assert.deepEqual(copy(w),copy(resumed))
 assert.ok(!w.lineWork&&w.buildings.length===13&&w.t-before.t>q.eta)
 assert.equal(origin(w).local-origin(before).local,q.kg)
 assert.ok(shelter(w,at).hangar&&!shelter(w,at).store)
 assert.ok(!buildingBlocked(w,8,-13)&&buildingBlocked(w,8,-11)&&buildingBlocked(w,8.4,-13))
 const door=w.buildings.find(p=>p.kind==='door')
 close(deckGround(8,-13.5,w),(door.approach+door.z)/2)
 assert.ok(target(w,0,'point',null,at))
 advanceTicks(w,9000)
 const r=w.rovers[0]
 assert.ok(!r.stalled&&onDeck(r.x,r.y,w)&&shelter(w,r)?.inside)
 assert.ok(target(w,0,'dock'))
 advanceTicks(w,9000)
 assert.ok(!r.stalled&&!shelter(w,r)&&Math.hypot(r.x-dock.x,r.y-dock.y)<1)
 assert.equal(saveBlueprint(w,{...at,nx:1,ny:1}),'')
 const flat={...at,kind:'blueprint',index:0,x:4,rot:1,nx:2}
 const q2=architectureQuote(w,flat)
 assert.equal(q2.err,'');assert.equal(q2.kg,2*q.kg)
 assert.equal(q2.pieces[13].y,-10)
 assert.ok(q2.pieces.every(p=>!p.id))
 installArchitecture(w,q2.pieces)
 assert.ok(!buildingBlocked(w,5,-12)&&buildingBlocked(w,3,-12))
 assert.equal(architectureQuote(w,flat).err,'taken')
 assert.equal(saveBlueprint(w,{x:4,y:-12,nx:3,ny:2}),'')
 const multi={...flat,index:1}
 advanceDraft(w,multi)
 assert.equal(multi.y,0) // 6 m across, repeated twice and rotated 90°.
 // North of the lander is now surveyed. The actual feet exceed their
 // adjustment range on the steep crater wall beneath this blueprint.
 assert.equal(townQuote(w,multi).err,'grade')
 assert.equal(townQuote(w,{...multi,y:18000}).err,'range')
 const invalid=townEditor(w,{...site,x:6,nx:2},ui).html
 assert.match(invalid,/全体の見積もり/)
 assert.doesNotMatch(invalid,/質量・往復|工期の目安/)
}
{
 const w=init()
 assert.equal(architectureQuote(w,{kind:'base',x:4,y:-6}).err,'grade')
 for(const options of [{rot:-1},{x:7.5},{nx:1001},{ny:0},{material:'water'},{kind:'__proto__'},{sand:-1},{sand:NaN}]){
  assert.ok(architectureQuote(w,{...at,kind:'roof',...options}).err)
 }
 place(w,'base')
 assert.equal(architectureQuote(w,{kind:'base',x:9,y:-12}).err,'taken')
 const roof=place(w,'roof')
 assert.ok(roof.stress>1&&w.buildings.at(-1).broken)
 assert.equal(shelter(w,at),null)
 assert.equal(origin(w).local,32)
}
{
 // An unsafe design is orderable. The rubble still contains all the sand.
 const w=commissioned(),p={...at,kind:'store',sand:1}
 w.feed=688;w.tailings=6000
 const q=townQuote(w,p)
 assert.ok(q.stress>1&&q.mode==='bending')
 assert.equal(command(w,'town',[p]),'')
 assert.equal(w.tailings,0)
 const t=init()
 installArchitecture(t,q.pieces)
 assert.equal(t.buildings.find(a=>a.kind==='roof').kg,6088)
 assert.ok(t.buildings.find(a=>a.kind==='roof').broken&&!shelter(t,at))
 for(const material of ['iron','fiber']){
  const r=place(init(),'store',{material,sand:1})
  assert.ok(r.stress<1&&r.parts.tailings===6000)
  assert.ok(material==='iron'?r.parts.plate>0:r.parts.brace>0)
 }
}
{
 const w=init()
 assert.equal(architectureQuote(w,{kind:'tower',...at}).err,'crane')
 place(w,'crane',{x:10})
 const tower=place(w,'tower'),crane=w.buildings[0]
 assert.ok(crane.hoistJ>0&&crane.hours>0&&tower.parts.glass===4)
 assert.ok(!w.buildings.some(a=>a.broken))
 assert.ok(tower.buckling>0&&tower.settlement>0&&tower.tilt>0)
 assert.equal(architectureQuote(w,{kind:'tower',...at,x:4}).err,'crane')
}
{
 // A piled canopy can sit over 1 m equipment without cutting a wall
 // through the delivery rail or allowing a tracker to intersect a roof.
 const w=init(),p={x:2,y:0}
 const machine={...p,z:1.18,h:1,id:9,k:'mill'}
 w.cells.push(machine,{...machine,id:10,x:1,k:''})
 const light={x:0,y:0,z:1,vis:1}
 close(sunFactor(w,machine,light),1)
 place(w,'pile',p)
 for(let rot=0;rot<4;rot++)place(w,'post',{...p,rot})
 place(w,'roof',p)
 assert.ok(!buildingInterference(w,machine)&&shelter(w,machine))
 assert.ok(buildingInterference(w,{...machine,k:'pv'}))
 close(sunFactor(w,machine,light),0)
}
{
 const w=init()
 w.habitats=[{...at,z:0,id:42,inflate:1}]
 const q=place(w,'shield')
 assert.equal(q.kg,958)
 close(q.sandWeight,1218)
 close(shelter(w,at).sand,.125)
 const cold=checkBay(w,w.buildings)
 w.temp=400
 assert.ok(checkBay(w,w.buildings).buckling<1,'the heavier posts now withstand 400 K')
 w.temp=620 // imposed overload, not a nominal polar temperature
 const hot=checkBay(w,w.buildings)
 assert.ok(cold.buckling<1&&hot.buckling>1&&hot.mode==='buckling')
 w.t=60
 architectureStep(w,60)
 assert.ok(!shelter(w,at)&&w.buildings.every(a=>a.broken))
}
{
 const w=init()
 place(w,'store',{sand:.95})
 const a=checkBay(w,w.buildings)
 assert.ok(a.stress<1&&checkBay(w,w.buildings,.12).stress>1)
 w.landers.push({...at,y:-15})
 architectureStep(w,1)
 assert.ok(!shelter(w,at))
}
{
 // Identical sky, exposure clocks and vehicle. The first meteor sample
 // for this seed penetrates the unsheltered collector only.
 function test(cover,t=0){
  const w=init({...presets.standard,seed:250332,realism:{wear:true,charged:true,meteor:true}})
  if(cover)place(w,'hangar')
  Object.assign(w.rovers[0],at)
  w.health.rover0.kelvin=350
  w.t=t;w.sun=sky(t,undefined,w)
  const single=copy(w)
  advanceTicks(w,1800)
  for(let i=0;i<1800;i++)step(single)
  assert.deepEqual(copy(w),copy(single))
  return w
 }
 const bare=test(false),inside=test(true)
 assert.ok(bare.health.rover0.cycles>inside.health.rover0.cycles)
 assert.ok(efficiency(bare,'rover0')<efficiency(inside,'rover0'))
 assert.ok(repairPart(bare,'rover0','surface'))
 close(bare.rovers[0].erosion,.0004)
 const day=1031220,open=test(false,day),covered=test(true,day)
 assert.ok(open.rovers[0].dust.front>0)
 close(covered.rovers[0].dust.front/open.rovers[0].dust.front,.24)
}
console.log('PASS powered bay construction, two-way door traversal, blueprints, failed support, crane, shielding and replay')
