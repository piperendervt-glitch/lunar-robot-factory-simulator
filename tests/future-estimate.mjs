import assert from 'node:assert/strict'
import {atStation} from './helpers/station.mjs'
import {plan as p,futureGround} from '../src/future-plan.mjs'
import {ground} from '../src/terrain.mjs'
import {surveyRadius} from '../src/lola.mjs'
import {rideState} from '../src/future-ride.mjs'
import {earthSurvey} from './future-earth.mjs'
import {projectEarth} from '../src/future-project.mjs'
import {tourGeneration,estimate,terraceSection,roofCheck,domeSection,hubCover,personnelLock} from '../src/future-estimate.mjs'
import {domeSpec as d,growthLux} from '../src/future-dome-spec.mjs'
import {lockTopLm,lockSideLm} from '../src/future-hatch-spec.mjs'

const {abs,hypot,atan,max,min,PI}=Math
const near=(a,b,tol=.001)=>assert.ok(abs(a-b)<tol,`${a} vs ${b}`)
function padSlope(x,y,surface=ground){
 let peak=0,sum=0,n=0,z=0
 for(let i=-60;i<=60;i+=2)for(let j=-60;j<=60;j+=2){
  if(i*i+j*j>3600)continue
  const a=x+i,b=y+j
  const d=atan(hypot(surface(a+1,b)-surface(a-1,b),surface(a,b+1)-surface(a,b-1))/2)*180/PI
  peak=max(peak,d);sum+=d;n++;z+=surface(a,b)
 }
 return {x,y,peak,mean:sum/n,level:z/n}
}
const slopes=p.pads.map(({x,y},i)=>{
 const before=padSlope(x,y)
 if(i!==p.lander.pad)assert.ok(before.mean<=5)
 near(padSlope(x,y,futureGround).peak,0)
 return before
})
if(process.argv.includes('--search')){
 const {hall,stop}=p
 // Require every sample inside the 120 m disk to be within five
 // degrees. Test the rim first to reject steep ground early.
 const offsets=[],limit=(2*Math.tan(5*PI/180))**2
 for(let i=-60;i<=60;i+=2)for(let j=-60;j<=60;j+=2){
  if(i*i+j*j<=3600)offsets.push([i,j])
 }
 offsets.sort(([a,b],[c,d])=>c*c+d*d-a*a-b*b)
 function gentle(x,y){
  for(const [i,j] of offsets){
   const a=x+i,b=y+j
   if((ground(a-1,b)-ground(a+1,b))**2+(ground(a,b-1)-ground(a,b+1))**2>limit)return false
  }
  return true
 }
 const north=[],front=[]
 let remoteCount=0,frontCount=0
 for(let i=-2120;i<=2120;i+=2)for(let j=0;j<=3000;j+=2){
  const x=hall.x+i,y=hall.y+j,d=i*i+j*j
  if(i<0&&stop.x-x<=y-stop.y&&d>=600**2&&d<=800**2){
   frontCount++
   if(gentle(x,y))front.push({x,y})
  }
  // Keep the full 82 m radius inside the unblended 20 m elevation grid.
  if(abs(i)>j||d<2000**2||d>3000**2||surveyRadius(x,y)>2790-82)continue
  remoteCount++
  if(gentle(x,y))north.push({x,y})
 }
 console.log('Five-degree limit on a two-metre grid',{frontCount,front,remoteCount,north})
 assert.equal(front.length,0)
 assert.ok(north.length)
 for(const a of north){
  assert.ok(p.towers.some(t=>hypot(t.x-a.x,t.y-a.y)<60))
  assert.ok(p.roads.some(line=>line.some(t=>hypot(t.x-a.x,t.y-a.y)<60)))
 }
 const [sx,sy,sz]=atStation().frame.rear
 // Compare alternative sites against the same permanent buildings.
 // Return the elevation required at the target, in metres above the
 // proposed apron. The local berm and movable equipment are excluded.
 const roofs=[hall,...p.homes,...p.greenhouses]
 function obstruction(x,y,z){
  let height=0
  for(const o of roofs){
   if(o.x<sx&&o.x+o.radius<x)continue
   for(let b=-o.length/2;b<=o.length/2;b+=.5){
    const u=(o.y+b-sy)/(y-sy)
    if(u<=0||u>=1)continue
    const a=sx+(x-sx)*u-o.x,end=max(0,abs(b)-o.length/2+o.radius)
    const r=o.radius**2-a*a-end*end
    if(r<0)continue
    height=max(height,sz+(o.z+o.wall+Math.sqrt(r)-sz)/u-z)
   }
  }
  return height
 }
 const pad=p.pads[p.lander.pad],bias=pad.z-slopes[p.lander.pad].level
 function compare({x,y,mean,level}){
  const z=level+bias
  const approach=obstruction(x,y,z),parked=obstruction(x+p.lander.x-pad.x,y,z)
  const angle=atan((sx-x)/(y-sy))*180/PI
  return {x,y,z,angle,mean,approach,parked}
 }
 const choices=[]
 // Candidate centres on a 10 m grid west of the hall, within 45° of north.
 for(let x=hall.x-800;x<hall.x;x+=10)for(let y=hall.y;y<=hall.y+800;y+=10){
  const d=hypot(x-hall.x,y-hall.y)
  if(d<600||d>800||stop.x-x>y-stop.y)continue
  choices.push(compare(padSlope(x,y)))
 }
 choices.sort((a,b)=>a.mean-b.mean)
 const options=choices.filter(a=>abs(a.x-p.driver.x)>pad.bermRadius+8&&
  p.towers.slice(0,200).every(t=>hypot(t.x-a.x,t.y-a.y)>pad.bermRadius+10)&&
  hypot(a.x-p.tanks.x,a.y-p.tanks.y)>150+pad.bermRadius+20)
 const near=options.find(a=>a.approach<p.lander.height&&a.parked<p.lander.height)
 const clear=options.find(a=>a.approach===0&&a.parked===0)
 console.log('North-west candidates',{total:choices.length,flat:choices.filter(a=>a.mean<=5).length,
  best:choices[0],near,clear,chosen:compare(slopes[p.lander.pad])})
}
const earth=earthSurvey()
near(projectEarth.tonnes,earth.tonnes)
near(projectEarth.distance,earth.distance)
const run=estimate(p,earth)
const {costs,haul,months,budget,required}=run
const {base,total,power}=costs
const last=months.at(-1)
const increase={}
for(const k of ['metal','imports','baked','energy'])increase[k]=100*(total[k]/base[k]-1)
console.log('Survey and monthly estimate',JSON.stringify({slopes,earth,base,total,extra:costs.extra,
 length:costs.length,track:costs.track,increase,haul,required,power,daily:run.daily,last}))
