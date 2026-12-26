// An independent survey and bill of quantities. All coordinates are metres
// east, north and up in the station's LOLA frame. No simulation or save object.
import {ground} from './terrain.mjs'
import {earthHeight} from './earthworks.mjs'
import {natural,distanceFromTrail} from './future-relief.mjs'
import {trail} from './future-trail.mjs'
import {clamp,SUPPLY} from './physics.mjs'
import {PARK,seatPark} from './park.mjs'
import {nextArc,arcPoint} from './driver-profile.mjs'
import {carSpec} from './future-car.mjs'
import {craneSpec,carrierSpec,paverSpec,headSpec,roverSpec} from './future-machine-spec.mjs'

const {PI,abs,hypot,sin,cos,max,min,sqrt}=Math,half=PI/2
const count=(n,make)=>Array.from({length:n},(_,i)=>make(i))
const point=(x,y,z=ground(x,y),yaw=0)=>({x,y,z,yaw})
const airlock={...point(815,-1930,-192.75),length:20,diameter:8}
const stop=point(640,-2210,-201.7,-half)
const yard=-185,terrace=-172,farm=-154,ridge=-142
const factory={...point(stop.x+12,stop.y-144,stop.z),length:180,width:66,height:25,aisle:20}
const shop=(x,y,z)=>({...point(x,y,z),length:18,width:12,height:8})
const shops=count(12,i=>shop(factory.x+(i<6?-20:20),factory.y+(i%6-2.5)*28,factory.z))
const stages=[[982,-2185,-231,22,16],[897,-2200,-218,20,16],[814,-2212,-210,28,22],[730,-2220,-203,56,40]]
 .map(([x,y,z,width,length],i)=>({...point(x,y,z),width,length,stage:i+1,
   shops:i===2?[shop(x,y,z)]:i===3?count(4,j=>shop(x+(j%2?18:-18),y+(j<2?13:-13),z)):[]}))

function shell(x,y,z,radius,wall,length){
 const area=(length-2*radius)*(2*wall+PI*radius)+2*PI*radius*(wall+radius)
 const tile=1.5
 return {...point(x,y,z),radius,wall,length,width:2*radius,height:wall+radius,
  thickness:3,tile,tileDepth:.15,tiles:Math.round(area/(tile**2*Math.sqrt(3)/2)),
  opening:radius===23?{width:18,height:13}:{width:4.4,height:4.6}}
}
const hall=shell(stop.x,stop.y+197+53,yard,23,8,106)
const homes=count(12,i=>shell(i<5?693+17*i:573-18*(i-5),-1907,terrace,8,5,46))
const greenhouses=count(8,i=>({...shell((i<4?447:704)+23*(i%4),-1820,farm,8,5,56),
 diameter:8,tubeLength:40}))
const build=homes.at(-1)
build.building=true
build.opening=null
const towers=count(600,i=>({...point(800-60*(i%100),-1750+400*Math.floor(i/100)),...PARK,
 id:i+1,row:Math.floor(i/100),panels:40,soil:9000,ready:true}))
const pads=count(4,i=>({...point(-510+500*i,575),diameter:120,core:12,
 berm:2.5,bermRadius:75,crown:1.5,grade:.7,gate:11,lamps:12}))
// Three equal consignments per year after the ramp to 120 tonnes.
// Everything except the fixed 60 kg service equipment scales with TLI.
const cargo=120000/3,ratio=(cargo+60)/(SUPPLY.small.cargo+60),scale=Math.cbrt(ratio)
const lander={...point(pads[2].x,pads[2].y,pads[2].z,PI),pad:2,cargo,scale,
 booster:SUPPLY.small.booster*ratio,height:(2.68+.0975)*scale}
// 32 independent, tangent-matched arcs using the gameplay guideway solver.
// The elevated bed clears both service roads and the natural high points.
function guideway(){
 const d={...point(390,-1900,undefined,half),length:3200,width:2,az:0,rc:6000,levelAt:3200,track:[],sections:[]}
 const datum=d.z
 d.z+=9
 let prev={d:0,z:0,beta:.24*180/PI}
 for(let s=0;s<d.length;s+=100){
  const arc=nextArc(undefined,d,prev,datum,s)
  d.sections.push({arc})
  for(let i=s?4:0;i<=100;i+=4){
   const q=arcPoint(arc,i)
   d.track.push({...point(d.x,d.y+q.d,d.z+q.h,half),s:s+i,pitch:q.beta*PI/180})
  }
  prev=arcPoint(arc,100)
 }
 return d
}
const driver=guideway()
const rovers=[5,6,7,0,1,2].map(i=>({...point(homes[i].x,homes[i].y-30,terrace,-half),...roverSpec}))
const cranes=[[build.x-16,build.y-16],[build.x-16,build.y+12],
 [505,-2010],[531,-2010],[560,-2010],[704,-2010],[727,-2010],[750,-2010]]
 .map(([x,y],i)=>({...point(x,y,i<2?terrace:yard),...craneSpec}))
