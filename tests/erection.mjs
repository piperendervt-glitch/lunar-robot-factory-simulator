import assert from 'node:assert/strict'
import {command,advanceTicks,restorePower,plan,retry} from '../src/sim.mjs'
import {towerProof} from '../src/tower-erection.mjs'
import {origin} from '../src/contracts.mjs'
import {townQuote,saveBlueprint} from '../src/town.mjs'
import {shelter} from '../src/architecture.mjs'
import {benchTest,certified,foundationTest,nextRig,reachCheck,rigTest,shopReady} from '../src/erection.mjs'
import {rigSite,rigSteps,stockedRig,rigOrder,completeOrder} from './rig-fixture.mjs'
const copy=w=>JSON.parse(JSON.stringify(w))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const bay={kind:'hangar',x:8,y:-12}

// Shoulder at 1.19 m, roof at 3 m. The near edge is 2.068 m away
// but at the centre the 2.3 m effective reach is exceeded. A 20 kg
// object 2 m out fits geometrically but needs 64.96 N m (> 60).
close(reachCheck(1,3,10).reach,2.0678733036624855)
close(reachCheck(2,3,10).reach,2.697424697744128)
assert.ok(reachCheck(1,3,10).ok&&!reachCheck(2,3,10).ok)
close(reachCheck(2,1.19,20).torque,64.96)
assert.ok(!reachCheck(2,1.19,20).ok&&!reachCheck(.2,1.19,25).ok)
const rig={mast:3,mobile:132}
// Each screw carries (132 + 30) × 1.624/2 N. A 40 mm drum
// produces 1.9488 N m with the proof mass and 3.05312 with 47 kg.
// Pcr = π² × 19200 / 36 N. Centre sag = 48.72 × 2.68³ / (48 × 32000) m.
const test=rigTest(rig,30)
close(test.thrust,131.544)
close(test.force,48.72)
close(test.buckling,5263.789013914324)
close(test.deflection,.00061054889)
close(test.brake,1.9488)
close(rigTest(rig,47).brake,3.05312)
assert.ok(test.ok&&!rigTest(rig,47).ok)
assert.ok(!rigTest({...rig,mast:15},30).ok,'check slender posts independently of the brake')
assert.ok(!rigTest({...rig,mobile:300},30).ok,'full raised assembly loads both screws')

const w=stockedRig()
// 308 kg over four pads. M=125.048 N × 0.5 m / 4, Z=1/33000 m³.
const foot=benchTest(w,rigSite)
close(foot.force,125.048)
close(foot.stress,515823)
assert.ok(foot.ok&&!benchTest(w,rigSite,1300).ok)
const order=p=>command(w,'town',[p])
const stock=()=>[w.feed,w.metal.stock.beam,w.equipment.jackKit]
assert.equal(order(bay),'rig')
assert.equal(order({...rigSite,step:'proof'}),'invalid')
assert.equal(order({...rigSite,x:4,y:-6}),'grade')
assert.deepEqual(stock(),[114,9,1])
assert.ok(!w.lineWork&&!w.workshop&&!w.buildings.length)
const interrupted=copy(w)
interrupted.equipment.jackKit=0
for(const step of ['bench','rails'])rigOrder(interrupted,step)
assert.equal(command(interrupted,'town',[rigSite]),'stock')
assert.deepEqual(townQuote(interrupted,rigSite).missing,['jackKit'])
assert.equal(nextRig(interrupted.workshop),'hoist')

// Resume the Standard mission with the north approach obstructed.
// Load at the dock first so retry must preserve the reserved rail stock.
{
 const yard=stockedRig()
 rigOrder(yard,'bench')
 yard.realism.drive=true
 const r=yard.rovers[0]
 Object.assign(r,{x:-2.677,y:-2.455})
 assert.equal(command(yard,'town',[rigSite]),'')
 advanceTicks(yard,30*15000,undefined,()=>yard.lineWork?.phase==='unload')
 assert.equal(r.load,86)
 yard.rovers.push({...copy(stockedRig().rovers[0]),x:3.922,y:-3.006})
 r.goal=null
 r.stalled={x:8,y:-3,id:-5,tight:true}
 assert.ok(!plan(yard,r,r.stalled))
 retry(yard)
 assert.deepEqual([r.goal.x,r.goal.y,r.load],[8,-7,86])
 completeOrder(yard)
 assert.ok(yard.workshop.rails)
 assert.equal(yard.metal.stock.beam,8)
}