near(earth.cut,earth.fill,1)
near(earth.moved,min(earth.cut,earth.fill))
assert.ok(earth.tonnes>0&&earth.tonnes<=2100000)
assert.ok(earth.distance>0&&earth.distance<=300)
near(base.metal,4718.5,.1);near(base.imports,697.8,.1);near(base.energy,167403,1)
near(costs.shellSteel,.595,.001)
near(haul.gross,180);near(haul.payload,120)
near(haul.traction,14.616);assert.ok(haul.resistance<haul.traction)
assert.ok(haul.resistance+haul.gross*.016<haul.traction)
// Hand calculation for a standard 14 x 10 m retaining section before
// integrating the actual stepped widths, shallower bays and taller roofs.
const ref=terraceSection(14,10)
near(ref.walls,12);near(ref.decks,9.8);near(ref.web,56/6)
near(ref.baked,68.49333);near(ref.baked*550,37671.333);near(ref.energy*550,56507)
near(ref.fill,42)
const roof=roofCheck()
near(roof.shield,4872);near(roof.load,6122.48);near(roof.moment,27551.16)
near(roof.stress/1e6,1.34944);near(roof.minimum,.330031,1e-6)
assert.ok(roof.stress<roof.allowable&&roof.minimum<roof.slab)
assert.ok(roofCheck(1e6).minimum>roof.slab)
// Compare like skins when separating out the three tiers of sheds.
const core={...p,towers:p.towers.slice(0,600),domes:[]}
const before=estimate({...core,terraces:[]},earth)
const tiered=estimate(core,earth)
near(before.costs.total.baked,87943.178)
near(before.costs.power.operation,3401.524)
assert.equal(before.months.at(-1).t,137)
near(earth.cut,1381577.68,1)
near(earth.fill,1381577.67,1)
const {garage,plant,canopy,printed,tubes,domes,extension,control,store}=costs.extra
// Sum the rectangular volumes of all unpressurised upper sheds.
near(garage.baked,7385.4)
const upper=111078+253.71965*3.5*3.22
const tankArea=2*2*PI*(2.3925*(9+2.3925)+2.8275*(8.4+2.8275)+3.045*(4.8+3.045))
near(plant.baked,269736*.05+279.5*.18*2.2);near(canopy.baked,upper*.05)
near(plant.metal,269736*.006+tankArea*.008*7.87+103*.42)
near(canopy.metal,upper*.006+20+2*10.4)
near(tiered.costs.total.baked-before.costs.total.baked-control.baked,26679.753)
near(tiered.costs.total.fill-before.costs.total.fill,5454)
near(tiered.costs.total.metal-before.costs.total.metal-control.metal,2471.2316)
near(garage.kW,23*2.13);near(plant.kW,404);near(canopy.kW,26)
// Straight walls, barrel roof and rounded ends. Removing a square metre
// of old facing replaces only 13/15 of its volume with loose soil.
const home=30*(10+8*PI)+208*PI,farm=40*(10+8*PI)+208*PI,hall=60*(16+23*PI)+1426*PI
const delta=((12*home+8*farm)*(.55/3-.15)+hall*(1/3-.15))*13/15
near(printed.baked,2.2*delta);near(printed.fill,-1.5*delta);near(printed.energy,3.3*delta)
near(printed.baked,5765.982)
near(hubCover(),6.709615);near(tubes.baked,132+8*6.709615)
near(costs.items.find(q=>q.id==='home').baked,2438.243)
near(costs.items.find(q=>q.id==='farm').baked,2975.800)
near(costs.items.find(q=>q.id==='hall').baked,23571.210)
// Store wall: 34 metres of straight barrel, two round ends and
// 0.90 m of total depth. Integrate the two facings separately.
const storeFace=r=>(11+PI*r)*34+2*PI*r*(5.5+r)
const facing=storeFace(1.6)*.18+storeFace(2.5)*.35/3
near(store.baked,2.2*(facing+store.fill/1.5*2/13))
near(store.baked,564.384);near(store.fill,547.558);near(store.kW,.5)
// Cross-check the two caps first at 50 kPa, then at the pressure
// of the rest of the concourse. Vertical forces balance at both rims.
const refCap=domeSection(50000),cap=domeSection()
near(refCap.thrust/1e6,30.78761);near(refCap.tension,437500)
near(refCap.steel/1e6,72.91667);near(refCap.thrust/1624,18958,1)
near(d.pressure,56000);near(d.radius,17.5);near(d.skin,769.6902);near(cap.volume,2334.727)
near(cap.thrust/1e6,34.48212);near(cap.tension,490000)
near(cap.tension*.8*28*PI,cap.thrust)
near(cap.ring,2*490000*.6*14);near(cap.stress/1e6,92.803)
near(cap.steel/1e6,81.66667);near(cap.strut/1e6,92.44142)
near(cap.plate*1000,44.154);assert.ok(cap.plate<.045&&domeSection(60000).plate>.045)
near(cap.lattice,1252.674);near(cap.arcs,89.755)
for(const [id,tonnes] of Object.entries({dish:36.345,ring:61.408,frame:18.482,connectors:9.241,
 ties:59.961,rails:4.616,shutters:3.848,glass:115.454}))near(cap.tonnes[id],tonnes)
