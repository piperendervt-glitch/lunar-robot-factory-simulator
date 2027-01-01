// Monthly estimate for the excursion site, independent of the playable world.
// Mass in tonnes, power in kW, energy in MWh, length in metres.
import {inventory} from './future-flight.mjs'
import {domeSpec} from './future-dome-spec.mjs'
import {workKW,hallKW,shedWatts,occupiedKW} from './future-task-lights.mjs'
import {inspectionKW} from './future-terraces.mjs'
import {lockLightKW} from './future-hatch-spec.mjs'
import {glazing} from './future-glazing.mjs'
import {printDepth} from './future-print-spec.mjs'
import {parkFractions} from './park.mjs'
import {lunarSky} from './future-sky.mjs'
import {MOON,SOIL} from './physics.mjs'

const {PI,min,max,ceil,floor}=Math
const iron=5.4/.129/3.6,bake=1.5,month=.7305,days=365.25/12,duty=.5
const towerKW=14.7*.927*.8*.95
// Snapshot of the tracker field under a clear horizon. Retain the
// full-year duty cycle above for the monthly construction budget.
export function tourGeneration({towers,utc}){
 const {az,el}=lunarSky(utc),area=parkFractions(towers,az,el)
 let received=0
 for(const [i,t] of towers.entries()){
  const tilt=Math.atan(t.tiltX*Math.sin(az)+t.tiltY*Math.cos(az))
  received+=area[i]*max(0,Math.cos(el+tilt))
 }
 return {area:area.reduce((a,b)=>a+b,0)/towers.length,output:14.7*.95*received}
}
function railLength({points}){
 return points.slice(1).reduce((d,p,i)=>{
  const a=points[i]
  return d+Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)
 },0)
}
const unit=(metal,imports,baked=0,fill=0,kW=0,energy=iron*metal+bake*baked)=>
 ({metal,imports,baked,fill,kW,energy})
function sum(items){
 const total=unit(0,0)
 for(const item of items)for(const k in total)total[k]+=item[k]
 return total
}
function shell({radius:r,wall:h,length,thickness},metal,imports,inner,outer){
 const span=length-2*r
 const body=a=>(2*a*h+PI*a*a/2)*span+PI*a*a*h+2*PI*a**3/3
 const skin=a=>(2*h+PI*a)*span+2*PI*a*(h+a)
 const volume=body(r)-body(r-thickness)
 const envelope=inner*skin(r-thickness)+outer*skin(r)
 const fired=envelope+(volume-envelope)*.2/1.5
 return unit(metal,imports,2.2*fired,1.5*(volume-fired))
}

// A pyramid has one third of its bounding prism's volume. For the
// junctions include the straight wall and both conical shoulders.
export function hubCover(){
 const lower=PI*(3.13+2.223)*Math.hypot(.92,3.13-2.223)
 const upper=PI*(2.223+.97)*Math.hypot(.34,2.223-.97)
 return (2*PI*3.13*2.11+lower+upper)*printDepth.hub/3*2.2
}

// Barrel and two round bulkheads. The 50% detailing allowance includes
// the smaller neck, flange, guard rails and open grated steps.
export function personnelLock(lighting=lockLightKW){
 const r=1.9,length=5,wall=.006
 const area=2*PI*r*(length+r),stress=56000*r/wall
 const cost=unit(area*wall*7.87*1.5,.6,0,0,.2+lighting)
 return {area,stress,cost}
}