const carriers=count(8,i=>({...point((i<4?500:693)+22*(i%4),-1975,yard),...carrierSpec}))
const heads=count(40,i=>({...point(517+4*(i%10),-2030+4*Math.floor(i/10),yard),...headSpec}))
Object.assign(heads[0],point(build.x-1.5,build.y+10,build.z+13.12),{onArm:1})
Object.assign(cranes[0],{target:point(build.x-5.2,build.y-10,build.z+14.2),load:643,ballast:4500})
Object.assign(cranes[1],{target:heads[0],load:headSpec.mass,ballast:11000})
const pavers=count(4,i=>({...point(495+17*i,-1989,yard),...paverSpec}))

// Chainage is map distance. The heading varies continuously at bends.
function path(start){
 const line=[{...start,s:0}]
 function draw(length,turn=0,spacing=2){
  const a=line.at(-1),n=Math.ceil(length/spacing)
  for(let i=1;i<=n;i++){
   const u=i/n,b=turn*u/2,d=length*u*(b?sin(b)/b:1)
   line.push({x:a.x+d*cos(a.yaw+b),y:a.y+d*sin(a.yaw+b),yaw:a.yaw+2*b,s:a.s+length*u})
  }
  return api
 }
 const api={draw,line}
 return api
}
function level(line,profile,blend=0){
 // Replace each change of gradient by a parabolic vertical curve. This is
 // the exact moving average of the linear profile, independent of spacing.
 for(const p of line){
  p.z=profile[0][1]
  let prior=0
  for(let i=1;i<profile.length;i++){
   const [s,z]=profile[i-1],[end,top]=profile[i],slope=(top-z)/(end-s)
   const u=p.s-s,r=abs(u)<blend?(u+blend)**2/(4*blend):max(0,u)
   p.z+=r*(slope-prior)
   prior=slope
  }
 }
 return line
}
// Cached A* survey solution. tests/future72-route.mjs recomputes it.
export const trailStations=[
 [805,-1930],[815,-1930],[825,-1930],[835,-1930],[845,-1920],[845,-1910],[850,-1900],
 [850,-1890],[850,-1880],[855,-1870],[865,-1860],[875,-1850],[880,-1840],[880,-1830],
 [890,-1820],[900,-1820],[910,-1810],[915,-1800],[925,-1795],[935,-1790],[945,-1790],
 [955,-1795],[960,-1805],[965,-1815],[965,-1825],[960,-1835],[955,-1845],[955,-1855],
 [960,-1865],[970,-1870],[980,-1865],[990,-1860],[1000,-1855],[1010,-1855],[1020,-1860],
 [1025,-1870],[1025,-1880],[1020,-1890],[1010,-1900],[1000,-1910],[990,-1920],[980,-1930],
 [970,-1940],[970,-1950],[980,-1960],[985,-1970],[985,-1980],[990,-1990],[990,-2000],
 [985,-2010],[980,-2020],[975,-2030],[970,-2040],[965,-2050],[965,-2060],[955,-2070],
 [945,-2080],[940,-2090],[935,-2100],[930,-2110],[920,-2120],[910,-2125],[900,-2135],
 [890,-2140],[880,-2140],[870,-2140],[860,-2140],[850,-2140],[840,-2140],[830,-2140],
 [820,-2140],[810,-2140],[800,-2140],[790,-2140],[780,-2140],[770,-2140],[760,-2140],
 [750,-2140],[740,-2140],[730,-2140],[720,-2140],[710,-2140],[700,-2140],[690,-2140],
 [675,-2140],[662,-2142],[649,-2150],[642,-2162],[640,-2175],[640,-2190],[640,-2200],
 [640,-2210],[640,-2220]
]
// Replace the final stair-steps of the grid solution with one shallow
// descending tangent. This keeps the view toward the four workshops until
// the driver turns south, including the edge of the rounded hall cap.
const alignment=trailStations.map(([x,y])=>y<=-2125&&x<910&&x>790?[x,-2125-(910-x)/8]:[x,y])
const {line:route,dress}=trail(alignment,airlock,stop)
const length=route.at(-1).s
const climb=path(point(factory.x,factory.y+90,factory.z,half)).draw(234).line
level(climb,[[0,stop.z],[80,stop.z],[100,-200.73],[129,-197.83],[139,-197.5],[219,yard],[234,yard]],8)
const excavators=count(6,i=>({
 ...(i===0?point(factory.x,factory.y+86,factory.z,half):
    i<3?rideAt(i===1?59:122,climb):point(699+20*(i-3),-1989,yard,half)),
 moving:i<3,length:10,n:4,D:2.2,b:.8,mass:10002}))
