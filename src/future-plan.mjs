// An independent survey and bill of quantities. All coordinates are metres
// east, north and up in the station's LOLA frame. No simulation or save object.
import {ground} from './terrain.mjs'
import {lunarSky} from './future-sky.mjs'
import {remotePads,accessRoads} from './future-access.mjs'
import {freightLine,utilities} from './future-network.mjs'
import {pits} from './future-balance.mjs'
import {terraceSite,terraceBed} from './future-terraces.mjs'
import {domeSpec} from './future-dome-spec.mjs'
import {motorPool} from './future-motorpool.mjs'
import {passageBed,streets} from './future-lanes.mjs'
import {serviceLanes} from './future-service-lanes.mjs'
import {towerRoad,watchNetwork} from './future-control.mjs'
import {earthHeight} from './earthworks.mjs'
import {natural,distanceFromTrail,gradedApron} from './future-relief.mjs'
import {trail} from './future-trail.mjs'
import {survey,drivingLine,drivingPoint} from './future-drive.mjs'
import {growthSites,growthYard,platforms,lookout,lookoutHill,courierLanes} from './future-growth.mjs'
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
const utc='2036-05-11T23:45:00Z'
const az=lunarSky(utc).az,fall=Math.tan(PI/60)
const east=fall*sin(az),north=fall*cos(az)
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const yard=-192.5
const factory={...point(stop.x+12,stop.y-160,stop.z),length:180,width:66,height:25,aisle:20}
const shop=(x,y,z)=>({...point(x,y,z),length:18,width:12,height:8})
const shops=count(12,i=>shop(factory.x+(i<6?-20:20),factory.y+(i%6-2.5)*28,factory.z))
const stages=growthSites.map((q,i)=>({...q,stage:i+1,shops:q.shops.map(([u,v])=>({
 ...shop(q.x+u*cos(q.yaw)-v*sin(q.yaw),q.y+u*sin(q.yaw)+v*cos(q.yaw),q.z),yaw:q.yaw,u,v}))}))

function shell(x,y,z,radius,wall,length){
 const area=(length-2*radius)*(2*wall+PI*radius)+2*PI*radius*(wall+radius)
 const tile=1.5
 return {...point(x,y,z),radius,wall,length,width:2*radius,height:wall+radius,
  thickness:3,tile,tileDepth:.15,tiles:Math.round(area/(tile**2*Math.sqrt(3)/2)),
  opening:radius===23?{width:18,height:13}:{width:4.4,height:4.6}}
}
const hall=shell(stop.x,stop.y+104+53,yard,23,8,106)
const store={...shell(622,-2149,-196.8,2.5,5.5,39),thickness:.9,store:true,opening:{width:2.2,height:2.5}}
const domes=[[596,-2146,-197.1],[563,-2147,-198.6]].map(([x,y,z])=>({
 x,y,z,radius:domeSpec.span,height:domeSpec.height,width:2*domeSpec.span,length:2*domeSpec.span
}))
// Individual steps. The gap west of the hall keeps the approach lights
// clear of the arched roofs, the haul road runs along that same gap.
const dwellings=[
 [700,-2042,-186],[734,-2038,-187],[768,-2037,-189],
 [704,-1914,-167],[736,-1914,-170],[768,-1914,-174],
 [535,-2041,-191],[504,-2038,-193],[473,-2041,-195],
 [557,-1912,-169],[525,-1912,-172],[493,-1910,-175]]
const homes=dwellings.map(q=>shell(q[0],q[1],q[2]-3,8,5,46))
for(const i of [7,8])homes[i].rover=true
const greenhouses=[[468,-1828,-155],[501,-1820,-154],[534,-1824,-155],[563,-1839,-154],
 [664,-1840,-155],[696,-1832,-154],[728,-1820,-155],[760,-1826,-157]]
 .map(q=>({...shell(q[0],q[1],q[2]-(q[0]>550?13:6),8,5,56),diameter:8,tubeLength:40}))