near(domes.fill,0);near(domes.metal,462.31320);near(domes.imports,25.76911)
near(domes.baked,664.21039)
near(domes.energy,domes.metal*5.4/.129/3.6+domes.baked*1.5+2*cap.tonnes.glass*.9)
near(extension.metal,22);near(extension.fill,90);near(extension.imports,.2)
// Four quadrants. Each has 9.70 + 6.60 + 2.75 + 4.55 m of
// non-leaf trays. The remainder of the 380 m² grows leafy crops.
const fruitAndGrain=4*2.1*(9.70+6.60+2.75+4.55)
near(d.bedArea,380);near(fruitAndGrain,198.24);near(d.leafArea,380-fruitAndGrain)
near(growthLux('leaf'),250*70)
for(const kind of ['tree','vine','grain'])near(growthLux(kind),600*70)
const trayLm=181.76*17500+198.24*42000,lampKW=trayLm/.82/150/1000
near(trayLm,11506880);near(d.lampArea,10.2);near(d.lampKW,lampKW);near(d.litHours,16)
near(d.lampLumens,trayLm/.82);near(d.bedLux,trayLm/380);near(d.lampCd,437918.898)
near(d.glassTransmission,.76);near(d.leakLumens,trayLm*.11*.76*.84*.8)
near(domes.kW,2*(lampKW*2/3*1.25+2));near(d.peakKW,lampKW*1.25+2)
near((last.farm*588+last.dome*d.bedArea)/96,56.91667)
const lock=personnelLock()
near(lock.area,82.37256);near(lock.stress/1e6,17.73333)
near(lock.cost.metal,5.83445);near(costs.extra.locks.metal,58.34448)
near(lockTopLm,800*150);near(lockSideLm,3*75*150)
near(lock.cost.kW,.2+.8+6*.075)
near(costs.extra.locks.imports,6);near(costs.extra.locks.kW,14.5)
near(control.metal,56*PI*(.22**2-.212**2)*1.5*7.87+lock.cost.metal)
near(control.baked,2.2*(144*.22+PI*1.26**2))
near(control.imports,2.4);near(control.kW,3*1.2+.8+.5)
near(costs.extra.markers.metal,.060436);near(costs.extra.markers.kW,.024)
near(20+60*last.home+171.5*last.farm+total.kW,power.operation)
// 610 vertical curtains, integrated width overlap after translating each
// occluder by the solar rise. The residual tower inclinations are included.
const instant=tourGeneration(p)
near(instant.area,517.813318/610,.000001)
near(instant.output,14.7*.95*517.290915,.002)
const facesKW=Math.PI*((25.2+130+88+57+1.9175+6.097)*4800+23*1.96*.69*500)/100000-.23
// Two handling floors already have 2 kW each in the construction plan.
const dockSigns=23*(Math.PI*1.96*.69*500/100000-.01)
// 21 landings across 8 blocks, one dual fixture per 6 m section.
const railKW=(5*13+6*3+4*2+7*3)*(.48+.18)+(20+6+5+3+6)*1.2
// Eleven completed homes and eleven upper observation cabins.
const roomsKW=22*(6*.090+.012)
near(tiered.costs.power.lights-before.costs.power.lights,dockSigns+2*(5*.6-2)+railKW+roomsKW/2)
near(power.operation,4045.83378);near(power.lights,537.096+facesKW+railKW+roomsKW)
near(power.demand,4582.92978+facesKW+railKW+roomsKW);near(power.average,last.power)
near(power.margin,1734.50106-facesKW-railKW-roomsKW);assert.ok(power.margin>0)
near(power.peak,4660.88967+facesKW+railKW+roomsKW);near(power.shortfall,0)
// The 610 towers and the construction schedule stay fixed. Even
// with both grow lamps and one pad operating there is reserve.
near(power.average-power.peak,1656.54117-facesKW-railKW-roomsKW)
assert.ok(tiered.costs.power.average>power.peak)
assert.ok(required.diggers<=p.excavators.length&&required.carriers<=p.carriers.length)
assert.equal(required.trains,1)
assert.ok(required.trips<=haul.trips)
assert.ok(run.complete)
assert.equal(last.t,161)
assert.equal(Math.round(last.t/12),13)
assert.equal(last.home*8,96)
assert.equal(last.farm,8)
assert.equal(last.dome,2)
for(const id of new Set(costs.items.map(a=>a.id)))assert.equal(last[id],costs.items.filter(a=>a.id===id).length)
near(last.delivered,haul.soil)
near(last.smelted,budget.metal)
near(last.metal,0)
let prev={tower:4,home:0,farm:0,digger:1,carrier:1},food=0,industry=0
for(const m of months){
 const people=(prev.home||0)*8
 food+=people*((prev.farm||0)*12<people?1:.5)/12
 const day=m.moved/(365.25/12)
 assert.ok(day<=prev.digger*haul.digger+.001)
 assert.ok(day<=prev.carrier*haul.carrier+.001)
 if(prev.line)assert.ok(day<=haul.trips*haul.payload+.001)
 for(const key of ['metal','imports','moved','free'])assert.ok(m[key]>=-1e-7)
 industry+=(m.power-m.use)*.7305-m.free
 prev=m
}
near(last.supply,budget.imports+last.imports+food)
// The time model melts all the tower metal. The old comparative bill gave
// a 30% discount to that operation. Reconcile both calculations explicitly.
near(industry,budget.energy+(last.tower-4)*.3*2.2*5.4/.129/3.6+haul.digMWh)
const slow=estimate(p,{...earth,distance:earth.distance*5})
assert.ok(slow.haul.digger<haul.digger&&slow.months[35].delivered<months[35].delivered)
console.log('PASS future estimate')