// A stale replay of the preceding mast order cannot add a second pair.
const seen=new Set()
for(const step of rigSteps){
 const course=w.workshop?.mast||0
 assert.equal(nextRig(w.workshop),step)
 assert.equal(townQuote(w,bay).err,'rig')
 const q=rigOrder(w,step,()=>{
  const j=w.lineWork,lift=j?.lift
  if(!lift||j.phase!=='assemble')return
  if(step==='mast'&&course&&lift.locked&&lift.jaw<.1){
   close(lift.height,1)
   seen.add(course)
  }
  if(step==='proof'&&lift.locked){
   close(lift.height,1.25)
   close(lift.kg,30)
   assert.ok(!certified(w.workshop))
   seen.add('test')
  }
 })
 assert.equal(q.trips,1)
 const before=stock()
 assert.equal(order({...rigSite,step,course}),'invalid')
 assert.deepEqual(stock(),before)
}
assert.deepEqual([...seen],[1,2,'test'])
assert.deepEqual(stock(),[0,0,0])
assert.deepEqual(w.workshop.log.map(v=>v.kg),[56,26,48,24,24,24,20,30])
assert.deepEqual(w.workshop.bearing,foot)
assert.equal(w.workshop.kg,252)
assert.equal(w.workshop.mobile,132)
assert.equal(w.workshop.rating,24)
assert.equal(origin(w).local,204)
assert.ok(certified(w.workshop)&&!shopReady(w))
assert.equal(order(rigSite),'serviceBay')
assert.equal(townQuote(w,{...rigSite,kind:'base'}).err,'taken')
assert.ok(foundationTest(w,bay,142).ok)

// Neither a missing proof record nor a smaller truck can move the rig.
w.feed=688
const missing=copy(w)
delete missing.workshop.test
assert.equal(townQuote(missing,bay).err,'rig')
const short=copy(w)
short.rovers[0].spec.cap=150
assert.equal(townQuote(short,bay).err,'builder')
const q=townQuote(w,bay),b=q.bays[0]
// 1.032 GJ at 8 kW, 428 s assembly, 48 s rig, 7 × 12 s handling.
// Six return loads; the last runs site → shop → site → shop → dock.
const toShop=Math.hypot(10.7,.62),toSite=Math.hypot(10.7,7.62)
close(q.eta,129000+428+48+84+(11*toSite+3*7+toShop)/1.5)
assert.equal(b.sections,116)
assert.deepEqual(b.pieces.find(p=>p.kind==='beam').batch,{kg:5,count:2,length:1,cover:0})
assert.equal(b.pieces.reduce((n,p)=>n+(p.panels||0),0),88)
assert.ok(b.loads.every(l=>l.kg<=140&&l.volume<=.25&&l.length<=1))
assert.equal(order(bay),'')
assert.ok(!w.buildings.length&&!w.workshop.away)
const phases=new Set(),stages=new Set()
let staged
completeOrder(w,()=>{
 const j=w.lineWork,b=j?.bays[0]
 if(!j)return
 phases.add(j.phase)
 if(w.workshop.travelling)close(w.rovers[0].load,192)
 if(j.phase!=='assemble')return
 assert.ok(b.rigged&&w.workshop.away)
 const built=w.buildings
 if(!stages.has(built.length)){
  stages.add(built.length)
  assert.equal(j.installed,built.reduce((kg,p)=>kg+p.kg,0))
  assert.ok(!built.some(p=>p.broken))
 }
 // Once the eight structural pieces are in place, roof panels are
 // counted singly. An unfinished roof still provides no shelter.
 if(!staged&&built.length===8&&b.partsDone===16){
  assert.equal(shelter(w,bay),null)
  staged=copy(w)
 }
})
for(const name of ['pickupRig','setRig','assemble','storeRig'])assert.ok(phases.has(name),name)
assert.deepEqual([...stages],Array.from({length:13},(_,i)=>i))
assert.ok(staged)
// Recharge after closing one more joint. Save at departure with the
// gantry left on site, then verify no duplicate structure or lost stock.
const depleted=copy(staged)
depleted.realism.battery=true
depleted.rovers[0].kwh=.35
advanceTicks(depleted,30*60,undefined,()=>depleted.lineWork?.phase==='chargeSite')
const paused=depleted.lineWork.bays[0]
assert.ok(paused.rigged&&paused.pausedQ>staged.lineWork.q)
assert.equal(paused.partsDone,17)
assert.equal(paused.charges,1)
const resumed=restorePower(copy(depleted))
completeOrder(resumed)
assert.equal(resumed.feed,0)
assert.equal(resumed.buildings.length,13)
assert.equal(resumed.buildings.reduce((sum,p)=>sum+p.kg,0),688)
assert.ok(!resumed.workshop.away&&shopReady(resumed))
completeOrder(staged)
assert.deepEqual(copy(staged),copy(w))
assert.ok(shopReady(w)&&!w.workshop.away&&!w.workshop.travelling)
assert.equal(w.buildings.length,13)
assert.equal(origin(w).local,204+688)
assert.equal(saveBlueprint(w,{...bay,nx:1,ny:1}),'')
const second={kind:'blueprint',index:0,x:4,y:-12}
assert.equal(townQuote(missing,second).err,'range')
missing.blueprints=copy(w.blueprints)
assert.equal(townQuote(missing,second).err,'rig','saved plans cannot carry a certificate')