const tanks=point(310,-1634,-136),comms=point(788,-1998,-185)
const build=homes.at(-1)
build.building=true
build.opening=null
const towers=count(610,i=>({...point(800-60*(i%100),-1680+400*Math.floor(i/100)),...PARK,
 id:i+1,row:Math.floor(i/100),panels:40,soil:9000,ready:true}))
const pads=[remotePads[0],remotePads[1],[192,-1400,-99],remotePads[2]].map(q=>({...point(...q),diameter:120,core:12,
 berm:2.5,bermRadius:75,crown:1.5,grade:.7,gate:11,lamps:12}))
// Three equal consignments per year after the ramp to 120 tonnes.
// Everything except the fixed 60 kg service equipment scales with TLI.
const cargo=120000/3,ratio=(cargo+60)/(SUPPLY.small.cargo+60),scale=Math.cbrt(ratio)
const lander={...point(pads[2].x+32,pads[2].y,pads[2].z,0),pad:2,cargo,scale,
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
const cranes=[[build.x-16,build.y-16],[build.x-16,build.y+12],
 [465,-1996],[491,-1996],[520,-1996],[704,-1996],[727,-1996],[750,-1996]]
 .map(([x,y],i)=>({...point(x,y,i<2?build.z:i<5?-189:-183),...craneSpec}))
const carriers=count(8,i=>({...point((i<4?463:697)+22*(i%4),-1974,i<4?-186:-183),...carrierSpec}))
const heads=count(40,i=>({...point(419+4*(i%10),-2028+4*Math.floor(i/10),-199),...headSpec}))
Object.assign(heads[0],point(build.x-1.5,build.y+10,build.z+13.12),{onArm:1})
Object.assign(cranes[0],{target:point(build.x-5.2,build.y-10,build.z+14.2),load:643,ballast:4500})
Object.assign(cranes[1],{target:heads[0],load:headSpec.mass,ballast:11000})
const pavers=count(4,i=>({...point(462+17*i,-1986,-188),...paverSpec}))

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
// The visitors' course never runs back on itself: down the eastern slope
// to the works, past the hall and its glasshouses, along the six sites
// where the factory grew, and up to the lookout. Bare soil as far as the
// railway beside the works, sintered paving from there on.
export const trailStations=[
 [805,-1930],[815,-1930],[825,-1930],[836,-1931],[848,-1935],[856,-1944],[859,-1957],
 [858,-1970],[853,-1990],[847,-2010],[842,-2030],[838,-2050],[832,-2070],[824,-2090],
 [814,-2110],[802,-2130],[788,-2150],[772,-2170],[755,-2188],[737,-2203],[721,-2213],
 [707,-2218],[699,-2219],[692,-2219],[685,-2219]
]
// Pass the machines that climb the ramp on their left, with one metre
// between. The same offset serves the drive back from the lookout.
export const passing=647.4
const onward=start=>survey({...start,yaw:-PI,k:0})
 .to(652,-2219,14,-1).to(652,-2184).shift(24,652-passing).to(passing,-2118,7,1).to(350,-2118,12,-1)
 .to(350,lookout.turn,lookout.radius,1).to(lookout.west,lookout.turn-lookout.radius,lookout.radius,1)
 .to(lookout.west,lookout.south).go(PI*lookout.radius,PI).to(lookout.east,lookout.end)
const court=point(692,-2219,stop.z-.136,PI)
const {line:surveyed,dress}=trail(trailStations,airlock,court,last=>onward(last).line)
export const tenderLine=line=>drivingLine(line,...carSpec.wheels.at(-1))
const route=tenderLine([...surveyed,...onward(surveyed.at(-1)).line.slice(1)])
const track=route.slice(0,surveyed.length)
const length=route.at(-1).s
const climb=path(point(factory.x,factory.y+90,factory.z,half)).draw(162,0,1).line
// Level for the width of the street that joins from the crossing.
level(climb,[[0,stop.z],[34,stop.z],[54,stop.z-.34],[68,stop.z-.34],[74,stop.z-.52],[83,stop.z-.136],[94,stop.z-.136],[108,-200.11],[115,-199.35],[150.9,-193.57],[154.5,-193.08],[162,-193.08]],2.5)
const excavators=count(6,i=>({
 ...(i===0?point(factory.x,factory.y+86,factory.z,half):
    i<3?rideAt(i===1?12:90,climb):point(699+20*(i-3),-1986,-183,half)),
 moving:i<3,length:10,n:4,D:2.2,b:.8,mass:10002}))
// The last parking bay stays clear while its excavator is in for service.
const parking=excavators.slice(3)
excavators[5]={...excavators[5],...point(hall.x,hall.y-39,hall.z),service:true}
// From the crossing over the railway straight in front of the works.
const mouth=level(path(point(696,-2219,court.z,PI)).draw(44,0,1).line,
 [[0,court.z],[16,court.z],[33,rideAt(61,climb).z],[44,rideAt(61,climb).z]],2)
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
 const at=lerp('s'),yaw=lerp('yaw'),q=drivingPoint(line,at,yaw)
 if(q){q.s=at;q.z=lerp('z');return q}
 return {x:lerp('x'),y:lerp('y'),z:lerp('z'),yaw,s:at}
}

