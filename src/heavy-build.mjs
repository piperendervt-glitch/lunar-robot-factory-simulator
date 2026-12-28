// A hull kit can come from the deck mills or from an outdoor workshop.
// Both use the town crew and the actual paths, batteries and tray size.
import {vehicle,vehicleMass,roadPoint} from './rover.mjs'
import {SOIL} from './physics.mjs'
import {ground} from './terrain.mjs'
import {dock,armTime,CHARGER,EFF} from './realism.mjs'
import {crewFree,collectorFree} from './line-build.mjs'
import {lead} from './site-lead.mjs'
import {freight,incomingFittings,footprint,bigPads} from './supply.mjs'
import {townCargo} from './town-cargo.mjs'
import {metalMass,metalName} from './metallurgy.mjs'
import {startTown,townStand} from './town.mjs'
import {townOccupied} from './town-space.mjs'
import {standing} from './yards.mjs'
import {parkFootprint} from './park-space.mjs'
import {surveyed} from './lola.mjs'
import {shopKit,shopCommand,shopInlet,shopOutlet,SHOP,initializeShop,shopReceive} from './heavy-shop.mjs'
import {distance,initializeChassis} from './heavy.mjs'
import {heavyContact} from './heavy-space.mjs'
import {plot,fixed,cabled,lampAt,LAMPS} from './heavy-spec.mjs'
import {DEPOT,initializeDepot} from './depot.mjs'
import {NUCLEAR,nuclearSpec,nuclearParts,headingTo,initializeNuclear} from './nuclear.mjs'
import {fusionKinds,PLANT,LAB,MILL,assumed,initializeFusion} from './fusion.mjs'
import {initializeCrane} from './crane-work.mjs'
import {initializeCarrier} from './carrier-work.mjs'
import {initializePaver} from './paver-work.mjs'
import {palletContact} from './pallet-space.mjs'
import {HEAD,HOME,initializeShelter} from './shelter.mjs'
import {settleHome} from './home.mjs'
import {towers,wayOf,wayPlan,wayBlocked,wayPost,settleTower,settleWay} from './tower.mjs'

const common={heavyControl:1,heavySeals:1}
const bills={
 shop:{base:{beam:300,plate:6000},earth:{earthLiner:2,earthRectifier:1,earthRoll:2,earthWelder:1,earthPumps:1,...common}},
 excavator:{base:{beam:280,plate:4000,rod:1600},earth:{hubDrive:4,pack:84,drumDrive:2,heavyActuator:4,drumBits:1,...common}},
 crane:{base:{beam:560,plate:2800,rod:2000},earth:{hubDrive:8,pack:40,heavyWinch:2,slewRing:1,heavyActuator:2,...common}},
 carrier:{base:{beam:140,plate:700,rod:500},earth:{legDrive:6,pack:40,legActuator:18,...common}},
 depot:{base:{beam:120,plate:3200,rod:400},earth:{cryoStack:3,cryoCold:2,cryoTank:4,cryoLine:3,...common}},
 // A levelled frame on tiles. Everything that holds fuel, heat or voltage
 // comes from Earth, in the masses of NASA's study.
 nuclear:{base:{beam:40,plate:560,rod:40},earth:nuclearParts},
 fusionLab:{base:{beam:40,plate:560,rod:40},earth:{fusionCoil:2,fusionVessel:1,fusionRadio:3,fusionBank:1,cryoCold:1,nukeControl:1,...common}},
 heliumMill:{base:{beam:180,plate:2400,rod:300},earth:{millOven:3,feeder:6,cryoCold:2,nukePanel:2,...common}},
 // 25 kg/kW for the engines would alone be 35 t. The study gives no mass:
 // this one is an assumption between 20 and 45 t.
 fusionPlant:{base:{beam:600,plate:6100,rod:400},earth:{fusionCoil:8,fusionVessel:4,fusionRadio:9,fusionBank:4,cryoCold:2,nukeConvert:170,nukePanel:143,nukeControl:8,nukeCable:6,nukeBox:2,feeder:2,heliumBottle:2}},
 tower:{base:{beam:520,plate:19000,rod:1800},earth:{portRadar:1,cabGlass:8,homeAir:2,homeCool:2,earthDock:3,heavyWinch:1,heavyActuator:4,heavyControl:2,heavySeals:4}},
 // Iron for each metre; hatches, air and pumps once.
 passage:{base:{beam:6,plate:400,rod:20},once:{homeAir:1,homeCool:1,earthDock:2,heavyControl:1,heavySeals:1}},
 lights:{base:{beam:12,plate:60,rod:60},earth:{padLamp:12,heavyControl:1}},
 home:{base:{beam:430,plate:13000,rod:1000},earth:{homeAir:4,homeFit:6,homePort:2,homeCool:4,earthLock:1,earthDock:3,earthWindow:8,heavyControl:2,heavySeals:4}},
 // For one home. Door frames and lining of the way in, and the conveyor
 // that brings soil from the heap along the wall to each crane.
 shelter:{base:{beam:60,plate:600},earth:{feeder:3,padLamp:2,heavyControl:1}},
 cruiser:{base:{beam:200,plate:3000,rod:1000},earth:{hubDrive:6,pack:100,heavyActuator:4,homeAir:2,homeFit:2,earthWindow:8,...common}},
 paver:{base:{beam:420,plate:4800,rod:1600},earth:{magnetron:7,hubDrive:6,pack:20,heavyActuator:4,cableReel:2,...common}}
}
const section=k=>k.startsWith('unit_')?k.slice(5):''
const labels={beam:['Box girder','箱桁'],plate:['Sheet','板'],wheel:['Wheel segments','車輪の部材'],
 drum:['Drum segments','ドラムの部材'],box:['Box sections','箱の部材']}
