// Fusion: a laboratory that only uses power, a power plant that is a
// hypothesis, and helium-3 out of lunar soil.
import assert from 'node:assert/strict'
import {init,advanceTicks,command} from '../src/sim.mjs'
import {rates} from '../src/power.mjs'
import {LAB,PLANT,MILL,heliumYear,heliumRate,deuteriumRate,heliumFrom,millKwh,bermKg,bermDepth,neutronRate,fusionDose,shotResult,shotEnergy,initializeFusion,fusionPower} from '../src/fusion.mjs'
import {heavyQuote,plantAt,takeSections,acceptHeavy} from '../src/heavy-build.mjs'
import {heavyCargo} from '../src/town-cargo.mjs'
import {kitKg,shopKit} from '../src/heavy-shop.mjs'
import {heavyEstimate,destination} from '../src/heavy-work.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {habitatDose} from '../src/habitat.mjs'

const close=(a,b,e=1e-9,m='')=>assert.ok(Math.abs(a-b)<=e,`${m} ${a} ≠ ${b}`)
const hours=(w,h,stop)=>advanceTicks(w,Math.round(h*108000),undefined,stop)
{
 // Fuel of 2 MW of D-³He in a year, by hand: 107.5 g and 71.8 g.
 close(heliumYear,107.5,.05);close(deuteriumRate(2000)*31557600,71.8,.05)
 // 108 t of soil a day at 4 ppb hold 0.432 g; 0.294 g comes out.
 close(heliumFrom(108000),.29376,1e-9);close(MILL.tonnes*24,108)
 close(heliumYear/heliumFrom(1000),39520,30,'tonnes a year')
 // Neutrons bare at 100 m, by hand: 20 kW / 2.45 MeV = 5.10e16 a second,
 // 4.05e7 a cm² and second, 58 Sv/h. Each 57.6 cm of soil takes a tenth.
 close(neutronRate(100,0),58.4,.3);close(neutronRate(100,.25*Math.log(10))*10,neutronRate(100,0),1e-9)
 close(neutronRate(200,1)*4,neutronRate(100,1),1e-9)
 // Half cylinder round the vault, 4.5 m of soil: π/2·(6.5²−2²)·17 m³.
 close(bermKg/1000,Math.PI/2*(42.25-4)*17*1.5,.5);close(bermDepth(bermKg),4.5,1e-6);assert.equal(bermDepth(0),0)
}
{
 // A shot in hydrogen never makes fusion power. By hand for the middle of
 // the spread at 1.5 T, 300 kW and 2e20: kept 240 kW, 0.101 s, 6.84 keV.
 const r=shotResult({field:1.5,heat:300,density:2},.5)
 close(r.tau,.0665*2**.6,1e-9);close(r.ion,6.84,.01);assert.equal(r.fusion,0)
 for(const field of [.5,1,1.5])for(const heat of [50,300])for(const density of [.2,1,5])for(const luck of [0,.5,1]){
  const q=shotResult({field,heat,density},luck)
  assert.ok(q.beta<=1&&q.ion>0&&q.ion<13,'below the goal or near it: '+q.ion)
  assert.ok(q.triple<3e21,'far from what a plant needs')
 }
 close(shotEnergy({heat:300}),.0926,1e-4)
}
function base(){
 const w=init();w.credits=1e6;w.free=true;w.uid=400;w.heavy=[]
 return w
}
const make=(w,id,kind,x,y)=>{
 const t=initializeFusion({id,kind,ready:true,phase:'ready',a:0,...(kind==='fusionPlant'?plantAt(w,{kind,x,y}):{x,y})})
 w.heavy.push(t);w.rev++
 return t
}
{
 const w=base()
 for(const [kind,x,y] of [['fusionLab',-45,-45],['heliumMill',-45,-45],['fusionPlant',-200,150]]){
  const q=heavyQuote(w,{work:'build',kind,x,y})
  console.log(kind,q.err,q.kg,q.imported,q.cr,q.trips,(q.eta/86400).toFixed(1))
  close(kitKg(shopKit(kind)),q.kg-q.imported,1e-6,kind)
 }
 for(const k in heavyCargo)if(/^(fusion|mill|helium)/.test(k)){const [kg,m3,,,,n=1]=heavyCargo[k];assert.ok(kg/n<=100&&m3/n<=.25,k)}
 // The hypothesis is off at first. Then the plant cannot even be ordered.
 const order={work:'build',kind:'fusionPlant',x:-200,y:150}
 assert.equal(command(w,'heavy',[order]),'assume')
 assert.equal(command(w,'heavy',[{work:'assume',on:true}]),'')
 const q=heavyQuote(w,order);assert.equal(q.err,'');assert.ok(q.imported>PLANT.kg[0]&&q.imported<PLANT.kg[1],'mass '+q.imported)
 assert.equal(command(w,'heavy',[order]),'');assert.ok(w.heavy[0].box)
}
{
 // Laboratory: a day to cool down, then a shot from its own battery.
 const w=base(),t=make(w,401,'fusionLab',-45,-45),shot={work:'shot',id:401,field:1.5,heat:300,density:2}
 w.onboardOff=false
 assert.equal(command(w,'heavy',[shot]),'cooling')
 assert.equal(command(w,'heavy',[{work:'power',id:401,on:true}]),'')
 const load=()=>rates(w).loads.find(l=>l.id==='fusionLab401')
 close(load().kw,15)
 t.cold=1;t.charge=0
 assert.equal(command(w,'heavy',[shot]),'charge')
 t.charge=.0926
 assert.equal(command(w,'heavy',[{...shot,field:2}]),'range')
 const gen=rates(w).gen
 assert.equal(command(w,'heavy',[shot]),'');assert.equal(t.shots,1);assert.ok(t.charge<1e-4)
 assert.equal(rates(w).gen,gen,'an experiment gives no power');assert.deepEqual(fusionPower(w),[])
 assert.equal(t.best.ion,t.last.ion)
}
{
 // Mill: 4.5 t an hour for 65 kW, less with less power.
 const w=base(),t=make(w,402,'heliumMill',-45,-45);t.soil=9000;t.on=true
 const l=rates(w).loads.find(l=>l.id==='heliumMill402'),share=l.fraction
 close(l.kw,65)
 hours(w,.5);const kg=t.done;close(t.soil+t.done,9000,1e-6);close(t.helium,heliumFrom(kg),1e-9)
 close(kg*millKwh,t.used,1e-6);assert.ok(kg>0&&kg<=2250.1,kg+' '+share)
 // Its hopper takes what a digger brings, and the vault takes its cover.
 const d=initializeChassis({kind:'excavator',id:409,x:0,y:60,a:0});w.heavy.push(d)
 const p={shape:'rect',x:0,y:80,width:20,height:20,depth:1,dump:{pile:402}}
 assert.equal(heavyEstimate(w,p).err,'');assert.equal(destination(w,{pile:402}).x,-45+13.65)
 assert.equal(heavyEstimate(w,{...p,dump:{pile:409}}).err,'missing')
}
{
 const w=base(),t=make(w,403,'fusionPlant',-200,150),clean=JSON.stringify(rates(w).gen)
 // Off, not one watt appears anywhere, whatever the state says.
 assert.equal(command(w,'heavy',[{work:'ignite',id:403}]),'assume')
 t.core='on';assert.equal(JSON.stringify(rates(w).gen),clean);assert.equal(fusionDose(w,{x:0,y:0}),0)
 assert.ok(rates(w).loads.every(l=>l.kind!=='fusionPlant'||!l.kw));t.core='cold'
 command(w,'heavy',[{work:'assume',on:true}])
 assert.equal(command(w,'heavy',[{work:'ignite',id:403}]),'');assert.equal(t.core,'charging')
 // Without power to charge its battery it never starts.
 const dark=JSON.parse(JSON.stringify(w));dark.onboardOff=true;dark.store=0;hours(dark,12)
 assert.equal(dark.heavy[0].core,'charging');assert.ok(dark.heavy[0].charge<40)
 // Ten minutes of heating use up nearly all of 150 kWh.
 t.charge=PLANT.battery-1e-4;hours(w,1,()=>t.core==='heating');assert.equal(t.core,'heating')
 hours(w,1,()=>t.core==='on');assert.equal(t.core,'on');assert.ok(t.charge<4&&t.charge>=0,'left '+t.charge)
 close(rates(w).gen-JSON.parse(clean),552.9,1e-6)
 t.berm=bermKg
 const dose=habitatDose(w,{x:0,y:0},0)-habitatDose({...w,hypothesis:false},{x:0,y:0},0)
 close(dose,neutronRate(Math.hypot(212,150),4.5),1e-15,'dose');assert.ok(dose>0)
 // The same path in one step or in many, and through a save.
 const a=JSON.parse(JSON.stringify(w)),b=JSON.parse(JSON.stringify(w))
 hours(a,2);for(let i=0;i<8;i++)hours(b,.25)
 close(a.heavy[0].helium,b.heavy[0].helium,1e-9);close(a.heavy[0].made,b.heavy[0].made,1e-6);close(a.heavy[0].helium,w.heavy[0].helium-heliumRate(2000)*7200,1e-9)
 // Out of helium-3 it stops.
 t.helium=heliumRate(2000)*600;hours(w,1);assert.equal(t.core,'cold');assert.equal(t.helium,0);close(rates(w).gen,JSON.parse(clean),1e-9)
 assert.equal(command(w,'heavy',[{work:'ignite',id:403}]),'helium')
 // A bottle from the mill, by rover.
 const m=make(w,404,'heliumMill',-45,-45)
 assert.equal(command(w,'heavy',[{work:'refit',id:403,mill:404}]),'stock')
 m.helium=130
 assert.equal(command(w,'heavy',[{work:'refit',id:403,mill:404}]),'')
 const j={plan:{id:403,work:'refit'},bays:[{}]},b0={kg:10,parts:{heliumBottle:1}}
 assert.ok(takeSections(w,j,b0));close(m.helium,30);acceptHeavy(w,j,b0);close(t.helium,100);assert.equal(t.refit,false)
 t.core='on';command(w,'heavy',[{work:'assume',on:false}]);assert.equal(t.core,'cold')
}
console.log('PASS 81 fusion: fuel, neutrons, shots without power, helium-3, hypothesis off and on')