// Connect the northern airfield and solar rows. For the long access roads,
// form upper and lower grade envelopes of the actual surveyed samples, then
// split the difference between excavation and fill. End levels are fixed at
// the junctions. A straight rail may pass above a road; supports cannot.
function access(start,length,end,crossings=[],bias=0){
 const line=path(start).draw(length,0,5).line,n=line.length-1
 // All branches meet on a common flat 10 m square. Deduct that length
 // from the available rise, including the level street beside the hall.
 const a=[0]
 for(let i=1;i<=n;i++){
  const s=(line[i-1].s+line[i].s)/2
  const flat=i===1||end!==undefined&&i===n||crossings.some(u=>abs(u-s)<7.5)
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
  let z=clamp((lower[i]+upper[i])*.5+bias,start.z-a[i],start.z+a[i])
  if(end!==undefined)z=clamp(z,end-(a[n]-a[i]),end+(a[n]-a[i]))
  line[i].z=z
 }
 roads.push(line)
 return line
}
const rail=freightLine(stop,factory,rideAt)
// A common level at each street crossing leaves space to turn into
// the hall. The western landing still joins the northern haul road.
const west=path({...climb.at(-1),yaw:PI}).draw(302,0,1).line
level(west,[[652,-193.08],[633,-193.08],[616,-194.66],[598,-195.11],
 [595,-195.52],[583,-195.52],[569,-196.23],[557,-197.6],[545,-198.35],
 [525,-199.63],[513,-200.03],[494,-200.6],[482,-201.28],[469,-202.13],
 [439,-205.35],[361,-211.5],[350,-211.5]].map(([x,z])=>[652-x,z]),2)
