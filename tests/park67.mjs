import assert from 'node:assert/strict'
import './park-view67.mjs'
import {init,plan,command,restorePower,advanceTicks} from '../src/sim.mjs'
import {SOIL,MOON} from '../src/physics.mjs'
import {SCALE,ground,addSoil} from '../src/terrain.mjs'
import {rates,configure} from '../src/power.mjs'
import {trackingLight} from '../src/solar.mjs'
import {parkQuote,parkYear,parkRated,parkLoss,parkStatus,parkLights,parkStep,parkFractions,checkPark,
 seatPark,parkFootprint,designMass,PARK} from '../src/park.mjs'
import {parkShade} from '../src/park-space.mjs'
import {metalMass,recipes} from '../src/metallurgy.mjs'
import {partsMass} from '../src/park-parts.mjs'
import {parkMaterials,parkImports} from '../src/park-supply.mjs'
import {parkImportNotes} from '../src/park-ui.mjs'
import {reactorInterval,reactorTick} from '../src/reactor.mjs'
import {newReliability,available} from '../src/reliability.mjs'

const rad=Math.PI/180,series=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const close=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e,a+' differs from '+b+' by more than '+e)
const shadow=(d,deg,dz=0)=>1-parkFractions([{x:0,y:0},{x:0,y:d,baseZ:dz}],deg*rad)[0]
for(const [m,angle,f] of [[60,0,.9214],[60,5,.5201],[60,11,.0424],[60,11.54,0],[400,0,.4763],[763.8,0,0]])
 close(shadow(m,angle),f,.00009)
