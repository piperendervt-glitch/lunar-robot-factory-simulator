// The port of the giant class: blast on bare soil and on fired ground,
// a real landing, unloading by crane, the tank yard, the return flight.
import assert from 'node:assert/strict'
import {init,command,advanceTicks,pose,order as book} from '../src/sim.mjs'
import {ground} from '../src/terrain.mjs'
import {SUPPLY,sky} from '../src/physics.mjs'
import {GIANT,scour,slabHolds,plumeForecast,startPlume} from '../src/deposition.mjs'
import {earthwork,moveEarth} from '../src/earthworks.mjs'
import {slabPlan} from '../src/slabs.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {initializeCrane,liftEstimate} from '../src/crane-work.mjs'
import {newPallet,palletKg} from '../src/pallets.mjs'
import {heavyQuote,serving,lineOf} from '../src/heavy-build.mjs'
import {heavyContact} from '../src/heavy-space.mjs'
import {shopKit,kitKg} from '../src/heavy-shop.mjs'
import {giantPlan,initializeDepot,DEPOT,depotUnit,returning} from '../src/depot.mjs'
import {selectSite} from '../src/sim.mjs'
import {pickup,shippingQuote} from '../src/supply.mjs'
import {finalRisk} from '../src/port-traffic.mjs'

const close=(a,b,tol,why='')=>assert.ok(Math.abs(a-b)<=tol,why+' '+a+' differs from '+b+' by more than '+tol)
const orders=(w,p)=>assert.equal(command(w,'heavy',[p]),'',JSON.stringify(p))
export function pad(w,x,y,width=54,thick,core=12){
 const e={...slabPlan({x,y,width,thick,core},w),id:w.uid++,stage:'done'}
 e.lane=e.lanes;(w.terrain.slabs??=[]).push(e);w.terrain.workRev=(w.terrain.workRev||0)+1;w.terrain.rev++
 return e
}
{
 // By hand: 88.2 t on the way to the Moon, 37.6 t on the ground, 17.7 t
 // of it ship. Ascent 17.7 × (e^(1900/4119) − 1) = 10.4 t.
 const f=SUPPLY.giant
 close(f.tli,88242,1);close(f.landed,37614,1);close(f.cargo,19905,1);close(f.dry,17708,1)
 const w=init(),q=giantPlan(0,w.economy)
 close(q.up,10379,15);close(q.hydrogen*9,q.up,1e-6)
 close(q.up*depotUnit/DEPOT.kw/24,31.1,.3)
 assert.ok(giantPlan(15000,w.economy).discount>300)
}
{
 const w=init(),l={x:300,y:-300,tier:'giant'}
 assert.equal(scour(w,l),1)
 const e=pad(w,300,-300)
 close(scour(w,l),.04,1e-9);assert.ok(slabHolds(w,l))
 // Off centre part of the blast leaves the pad.
 assert.ok(scour(w,{...l,x:320})>.2)
 const bare=init(),sun=sky(0,undefined,bare),far={x:0,y:-150,tier:'giant'}
 const a=plumeForecast(bare,pose(bare),far,sun)
 pad(bare,0,-150)
 const b=plumeForecast(bare,pose(bare),far,sun)
 console.log('bare',a.kg,a.risk,'pad',b.kg,b.risk)
 assert.ok(a.risk.radiator>.9&&b.risk.radiator<.4);close(a.kg,GIANT.kg,1e-6);close(b.kg,.04*GIANT.kg,1e-6)
 // A 2.5 m bank 40 m towards the base stops the flat sheet.
 const e2=earthwork({shape:'berm',x:0,y:-108,width:60,height:14,rise:3,angle:35},true,bare)
 moveEarth(bare,e2,e2.total);bare.terrain.works=[e2]
 const c=plumeForecast(bare,pose(bare),far,sun)
 console.log('bank',c.risk,c.shielded,e2.total)
 assert.ok(c.risk.radiator<b.risk.radiator/3)
 // 2.5 cm all over is a road, not a pad: it breaks and stops helping.
 const thin=init(),t=pad(thin,300,-300,54,.0254,0)
 assert.ok(!slabHolds(thin,l));assert.equal(scour(thin,l),1)
 startPlume(thin,l);assert.ok(t.hurt);assert.ok(!e.hurt)
}
function port(){
 const w=init()
 pad(w,0,-75)
 w.credits=1e5;w.free=true
 return w
}
{
 const w=port(),q=heavyQuote(w,{work:'build',kind:'depot',x:-30,y:-35})
 assert.equal(q.err,'');assert.equal(q.at.pad.r,27)
 const [a,b]=lineOf(q.at)
 assert.ok(Math.hypot(b.x,b.y+75)<28.1&&Math.hypot(a.x-b.x,a.y-b.y)<DEPOT.line)
 assert.equal(heavyQuote(init(),{work:'build',kind:'depot',x:-30,y:-35}).err,'pad')
 const s=heavyQuote(w,{work:'build',kind:'lights',x:5,y:-70})
 assert.equal(s.err,'');assert.deepEqual([s.at.x,s.at.y,s.at.ring],[0,-75,28.5])
 for(const kind of ['depot','tower','lights']){
  const q=heavyQuote(w,{work:'build',kind,x:kind==='lights'?0:-30,y:kind==='lights'?-75:-35})
  assert.equal(q.err,'',kind);close(kitKg(shopKit(kind)),q.kg-q.imported,1e-6,kind)
  console.log(kind,'lunar',q.kg-q.imported,'earth',q.imported,'cr',q.cr,'trips',q.trips)
 }
 // The ring of lamps leaves the pad itself free.
 const ring={heavy:[{kind:'lights',x:0,y:-75,a:0,ring:28.5,ready:true}]}
 assert.ok(!heavyContact(ring,0,-75,20));assert.ok(heavyContact(ring,27.5,-67.6,.6))
}
{
 // A flight: the default site is the big pad. Then crane, deck, tank yard.
 const w=port()
 assert.deepEqual({...selectSite(w,'giant')},{tier:'giant',x:0,y:-75})
 const items={spares:100,feed:1000}
 assert.equal(shippingQuote(w,'giant',items).err,'')
 assert.equal(book(w,'giant',items),'')
 w.order.left=8
 w.freightRoute={mode:'hold'};w.fieldControl=true
 const t=initializeChassis({kind:'crane',id:70,x:16,y:-66,a:Math.PI/2})
 w.uid=200;w.heavy.push(initializeCrane(t));t.ballast=26000
 advanceTicks(w,300)
 const l=w.landers.at(-1)
 assert.equal(l.tier,'giant');close(w.scoured,.04*GIANT.kg,1e-6)
 assert.ok(w.plumes.length&&w.plumes[0].v===300)
 const deck=newPallet(w,{x:16,y:-50,z:ground(16,-50,w)})
 const q=liftEstimate(w,t,{lander:w.landers.indexOf(l),x:16,y:-50})
 console.log('lift',q.err,q.kg,q.margin,q.start,q.end)
 assert.equal(q.err,'');close(q.kg,13000,1e-6);assert.equal(q.deck,deck.id)
 orders(w,{id:70,work:'lift',lander:w.landers.indexOf(l),x:16,y:-50})
 advanceTicks(w,60000,undefined,()=>t.last&&t.phase==='ready'||t.fault)
 assert.ok(t.last&&!t.fault,t.phase+t.wait+t.fault+JSON.stringify(t.move))
 assert.equal(w.pallets.length,1);assert.deepEqual(deck.items,{spares:100,feed:1000});close(palletKg(deck),13900,1e-6)
 assert.ok(!Object.values(l.items).some(Boolean))
 // The tank yard: ice to propellant, nothing lost but the boil-off.
 const d=initializeDepot({id:71,kind:'depot',x:-30,y:-35,a:0,ready:true,phase:'ready',pad:{x:0,y:-75,r:27}})
 w.heavy.push(d);w.ice=500;w.fieldControl=false
 const total=()=>w.ice+d.hydrogen+d.oxygen+d.ventH+d.ventO
 advanceTicks(w,30*3600)
 console.log('made',d.made,'kw',d.kw,'used',d.used,'tanks',d.hydrogen,d.oxygen)
 assert.ok(d.made>0);close(total(),500,1e-6);close(d.used/d.made,depotUnit,1e-6)
 assert.equal(command(w,'heavy',[{work:'fuel',id:71}]),'lox')
 d.hydrogen=1200;d.oxygen=9600;d.on=false
 orders(w,{work:'fuel',id:71})
 advanceTicks(w,30*3*3600,undefined,()=>l.fuelled)
 console.log('fuelled',l.fuelled,'t',w.t,d.wait,d.fill,w.rovers[0].service)
 assert.ok(l.fuelled&&!d.fill&&!w.rovers[0].service)
 const saved=JSON.parse(JSON.stringify(w))
 assert.equal(returning(saved).x,0)
 const fee=shippingQuote(w,'giant',{feed:15000})
 console.log(fee.err,fee.discount,fee.total)
 assert.ok(fee.discount>300)
 assert.equal(book(w,'giant',{feed:15000}),'')
 assert.ok(!w.landers.includes(l)&&w.order.departure===w.t&&w.order.x===0)
 // Lamps halve the risk, the tower takes the crowding away.
 const f=w.order,base=.04
 close(finalRisk(w,f,base),base,1e-12)
 w.heavy.push({id:80,kind:'lights',x:0,y:-75,ring:28.5,ready:true,phase:'ready'},{id:81,kind:'tower',x:-60,y:-35,ready:true,phase:'ready'})
 w.store=1000;w.span=null
 advanceTicks(w,30)
 console.log(w.heavy.map(t=>t.lit))
 close(finalRisk(w,f,base),.02,1e-12)
 w.port.slots.find(s=>s.id===f.slot).overlap=true
 close(finalRisk(w,f,base),.02,1e-12)
 w.heavy.at(-1).lit=false
 close(finalRisk(w,f,base),.17,1e-12)
 close(pickup(f).y,-60.8,1e-9)
}
{
 // The timetable sends the same manifest to the big pad again. A ship that
 // stands there unfuelled blocks the slot; the flight is counted as missed.
 const w=port()
 w.freightRoute={mode:'hold'};w.fieldControl=true
 assert.equal(book(w,'giant',{feed:2000}),'')
 w.order.left=2
 advanceTicks(w,90)
 assert.equal(w.landers.at(-1).tier,'giant')
 const id='slab-'+w.terrain.slabs[0].id,plan={kind:'cargo',pad:id,count:2,days:7,delay:0}
 assert.equal(command(w,'spaceport',['schedule',{...plan,pad:'slab-999'}]),'missing')
 assert.equal(command(w,'spaceport',['schedule',plan]),'')
 const t=w.port.timetable.at(-1)
 assert.deepEqual([t.tier,t.x,t.y,t.items.feed],['giant',0,-75,2000])
 advanceTicks(w,1)
 assert.equal(t.missed,1);assert.ok(!w.order,t.last)
 // Emptied and filled on the Moon it leaves, and its berth is free again.
 const l=w.landers.at(-1);l.items={};l.fuelled=10379;t.next=w.t
 advanceTicks(w,1)
 assert.equal(t.launched,1,t.last);assert.equal(w.order.tier,'giant');assert.equal(w.order.y,-75)
}
console.log('PASS 70 giant lander, blast on soil and pad, tank yard, lamps, tower and the way back')