// Gross section per metre along the retaining wall. Keep the allowance
// for openings and intersecting slabs for lintels, end walls and offcuts.
const span=6,slab=.35,cover=2,rho=2200
export function terraceSection(depth,height){
 const walls=2*height*.6,decks=2*depth*slab,web=depth*height*.4/span
 const baked=(walls+decks+web)*rho/1000,fill=depth*cover*SOIL.rho/1000
 return {walls,decks,web,baked,fill,energy:baked*bake}
}
// One-metre strip between simple supports, including the slab's own
// weight. The allowable bending stress is a design assumption in Pa.
export function roofCheck(allowable=1.5e6){
 const shield=cover*SOIL.rho*MOON.g,load=shield+slab*rho*MOON.g
 const moment=load*span**2/8,stress=6*moment/slab**2
 // Solve 6 M(t) / t² = allowable, with M(t) linear in thickness t.
 const a=.75*span**2/allowable,b=a*rho*MOON.g
 const minimum=(b+Math.sqrt(b*b+4*a*shield))/2
 return {shield,load,moment,stress,allowable,minimum,slab}
}
function terraceCosts({terraces:rows,terraceSolar,terraceCranes,terraceTanks,terraceRacks,galleries}){
 // Only the crew spaces in the maintenance row have a shielded roof.
 // The taller plant and hangars remain unpressurised. Their allowance
 // is by enclosed volume and includes floors, trusses and panel skins.
 const garage=sum(rows.filter(r=>r.tier===1).map(({width,length,height})=>{
  const {baked,fill}=terraceSection(length,height),bays=width/span
  return unit(.85*bays,.12*bays,baked*width,fill*width,(2+.12+.01)*bays)
 }))
 function shed(tier,imports,kW){
  const volume=rows.reduce((v,r)=>r.tier===tier?v+r.width*r.length*r.height:v,0)
  return unit(volume*.006,imports,volume*.05,0,kW)
 }
 const cranes=terraceCranes.length,cells=terraceSolar.rows*terraceSolar.columns
 const transfer=galleries.reduce((v,q)=>v+(q.span+2*q.reach)*3.5*3.22,0)
 // Empty buffer tanks. Allow 8 mm of steel including both end plates,
 // and a common 18 cm fired slab over the underlying compacted soil.
 const yard=sum(terraceTanks.map(({width,length,count,radius:r,height})=>
  unit(2*PI*r*(height+r)*count*.008*7.87,0,width*length*.18*2.2)))
 const racks=terraceRacks.reduce((l,q)=>l+q.width,0)
 return {
  // Door floodlight, shop windows and bay number. Common pipe racks
  // are included in the local steel allowance for each six-metre bay.
  garage,
  // Four cold skids and four processing lines, two lift drives and
  // one 2 kW loading light in each of the large hangars.
  plant:sum([shed(2,16.8,4*50+4*40+2*20+2*2),yard,unit(.42*racks,0)]),
  // Gallery windows share the 10 kW control and lighting circuit.
  canopy:sum([shed(3,0,0),unit(transfer*.006,0,transfer*.05),
   unit(20+cranes*10.4,4+cranes*1.59+cells*.02,0,0,10+cranes*8)])
 }
}

