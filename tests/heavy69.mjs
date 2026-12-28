import './heavy-view69.mjs'
import assert from 'node:assert/strict'
import {init,command,advanceTicks,restorePower} from '../src/sim.mjs'
import {ground,paved} from '../src/terrain.mjs'
import {earthwork,moveEarth} from '../src/earthworks.mjs'
import {MOON} from '../src/physics.mjs'
import {initializeChassis,rolling} from '../src/heavy.mjs'
import {CRANE,CARRIER,PAVER,sweepOf} from '../src/heavy-spec.mjs'
import {initializeCrane,craneMargin,tippingReach,ballastFor,pendulum,liftEstimate,boomPoint,jibTop} from '../src/crane-work.mjs'
import {initializeCarrier,hipMoment,legAngles,stance,carrierBalance} from '../src/carrier-work.mjs'
import {initializePaver,paveEstimate,leadLoss,LEAD} from '../src/paver-work.mjs'
import {newPallet,palletKg,palletOf} from '../src/pallets.mjs'
import {slabPlan,slabBill,firing,cooled,slabAt,slabHeat} from '../src/slabs.mjs'
import {heavyQuote} from '../src/heavy-build.mjs'
import {shopKit,kitKg} from '../src/heavy-shop.mjs'
import {freight} from '../src/supply.mjs'