const roads=[route,climb]
const road={width:9,swath:4,length:10000,threshold:airlock.length/2}
export function rideAt(s,line=route){
 let lo=0,hi=line.length-1
 while(lo+1<hi){
  const m=(lo+hi)>>1
  if(line[m].s>s)hi=m
  else lo=m
 }
 const a=line[lo],b=line[hi],u=clamp((s-a.s)/(b.s-a.s))
 const lerp=k=>a[k]+u*(b[k]-a[k])
 return {x:lerp('x'),y:lerp('y'),z:lerp('z'),yaw:lerp('yaw'),s:lerp('s')}
}

// Connect the northern airfield and solar rows. For the long access roads,
// form upper and lower grade envelopes of the actual surveyed samples, then
// split the difference between excavation and fill. End levels are fixed at
// the junctions. A straight rail may pass above a road; supports cannot.
function access(start,length,end,crossings=[]){
 const line=path(start).draw(length,0,5).line,n=line.length-1
 // All branches meet on a common flat 10 m square. Deduct that length
 // from the available rise, including the level street beside the hall.
 const a=[0]
 for(let i=1;i<=n;i++){
  const s=(line[i-1].s+line[i].s)/2
  const flat=i===1||end!==undefined&&i===n||crossings.some(u=>abs(u-s)<5)
  a[i]=a[i-1]+(flat?0:.162*length/n)
 }
 const lower=line.map(p=>ground(p.x,p.y)),upper=lower.slice()
 for(const sign of [-1,1]){
  for(let i=sign>0?1:n-1;i>=0&&i<=n;i+=sign){
   const dz=abs(a[i]-a[i-sign])
   lower[i]=min(lower[i],lower[i-sign]+dz)
   upper[i]=max(upper[i],upper[i-sign]-dz)
  }
 }
 for(let i=0;i<=n;i++){
  let z=clamp((lower[i]+upper[i])*.5,start.z-a[i],start.z+a[i])
  if(end!==undefined)z=clamp(z,end-(a[n]-a[i]),end+(a[n]-a[i]))
  line[i].z=z
 }
 roads.push(line)
 return line
}
const apron=path(point(pads[0].x,410,-103)).draw(1500,0,5).line
level(apron,[[0,-103],[5,-103],[495,-21],[505,-21],[710,-24],[995,-48],[1005,-48],
 [1095,-63.1],[1105,-63.1],[1495,-126],[1500,-126]])
roads.push(apron)
for(const p of pads){
 const start=rideAt(p.x-pads[0].x,apron)
 const link=path({...start,yaw:half}).draw(80,0,5).line
 roads.push(level(link,[[0,start.z],[5,start.z],[80,p.z]]))
}
const connector=path({...climb.at(-1),yaw:PI}).draw(62).line
roads.push(level(connector,[[0,yard],[62,yard]]))
const hill=path({...connector.at(-1),yaw:half}).draw(260).line
roads.push(level(hill,[[0,yard],[10,yard],[90,terrace],[133,terrace],[241,farm],[260,farm]],4))
const rows=[-1630,-1230,-430,-30,225]
const spine=access(point(590,-1770,farm,half),2180,rideAt(1100,apron).z,rows.map(y=>y+1770))
const span=(road.length-roads.slice(1).reduce((s,l)=>s+l.at(-1).s,0))/rows.length
for(const y of rows)access({...rideAt(y+1770,spine),yaw:PI},span)