roads.push(west)
const ascent=access({...rideAt(62,west),yaw:half},348,-171.5)
// The last two wheelbases before the give-way line are level.
for(let i=1;i<=4;i++)ascent[i].z=ascent[0].z
for(let i=5;i<ascent.length;i++)ascent[i].z=min(ascent[i].z,ascent[i-1].z+.162*(ascent[i].s-ascent[i-1].s))
const yardRoad=access({...west.at(-1),yaw:half},568,-131)
// Beside the growing factories the street climbs evenly, with one level
// stretch where the road to the lookout turns off.
{
 for(let i=1;i<yardRoad.length&&yardRoad[i-1].s<166;i++){
  const a=yardRoad[i-1],b=yardRoad[i],n=Math.ceil(b.s-a.s-1e-6)
  const between=count(n-1,k=>Object.fromEntries(['x','y','z','yaw','s'].map(q=>[q,a[q]+(b[q]-a[q])*(k+1)/n])))
  yardRoad.splice(i,0,...between);i+=n-1
 }
 const rise=[[0,-211.5],[11,-211.5],[68,-205],[101,-202],[122.5,-202],[170,rideAt(170,yardRoad).z]]
 const ease=level(yardRoad.map(({s})=>({s})),rise,4)
 for(const [i,p] of yardRoad.entries())if(p.s<166)p.z=ease[i].z
}
const bend=access({...yardRoad.at(-1),yaw:PI},158,-108.5)
const gate=access({...bend.at(-1),yaw:half},70,-99)
const transport=[west,yardRoad,bend,gate]
driver.crossings=accessRoads({pads,roads,road,access,rideAt,spineStart:ascent.at(-1)})
// The road up the lookout and the short street before the works came
// after the ten kilometres of the first paving order.
const summit=survey({x:350,y:lookout.turn-lookout.radius,yaw:half,s:0})
 .to(350,lookout.turn,lookout.radius,1).to(lookout.west,lookout.turn-lookout.radius,lookout.radius,1)
 .to(lookout.west,lookout.south).go(PI*lookout.radius,PI).to(lookout.east,lookout.end+19.5).line