const close=(a,b,tol=1e-7,why='')=>assert.ok(Math.abs(a-b)<=tol,why+' '+a+' differs from '+b+' by more than '+tol)
const copy=w=>JSON.parse(JSON.stringify(w))
const order=(w,p)=>assert.equal(command(w,'heavy',[p]),'',JSON.stringify(p))
const flat={tilt:[0,0],swing:[0,0]}
export function site(kind,x=60,y=40,a=0){
 const w=init(),t=initializeChassis({kind,id:70,x,y,a})
 w.uid=200;w.heavy.push(t)
 if(kind==='crane')initializeCrane(t)
 if(kind==='carrier')initializeCarrier(w,t)
 if(kind==='paver')initializePaver(t)
 return {w,t}
}
// Hand values of the design sheet: sinkage, rolling drag and pull.
for(const [m,mass,mm,drag,pull] of [[CRANE,12000,31,1.9,8.5],[CRANE,67000,98,19.1,46.5],[CARRIER,24000,62,5.8,16.5],[PAVER,14000,35,2.4,9.9]]){
 const q=rolling(mass,0,.3,m)
 close(q.z*1000,mm,.7);close(q.resistance/1000,drag,.06);close(q.pull/1000,pull,.06)
}
{
 // Parts: the metal, the workshop set and the imports weigh the same
 // whichever way the machine is ordered.
 const w=init()
 for(const [kind,lunar,earth,cr] of [['crane',10400,1590,2350],['carrier',2600,1370,2080],['paver',10600,3400,4890]]){
  const q=heavyQuote(w,{work:'build',kind,x:60,y:40})
  assert.equal(q.err,'',kind);close(q.kg-q.imported,lunar);close(kitKg(shopKit(kind)),lunar)
  close(q.imported,earth);close(q.cr/.95,cr,1e-6)
 }
}
{
 // Moments about the wheel line, by hand on level ground, over the side:
 // edge 2.79 m. 10 t at 15 m with 24 t of soil 4 m behind.
 const {w,t}=site('crane')
 const hand=(kg,r,soil)=>{
  const load=(kg+180)*(r-2.79)+1800*(r/2-2.79)
  const hold=7200*2.79+3000*3.79+soil*6.79
  return hold/load
 }
 for(const [kg,r,soil] of [[10000,15,24000],[20000,8,18000],[5000,24.9,24000]]){
  t.ballast=soil
  const q=craneMargin(w,t,{slew:Math.PI/2,reach:r,kg,...flat})
  close(q.margin,hand(kg,r,soil),1e-9);assert.deepEqual(q.edge,[1,1])
  assert.ok(q.margin>1.3&&q.margin<1.75,kg+' '+q.margin)
 }
 t.ballast=45000
 assert.ok(craneMargin(w,t,{slew:Math.PI/2,reach:6.5,kg:0,...flat}).margin<1,'a full box tips an empty crane backwards')
 t.ballast=24000
 const limit=tippingReach(w,t,10000,Math.PI/2)
 assert.ok(craneMargin(w,t,{slew:Math.PI/2,reach:limit+.3,kg:10000,swing:[0,0]}).margin<1)
 assert.ok(ballastFor(w,t,10000,[{slew:Math.PI/2,reach:15}]).ok)
}
{
 // One period of a 10 m pendulum on the Moon is 15.6 s, however stepped.
 const T=2*Math.PI*Math.sqrt(10/MOON.g)
 close(T,15.6,.05)
 const a=[1,0,0,0],b=[1,0,0,0]
 for(let i=0;i<100;i++)pendulum(a,0,10,.01,T/100)
 for(let i=0;i<7;i++)pendulum(b,0,10,.01,T/7)
 close(a[0],b[0],1e-9);close(a[2],b[2],1e-9);assert.ok(a[0]>.8&&a[0]<1)
}
{
 // A real lift: a 2.6 t deck from one side to the other, then too far.
 const {w,t}=site('crane')
 t.ballast=14000
 const p=newPallet(w,{x:60,y:54,z:ground(60,54,w),items:{spares:10}})
 close(palletKg(p),900+10*freight.spares.mass)
 const q=liftEstimate(w,t,{pallet:p.id,x:74,y:44})
 assert.equal(q.err,'');assert.ok(q.margin>1.2,q.margin)
 order(w,{id:70,work:'lift',pallet:p.id,x:74,y:44})
 let top=0,sway=0
 for(let i=0;i<400&&!t.last;i++){
  advanceTicks(w,150)
  top=Math.max(top,p.z-ground(p.x,p.y,w));sway=Math.max(sway,Math.hypot(t.swing[0],t.swing[1]))
 }
 assert.ok(t.last,t.phase+' '+JSON.stringify(t.move)+' '+t.wait+' '+t.fault)
 console.log('lift s',t.last.end,'top',top,'sway',sway,'placed',p.x,p.y,'kwh',t.used)
 close(p.x,74,.25);close(p.y,44,.25);assert.equal(p.on,undefined);assert.equal(p.items.spares,10)
 // Same command again without any soil: the crane goes over.
 advanceTicks(w,3000)
 const over=copy(w),c=over.heavy[0]
 c.ballast=0
 assert.ok(liftEstimate(over,c,{pallet:p.id,x:60,y:64}).margin<1)
 order(over,{id:70,work:'lift',pallet:p.id,x:60,y:64})
 advanceTicks(over,60000,undefined,()=>c.fallen)
 assert.ok(c.fallen&&c.fault==='tipped',c.phase)
 console.log('tipped at reach',c.reach)
}
{
 // Joint torques of the design sheet, and the reach of the two links.
 close(hipMoment(24000)/1000,19.4,.1);close(hipMoment(24000,5)/1000,23.3,.1)
 assert.ok(legAngles(CARRIER.high)&&legAngles(CARRIER.low)&&!legAngles(10))
 const {w,t}=site('carrier'),own=palletOf(w,t.hang.id)
 close(t.hang.kg,900)
 own.items={spares:100}
 t.hang.kg=palletKg(own)
 order(w,{id:70,work:'carry',x:110,y:62})
 advanceTicks(w,60000,undefined,()=>t.last||t.fault)
 assert.ok(t.last,t.phase+' '+JSON.stringify(t.carry)+t.fault+t.wait)
 console.log('carry s',w.t,'at',own.x,own.y,'walk',t.walking,'kwh',t.used,'margin',t.margin)
 close(own.x,110,.1);close(own.y,62,.1)
 assert.equal(t.hang,null)
 // Pick the same deck up again and bring it back.
 delete t.last
 order(w,{id:70,work:'carry',pallet:own.id,x:80,y:45})
 advanceTicks(w,90000,undefined,()=>t.last||t.fault)
 assert.ok(t.last,t.phase+' '+JSON.stringify(t.carry)+t.fault+t.wait)
 close(own.x,80,.1)
}
{
 // A steep pit: the wheels give up, the legs do not.
 const {w,t}=site('carrier',60,40)
 const e=earthwork({x:84,y:40,width:10,height:40,depth:3,angle:28},false,w)
 moveEarth(w,e,e.total)
 order(w,{id:70,work:'go',x:100,y:40})
 let walked=false,s=0
 for(let i=0;i<400&&t.phase==='go';i++){advanceTicks(w,300);walked||=t.walking}
 console.log('pit',t.phase,t.fault,t.wait,t.x,'walked',walked,'s',w.t,'margin',t.margin)
 assert.ok(walked);close(t.x,100,.1)
}
{
 const {w,t}=site('paver',40,40)
 const plan=slabPlan({x:120,y:80,width:54,core:12},w),bill=slabBill(plan)
 close(bill.kwh/1000,87.5,.4);close(bill.kwh/120/24,30.4,.2);close(bill.area,2290,8)
 close(PAVER.kw/firing(plan,6,0).kwh,.69,.03);close(PAVER.kw/FIRE(plan),.81,.01)
 close(leadLoss(120,500),2.9,.05);close(LEAD.kg*500,94.5,.1)
 for(const [s,K] of [[600,1011],[3600,637.5],[14400,412]])close(cooled(s,.0762),K,1)
 const p={id:70,work:'pave',x:62,y:50,shape:'rect',width:8,length:6,a:0,thick:.0254}
 const q=paveEstimate(w,t,p)
 assert.equal(q.err,'')
 order(w,p)
 let hot=0
 for(let i=0;i<4000&&!t.last&&!t.fault&&t.phase!=='blocked';i++){
  advanceTicks(w,9000)
  if(t.pave?.stage==='fire')hot=Math.max(hot,slabHeat(w,t.x-4.9,t.y))
 }
 console.log('pave h',w.t/3600,'est h',q.seconds/3600,t.phase,t.wait,t.fault,JSON.stringify(t.pave),'laid',t.laid,'hot',hot,'kwh',w.terrain.slabs[0].kwh,q.bill.kwh)
 assert.ok(hot>450&&hot<1370,hot);close(w.terrain.slabs[0].kwh,q.bill.kwh,2)
 assert.ok(t.last);close(t.laid,48,.5);assert.ok(paved(w,62,50)&&slabAt(w,60,48)&&!paved(w,62,60))
 const size=JSON.stringify(w.terrain.slabs).length
 assert.ok(size<6000,size)
 const back=restorePower(copy(w))
 close(ground(62,50,back),ground(62,50,w),1e-12)
}
{
 // The same half hour in one call and in uneven slices.
 const make=()=>{
  const {w,t}=site('crane');t.ballast=14000
  const p=newPallet(w,{x:60,y:54,z:ground(60,54,w),items:{spares:4}})
  order(w,{id:70,work:'lift',pallet:p.id,x:70,y:48})
  return w
 }
 const a=make(),b=make()
 advanceTicks(a,12000)
 for(const n of [7,193,1300,4500,6000])advanceTicks(b,n)
 assert.deepEqual(copy(a),copy(b))
}
{
 // Cargo of a landed ship: the hook takes the whole net at once and sets
 // it down by the dock. The arm of the base then stores every crate.
 const {w,t}=site('crane',-8,-14)
 w.landers.push({x:-20,y:-22,tier:'large',items:{spares:3,harness:2},left:0})
 w.freightRoute={mode:'hold'}
 t.ballast=5000
 const spares=w.spares
 assert.equal(command(w,'heavy',[{id:70,work:'lift',lander:0,x:-3.5,y:-7}]),'')
 advanceTicks(w,60000,undefined,()=>t.last||t.fault)
 assert.ok(t.last,t.phase+JSON.stringify(t.move)+t.fault+t.wait)
 assert.equal(w.pallets.length,1)
 advanceTicks(w,60000,undefined,()=>!w.pallets.length)
 assert.equal(w.pallets.length,0);assert.equal(w.equipment.harness,2)
 close(w.spares-spares,3*freight.spares.mass)
 assert.deepEqual(w.landers[0].items,{spares:0,harness:0})
}
{
 // The excavator fills the tail box, then the crane runs it out again.
 const {w,t}=site('crane',90,70)
 const x=initializeChassis({kind:'excavator',id:71,x:60,y:40,a:0})
 w.heavy.push(x)
 order(w,{id:71,work:'dig',x:62,y:52,width:5,height:5,shape:'rect',depth:.8,dump:{crane:70}})
 advanceTicks(w,120000,undefined,()=>x.last||x.fault||x.phase==='blocked')
 assert.ok(x.last,x.phase+x.fault+x.wait+JSON.stringify([x.x,x.y]))
 close(t.ballast,x.placedKg,1e-6);assert.ok(t.ballast>10000)
 order(w,{id:71,work:'go',x:60,y:40})
 advanceTicks(w,9000)
 const kg=t.ballast
 order(w,{id:70,work:'spill'})
 advanceTicks(w,30000,undefined,()=>t.phase!=='spill')
 assert.equal(t.phase,'ready',t.wait);assert.equal(t.ballast,0)
 close(w.terrain.works.filter(e=>e.fill).reduce((s,e)=>s+e.kg,0),kg,1e-6)
}
function FIRE(e){return firing({...e,core:.01},6,5).kwh*4/(e.width/e.lanes)}
console.log('PASS 69 crane balance and swing, carrier legs and walk, paving heat, cable and saves')
