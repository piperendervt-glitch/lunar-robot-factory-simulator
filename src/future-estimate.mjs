// An offline estimate of the excursion, independent of the playable world.
// Mass in tonnes, power in kW, energy in MWh, length in metres.
import {inventory} from './future-flight.mjs'
import {MOON,SOIL} from './physics.mjs'

const {PI,min,max,ceil,floor}=Math
const iron=5.4/.129/3.6,bake=1.5,month=.7305,days=365.25/12,duty=.5
const towerKW=14.7*.927*.8*.95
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
function shell({radius:r,wall:h,length},metal,imports,inner=.3){
 const span=length-2*r
 const body=a=>(2*a*h+PI*a*a/2)*span+PI*a*a*h+2*PI*a**3/3
 const skin=a=>(2*h+PI*a)*span+2*PI*a*(h+a)
 const volume=body(r)-body(r-3)
 const envelope=inner*skin(r-3)+.15*skin(r)
 const fired=envelope+(volume-envelope)*.2/1.5
 return unit(metal,imports,2.2*fired,1.5*(volume-fired))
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
 add('home',p.homes.length,shell(p.homes[0],73.2,20.32))
 add('farm',p.greenhouses.length,shell(farm,vessel,12))
 add('hall',1,shell(p.hall,60,10,.6))
 add('pad',p.pads.length,unit(5,3,2.2*(core*.0762+outer*.0254),1.5*berm,0,
  5*iron+(core*21.73+outer*18.45)/500))
 add('road',1,unit(0,0,road*.0254*2.2,0,0,road*18.45/500))
 add('tower',p.towers.length,unit(2.2,.02,0,9,0,2.2*iron*.7+2.1))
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
 const base=sum(items),length=p.links.reduce((n,l)=>n+l.length,0)
 const hubs=p.hubs.length,feet=p.supports.length
 const shellSteel=PI*((1.5+.008)**2-1.5**2)*7.87
 const {rail}=p,track=railLength(rail),stock=(inventory.water.kg+inventory.fuel.kg)/1000
 const extra={
  apron:unit(2.5,1.5,0,0,2),
  tubes:unit(length*shellSteel+hubs*5+feet*.25,hubs*.7+length*.005,feet*1.5+hubs*3,0,16),
  line:unit(track*.06+rail.engine-6+rail.cars*3.5,6+rail.cars*.5,
   rail.piers.length*3+12,0,5),
  tanks:unit(36,12+stock,45,0,30),
  comms:unit(8,2,36,0,4),
  lights:unit(.85*p.lamps.length,.18*p.lamps.length,2*p.lamps.length,0,
   p.lamps.reduce((s,l)=>s+l.watts/1000,0)),
  work:unit(5,3,0,0,18)
 }
 if(p.terraces?.length)Object.assign(extra,terraceCosts(p))
 for(const [id,cost] of Object.entries(extra))add(id,1,cost)
 const total=sum(items)
 // Operating point during a landing, with a single lit pad.
 const operation=20+60*p.homes.length+171.5*p.greenhouses.length+total.kW
 const lights=1502.9+294+4.631+2.9+384+9.12+2.877
 const average=p.towers.length*towerKW,demand=operation+lights
 const power={operation,lights,average,demand,margin:average-demand}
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
export function estimate(p,earth){
 const costs=bill(p),haul=capacity(p,earth,costs.total)
 const initial={tower:4,shop:1,head:1,digger:1,carrier:1}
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
 if(available('garage'))order.push('garage','plant','canopy')
 // The assembly line for rolling stock can continue while the print
 // heads are occupied. It does not consume a five-month construction bay.
 const equipment=['crane','paver','wiring','car','rover']
 let erecting=0,imports=0,metal=0,smelted=0,delivered=0,generated=0,supply=0,load=0,solar=0
 for(let t=1;t<=360&&(remaining.length||active.length||delivered<haul.soil);t++){
  const {tower,shop,head,digger,carrier,home=0,farm=0}=built
  const people=8*home
  const freight=(t<=36?38:t<=72?80:120)/12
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
   active.push({...item,start:t,rate})
  }
  const reserve=available('shop')?9:0
  let cap=head*120*duty*month/bake
  for(const a of active){
   const fired=min(a.baked,cap,a.rate?free/a.rate:0)
   cap-=fired;free-=fired*a.rate;a.baked-=fired
   const metalUsed=min(a.metal,max(0,metal-reserve))
   metal-=metalUsed;a.metal-=metalUsed
   const received=min(a.imports,max(0,imports-3))
   imports-=received;a.imports-=received
  }
  for(const a of active.slice())if(a.metal+a.imports+a.baked<1e-7&&t-a.start>=5){
   active.splice(active.indexOf(a),1);load+=a.kW
   built[a.id]=(built[a.id]||0)+1
  }
  months.push({t,...built,generated,supply,imports,free,metal,smelted,moved,delivered,use,power})
 }
 const daily=haul.soil/(days*months.length)
 const required={diggers:ceil(daily/haul.digger),carriers:ceil(daily/haul.carrier),
  trips:ceil(daily/haul.payload),trains:ceil(daily/(haul.payload*haul.trips))}
 return {costs,haul,months,budget,daily,required,complete:!remaining.length&&!active.length&&delivered>=haul.soil}
}