level(summit,lookout.climb,4)
const street=[mouth,summit]
roads.push(...street)
road.length+=mouth.at(-1).s+summit.at(-1).s
const {lanes,laneLights}=streets(homes,hall,terraceSite.terraces,west,rideAt)
const shuttle=point(447,-2000,-184.4,half)
const depot=motorPool(lanes,ascent,yardRoad,rideAt,cranes,carriers,pavers,parking,shuttle)
const linksBed=passageBed(lanes)
const service=serviceLanes(tanks,ascent,yardRoad,rideAt)
const controlAccess=towerRoad(pads[lander.pad])
pads[lander.pad].turnout=true
lanes.push(...service.lanes,controlAccess.access)
const rovers=[
 {...rideAt(16,ascent),yaw:-half,transit:true},
 ...homes.filter(o=>o.rover).map(o=>point(o.x,o.y-30,o.z,-half)),
 point(448,-2055.5,-203,-half),point(516,-2078.5,-198,-half),
 {...point(578,-2095.5,-195,-half),charging:true}
].map(q=>({...q,...roverSpec}))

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
 if(o!==factory)return bed(z,o.z,d)
 const rough=(.63*sin(.138*x+.21*y)+.39*cos(.27*x-.11*y)+.18*sin(.53*x+.29*y))
 const drift=clamp(d/8)*(1.5+.35*rough)
 return bed(z,o.z,d-drift,true)
}
const benches=[
 {...hall,w:23.4,l:55},
 ...[...homes,...greenhouses].map(q=>({...q,w:8.4,l:q.length/2+1})),
 ...rovers.filter(q=>!q.transit).map(q=>({...q,w:3.5,l:4})),
 ...homes.filter(q=>!q.rover).map(q=>({...q,y:q.y-q.length/2-3,w:3,l:3.3})),
 {...comms,w:5,l:5},{...tanks,w:16,l:12},
 ...cranes.slice(0,2).map(q=>({...q,w:5,l:5})),
 {...point(437,-2022,-199),w:20.5,l:9}
]
export const forecourt={...point(factory.x,(stop.y+factory.y+factory.length/2)/2,stop.z),half:36}
const growth=growthYard(x=>rideAt(652-x,west).z,y=>rideAt(y-yardRoad[0].y,yardRoad).z),level6=platforms(stages)
// Only inspect hardstands within reach of the current survey cell.
// Include the whole 64 m slope apron, even for a point on a cell edge.
const padSouth=min(...pads.map(p=>p.y))-200
const key=(x,y)=>Math.floor(x/24)+2048*Math.floor(y/24)
const stands=new Map(),empty=[]
for(const p of benches){
 const w=p.w+64,l=p.l+64
 for(let j=Math.floor((p.y-l)/24);j<=Math.floor((p.y+l)/24);j++)
  for(let i=Math.floor((p.x-w)/24);i<=Math.floor((p.x+w)/24);i++){
   const k=i+2048*j
   if(!stands.has(k))stands.set(k,[])
   stands.get(k).push(p)
  }
}
// The crossing, yard and stop share the ramp elevation at this northing.
function stationGrade(x,y,z){
 const shoulder=rideAt(y-climb[0].y,climb).z
 // Blend the crossing into the fired lane over a wheelbase on each
 // shoulder. No vehicle meets a crease at the edge of the hard track.
 if(abs(x-factory.x)<12&&abs(y+2150)<35){
  const a=clamp((12-abs(x-factory.x))/7),b=clamp((35-abs(y+2150))/12)
  z+=a*a*(3-2*a)*b*b*(3-2*b)*(shoulder-z)
 }
 // A broad taper from the wheel lane to the service road and a
 // shallow cross-slope away from the higher west side of the ramp.
 if(x>616&&x<698&&y> -2214&&y< -2109){
  const dx=x-factory.x,d=max(0,abs(dx)-5)
  const edge=clamp(1-d/(dx<0?31:40))
  const rise=clamp((y+2214)/7)*clamp((-2109-y)/20)
  const clear=clamp((distanceFromTrail(x,y)-3.2)/4.8)
  const w=edge*edge*(3-2*edge)*rise*clear*clear*(3-2*clear)
  z+=(shoulder-.032*Math.sign(dx)*d-z)*w
 }
 // Grade the assembly yard off both edges of the machine ramp. Sweep
 // a continuous 1.8 percent crossfall down to the east, easing it back into
 // the surveyed approach, crossing and shop aprons without a crease.
 if(x>598&&x<744&&y> -2180&&y< -2109){
  const dx=x-factory.x,d=Math.sign(dx)*max(0,abs(dx)-5)
  const edge=clamp(min((x-598)/21,(744-x)/39))
  const end=clamp(min((y+2180)/9,(-2109-y)/23))
  const lane=clamp((distanceFromTrail(x,y)-3.2)/6)
  z+=(shoulder-.018*d-z)*edge*edge*(3-2*edge)*end*end*(3-2*end)*lane*lane*(3-2*lane)
 }
 // The boarding strip runs along a contour at the stopping point.
 // Beyond the axles, one plane faces the low winter sun. Feather into
 // the shop, the service lane and the surveyed approach at the edges.
 if(x>590&&x<708&&y> -2238&&y< -2170){
  const dx=x-stop.x,dy=y-stop.y
  const plane=stop.z-east*dx-(.14+north*(dy-13))*smooth((dy-2)/7)
  const deck=shoulder-.02*max(0,dx-17)
  const merge=smooth((dx-4)/3)
  const shoulderPlane=max(plane,deck-.013*max(0,7-dx))
  const h=shoulderPlane+(deck-shoulderPlane)*merge
  const w=smooth((x-590)/24)*smooth((702-x)/26)*smooth((dy+28)/23)*smooth((36-dy)/11)
  z+=w*(h-z)
  const exit=smooth((dy-21)/4)*smooth((35-dy)/5)*smooth((dx+27)/16)*smooth((45-dx)/20)
  z+=exit*(shoulder+.009*max(0,7-dx)-.02*max(0,dx-17)-z)
  // Quadratic grade reversal on either side of the embedded rail.
  if(dx<7&&dx> -24){
   const track=rail.height(x-420)
   const u=smooth((dy-11)/7.25)*smooth((28.5-dy)/4.8)*smooth((dx+24)/12)
   z+=u*(track+(shoulder-rail.crossing.z)*smooth((dx-3)/4)-z)
  }
  if(abs(dx)<7&&dy>=-4){
   const limit=.49+.21*max(0,abs(dx)-3-max(0,dy-23)*.33),raw=natural(x,y)
   z+=smooth((dy+4)/4)*smooth((36-dy)/3)*smooth((7-abs(dx))/1.5)*(clamp(z,raw-limit,raw+limit)-z)
  }
 }
 // Backfill the hollow between the greenhouse walk and the freight
 // cut. A single ruled bank drains into the existing rail shoulders.
 if(x>542&&x<626&&y> -2189&&y< -2171){
  const top=-199.52+.039*clamp(x-567,-15,42)
  const face=min(top+.20*(y+2171),-199.1+.012*(x-584)+.21*(y+2172))
  const edge=smooth((x-542)/20)*smooth((626-x)/10)*smooth((-2171-y)/3)
  z+=edge*max(0,face-z)
 }
 // The depressed haul lane starts inside the level forecourt. Roll
 // both shoulders into the apron before imposing the road envelope.
 // Retain the full four-metre strip for the stopping vehicles.
 if(x>642&&x<676&&y> -2248&&y< -2214){
  const dx=x-factory.x,d=max(0,abs(dx)-5)
  const side=smooth(1-d/(dx<0?5:19))
  const end=smooth((y+2248)/2)*smooth((-2214-y)/6)
  z+=(shoulder-z)*side*end
 }
 // Grade the station approach as one ruled slope on each side of the
 // haul road. Round the shoulders over the first metre, and rejoin
 // the existing grades before the rail ballast and the store.
 if(x>616&&x<694&&y> -2183&&y< -2162){
  const dx=x-factory.x,d=max(0,abs(dx)-5)
  const run=d<1?.5*d*d:d-.5
  const edge=dx<0?smooth((x-616)/9):smooth((694-x)/15)
  const end=smooth((y+2183)/4)*smooth((-2162-y)/4)
  const slope=dx<0?.006:.022-.04*smooth((y+2172)/10)
  z+=(shoulder+slope*run-z)*edge*end
 }
 return z
}