// Retain the original relief outside the cut/fill toes. The angle of the
// exposed slopes is limited by the angle of repose of the granular soil.
const grade=.60
// Flatten the crown and blend back into the survey at the toe. Use
// the exact pad level inside the footprint. The blend has zero grade
// at the inner boundary and never exceeds the repose slope outside.
function bed(z,level,d,round=false){
 if(d<=0)return level
 if(!round)return clamp(z,level-grade*d,level+grade*d)
 const span=grade*(sqrt(d*d+36)-6),a=abs(z-level)
 if(a>span+3)return level+Math.sign(z-level)*span
 const blend=min(3,span,a)
 if(!blend||a<=span-blend)return z
 const mix=max(0,blend-abs(a-span))
 return level+Math.sign(z-level)*(min(a,span)-mix*mix/(4*blend))
}
function slab(z,x,y,o,w,l){
 const a=abs(x-o.x)-w,b=abs(y-o.y)-l
 if(a<=0&&b<=0)return o.z
 if(max(a,b)>abs(o.z-z)*2+16)return z
 const d=hypot(max(0,a),max(0,b))
 if(!o.stage&&o!==factory)return bed(z,o.z,d)
 const rough=(.63*sin(.138*x+.21*y)+.39*cos(.27*x-.11*y)+.18*sin(.53*x+.29*y))
 const drift=clamp(d/8)*(1.5+.35*rough)
 const lean=o.stage?.062*(max(0,b)*Math.sign(y-o.y)-max(0,a)*Math.sign(x-o.x)):0
 return bed(z,o.z+lean,d-drift,true)
}
const benches=[
 [640,-1972,yard,23,65],[531,-2000,yard,46,34],[726,-1992,yard,42,26],
 [511,-1913,terrace,71,31],[727,-1913,terrace,42,31],
 [481,-1820,farm,46,30],[739,-1820,farm,46,30],
 [470,-1750,ridge,34,5],[710,-1750,ridge,34,5],
 [800,-1750,-147,4,4],[380,-1750,-145,4,4],[560,-1750,-149,4,4],[620,-1750,-149,4,4]
].map(([x,y,z,w,l])=>({...point(x,y,z),w,l}))
const forecourt={...point(factory.x,(stop.y+factory.y+factory.length/2)/2,stop.z),half:30}
const shopsAndFactory=[factory,...stages]
// Completed 3.5 m drum passes, 10 cm along each pass. At 1 m cell centres
// this cut supplies the remaining 512,796 m³ of embankment and pad fill.
const borrow={x:270,y:-2040,shape:'rect',width:200,height:200,grade:.2,depth:5.785340,
 lanes:58,pitch:200/58,steps:2000,at:58*2000,fill:false}
const pits=count(3,i=>({...borrow,x:borrow.x-i*220}))
export function futureGround(x,y,z=ground(x,y)){
 z=natural(x,y,z)
 if(x<370&&x> -270&&y> -2140&&y< -1940){
  for(const pit of pits)z+=earthHeight(pit,x,y)
  return z
 }
 if(x>258&&x<1200&&y> -2550&&y< -1570){
  if(x<975&&y> -2120)for(const p of benches)z=slab(z,x,y,p,p.w,p.l)
  z=slab(z,x,y,factory,36,93)
  z=slab(z,x,y,forecourt,factory.width/2,forecourt.half)
  for(const p of stages)z=slab(z,x,y,p,p.width/2,p.length/2)
  // A neighbouring rounded apron can reach a few centimetres into a
  // finished hardstand. Return to its specified level at the boundary.
  if(y< -2160)for(const p of shopsAndFactory){
   const d=max(abs(x-p.x)-p.width/2,abs(y-p.y)-p.length/2)
   if(d<4){
    const u=clamp(d/4)
    z=p.z+u*u*(3-2*u)*(z-p.z)
   }
  }
  const u=x-airlock.x,v=abs(y-airlock.y)
  if(abs(u)<40&&v<40){
   const spread=y<airlock.y?2.3+.76*sin(.14*u):.28+.23*cos(.25*u)
   const d=hypot(max(0,abs(u)-11.5),max(0,v-5.25-spread))
   z=bed(z,airlock.z,d-(d-Math.sqrt(d*d+2.25)+1.5)*clamp((20-d)/16))
  }
 }
 if(abs(y-pads[0].y)<200)for(const p of pads){
  const d=hypot(x-p.x,y-p.y)
  if(d<200)z=bed(z,p.z,d-82)
 }
 z=dress(x,y,z)
 // Blend the crossing into the fired lane over a wheelbase on each
 // shoulder. No vehicle meets a crease at the edge of the hard track.
 if(abs(x-factory.x)<12&&abs(y+2150)<35){
  const a=clamp((12-abs(x-factory.x))/7),b=clamp((35-abs(y+2150))/12)
  z+=a*a*(3-2*a)*b*b*(3-2*b)*(rideAt(y-climb[0].y,climb).z-z)
 }
 // A broad taper from the wheel lane to the service road and a
 // shallow cross-slope away from the higher west side of the ramp.
 if(x>616&&x<698&&y> -2214&&y< -2030){
  const dx=x-factory.x,d=max(0,abs(dx)-5)
  const edge=clamp(1-d/(dx<0?31:40))
  const rise=clamp((y+2214)/7)*clamp((-2030-y)/25)
  const clear=clamp((distanceFromTrail(x,y)-3.2)/4.8)
  const w=edge*edge*(3-2*edge)*rise*clear*clear*(3-2*clear)
  const bed=rideAt(y-climb[0].y,climb).z
  z+=(bed-.032*Math.sign(dx)*d-z)*w
 }
 // Use the soil from cutting the access ramp to ease the reverse
 // grade into the lay-by. Preserve the trail's half-metre limit.
 if(x>616&&x<664&&y> -2210&&y< -2160){
  const dx=x-stop.x,up=max(0,y+2195)
  const a=clamp((24-abs(dx))/17),b=clamp((-2160-y)/16)
  const ease=clamp((y+2210)/3)
  const w=a*a*(3-2*a)*b*b*(3-2*b)*ease*ease*(3-2*ease)
  const crown=.00175*up*up-.013*clamp((y+2207)/5)
  const old=natural(x,y)
  const level=stop.z+crown
  const e=max(0,abs(dx)-3)*.25
  const target=clamp(level,old-.497-e,old+.497+e)
  z+=w*(target-z)
 }
 z=roadBed(x,y,z)
 return x>=airlock.x-10.5&&x<airlock.x+10&&abs(y-airlock.y)<5.2?airlock.z-.14:z
}