// Both meridians pull inwards at the seam. Only their vertical
// components cancel. Allow the same stress as in the solar mast check.
const box=(w,h,t)=>w*h-(w-2*t)*(h-2*t)
const tube=(r,t)=>PI*(r*r-(r-t)**2)
// The cabin and antenna are in the original steel allowance above.
// Add a separate landing, a lock and 50% for braces and cabinets
// over the bare 8 mm steel tubes of the four remote instruments.
function controlSite({watchPoles,radioPoles}){
 const post=({height},kW)=>unit(1.5*height*tube(.22,.008)*7.87,.45,PI*1.26**2*.25*2.2,0,kW)
 return sum([personnelLock(.3).cost,unit(0,0,12*12*.22*2.2),
  ...watchPoles.map(q=>post(q,1.2)),...radioPoles.map(q=>post(q,.8))])
}
export function domeSection(pressure=domeSpec.pressure){
 const {radius,span,height,skin}=domeSpec
 const thrust=pressure*PI*span**2,tension=pressure*radius/2
 const ring=2*tension*span*(radius-height)/radius
 const hoop=box(.8,.65,.032),edge=2.6
 const frame=tube(domeSpec.frameRadius,.0055),tie=PI*.044**2
 const stress=ring/hoop,steel=tension/.006
 // Three sets of members share an isotropic membrane force. A plate
 // supported on all three edges is sized separately from the ties.
 const strut=tension*edge/Math.sqrt(3)/(frame+tie)
 const plate=edge*Math.sqrt(.103*pressure/20e6)
 const volume=PI*height**2*(radius-height/3)
 const {points,edges}=glazing()
 const arcs=domeSpec.bows.reduce((v,y)=>{
  const fixed=Math.sqrt(radius**2-y*y),running=Math.sqrt((radius+.108)**2-y*y)
  return v+2*running*Math.acos((radius-height)/fixed)
 },0)
 const lattice=edges.reduce((v,[a,b])=>v+Math.hypot(...points[a].map((p,i)=>p-points[b][i])),0)
 const tonnes={
  dish:skin*.006*7.87,ring:hoop*2*PI*span*7.87,
  frame:lattice*frame*7.87,connectors:.5*lattice*frame*7.87,
  ties:lattice*tie*7.87,rails:arcs*tube(domeSpec.railRadius,.008)*7.87,
  shutters:skin*.005,glass:skin*.060*2.5
 }
 return {thrust,tension,ring,stress,steel,strut,plate,volume,lattice,arcs,tonnes}
}

// One pressure vessel with growing equipment. Divide the common lift
// and overhead tubes between the two builds.
function domeCost({domes,terraces}){
 const {glass,...steel}=domeSection().tonnes
 const shell=Object.values(steel).reduce((a,b)=>a+b,0)
 const tanks=4*2*PI*.643*(2.46+.643)*.008*7.87
 const [a,b]=domes,count=domes.length
 const end=terraces.filter(q=>q.tier===1).sort((p,q)=>Math.abs(p.x-b.x)-Math.abs(q.x-b.x)||q.x-p.x)[0]
 const tubes=Math.hypot(a.x-b.x-24,a.y-b.y,a.z-b.z)+Math.hypot(end.x-b.x,end.y-end.length/2+1-b.y-15)
 const metal=shell+tanks+.023*domeSpec.bedArea+3+2.7+.5
 const fired=PI*domeSpec.span**2*.14*2.2+18
 const passage=unit((tubes*tube(domeSpec.tubeRadius,.008)*7.87+12)/count,(tubes*.005+1.5)/count,18/count)
 return sum([passage,unit(metal,12,fired+glass,0,domeSpec.loadKW,iron*metal+bake*fired+2.4*glass)])
}