// Residual cut or fill after balancing the working pads.
const borrow=pits[0]
export function futureGround(x,y,z=ground(x,y)){
 z=lookoutHill(x,y,natural(x,y,z))
 if(y< -1390&&x<800)for(const p of pits)if(abs(x-p.x)<p.width/2&&abs(y-p.y)<p.height/2)z+=earthHeight(p,x,y)
 if(x>258&&x<1200&&y> -2550&&y< -1570){
  if(x<920&&y> -2160){
   let lo=-Infinity,hi=Infinity
   for(const p of stands.get(key(x,y))||empty){
    const a=max(0,abs(x-p.x)-p.w),b=max(0,abs(y-p.y)-p.l)
    if(a>64||b>64)continue
    const d=grade*sqrt(a*a+b*b)
    lo=max(lo,p.z-d);hi=min(hi,p.z+d)
   }
   z=clamp(z,lo,hi)
  }
  z=slab(z,x,y,factory,36,93)
  z=slab(z,x,y,forecourt,factory.width/2,forecourt.half)
  // A neighbouring rounded apron can reach a few centimetres into the
  // finished hardstand. Return to its specified level at the boundary.
  if(y< -2160){
   const p=factory,d=max(abs(x-p.x)-p.width/2,abs(y-p.y)-p.length/2)
   if(d<4){
    const u=clamp(d/4)
    z=p.z+u*u*(3-2*u)*(z-p.z)
   }
  }
  z=growth(x,y,z)
  const u=x-airlock.x,v=abs(y-airlock.y)
  if(abs(u)<40&&v<40){
   const spread=y<airlock.y?2.3+.76*sin(.14*u):.28+.23*cos(.25*u)
   const d=hypot(max(0,abs(u)-11.5),max(0,v-5.25-spread))
   z=bed(z,airlock.z,d-(d-Math.sqrt(d*d+2.25)+1.5)*clamp((20-d)/16))
  }
 }
 if(y>=padSouth)for(const p of pads){
  const d=hypot(x-p.x,y-p.y)
  if(d<200)z=bed(z,p.z,d-82,true)
 }
 z=dress(x,y,z)
 if(x>542&&x<744&&y> -2248&&y< -2109)z=stationGrade(x,y,z)
 z=rail.bed(x,y,z)
 // The ballast shoulder of the siding is filled where the course comes
 // off the soil on to the paving.
 if(x>695&&x<720&&abs(y-court.y)<13)z=max(z,court.z-.012*(1+max(0,x-696))-.006*max(0,x-698)**2-.3*max(0,abs(y-court.y)-4.6))
 z=roadBed(x,y,z)
 // Soil raked up to the street edge where cars that passed the ramp's
 // machines return to it with two wheels beside the paving.
 if(x>643&&x<648&&y> -2127&&y< -2122.9)z=max(z,rideAt(y-factory.y-90,climb).z-.004-.4*max(0,abs(x-645.6)-1.9))
 z=terraceBed(x,y,z)
 if(y> -2130&&y< -1880&&x>349&&x<800&&(y> -2113||x>652&&y>=-2122.5||x>657)){
  const lane=linksBed(x,y,z)
  if(lane!==z){
   let wall=min(2*(abs(x-350)-4.5),max(abs(x-comms.x)-5,abs(y-comms.y)-5),2*(abs(x-590)-4.5),max(abs(x-hall.x)-hall.width/2,abs(y-hall.y)-hall.length/2))
   for(const q of homes)wall=min(wall,3*max(abs(x-q.x)-q.width/2,abs(y-q.y)-q.length/2))
   for(const q of terraceSite.terraces)if(q.tier!==1||y>q.y-q.length/2)
    wall=min(wall,3*max(abs(x-q.x)-q.width/2,abs(y-q.y)-q.length/2))
   z+=clamp(wall)*(lane-z)
  }
 }
 // Last of all, so that no driveway or street shoulder can climb over
 // the edge of a platform.
 z=level6(x,y,z)
 // Circular ring seats and flat access steps stop short of both rail
 // and road. Reuse the 60% cut and fill envelope for the loose toes.
 if(x>535&&x<620&&y> -2186&&y< -2124){
  const d=hypot(max(0,552-x,x-609),max(0,abs(y+2169)-2))
  const lane=-199.52+.039*clamp(x-567,-15,42)
  z=bed(z,lane,d)
  for(const p of domes){
   const a=abs(x-p.x),b=p.y-y
   const step=hypot(max(0,a-6.5),max(0,11-b,b-17.65))
   z=bed(z,p.z,min(hypot(a,b)-p.radius-.47,step))
   if(b>17.65&&y> -2167&&a<9){
    const ramp=(b-17.65)/(p.y+2167-17.65)
    z+=clamp((9-a)/2.5)*(p.z+(lane-p.z)*ramp-z)
   }
  }
 }
 if(y> -2179&&y< -2123&&x>530&&x<552)z=linksBed(x,y,z)
 if(abs(x-store.x)<14&&abs(y-store.y)<30){
  const u=max(0,abs(x-store.x)-store.width/2-.26)
  const v=max(0,abs(y-store.y)-store.length/2-.27)
  z=bed(z,store.z,hypot(u,v))
 }
 if(y> -1550&&y< -1230)return controlAccess.bed(x,y,z)
 return x>=airlock.x-10.5&&x<airlock.x+10&&abs(y-airlock.y)<5.2?airlock.z-.14:service.bed(x,y,z)
}

