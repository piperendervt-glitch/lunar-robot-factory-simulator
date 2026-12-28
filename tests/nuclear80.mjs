// Fission plants: NASA's table, heat, dose, start and stop, and their way
// from the order to the bus.
import assert from 'node:assert/strict'
import {init,advanceTicks,command} from '../src/sim.mjs'
import {rates} from '../src/power.mjs'
import {NUCLEAR,nuclearSpec,nuclearParts,sinkFactor,sinkTemperature,decayHeat,uranium,sectorDose,nuclearDose,coreLevel,convertersUp,converterLife,initializeNuclear,yearlyDose} from '../src/nuclear.mjs'
import {heavyQuote,plantAt} from '../src/heavy-build.mjs'
import {heavyCargo} from '../src/town-cargo.mjs'
import {kitKg,shopKit} from '../src/heavy-shop.mjs'
import {heavyContact} from '../src/heavy-space.mjs'
import {habitatDose} from '../src/habitat.mjs'

const close=(a,b,e=1e-9,m='')=>assert.ok(Math.abs(a-b)<=e,`${m} ${a} ≠ ${b}`)
const crew=(w,ticks,stop)=>advanceTicks(w,ticks,undefined,stop)
{
 // Crates add up to the masses of the study within 3 %.
 for(const cycle of NUCLEAR.cycles)for(const kw of NUCLEAR.sizes){
  const q=nuclearSpec({kw,cycle}),kg=Object.entries(nuclearParts(q)).reduce((s,[k,n])=>s+n*heavyCargo[k][0],0)
  close(kg/q.kg,1,.03,cycle+kw)
  assert.ok(Math.abs(q.panels*10-q.area)<=11,'radiator '+cycle+kw)
  // Heat that the panels shed: 875 to 1,097 W/m² in the study.
  const shed=(q.heat-q.kw)*1000/q.area
  assert.ok(shed>870&&shed<1100,cycle+kw+' '+shed)
  assert.ok(2*q.rows<=20,'no higher than 20 m')
 }
 for(const k in heavyCargo)if(k.startsWith('nuke')){
  const [kg,m3,,,,n=1]=heavyCargo[k];assert.ok(kg/n<=100&&m3/n<=.25,k)
 }
 close(nuclearSpec({kw:40,cycle:'stirling'}).efficiency,.2286,1e-3)
 close(nuclearSpec({kw:40,cycle:'brayton'}).efficiency,.1739,1e-3)
 // Uranium-235 fissioned in a year at 90, 175 and 429 kW of heat.
 for(const [kwt,g] of [[90,34.6],[175,67.3],[429,164.9]])close(uranium(kwt)*1000,g,.2,'U-235')
 close(sinkFactor(270),1);close(sinkFactor(100)*40,41.7);close(sinkFactor(320)*40,38.6);close(sinkFactor(200)*40,40.7);close(sinkFactor(20),sinkFactor(100))
 close(sinkTemperature(100,0),83.0,.3,'dark ground')
 // Way and Wigner by hand after a year at power: one minute, a day, a month.
 for(const [s,p] of [[60,.0270],[86400,.00482],[2.63e6,.00141]])close(decayHeat(s,3.156e7),p,p*.03,'decay '+s)
}
{
 // 5 rem a year at 1 km inside the sector, 50 outside; square of distance.
 const t={kind:'nuclear',ready:true,x:0,y:0,a:0,kw:40,cycle:'stirling'}
 close(yearlyDose(t,{x:1000,y:0}),50,1e-6);close(yearlyDose(t,{x:-1000,y:0}),500,1e-6)
 close(yearlyDose(t,{x:500,y:0}),200,1e-6)
 close(sectorDose(t,{x:1000,y:0})*1e6,5.7039,1e-3)
 const at=d=>({x:1000*Math.cos(d*Math.PI/180),y:1000*Math.sin(d*Math.PI/180)})
 close(yearlyDose(t,at(17.9)),50,1e-6);close(yearlyDose(t,at(18.1)),500,1e-6)
 close(yearlyDose({...t,a:Math.PI/2},{x:0,y:1000}),50,1e-6)
 close(yearlyDose({...t,kw:100},{x:-1000,y:0}),500*429/175,1e-6)
}
function base(){
 const w=init();w.credits=1e6;w.free=true;w.uid=400
 return w
}
const make=(w,id,x,y,o={})=>{
 const t=initializeNuclear({id,kind:'nuclear',ready:true,phase:'ready',...plantAt(w,{kind:'nuclear',x,y,kw:40,cycle:'stirling',...o})})
 ;(w.heavy??=[]).push(t);w.rev++
 return t
}
{
 // The order: whole bill, trips, heading at the base, a box near the base.
 const w=base(),q=heavyQuote(w,{work:'build',kind:'nuclear',x:-300,y:-300,kw:20,cycle:'stirling'})
 assert.equal(q.err,'');close(q.imported,3989,1e-6);close(kitKg(shopKit('nuclear')),q.kg-q.imported,1e-6)
 close(q.at.a,Math.PI/4,.02)
 console.log('20 kW',q.kg,'kg',q.cr,'Cr',q.trips,'trips',q.eta/86400,'days',q.at.box)
 assert.equal(heavyQuote(w,{work:'build',kind:'nuclear',x:-900,y:-600,kw:20}).err,'cable')
 close(heavyQuote(w,{work:'build',kind:'nuclear',x:-300,y:-300,angle:90}).at.a,Math.PI/2)
}
{
 // Start: eight hours, 16 kWh, the first four from its own battery.
 const w=base(),t=make(w,401,-300,-300),before=rates(w).gen
 assert.equal(command(w,'heavy',[{work:'quench',id:401}]),'missing')
 assert.equal(command(w,'heavy',[{work:'react',id:401}]),'')
 assert.equal(command(w,'heavy',[{work:'react',id:401}]),'busy')
 crew(w,30*3600)
 close(t.start,1/8,.02);assert.ok(t.aux<4);assert.equal(t.net,0)
 crew(w,30*3600*12,()=>t.core==='on')
 assert.equal(t.core,'on')
 crew(w,30*60)
 const r=rates(w),n=r.nuclear[0]
 console.log('sink',n.sink,'kw',n.kw,'t',w.t/3600)
 assert.ok(n.kw>38.5&&n.kw<41.8);close(r.gen-before,n.kw,1.5)
 // Dose at the base and in a room, inside the sector.
 close(nuclearDose(w,{x:0,y:0}),NUCLEAR.inside/180000,1e-9)
 close(habitatDose(w,{x:0,y:0},0)-habitatDose({...w,heavy:[]},{x:0,y:0},0),NUCLEAR.inside/180000,1e-12)
 // Two plants add up. Cut off from Earth-made plant they count for nothing.
 make(w,402,-300,300);w.heavy[1].core='on'
 close(rates(w).nuclear.reduce((s,q)=>s+q.kw,0)+before,rates(w).gen,2)
 w.lunarOnly=true;close(rates(w).gen,0,1e-9);w.lunarOnly=false
 // Save, load, and the same path whatever the size of the steps.
 const a=JSON.parse(JSON.stringify(w)),b=JSON.parse(JSON.stringify(w))
 for(const [x,step] of [[a,30*3600],[b,30*240]]){
  command(x,'heavy',[{work:'quench',id:401}])
  for(let i=0;i<30*3600*6;i+=step)advanceTicks(x,step)
 }
 assert.equal(JSON.stringify(a.heavy),JSON.stringify(b.heavy));close(a.coreDose||0,b.coreDose||0,1e-15)
 // Stopped: no power at once, less than one percent of the heat after hours.
 const s=a.heavy[0];assert.equal(rates(a).nuclear[0].kw,0)
 assert.ok(coreLevel(a,s)>0&&coreLevel(a,s)<.01);assert.ok(rates(a).nuclear[1].kw>38)
}
{
 // One converter of four at the end of its life leaves 75 %.
 const w=base(),t=make(w,403,-300,-300);t.core='on';w.realism.life=true
 const lives=[0,1,2,3].map(i=>converterLife(w,t,i)).sort((a,b)=>a-b)
 assert.ok(lives[0]>=.7*NUCLEAR.life&&lives[3]<=1.3*NUCLEAR.life)
 t.ran=lives[0]-1;assert.equal(convertersUp(w,t),4);t.ran=lives[0]+1;assert.equal(convertersUp(w,t),3)
 close(rates(w).nuclear[0].heat,175*.75,1e-9)
 // Both the plant and its box are solid.
 const [u,v]=t.box,c=Math.cos(t.a),s=Math.sin(t.a)
 assert.equal(heavyContact(w,t.x+u*c-v*s,t.y+u*s+v*c,.5),t);assert.equal(heavyContact(w,-150,-150,.5),undefined)
}
console.log('PASS 80 fission plants: masses, heat, dose sector, start, stop, several units and saves')