// The second-generation bed takes two more beams and 36 kg of feed.
// The same blueprint still costs 688 kg, but the two transverse members
// travel in one piece and must stop for a second operation at the mill.
const crane={kind:'crane',x:4,y:-14,rot:1}
assert.equal(townQuote(w,crane).err,'mill')
w.feed=688+36;w.metal.stock.beam=2
rigOrder(w,'mill')
assert.equal(nextRig(w.workshop),null)
assert.equal(order(rigSite),'complete')
const next=townQuote(w,second)
assert.equal(next.err,'')
assert.equal(next.kg,q.kg)
assert.equal(next.bays[0].sections,114)
assert.equal(next.bays[0].loads.reduce((n,l)=>n+(l.beams||0),0),2)
assert.equal(next.seconds,q.seconds+16)
// Four metres west. One of the loads with both beams now makes an
// extra stop on the way out, so only ten legs are direct to the dock.
const west=Math.hypot(6.7,7.62)
close(next.eta,129000+428+48+84+16+(10*west+4*Math.sqrt(65)+2*toShop)/1.5)
assert.equal(order(second),'')
let forming=false
completeOrder(w,()=>{
 const j=w.lineWork
 if(j?.phase==='form'&&j.q>0){
  assert.ok(w.rovers[0].watts>60&&w.rovers[0].load>60)
  assert.ok(Math.hypot(w.rovers[0].x-rigSite.x,w.rovers[0].y-rigSite.y)<=2.15)
  forming=true
 }
})
assert.ok(forming)
assert.equal(w.workshop.spans,2)
assert.equal(w.feed,0)
assert.equal(w.buildings.length,26)
assert.ok(shelter(w,bay)?.hangar&&shelter(w,second)?.hangar)
assert.equal(origin(w).local,204+56+2*688)
// A 30 kg proof lift at 4 m acts 3 m outside a foot. The 40 kg
// jib acts one metre outside it. Reserve = (283.5-30-40) × g.
const proof=towerProof(283.5)
close(proof.torque,211.12)
close(proof.resisting,346.724)
close(proof.thrust,140.882)
assert.ok(proof.ok&&!towerProof(283.5,50).ok)
const tower={kind:'tower',x:8,y:-14,rot:1}
assert.equal(townQuote(w,tower).err,'crane')
assert.equal(townQuote(w,crane).err,'jib','another bay occupies the proof corridor')
crane.rot=3
const bill=townQuote(w,crane)
assert.equal(bill.err,'stock')
assert.equal(bill.kg,283.5)
assert.equal(bill.bays[0].sections,31)
assert.deepEqual(bill.bays[0].loads.map(l=>l.kg),[133.5,140,10])
for(const [k,n] of Object.entries(bill.parts)){
 if(k==='feed')w.feed=n
 else if(Object.hasOwn(w.metal.stock,k))w.metal.stock[k]=n
 else w.equipment[k]=n
}
assert.equal(order(crane),'')
let held,loaded
completeOrder(w,()=>{
 const b=w.lineWork?.bays[0],s=b?.craneStage
 if(!s)return
 assert.ok(!w.buildings.some(p=>p.kind==='crane'))
 if(s.mast)assert.ok(s.foot===8&&s.drive===4&&s.jib===4)
 if(!held&&s.locked&&s.mast===6)held=copy(w)
 if(s.testing&&s.height===1.25)loaded=true
})
assert.ok(held&&loaded)
completeOrder(held)
assert.deepEqual(copy(held),copy(w))
assert.equal(w.workshop.matched,2)
assert.equal(w.buildings.at(-1).rating,24)
assert.equal(w.buildings.at(-1).broken,undefined)
const hoist=w.buildings.at(-1)
hoist.test.ok=false
assert.equal(townQuote(w,tower).err,'crane')
hoist.test.ok=true
hoist.rating=4
assert.equal(townQuote(w,tower).err,'overload')
hoist.rating=24
assert.equal(townQuote(w,tower).err,'stock')
console.log('PASS workshop, mast handoff, rated gantry, progressive panels and real long-bed deliveries')