// Index only the road sections that can affect each local mesh patch.
const slots=new Map()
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
for(const p of laneLights)p.z=futureGround(p.x,p.y)
for(const p of route)p.z=p.s<road.threshold?airlock.z:futureGround(p.x,p.y)

for(const t of towers){
 t.z=futureGround(t.x,t.y)
 seatPark(undefined,t)
 // The jack attitude comes from the original survey. Correct for a cut
 // or fill at individual seats next to the five new road branches.
 for(const a of t.feet)a.z=futureGround(a.x,a.y)
 t.baseZ=.12+max(t.z,...t.feet.map(a=>a.z+(a.x-t.x)*t.tiltX+(a.y-t.y)*t.tiltY))
}
const cars=[rideAt(0),rideAt(125),shuttle,point(669,-2256,stop.z)]
// Whole stones are picked off the railway and the lanes of the couriers.
// Half-metre cells within a given distance of each line.
const picked=new Set(),cell=(x,y)=>Math.floor(2*x)+8192*Math.floor(2*y)
function pick(line,r){
 for(let i=0;i<line.length;i++){
  const a=line[i],b=line[min(i+1,line.length-1)],n=Math.ceil(2*hypot(b.x-a.x,b.y-a.y))||1
  for(let k=0;k<=n;k++){
   const x=a.x+(b.x-a.x)*k/n,y=a.y+(b.y-a.y)*k/n
   for(let u=-r;u<=r;u+=.5)for(let v=-r;v<=r;v+=.5)if(hypot(u,v)<=r)picked.add(cell(x+u,y+v))
  }
 }
}
pick(rail.points,1.5)
pick([{x:192,y:-1549},{x:192,y:-1552}],3)
for(const lane of courierLanes)pick(lane.map(([x,y])=>({x,y})),2)
export function cleared(x,y,loose=false,fragment){
 if(!loose&&picked.has(cell(x,y)))return true
 if(abs(x-store.x)<store.width/2+.26&&abs(y-store.y)<store.length/2+.27)return true
 if(linksBed(x,y)||service.bed(x,y)||controlAccess.bed(x,y))return true
 const graded=abs(x-gradedApron.x)<gradedApron.halfWidth&&abs(y-gradedApron.y)<gradedApron.halfLength
 if(graded){
  // Screening removes intact blocks. Subsequent traffic scatters a
  // subset of the same friable chips along each shoulder, outside the
  // compacted contact. Leave the civil clearance test unchanged.
  if(!fragment||fragment.d>=.09&&!fragment.clod)return true
  if(domes.some(p=>hypot(x-p.x,y-p.y)<p.radius+.56))return true
  const edge=distanceFromTrail(x,y)-abs(carSpec.wheels[0][1]),gap=abs(edge)
  // Loose aggregates formed after screening are crushed on the
  // compacted route, including its centre and the full tyre width.
  if(fragment.clod&&edge<carSpec.tread/2+fragment.d/2+.04)return true
  const keep=gap<carSpec.tread/2+.04?0:fragment.clod?.88:gap<carSpec.tread/2+.35?.91:.45
  // Millimetre digits are independent of size, tilt and shape.
  const sample=x*1024+y*233
  if(sample-Math.floor(sample)>=keep)return true
 }
 if(terraceBed(x,y))return true
 if(abs(x-forecourt.x)<=factory.width/2&&abs(y-forecourt.y)<=forecourt.half)return true
 if(abs(x-airlock.x)<11&&abs(y-airlock.y)<5.5)return true
 if(stands.get(key(x,y))?.some(p=>abs(x-p.x)<=p.w&&abs(y-p.y)<=p.l))return true
 if(!loose&&!graded&&distanceFromTrail(x,y)<3.28)return true
 if(abs(x-factory.x)<36&&abs(y-factory.y)<93)return true
 if(y>=padSouth&&pads.some(p=>hypot(x-p.x,y-p.y)<82))return true
 if(stages.some(p=>abs(x-p.x)<p.width/2&&abs(y-p.y)<p.length/2))return true
 return roadBed(x,y)
}
export const plan={rail,tanks,comms,transport,utc,airlock,car:carSpec,cars,hall,factory,shops,stages,homes,greenhouses,domes,towers,pads,lander,driver,borrow,pits,
 cranes,carriers,pavers,heads,excavators,rovers,lanes,depot,laneLights,stop,route,track,passing,street,roads,length,road,store}
Object.assign(plan,utilities(plan,futureGround),terraceSite,watchNetwork(pads,futureGround))