export function heavyName(key,ja){
 const k=section(key)
 if(k)return labels[k][ja?1:0]+' · 20 kg'
 if(townCargo[key])return townCargo[key][ja?4:3]
 if(key==='pack')return ja?'走行用電池 1.2 kWh':'Traction pack · 1.2 kWh'
 return metalName(key,ja)
}
const shopAt=(w,id)=>w.heavy?.find(t=>t.kind==='shop'&&t.ready&&t.id===id)
function row(w,key,need,source){
 const local=section(key)
 const stock=(local?source?.stock[local]:metalMass[key]?w.metal.stock[key]:w.equipment[key])||0
 const transit=freight[key]?(w.order?.items[key]||0)+incomingFittings(w,key):0
 return {need,stock,transit,short:Math.max(0,need-stock-transit)}
}
export function heavyImports(w,plan){
 // Once the town hoist accepts a batch every imported crate is reserved.
 // Count that reservation as on its way until its own handover.
 const need={},reserved={}
 for(const t of w.heavy||[]){
  if(t.ready)continue
  for(const [k,n] of Object.entries(t.parts))if(freight[k]){
   const units=n-(t.installed[k]||0)
   if(!(units>0))continue
   need[k]=(need[k]||0)+units
   if(t.phase==='assemble')reserved[k]=(reserved[k]||0)+units
  }
 }
 const ordered=!!Object.keys(need).length,rows={}
 for(const [k,n] of Object.entries(ordered?need:plan||{}))if(freight[k]){
  const r=rows[k]=row(w,k,n)
  r.transit+=reserved[k]||0
  r.short=Math.max(0,r.need-r.stock-r.transit)
 }
 return Object.keys(rows).length?{ordered,rows}:null
}
const post=t=>t.points?wayPost(null,t):t.kind==='shop'?shopOutlet(t):{x:t.x,y:t.y+(t.kind==='home'?4.5:plot(t.kind)[1])}
// The lamps and the propellant line are put up where they belong, not at
// the edge of one site. Each load has its own bay.
const rim=t=>{
 const d=Math.max(1,distance(t,t.pad)),k=(t.pad.r+1)/d
 return {x:t.pad.x+(t.x-t.pad.x)*k,y:t.pad.y+(t.y-t.pad.y)*k}
}
export function lineOf(t){
 if(cabled(t)){
  const [u,v]=t.box,c=Math.cos(t.a),s=Math.sin(t.a)
  if(t.kind==='fusionPlant')return [{x:t.x+16,y:t.y+7*(v<0?-1:1)},{x:t.x+u,y:t.y+v}]
  return [{x:t.x+6*c,y:t.y+6*s},{x:t.x+u*c-v*s,y:t.y+u*s+v*c}]
 }
 const end=rim(t),d=Math.max(1,distance(t,end)),k=Math.min(1,14/d)
 return [{x:t.x+(end.x-t.x)*k,y:t.y+(end.y-t.y)*k},end]
}
// The nearest place to p with room for a rover beside it.
function clearOf(w,p,steps){
 for(const [dx,dy] of steps){
  const q={x:p.x+dx,y:p.y+dy}
  if(townStand(w,q))return {...q,access:null}
 }
 return p
}
const around=[1,0,2,3].map(i=>i*Math.PI/2)
function bay(w,t,load,i,n,last){
 if(t.kind==='lights'){
  const [u,v]=lampAt(t,Math.floor(i*LAMPS/n))
  return {x:t.x+u,y:t.y+v+.45}
 }
 if(cabled(t)&&(load.parts?.nukeBox||load.parts?.nukeCable)&&!last){
  // The four strings are paid out along the way, the box goes to its end.
  // By then the box is in the way itself: work from its edge.
  const [a,b]=lineOf(t),d=distance(a,b)||1,u=(b.x-a.x)/d,v=(b.y-a.y)/d
  const site={...w,heavy:w.heavy.map(q=>q===t?{...t,installedKg:1}:q)}
  if(load.parts.nukeBox)return clearOf(site,b,around.map(q=>[1.8*Math.cos(q),1.8*Math.sin(q)]))
  const f=.2+.6*(i%4)/3
  return clearOf(site,{x:a.x+u*d*f,y:a.y+v*d*f},[0,4,-4,8,-8,14,-14,20,-20].map(k=>[u*k,v*k]))
 }
 if(t.kind==='depot'&&load.parts?.cryoLine&&!last){
  const [a,b]=lineOf(t),f=(i+.5)/n
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
 }
 return post(t)
}
// What a site needs to know about the pad it serves.
export const homes=w=>(w.heavy||[]).filter(t=>t.kind==='home')
// The unbroken row of homes that contains this one, west to east.
export function rowOf(w,x,y){
 const list=homes(w).filter(t=>t.y===y),at=u=>list.find(t=>t.x===u)
 let a=x
 while(at(a-HOME.pitch))a-=HOME.pitch
 const row=[]
 for(;at(a)&&row.length<4;a+=HOME.pitch)row.push(at(a))
 return row
}
// Heading in degrees from east, the side the shield covers. Without one it
// looks at the base. The box takes the first free ground from the base out.
export function plantAt(w,p){
 const fusion=p.kind==='fusionPlant',{kw,cycle}=nuclearSpec(p),a=fusion?0:Number.isFinite(p.angle)?p.angle*Math.PI/180:p.a??headingTo(p)
 const d=Math.max(1,distance(p,dock)),u=(p.x-dock.x)/d,v=(p.y-dock.y)/d,c=Math.cos(a),s=Math.sin(a)
 let box=p.box||null
 for(let r=8;!box&&r<Math.min(60,d-10);r+=2)for(const k of [0,4,-4,8,-8]){
  const x=dock.x+u*r-v*k,y=dock.y+v*r+u*k
  if(surveyed(x,y)&&!townOccupied(w,{x,y},2.6)&&!parkFootprint(w,x,y,2.6)&&!heavyContact(w,x,y,2.6)&&!palletContact(w,x,y,2.6)&&
   !standing(w).some(q=>distance(q,{x,y})<3.4)&&![...w.landers,w.order,...bigPads(w).map(e=>({x:e.x,y:e.y,r:e.width/2}))].some(l=>l&&distance(l,{x,y})<(l.r??footprint(l.tier))+3)&&
   !(Math.abs(x+4.5)<9&&Math.abs(y)<6)&&!w.rovers.some(q=>distance(q,{x,y})<3)&&townStand(w,{x,y,access:2})){
   const X=x-p.x,Y=y-p.y;box=[X*c+Y*s,Y*c-X*s];break
  }
 }
 return {...p,...(fusion?{}:{kw,cycle}),a,box}
}
export function serving(w,p){
 if(p.kind==='home'||p.kind==='tower')return {...p,x:Math.round(p.x),y:Math.round(p.y)}
 if(cabled(p))return plantAt(w,p)
 if(p.kind==='passage'){
  // From the nearest finished tower without one to the nearest free door.
  const near=towers(w).filter(t=>t.ready).sort((a,b)=>!!wayOf(w,a)-!!wayOf(w,b)||distance(a,p)-distance(b,p))[0]
  const q=near?wayPlan(w,near):{err:'tower'}
  return {...p,...(near&&q.err?{x:near.x,y:near.y}:{}),...q,why:q.err}
 }
 if(p.kind==='shelter'){
  // Drawn round the nearest row of homes, whatever point was pressed.
  const near=homes(w).filter(t=>distance(t,p)<30).sort((a,b)=>distance(a,p)-distance(b,p))[0]
  if(!near)return {...p,homes:null}
  const row=rowOf(w,near.x,near.y)
  return {...p,x:(row[0].x+row.at(-1).x)/2,y:near.y,units:row.length,homes:row.map(t=>t.id)}
 }
 if(p.kind!=='lights'&&p.kind!=='depot')return p
 let best=null,near=p.kind==='lights'?0:DEPOT.line+1
 for(const e of bigPads(w)){
  const d=Math.hypot(e.x-p.x,e.y-p.y)-e.width/2
  if(d<near||p.kind==='lights'&&d<=0){best=e;near=d}
 }
 if(!best)return {...p,pad:null}
 const pad={x:best.x,y:best.y,r:best.width/2,id:best.id}
 return p.kind==='lights'?{...p,x:pad.x,y:pad.y,ring:pad.r+1.5,pad}:{...p,pad}
}
const stand=p=>({x:p.x,y:p.y+2})
function location(w,t){
 const {x,y}=t,shop=t.kind==='shop',[dx,dy]=plot(t.kind,t.units)
 if('pad' in t&&!t.pad)return 'pad'
 if(t.kind==='fusionPlant'&&!t.phase&&!assumed(w))return 'assume'
 if((t.kind==='fusionLab'||t.kind==='heliumMill')&&distance(post(t),dock)>LAB.range)return 'range'
 if(cabled(t)){
  if(distance(t,dock)*NUCLEAR.slack>NUCLEAR.cable)return 'cable'
  if(!t.box)return 'box'
 }
 if(t.kind==='passage')return t.why||wayBlocked(w,t,t)
 if(t.kind==='shelter'){
  // Whatever belongs to the homes underneath is meant to be there.
  if(!t.homes)return 'homes'
  const inside=t.homes.map(id=>w.heavy.find(a=>a.id===id))
  if(!inside.every(a=>a?.ready))return 'homes'
  w={...w,heavy:w.heavy.filter(a=>!inside.includes(a)),habitats:w.habitats.filter(h=>!t.homes.includes(h.home))}
 }
 if(t.kind==='home'||t.kind==='shelter'||t.kind==='tower'||t.kind==='nuclear'||fusionKinds.includes(t.kind)){
  // NASA allows 5 degrees under the building.
  const z=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>ground(x+a*dx,y+b*Math.min(dy,8),w))
  if(Math.max(...z)-Math.min(...z)>2*Math.hypot(dx,Math.min(dy,8))*Math.tan(5*Math.PI/180))return 'slope'
 }
 if(t.kind==='lights'){
  if(w.heavy?.some(a=>a!==t&&a.kind==='lights'&&distance(a,t)<8))return 'site'
  for(let i=0;i<LAMPS;i++){
   const [u,v]=lampAt(t,i),a=x+u,b=y+v,p={x:a,y:b}
   if(!surveyed(a,b))return 'range'
   if(townOccupied(w,p,1)||parkFootprint(w,a,b,1)||heavyContact(w,a,b,1,t)||palletContact(w,a,b,1)||
    standing(w).some(c=>distance(c,p)<1.7)||[...w.landers,w.order].some(l=>l&&distance(l,p)<footprint(l.tier)+1)||
    w.rovers.some(r=>distance(r,p)<1.2))return 'site'
  }
  return ''
 }
 if(![x,y].every(Number.isFinite)||!surveyed(x+dx,y+dy)||!surveyed(x-dx,y-dy)||
  (shop||t.kind==='depot')&&distance(post(t),dock)>100)return 'range'
 const near=(p,r)=>p&&Math.abs(p.x-x)<dx+r&&Math.abs(p.y-y)<dy+r
 if(Math.abs(x+4.5)<dx+6&&Math.abs(y)<dy+2.5||
  [...w.landers,w.order].some(l=>l&&near(l,footprint(l.tier)))||
  standing(w).some(c=>near(c,.7))||w.rovers.some(r=>near(r,.7))||
  near(w.fission,1.5)||w.winter?.towers.some(r=>near(r,2))||
  w.park?.units.some(r=>near(r,5.1))||w.port?.ready&&near(w.port,3.1)||
  w.heavy?.some(a=>a!==t&&!a.ready&&!a.boxes&&Math.abs(x-a.x)<dx+plot(a.kind,a.units)[0]&&
   Math.abs(y-a.y)<dy+plot(a.kind,a.units)[1]))return 'site'
 for(let u=-dx+1;u<dx;u+=2)for(let v=-dy+1;v<dy;v+=2){
  const a=x+u,b=y+v
  if(townOccupied(w,{x:a,y:b},1.42)||parkFootprint(w,a,b,1.42)||heavyContact(w,a,b,1.42,t)||palletContact(w,a,b,1.42))return 'site'
 }
 return ''
}
function crew(w){
 const who=Array.from({length:w.equipment.builder},(_,i)=>i).find(i=>crewFree(w,i))
 const builderKg=w.metal.builders[who]?.mass||60
 return {who,builderKg,room:vehicle(lead(w)).cap-builderKg}
}
function crates(parts,room){
 const loads=[]
 // Never split a member. Only unpack the subassemblies on the manifest.
 for(const [key,count] of Object.entries(parts)){
  const parcel=freight[key],n=parcel?.crates||1,shop=!!section(key)
  const kg=shop?SHOP.unit:parcel?parcel.mass/n:metalMass[key]
  const volume=parcel?parcel.volume/n:kg/SOIL.rho
  let left=count*n
  while(left>0){
   let load=loads.at(-1)
   if(!load||shop!==load.shop||kg+load.kg>room||volume+load.volume>.25+1e-9){
    load={kg:0,volume:0,earth:0,shop,parts:{}};loads.push(load)
   }
   const number=Math.max(1,Math.min(left,Math.floor((room-load.kg)/kg),Math.floor((.25-load.volume+1e-9)/volume)))
   load.kg+=number*kg;load.volume+=number*volume
   if(parcel)load.earth+=number*kg
   load.parts[key]=(load.parts[key]||0)+number/n
   left-=number
  }
 }
 return loads
}
const fastening=kg=>4*Math.ceil(kg/SHOP.unit)
export function heavyQuote(w,p){
 if(!p||!Object.hasOwn(bills,p.kind))return {err:'invalid'}
 if([p.x,p.y].every(Number.isFinite))p=serving(w,p)
 const {kind,source=0}=p,shop=shopAt(w,source),{base,earth={},once={}}=bills[kind],times=p.units||p.metres||1
 const goods=typeof earth==='function'?earth(p):earth
 const part=source?Object.fromEntries(Object.entries(shopKit(kind)).map(([k,n])=>['unit_'+k,n])):base
 const parts=Object.fromEntries(Object.entries({...part,...goods}).map(([k,n])=>[k,n*times]).concat(Object.entries(once))),rows={},missing=[]
 let imported=0,cr=0,kg=0
 for(const [k,n] of Object.entries(parts)){
  rows[k]=row(w,k,n,shop)
  if(rows[k].stock<n)missing.push(k)
  if(freight[k]){
   imported+=n*freight[k].mass
   cr+=n*w.economy.prices[k]
  }else kg+=n*(metalMass[k]||SHOP.unit)
 }
 const err=w.tip?'down':source&&!shop?'missing':location(w,p)
 const {room,builderKg}=crew(w),loads=crates(parts,room)
 const r=lead(w),model=vehicle(r),mass=(r?vehicleMass(r):model.mass)+builderKg
 const site=stand(post(p)),pick=shop?stand(shopOutlet(shop)):dock
 let travel=0,kwh=0,handling=0
 const motion=new Map()
 function leg(a,b,load){
  if(!motion.has(load))motion.set(load,roadPoint(model,mass+load,0,w.realism.drive))
  const {speed,watts}=motion.get(load),seconds=distance(a,b)/speed
  travel+=seconds;kwh+=seconds*watts/3.6e6
 }
 for(const load of loads){
  if(load.shop)leg(dock,pick,0)
  leg(load.shop?pick:dock,site,load.kg);leg(site,dock,0)
  handling+=(12+fastening(load.kg)+(load.shop?4:0))*armTime(w)
 }
 kwh=(kwh+.46*handling/3600)/EFF
 const eta=travel+handling+kwh*3600/CHARGER
 return {err,at:p,parts,rows,missing,kg:kg+imported,imported,cr,trips:loads.length,eta,kwh}
}
export function heavyBuildCommand(w,p,send){
 if(!p||typeof p!=='object')return 'invalid'
 if(p.work==='build'){
  const q=heavyQuote(w,p)
  if(q.err)return q.err
  const {kind,x,y,pad,ring,units,homes,points,tower,to,boxes,width,depth,reach,floor,metres,a=0,kw,cycle,box}=q.at,{source=0}=p
  ;(w.heavy??=[]).push({id:w.uid++,kind,x,y,a,...(kind==='nuclear'?{kw,cycle,box}:box?{box}:{}),...(pad?{pad}:{}),...(ring?{ring}:{}),...(units?{units,homes}:{}),...(points?{points,tower,to,boxes,width,depth,reach,floor,metres}:{}),source,parts:q.parts,kg:q.kg,installed:{},
   installedKg:0,ready:false,phase:'queued',ordered:w.t,progress:0,wait:''})
 }else if(p.work==='head'){
  const t=w.heavy?.find(t=>t.kind==='crane'&&t.ready&&t.id===p.id)
  if(!t||t.head)return 'missing'
  if(t.refit||t.v||t.hang)return 'busy'
  if(Object.entries(HEAD.parts).some(([k,n])=>w.equipment[k]<n))return 'stock'
  t.refit=true
 }else if(p.work==='refit'&&w.heavy?.some(t=>t.id===p.id&&t.kind==='fusionPlant')){
  // One bottle, from the store or straight from a mill that has filled it.
  const t=w.heavy.find(t=>t.id===p.id),mill=p.mill&&w.heavy.find(a=>a.id===p.mill&&a.kind==='heliumMill'&&a.ready)
  if(!t.ready||p.mill&&!mill)return 'missing'
  if(t.refit)return 'busy'
  if(mill?mill.helium<MILL.bottle-1e-6:!w.equipment.heliumBottle)return 'stock'
  t.refit=true;t.mill=mill?mill.id:0
 }else{
  const t=shopAt(w,p.id)
  if(!t)return 'missing'
  if(p.work==='feed'){
   if(!Number.isFinite(p.kg)||p.kg<=0||p.kg>SHOP.life)return 'range'
   if(p.material!=null&&!['feed','tailings'].includes(p.material))return 'invalid'
   if(p.kg>(p.material==='feed'?w.feed-w.packedFeed:w.tailings))return 'feed'
   if(t.feedOrder)return 'busy'
   t.feedOrder=p.kg;t.material=p.material||'tailings'
  }else if(p.work==='refit'){
   if(t.job||t.refit)return 'busy'
   if(w.equipment.earthLiner<2)return 'stock'
   t.refit=true
  }else{
   const err=shopCommand(t,p)
   if(err)return err
  }
 }
 w.span=null
 if(!w.lineWork)dispatchHeavy(w,send)
 return ''
}
function assign(w,t,send){
 const work=t.ready?t.refit?'refit':'feed':'build'
 const source=work==='build'?shopAt(w,t.source):null
 if(work==='build'&&t.source&&!source)return 'missing'
 const bin=work==='build'?t.parts:work==='refit'?t.kind==='fusionPlant'?{heliumBottle:1}:t.kind==='crane'?HEAD.parts:{earthLiner:2}:{[t.material]:t.feedOrder}
 const mill=work==='refit'&&t.mill?w.heavy.find(a=>a.id===t.mill&&a.ready):null
 if(work==='refit'&&t.mill&&!(mill?.helium>=MILL.bottle-1e-6))return 'stock'
 if(!mill)for(const [k,n] of Object.entries(bin))if((k==='tailings'?w.tailings:k==='feed'?w.feed-w.packedFeed:row(w,k,n,source).stock)<n)return 'stock'
 if(!collectorFree(w))return 'rover'
 const {room,who,builderKg}=crew(w)
 if(!w.equipment.rails||who==null||room<1)return 'builder'
 const parts=Object.fromEntries(Object.entries(bin).filter(([k])=>!section(k)&&!mill))
 const feed=work==='feed',point=feed?shopInlet(t):post(t)
 const count=feed?Math.ceil(t.feedOrder/room):0
 const loads=feed?Array.from({length:count},(_,i)=>{
  const kg=Math.min(room,t.feedOrder-i*room)
  return {kg,volume:kg/SOIL.rho,earth:0}
 }):crates(bin,room)
 if(mill)for(const l of loads)l.shop=true
 if(loads.some(l=>l.kg>room||l.volume>.25+1e-9))return 'builder'
 const bays=loads.map((l,i)=>({access:feed?1:2,...feed?point:bay(w,t,l,i,loads.length,i===loads.length-1),heavy:true,kg:l.kg,loads:[l],parts:l.parts,
  ...(l.shop?{source:stand(source?shopOutlet(source):post(mill))}:{}),seconds:feed?1:fastening(l.kg)}))
 if(work==='build'&&location(w,t))return 'site'
 if(!townStand(w,bays[0]))return 'route'
 const q={bays,who,builderKg,kg:loads.reduce((s,l)=>s+l.kg,0),parts,trips:bays.length,joules:0}
 const fe=t.material==='feed'?14:w.tailingsFe
 const err=startTown(w,{kind:'heavy',work,id:t.id,x:t.x,y:t.y,fe},send,q)
 if(err)return err
 if(work==='build'){t.phase='assemble';t.started=w.t}
 return ''
}
export function dispatchHeavy(w,send){
 if(w.tip||w.lineWork)return
 for(const t of w.heavy)if(t.phase==='queued'||t.ready&&(t.feedOrder||t.refit)){
  t.wait=assign(w,t,send)
  if(w.lineWork)break
 }
}
// The hoist only assigns this load. The shop bins stay full until the
// collector has actually stopped below the travelling crane.
export function takeSections(w,j,b){
 const t=w.heavy.find(a=>a.id===j.plan.id)
 if(t.ready&&t.mill){
  const mill=w.heavy.find(a=>a.id===t.mill&&a.ready)
  if(!mill||mill.helium<MILL.bottle-1e-6)return false
  mill.helium=Math.max(0,mill.helium-MILL.bottle)
  return true
 }
 const from=shopAt(w,t.source)
 if(!from||from.broken||Object.entries(b.parts).some(([k,n])=>from.stock[section(k)]<n))return false
 for(const [k,n] of Object.entries(b.parts))from.stock[section(k)]-=n
 return true
}
export function acceptHeavy(w,j,b){
 const t=w.heavy.find(a=>a.id===j.plan.id)
 const last=j.bays.length===1
 if(j.plan.work==='feed'){
  shopReceive(t,b.kg,j.plan.fe)
  t.feedOrder=last?0:t.feedOrder-b.kg
 }else if(j.plan.work==='refit'){
  t.spares=(t.spares||0)+b.kg
  if(last&&t.kind==='fusionPlant'){t.helium+=MILL.bottle;if(!t.mill)t.deuterium+=MILL.deuterium;t.spares=0;t.refit=false;t.mill=0}
  else if(last&&t.kind==='crane'){t.head=t.spares;t.spares=0;t.refit=false;w.rev++}
  else if(last){t.spent+=t.spares;t.spares=0;t.anode=1;t.refit=false}
 }else{
  for(const [k,n] of Object.entries(b.parts))t.installed[k]=(t.installed[k]||0)+n
  t.installedKg+=b.kg;t.progress=t.installedKg/t.kg
  if(last){
   t.ready=true;t.phase='ready';t.commissioned=w.t
   if(t.kind==='shop')initializeShop(t)
   else if(t.kind==='depot')initializeDepot(t)
   else if(t.kind==='nuclear')initializeNuclear(t)
   else if(fusionKinds.includes(t.kind))initializeFusion(t)
   else if(t.kind==='home')settleHome(w,t)
   else if(t.kind==='shelter')initializeShelter(t)
   else if(t.kind==='tower')settleTower(w,t)
   else if(t.kind==='passage')settleWay(w,t)
   else if(fixed(t))t.lit=false
   else{
    initializeChassis(t)
    if(t.kind==='crane')initializeCrane(t)
    else if(t.kind==='carrier')initializeCarrier(w,t)
    else if(t.kind==='paver')initializePaver(t)
   }
  }
  w.rev++
 }
}