close(20/Math.tan(1.5*rad),763.8,.04)
close(shadow(60,0,60*Math.tan(1.5*rad)),1)
// A single hung panel shades just the right central bay. The mast and
// an unfinished row do not yet cover the other three bays.
{
 const t={x:0,y:60,baseZ:0,panels:1},w={park:{units:[t]}},sun={x:0,y:1,z:0}
 close(parkFractions([{x:0,y:0},t],0,0)[0],1-6/240)
 assert.ok(parkShade(w,1.5,0,29,sun))
 assert.ok(!parkShade(w,-1.5,0,29,sun))
 for(let n=0;n<=40;n++){
  t.panels=n
  close(parkFractions([{x:0,y:0},t],0,0)[0],1-n/40)
 }
}
// Two nested rectangles must never subtract the same patch twice.
close(parkFractions([0,60,120].map(y=>({x:0,y})),0)[0],1-shadow(60,0))
const layouts=[
 [series(26,i=>({x:0,y:60*i})),.943,.133],
 [series(26,i=>({x:60*Math.max(0,i-12),y:60*Math.max(0,12-i)})),.927,.549],
 [series(25,i=>({x:i%5*60,y:Math.floor(i/5)*60})),.769,.279],
 [series(26,i=>({x:248*Math.sin(Math.PI*i/13),y:248*Math.cos(Math.PI*i/13)})),.856,.710]
]
for(const [field,mean,worst] of layouts){
 const bins=series(720,i=>parkFractions(field,(i+.5)*rad/2).reduce((s,x)=>s+x,0)/field.length)
 close(bins.reduce((s,x)=>s+x,0)/720,mean,.0008)
 close(Math.min(...bins),worst,.0008)
}
close(parkFractions(layouts[0][0],0).reduce((s,x)=>s+x)/26,.114,.0001)
close(parkRated('moon'),14.70,.002);close(parkRated('earth'),50)
close(1000*parkLoss(14.7,300),183,.5);close(parkLoss(50,300),2.1,.02);close(parkLoss(50,600),4.2,.04)
for(const [arm,tons] of [[3,15.1],[4,11.3],[5,9.1]])close(designMass(arm)/1000,tons,.05)
const bill=recipes.sailPV
close(partsMass(bill.input),partsMass(bill.output))
assert.equal(bill.input.controller,undefined)
{
 const w=init(),p={x:-15,y:-18,az:270,count:3,spacing:16,cell:'earth'}
 const draft=parkQuote(w,p),ja=(en,ja)=>ja,en=en=>en
 const all={earthFeet:12,earthHub:3,earthMast:60,earthWing:6,earthArray:120}
 const counts=(rows,key)=>Object.fromEntries(Object.entries(rows).map(([k,row])=>[k,row[key]]))
 assert.deepEqual(parkImportNotes(w,null,ja),{})
 assert.equal(parkImportNotes(w,draft,ja).earthArray,'発電所の計画に 120 個（在庫 0、輸送中 0）')
 assert.deepEqual(counts(parkImports(w,draft.parts).rows,'need'),all)
 assert.equal(command(w,'park',[p]),'')
 const t=w.park.units[0],r=w.rovers[0]
 const need=()=>counts(parkMaterials(w).rows,'need')
 const short=()=>counts(parkImports(w).rows,'short')
 assert.deepEqual(need(),{cable:3,...all})
 assert.deepEqual(short(),all)
 assert.equal(parkImportNotes(w,{parts:{controller:1}},ja).earthFeet,'発電所の残りの工事に あと 12 個（在庫 0、輸送中 0）')
 const half={earthFeet:6,earthHub:1,earthMast:30,earthWing:3,earthArray:60}
 Object.assign(w.equipment,half)
 w.metal.stock.cable=1
 const left={...half,earthHub:2}
 assert.deepEqual(counts(parkImports(w).rows,'stock'),half)
 assert.deepEqual(short(),left)
 // A single crate may pass through all these stores before it is usable.
 const incoming={...w,order:{items:{earthArray:2}},port:{extra:{items:{earthArray:3}}},
  landers:[{items:{earthArray:4}}],rovers:[{freight:{earthArray:5}}],
  lines:[{carts:[{freight:{earthArray:6}}]}],unpacked:{earthArray:1}}
 assert.deepEqual(parkMaterials(incoming).rows.earthArray,{need:120,stock:60,transit:21,short:39})
 assert.equal(parkImportNotes(incoming,null,en).earthArray,'Solar park · need 39 more (60 in stock, 21 in transit)')
 // Follow real deliveries. The next pickup must never create another shortage.
 advanceTicks(w,30000,undefined,()=>r.parkCargo?.parts.earthFeet)
 assert.deepEqual(parkMaterials(w).rows.earthFeet,{need:12,stock:5,transit:1,short:6})
 advanceTicks(w,30000,undefined,()=>t.staged.earthFeet===1)
 assert.deepEqual(parkMaterials(w).rows.earthFeet,{need:11,stock:5,transit:0,short:6})
 advanceTicks(w,150000,undefined,()=>r.parkCargo?.parts.earthMast)
 assert.equal(t.installed.earthFeet,4)
 assert.deepEqual(need(),{cable:2,earthFeet:8,earthHub:2,earthMast:60,earthWing:6,earthArray:120})
 assert.deepEqual(parkMaterials(w).rows.earthMast,{need:60,stock:28,transit:2,short:30})
 assert.deepEqual(short(),left)
 for(const [key,n] of Object.entries(left))w.equipment[key]+=n
 w.metal.stock.cable+=2
 advanceTicks(w,1000000,undefined,()=>w.park.units.every(t=>t.ready))
 assert.equal(w.park.units.filter(t=>t.ready).length,3)
 assert.equal(parkMaterials(w),null)
 assert.deepEqual(parkImportNotes(w,null,ja),{})
 assert.deepEqual(counts(parkImports(w,draft.parts).rows,'need'),all)
}
{
 const w=init(),p={x:-15,y:-18}
 assert.equal(command(w,'park',[p]),'')
 const imports=()=>Object.fromEntries(Object.entries(parkImports(w).rows).map(([k,r])=>[k,r.short]))
 assert.deepEqual(imports(),{controller:1,harness:1,bearing:2,dopant:2})
 Object.assign(w.metal.stock,{motor:1,sailPV:15,dose:.25})
 assert.deepEqual(imports(),{controller:1,harness:1,bearing:1,dopant:1})
 assert.equal(command(w,'park',[{work:'remove',id:w.park.units[0].id}]),'')
 assert.equal(parkMaterials(w),null)
}
{
 const old=init()
 delete old.park
 const w=restorePower(JSON.parse(JSON.stringify(old)))
 assert.equal(w.v,40);assert.deepEqual(w.park.units,[])
 const grid=parkQuote(w,{x:0,y:-60,count:10,az:90,rows:6})
 assert.equal(grid.units.length,60);close(grid.units[11].x,60);close(grid.units[11].y,-120)
 assert.equal(grid.parts.sailPV*6,60*PARK.area)
 close(partsMass(grid.parts),grid.kg)
 close(grid.soil/60,9000,100)
 const year=parkYear(w,grid.units)
 assert.equal(year.curve.length,180)
 assert.ok(year.mean>0&&year.mean<=grid.rated&&year.worst<=year.mean&&year.day>=1)
 assert.ok(year.terrain+year.mutual+year.other<=1)
 assert.equal(parkQuote(w,{x:0,y:-650},plan).err,'')
 assert.equal(parkQuote(w,{x:0,y:-25000},plan).err,'range')
 assert.equal(parkQuote(w,{x:0,y:-60,count:2,spacing:3}).err,'site')
 const t=grid.units[0]
 t.installedKg=t.kg;t.panels=40;t.ready=true;t.soil=t.targetSoil
 for(const p of t.feet)close(p.z,ground(p.x,p.y,w))
 w.park.units=[t];w.rev++
 assert.ok(parkFootprint(w,t.x+4,t.y+4))
 assert.equal(plan(w,w.rovers[0],t),null)
 const s=parkStatus(w,t)
 close(s.moment/1000,49,2);close(s.margin,1.5,.01)
 assert.equal(checkPark(w,t,24000,0),false)
 t.soil=0
 assert.equal(checkPark(w,t,24000,0),true)
 assert.equal(t.ready,false)
 w.t+=20;parkStep(w)
 assert.ok(t.fallAngle>1&&parkFootprint(w,t.x+18,t.y))
 const b=grid.units[1]
 b.soil=0;b.ready=true;b.panels=40
 for(const p of b.feet)if(p.x>b.x)addSoil(w,p.x,p.y,150,.08)
 seatPark(w,b)
 assert.ok(parkStatus(w,b).tilt>15)
 assert.equal(checkPark(w,b),true)
}
// Same vehicle and impact in the actual wheel solver. The empty bins
// overturn. The design fill resists the moment. Neither lets it through.
for(const soil of [0,8973]){
 const w=init(),r=w.rovers[0]
 const [t]=w.park.units=parkQuote(w,{x:0,y:-60,soil}).units
 Object.assign(t,{ready:true,soil,panels:40})
 Object.assign(r,{x:-1.902,y:-60,a:0,v:4})
 advanceTicks(w,1,[1,0])
 close(r.v,0);close(r.x,-1.902)
 assert.equal(!!t.fallen,soil===0)
 assert.equal(t.ready,soil!==0)
}
{
 const w=init(),sun={x:0,y:Math.cos(1.5*rad),z:Math.sin(1.5*rad),vis:1}
 const q=parkQuote(w,{points:[{x:0,y:-60},{x:0,y:-120,cell:'earth'}]})
 const [a,b]=w.park.units=q.units.map(t=>({...t,ready:true,baseZ:0,panels:40,soil:t.targetSoil}))
 w.rev++;w.realism.wear=true;w.realism.radiation=true;newReliability(w)
 close(b.kg-b.metres*.037,769)
 const sources=[],bus=rates(w,sun,w.temp,0,sources)
 const p=bus.pv[a.id]
 close(p.incident,p.heat+p.reflected+p.gross)
 close(p.gross,p.drive+p.loss+p.busLoss+p.net)
 close(bus.pv[b.id].mutual,shadow(60,0),.0002)
 close(bus.gen,sources.reduce((s,q)=>s+q.kw,0))
 close(bus.lunar,p.net)
 assert.equal(sources.filter(s=>s.kind==='park').length,2)
 const s={rates:bus};reactorInterval(w,s);reactorTick(w,s,3600)
 assert.ok(a.pvDose>0&&b.pvDose>0)
 const key='tower'+a.id
 configure(w,key,1,'off');close(rates(w,sun).pv[a.id].net,0)
 configure(w,key,1,'all');a.plantDust=[.5]
 assert.ok(rates(w,sun).pv[a.id].net<p.net)
 w.health[key].failed='tracker'
 assert.ok(!available(w,key));close(rates(w,sun).pv[a.id].net,0)
 a.ready=false;a.panels=0
 close(parkLights(w,sun)[1].mutual,0)
 w.buildings=[{x:0,y:-100,z:22,kind:'wall',rot:0}];w.rev++
 assert.ok(parkLights(w,sun)[1].other>0)
 w.buildings=[];a.ready=true;a.panels=40;a.x=-1.93;a.y=600
 assert.ok(parkShade(w,-1.93,0,1,sun))
 close(trackingLight(w,null,sun,0),0)
 a.x=40
 assert.ok(trackingLight(w,null,sun,0)>0)
}
{
 const w=init(),p={x:-15,y:-18,soil:100},q=parkQuote(w,p,plan)
 const stock=k=>metalMass[k]?w.metal.stock:w.equipment
 const before=Object.fromEntries(Object.keys(q.parts).map(k=>[k,stock(k)[k]||0]))
 assert.equal(command(w,'park',[p]),'')
 const t=w.park.units[0]
 assert.equal(t.wait,'stock')
 for(const [k,n] of Object.entries(q.parts))if(k!=='sailPV')stock(k)[k]=before[k]+n
 advanceTicks(w,500000,undefined,()=>t.wait==='stock'&&t.phase==='panel')
 assert.equal(t.phase,'panel');assert.equal(t.panels,0);assert.equal(t.stages,16)
 assert.ok(!t.ready&&t.soil===100&&t.siteKWh>0&&t.installedKg>0)
 const cut=Object.values(w.terrain.dz).reduce((s,v)=>s-v,0)*SOIL.rho/SCALE**2
 close(cut,100,.001)
 w.metal.stock.sailPV=40
 w.span=null
 advanceTicks(w,250000,undefined,()=>t.panels===7)
 assert.equal(t.panels,7)
 advanceTicks(w,317)
 const saved=JSON.stringify(w),other=restorePower(JSON.parse(saved))
 const start=w.t
 advanceTicks(w,150000)
 for(const n of [7,13,30000,201,119779])advanceTicks(other,n)
 close(w.t-start,5000)
 assert.deepEqual(JSON.parse(JSON.stringify(w.park)),JSON.parse(JSON.stringify(other.park)))
 close(w.kwh,other.kwh);close(w.lunarKwh,other.lunarKwh)
 assert.equal(t.ready,true);close(t.installedKg,t.kg)
 assert.equal(t.panels*6,PARK.area)
 assert.deepEqual(t.installed,q.parts)
 assert.ok(t.line.length>2&&t.length<=t.metres)
 for(const k in before)close(stock(k)[k],before[k])
 // The rover must reach the handle on the north-east bin on its own.
 // Check the inspection receipt, not just the acceptance of the order.
 const visit=restorePower(JSON.parse(JSON.stringify(w))),target='tower'+t.id
 visit.realism.wear=true
 newReliability(visit)
 assert.equal(command(visit,'maintain',[{actor:'rover0',target,action:'inspect'}],0),'')
 advanceTicks(visit,30000,undefined,()=>visit.maintenance.count===1)
 assert.ok(visit.health[target].inspected>w.t)
 assert.equal(visit.history.at(-1).type,'maintained')
 const r=visit.rovers[0],foot=t.feet[3]
 assert.ok(Math.hypot(r.x-foot.x,r.y-foot.y)>1.04+.55)
 assert.equal(command(w,'park',[{work:'remove',id:t.id}]),'')
 advanceTicks(w,300000,undefined,()=>!w.park.units.length)
 assert.equal(w.park.units.length,0)
 for(const k in before)close(stock(k)[k],before[k]+q.parts[k])
}
console.log('PASS 67 · tracker union, annual yield, lines, loads, stability, cut, staged supply, resume & recovery')