export function bill(p){
 const pad=p.pads[0],core=PI*pad.core**2,outer=PI*(pad.diameter/2)**2-core
 const berm=2*PI*pad.bermRadius*(pad.berm*pad.crown+pad.berm**2/pad.grade)
 const road=p.road.length*p.road.width
 const farm=p.greenhouses[0],r=farm.diameter/2
 const vessel=(2*PI*r*farm.tubeLength+4*PI*r*r)*.01*7.87*1.5
 const items=[]
 const add=(id,n,cost)=>{
  for(let i=0;i<n;i++)items.push({id,...cost})
 }
 const original=[]
 function print(id,buildings,metal,imports,inner=.3){
  for(const building of buildings){
   original.push(shell(building,metal,imports,inner,.15))
   add(id,1,shell(building,metal,imports,inner,printDepth[id]/3))
  }
 }
 print('home',p.homes,73.2,20.32)
 print('farm',p.greenhouses,vessel,12)
 print('hall',[p.hall],60,10,.6)
 const printed=sum(items),previous=sum(original)
 for(const k in printed)printed[k]-=previous[k]
 const locks=[],lock=personnelLock().cost
 for(let i=0;i<p.homes.length;i++)if(!p.homes[i].rover){
  locks.push(lock)
  Object.assign(items[i],sum([items[i],lock]))
 }
 add('pad',p.pads.length,unit(5,3,2.2*(core*.0762+outer*.0254),1.5*berm,0,
  5*iron+(core*21.73+outer*18.45)/500))
 add('road',1,unit(0,0,road*.0254*2.2,0,0,road*18.45/500))
 const tower=unit(2.2,.02,0,9,0,2.2*iron*.7+2.1)
 add('tower',min(600,p.towers.length),tower)
 add('driver',1,unit(320,60,3000))
 add('shop',p.shops.length,unit(9,1.42))
 add('digger',p.excavators.length,unit(8.4,1.6))
 add('crane',p.cranes.length,unit(10.4,1.59,0,44))
 add('carrier',p.carriers.length,unit(2.6,1.37))
 add('paver',p.pavers.length,unit(10.6,3.4))
 add('head',p.heads.length,unit(1,2.1))
 add('rover',p.rovers.length,unit(4,4))
 add('factory',1,unit(475,20))
 add('airlock',1,unit(75,8))
 add('car',p.cars.length,unit(.5,1))
 add('wiring',1,unit(60,60))
 const base=sum(original.concat(items.slice(original.length))),length=p.links.reduce((n,l)=>n+l.length,0)
 const hubs=p.hubs.length,feet=p.supports.length
 const shellSteel=PI*((1.5+.008)**2-1.5**2)*7.87
 const {rail}=p,track=railLength(rail),stock=(inventory.water.kg+inventory.fuel.kg)/1000
 const extra={
  apron:unit(2.5,1.5,0,0,2),
  tubes:unit(length*shellSteel+hubs*5+feet*.25,hubs*.7+length*.005,feet*1.5+hubs*(3+hubCover()),0,16),
  line:unit(track*.06+rail.engine-6+rail.cars*3.5,6+rail.cars*.5,
   rail.piers.length*3+12,0,5),
  tanks:unit(36,12+stock,45,0,30),
  comms:unit(8,2,36,0,4),
  lights:unit(.85*p.lamps.length,.18*p.lamps.length,2*p.lamps.length,0,
   p.lamps.reduce((s,l)=>s+l.watts/1000,0)),
  work:unit(5,3,0,0,18)
 }
 if(p.terraces?.length)Object.assign(extra,terraceCosts(p),{control:controlSite(p)})
 for(const [id,cost] of Object.entries(extra))add(id,1,cost)
 const posts=p.laneLights.length
 const markers=unit(posts*tube(.05,.003)*.7*7.87,.001*posts,0,0,.002*posts)
 const circuit=items.find(a=>a.id==='lights')
 Object.assign(circuit,sum([circuit,markers]))
 extra.markers=markers
 extra.locks=sum(locks)
 // Report this change against the old 150 mm skin without creating
 // a separate negative-mass construction item.
 extra.printed=printed
 // Preserve the original 600-mast comparison bill. Erect each mast
 // in the extension individually, at exactly the same rate and cost.
 if(p.towers.length>600){
  const n=p.towers.length-600
  add('tower',n,tower)
  extra.extension=sum(items.slice(-n))
 }
 if(p.domes?.length){
  extra.store=shell(p.store,2.5,.4,.18,printDepth.store/3)
  extra.store.kW=.5
  add('store',1,extra.store)
  add('dome',p.domes.length,domeCost(p))
  extra.domes=sum(items.slice(-p.domes.length))
 }
 const total=sum(items)
 // Operating point during a landing, with a single lit pad.
 const operation=20+60*p.homes.length+171.5*p.greenhouses.length+total.kW
 // White-out bound, including the 23 bay displays. The bay cost
 // already provides the first 10 W per screen.
 const panels=14*1.8+26*5+22*4+19*3+2.95*.65+2*4.55*.67
 const docks=(p.terraces||[]).reduce((n,q)=>n+(q.tier===1?q.width/6:0),0)
 const signs=PI*4800*panels/100000+docks*(PI*500*1.96*.69/100000-.01)
 const bays=(p.terraces||[]).filter(q=>q.hangar).length*(5*shedWatts/1000-2)
 const lights=workKW+hallKW+bays+4.631+2.9+384+9.12+2.877+signs+inspectionKW(p.terraces)+occupiedKW(p)
 const average=p.towers.length*towerKW,demand=operation+lights
 const peak=demand+(p.domes?.length||0)*(domeSpec.peakKW-domeSpec.loadKW)
 const power={operation,lights,average,demand,margin:average-demand,peak,shortfall:max(0,peak-average)}
 return {base,extra,total,items,length,track,shellSteel,power}
}