// Index only the road sections that can affect each local mesh patch.
const slots=new Map(),key=(x,y)=>Math.floor(x/24)+2048*Math.floor(y/24)
function index(line){
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y
  const length=hypot(dx,dy)
  const part={a,dx:dx/length,dy:dy/length,dz:(b.z-a.z)/length,length,
   turn:Math.tan((b.yaw-a.yaw)*.5)}
  for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
   const k=key(a.x,a.y)+u+2048*v
   if(!slots.has(k))slots.set(k,[])
   slots.get(k).push(part)
  }
 }
}
function roadBed(x,y,z){
 const near=slots.get(key(x,y))
 if(!near)return z===undefined?false:z
 // Intersect the slope limits of *all* nearby beds. Picking only the
 // nearest road would create a vertical step between two different grades.
 let lo=-Infinity,hi=Infinity
 for(const {a,dx,dy,dz,length,turn} of near){
  const u=x-a.x,v=y-a.y,normal=v*dx-u*dy
  // Offset the cross-sections to the true radius of a bend. A round
  // verge would otherwise open a small gap between successive chords.
  const correction=turn?normal*turn*clamp((16-abs(normal))*.1):0
  const s=(u*dx+v*dy-correction)/(1-2*correction/length),t=clamp(s,0,length)
  const side=max(0,abs(normal)-5),d2=(s-t)**2+side**2
  if(z===undefined){
   if(d2<1e-10)return true
   continue
  }
  const h=a.z+t*dz,span=grade*sqrt(d2)
  lo=max(lo,h-span);hi=min(hi,h+span)
 }
 return z===undefined?false:clamp(z,lo,hi)
}
roads.slice(1).forEach(index)
for(const p of route)p.z=p.s<road.threshold?airlock.z:futureGround(p.x,p.y)
driver.crossings=[...rows,apron[0].y]
for(const t of towers){
 t.z=futureGround(t.x,t.y)
 seatPark(undefined,t)
 // The jack attitude comes from the original survey. Correct for a cut
 // or fill at individual seats next to the five new road branches.
 for(const a of t.feet)a.z=futureGround(a.x,a.y)
 t.baseZ=.12+max(t.z,...t.feet.map(a=>a.z+(a.x-t.x)*t.tiltX+(a.y-t.y)*t.tiltY))
}
const cars=[rideAt(0),rideAt(125),point(561,-2021,yard),point(669,-2256,stop.z)]
export function cleared(x,y){
 if(abs(x-forecourt.x)<=factory.width/2&&abs(y-forecourt.y)<=forecourt.half)return true
 if(abs(x-airlock.x)<11&&abs(y-airlock.y)<5.5)return true
 if(benches.some(p=>abs(x-p.x)<=p.w&&abs(y-p.y)<=p.l))return true
 if(distanceFromTrail(x,y)<3.28)return true
 if(abs(x-factory.x)<36&&abs(y-factory.y)<93)return true
 if(abs(y-pads[0].y)<83&&pads.some(p=>hypot(x-p.x,y-p.y)<82))return true
 if(stages.some(p=>abs(x-p.x)<p.width/2&&abs(y-p.y)<p.length/2))return true
 return roadBed(x,y)
}
export const plan={utc:'2036-05-08T23:45:00Z',airlock,car:carSpec,cars,hall,factory,shops,stages,homes,greenhouses,towers,pads,lander,driver,borrow,pits,
 cranes,carriers,pavers,heads,excavators,rovers,stop,route,roads,length,road}