export function capacity(p,earth,total){
 const {rail}=p
 const material=total.fill+total.baked+total.metal/.129
 const soil=material+earth.tonnes
 // A separate allowance of 300 m for raw ore, baked soil and ballast.
 const distance=(earth.distance*earth.tonnes+300*material)/soil
 const digger=duty*12*86400/(500+240+4*distance)
 const carrier=duty*20*86400/(900+4*distance)
 const payload=rail.tonnes*rail.cars,gross=rail.engine+(rail.tonnes+4)*rail.cars
 const grade=max(...rail.points.map(q=>Math.abs(Math.tan(q.pitch))))
 const traction=.25*rail.engine*1.624
 const resistance=gross*(grade+.003)*1.624
 const trips=floor(86400*duty/(3600+2*railLength(rail)/2))
 // kN m per 12-tonne cycle, 80% drivetrain efficiency. The excavation
 // energy itself is 2500 J/kg. Train charging is included in the table.
 const digMWh=soil*(2500+(4.3+1.5)*distance/(12*.8))/3.6e6
 return {material,soil,distance,digger,carrier,payload,gross,grade,traction,resistance,trips,digMWh}
}

// Machines are assembled out of the same stock as the buildings. The
// starting machines count in the bill but have already been delivered.
export const standardSupply=[38,80,120]
export function estimate(p,earth,annual=standardSupply,towers=4,transferKg=0){
 const costs=bill(p),haul=capacity(p,earth,costs.total)
 const initial={tower:towers,shop:1,head:1,digger:1,carrier:1}
 const remaining=costs.items.slice(),built={...initial}
 const take=id=>{
  const at=remaining.findIndex(a=>a.id===id)
  if(at<0)throw new RangeError(id)
  return remaining.splice(at,1)[0]
 }
 for(const [id,n] of Object.entries(initial))for(let i=0;i<n;i++)take(id)
 const budget=sum(remaining),available=id=>remaining.some(a=>a.id===id)
 const active=[],months=[]
 const order=['pad','line','home','farm','factory','hall','airlock',
  'apron','home','pad','home','farm','comms','home','road','farm','home','home','pad',
  'farm','home','driver','home','farm','home','farm','home','pad','farm','home',
  'home','farm','tubes','tanks','lights','work']
 if(available('garage'))order.push('garage','plant','canopy','control')
 if(available('store'))order.push('store')
 for(const _ of p.domes||[])order.push('dome')
 // The assembly line for rolling stock can continue while the print
 // heads are occupied. It does not consume a five-month construction bay.
 const equipment=['crane','paver','wiring','car','rover']
 let erecting=0,imports=0,metal=0,smelted=0,delivered=0,generated=0,supply=0,load=0,solar=0
 for(let t=1;t<=360&&(remaining.length||active.length||delivered<haul.soil);t++){
  const {tower,shop,head,digger,carrier,home=0,farm=0}=built
  const people=8*home
  const freight=annual[t<=36?0:t<=72?1:2]/12
  const provisions=people*(farm*12<people?1:.5)/12
  imports+=freight-provisions;supply+=freight
  const power=tower*towerKW,use=20+60*home+171.5*farm+load
  let free=(power-use)*month
  generated+=power*month
  // All loads count against both digger and transfer capacity. Allow
  // 12% of surplus for earthwork while the electrical plant is growing.
  const limit=min(digger*haul.digger,carrier*haul.carrier,built.line?haul.trips*haul.payload:Infinity)
  const moved=min(limit*days,haul.soil-delivered,free*.12*haul.soil/haul.digMWh)
  delivered+=moved;free-=moved*haul.digMWh/haul.soil
  // The first load to pad 1 includes sifted stock from the starter plant.
  // It still has to be hauled and fired. Only the 2500 J/kg dig was paid.
  const supplied=t===1?min(transferKg/1000,moved):0
  free+=supplied*2500/3.6e6
  const m=max(0,min(shop*398*30.4*duty/1000,free*(tower<p.towers.length?.75:.5)/iron,
   budget.metal-smelted))
  metal+=m;smelted+=m;free-=m*iron
  function assemble(id){
   const a=remaining.find(v=>v.id===id)
   if(!a||a.metal>metal+1e-6||a.imports>imports+1e-6)return false
   // Putting up a tower may take several months of spare energy.
   if(id==='tower'){
    const part=min(max(0,free),2.1-erecting)
    free-=part;erecting+=part
    if(erecting<2.1-1e-9)return false
    erecting=0
   }
   imports-=a.imports;metal-=a.metal;take(id)
   built[id]=(built[id]||0)+1
   return true
  }
  const expand=available('shop')&&(power-use)*.75>shop*200*duty+50
  if(expand)assemble('shop')
  solar+=.7*m
  while(solar>=2.2&&assemble('tower'))solar-=2.2
  if(((power-use)*.6>(shop*200+head*120)*duty||!order.length)&&imports>4)assemble('head')
  if(tower>=80)for(const id of ['digger','carrier'])assemble(id)
  if(tower>=250){
   const next=equipment.find(available)
   if(next)assemble(next)
  }
  while(order.length&&active.length<1+floor(head/8)){
   const item=take(order.shift())
   const rate=item.baked?(item.energy-item.metal*iron)/item.baked:0
   active.push({...item,start:t,rate,tonnes:item.metal+item.imports+item.baked})
  }
  const reserve=available('shop')?9:0
  let cap=head*120*duty*month
  for(const a of active){
   const rate=max(bake,a.rate)
   const fired=min(a.baked,cap/rate,a.rate?free/a.rate:0)
   cap-=fired*rate;free-=fired*a.rate;a.baked-=fired
   const metalUsed=min(a.metal,max(0,metal-reserve))
   metal-=metalUsed;a.metal-=metalUsed
   const received=min(a.imports,max(0,imports-3))
   imports-=received;a.imports-=received
  }
  for(const a of active.slice())if(a.metal+a.imports+a.baked<1e-7&&t-a.start>=5){
   active.splice(active.indexOf(a),1);load+=a.kW
   built[a.id]=(built[a.id]||0)+1
  }
  // Construction requires both material and at least five months in
  // the bay. Earthworks are tracked separately, across the entire site.
  const sites=active.map(a=>({id:a.id,progress:max(0,min(1,(t-a.start)/5,
   1-(a.metal+a.imports+a.baked)/a.tonnes))}))
  if(erecting>0)sites.push({id:'tower',progress:erecting/2.1})
  months.push({t,...built,active:sites,generated,supply,imports,free,metal,smelted,moved,dug:moved-supplied,delivered,use,power})
 }
 const daily=haul.soil/(days*months.length)
 const required={diggers:ceil(daily/haul.digger),carriers:ceil(daily/haul.carrier),
  trips:ceil(daily/haul.payload),trains:ceil(daily/(haul.payload*haul.trips))}
 return {costs,haul,initial,months,budget,daily,required,complete:!remaining.length&&!active.length&&delivered>=haul.soil}
}
