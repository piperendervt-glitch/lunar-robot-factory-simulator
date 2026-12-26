import {panelSections} from './park-space.mjs'
// Direct sunlight and sight lines in deck coordinates. No camera state or
// render-time mesh queries enter the heat or electrical balance.
import {SOLAR,MIRROR,BLOCK,clamp,EARTH_DIR,horizon,terrainLight,SUN_RADIUS} from './physics.mjs'
import {ground,NEAR_ICE,SCALE} from './terrain.mjs'
import {RADIUS,HINGE,OPEN,NOSE_BASE,NOSE_LENGTH,noseRadius} from './hatch.mjs'
import {towerHub} from './ridge.mjs'
import {buildingBoxes,habitatProfile} from './building-space.mjs'
import {yardView} from './yards.mjs'

export const RECEIVER=[-2.7,0,2.45]
// The traverser on cell zero projects farther north than a standard rail.
export const filmOffset=c=>c.id===0?1.34:.54
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const up=[0,0,1]
function deckSun({pitch=0,roll=0},{x=0,y=0,z}){
 const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll),v=z*cr-y*sr
 return [x*cp-v*sp,y*cr+z*sr,x*sp+v*cp]
}
function surfacePoint({pitch=0,roll=0,sink=0,yard:o},[x,y,z]){
 const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll),v=cp*z-sp*x
 return o?[cp*x+sp*z+o.x,cr*y-sr*v+o.y,sr*y+cr*v-sink+o.z]:[cp*x+sp*z,cr*y-sr*v,sr*y+cr*v-sink]
}
const worldRay=({pitch,roll},d)=>surfacePoint({pitch,roll},d)
// A world point in the axes of the lander's deck or of a yard.
function bodyPoint(w,[x,y,z]){
 const o=w.yard
 return deckSun(w,o?{x:x-o.x,y:y-o.y,z:z-o.z+(w.sink||0)}:{x,y,z:z+(w.sink||0)})
}
// Centimetre terrain query at a fixed receiver. Ray/box tests above deck
// retain full precision. Quantizing the eye keeps tiny changes of attitude
// from invalidating an entire horizon table.
function aperture(w,sun,point){
 const [x,y,z]=surfacePoint(w,point)
 return terrainLight(sun,Math.round(x*100)/100,Math.round(y*100)/100,Math.round(z*100)/100,w)
}
const shipPanels=[[-1.93,2.07,2.46],[-4.43,2.77,2.07],[-7.55,2.77,2.07]]

// Conservative boxes around the engine, bus, spine, bridge, garage, hopper
// and the base of the open furnace. Its receiver projects above its sides.
const ship=[
 [-9.6,-1,.61,-7.6,1,2.61],[-7.6,-1.48,.13,-3.33,1.48,3.09],
 [-7.6,-.14,3.09,-3.33,.14,3.51],[-2.15,-1.24,.92,-.5,1.24,1.19],
 [-1.66,-2.95,0,-.34,-1.35,1.62],[-3.18,-1.835,.83,-2.22,-1.245,1.245],
 [-3.33,-.97,.13,-2.12,.97,1.94]
]
// The doors have moved 5.57 m aft and rotated through OPEN. In this pose
// the bottom of each curved skin is one radius below its cylinder axis.
// Three tapered steps bound the split ogive (see mountHatches).
const cos=Math.cos(OPEN),sin=Math.sin(OPEN)
const yAxis=2.65-HINGE.y*cos+HINGE.z*sin
const zAxis=3.51+RADIUS*(1+cos)+.009-HINGE.y*sin-HINGE.z*cos
for(const s of [-1,1]){
 const section=(x0,x1,r)=>{
  const y=s*yAxis
  ship.push([x0-5.57,y-r,zAxis-r,x1-5.57,y+r,zAxis+r])
 }
 section(-3.33,NOSE_BASE,RADIUS)
 for(let i=0;i<3;i++)section(NOSE_BASE+i*NOSE_LENGTH/3,NOSE_BASE+(i+1)*NOSE_LENGTH/3,noseRadius(i*NOSE_LENGTH/3))
}

// A slab intersection on p + t d. The solar ray is unbounded, whereas
// heating and reflected rays stop at their receiver (t = 1).
function hit(p,d,end,box){
 let start=0
 for(let i=0;i<3;i++){
  if(d[i]===0){
   if(p[i]<box[i]||p[i]>box[i+3])return false
  }else{
   const a=(box[i]-p[i])/d[i],b=(box[i+3]-p[i])/d[i]
   start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b))
   if(start>end)return false
  }
 }
 return true
}
const center=c=>[c.x+(c.slide?.x||0),c.y+(c.slide?.y||0),c.z+1.94]
const ridgePoint=(w,t,z=towerHub(w,t))=>bodyPoint(w,[t.x,t.y,z])
// For specular reflection the normal bisects the directions to the Sun
// and the receiver. An exactly opposed pair has zero projected area.
function aim(origin,sun,target){
 const d=delta(target,origin),r=Math.hypot(...d)
 const x=d[0]/r+sun[0],y=d[1]/r+sun[1],z=d[2]/r+sun[2],l=Math.hypot(x,y,z)
 return l>1e-12?[x/l,y/l,z/l]:axes(sun)[0]
}
const iceSites=new WeakMap()
function iceHeight(w){
 const terrain=w.terrain
 if(!terrain)return ground(NEAR_ICE.x,NEAR_ICE.y,w)
 let p=iceSites.get(terrain)
 if(!p||p.rev!==terrain.rev||p.estimated!==terrain.estimated){
  p={rev:terrain.rev,estimated:terrain.estimated,z:ground(NEAR_ICE.x,NEAR_ICE.y,w)}
  iceSites.set(terrain,p)
 }
 return p.z
}
function destination(w,c){
 if(c.k!=='reflector'||c.aim!=='ice')return RECEIVER
 const {x,y}=NEAR_ICE
 return deckSun(w,{x,y,z:iceHeight(w)+(w.sink||0)})
}
function axes(n){
 const l=Math.hypot(n[0],n[1])
 if(l<1e-12)return [[0,1,0],[-1,0,0]]
 return [[-n[1]/l,n[0]/l,0],[-n[2]*n[0]/l,-n[2]*n[1]/l,l]]
}

// Reuse each occluder across the rays on a single face. The lattice is
// treated as opaque. Test large tracked wings as oriented rectangles.
function plateHit({o,n,u,v,half,height=1},p,d,end){
 const cos=dot(n,d)
 if(!cos)return false
 const x=o[0]-p[0],y=o[1]-p[1],z=o[2]-p[2]
 const t=(n[0]*x+n[1]*y+n[2]*z)/cos
 return t>0&&t<end&&Math.abs((x*u[0]+y*u[1]+z*u[2])-t*dot(d,u))<=half&&
  Math.abs((x*v[0]+y*v[1]+z*v[2])-t*dot(d,v))<=height
}
function sight(w,source,sun,target,slot,blocked){
 const own=occluders(w,source,sun,target,slot,blocked)
 // Joined frames exchange heat within one body. Sunlight can be cut off
 // by the lander or by any other yard, each at its own attitude.
 if(!w.yards?.length||target)return own
 const ray=sun&&worldRay(w,sun)
 const rest=[...(w.yard?[w.host]:[]),...w.yards.filter(y=>y!==w.yard).map(y=>yardView(w.host||w,y))].map(v=>
  ({v,clear:occluders(v,null,ray&&deckSun(v,{x:ray[0],y:ray[1],z:ray[2]}),null,undefined,null,true)}))
 return (p,d,end=Infinity)=>{
  if(!own(p,d,end))return false
  const a=surfacePoint(w,p),[x,y,z]=worldRay(w,d)
  return rest.every(({v,clear})=>clear(bodyPoint(v,a),deckSun(v,{x,y,z}),end))
 }
}
function occluders(w,source,sun,target,slot,blocked,alone){
 const boxes=[],plates=[]
 const buildings=alone?null:buildingBoxes(w)
 if(w.equipment&&sun&&!w.yard){
  const [u,v]=axes(sun)
  for(let i=w.equipment.reactor&&!w.realism?.remote?1:0;i<=w.equipment.solar;i++)if(i!==slot){
   const scale=i?1:Math.sqrt(1000/(6*.3*SOLAR))
   plates.push({o:shipPanels[i],n:sun,u,v,half:1.5*scale,height:scale})
  }
 }
 if(!alone&&w.park?.units.length){
  const ray=sun?worldRay(w,sun):[w.sun.x,w.sun.y,w.sun.z]
  const az=Math.atan2(ray[0],ray[1]),a=Math.sin(az),b=Math.cos(az)
  const local=(x,y,z)=>deckSun(w,{x,y,z})
  for(const t of w.park.units)if(!t.fallen&&(t.panels||t.ready)){
   for(const [mid,half,low,high] of panelSections(t)){
    const z=(low+high)/2
    const o=bodyPoint(w,[t.x+1.2*a+mid*b+z*(t.tiltX||0),t.y+1.2*b-mid*a+z*(t.tiltY||0),t.baseZ+z])
    plates.push({o,n:local(a,b,0),u:local(b,-a,0),v:local(0,0,1),half,height:(high-low)/2})
   }
  }
 }
 if(w.winter?.towers.length&&!alone)for(const t of w.winter.towers){
  if(!t.ready||t===source)continue
  const o=ridgePoint(w,t),foot=ridgePoint(w,t,ground(t.x,t.y,w))
  const n=sun||up,[u,v]=axes(n)
  plates.push({o,n,u,v,half:1.5})
  boxes.push([Math.min(o[0],foot[0])-.06,Math.min(o[1],foot[1])-.06,foot[2],
   Math.max(o[0],foot[0])+.06,Math.max(o[1],foot[1])+.06,o[2]])
 }
 for(const c of w.cells){
  // For frame-to-frame heat exchange test only intervening objects.
  // The two terminal frame envelopes include the thermal interfaces.
  if(c===target||target&&c===source)continue
  const {x,y,z,h,k}=c
  boxes.push([x-.5,y-.5,z-h,x+.5,y+.5,z])
  if(!k||c===source)continue
  const [X,Y]=center(c)
  if(k==='film'){
   const a=Y+filmOffset(c)
   boxes.push([X-.4,a,z+.19,X+.4,a+3,z+.21])
  }else if(k==='mirror'||k==='reflector'||k==='solar'||k==='pv'){
   const o=center(c),mirror=k==='mirror'||k==='reflector'
   const n=!sun?up:mirror?aim(o,sun,destination(w,c)):sun
   const [u,v]=axes(n)
   plates.push({o,n,u,v,half:mirror?1:1.5,panel:mirror?null:c})
   boxes.push([X-.08,Y-.08,z,X+.08,Y+.08,o[2]])
  }else boxes.push([X-.46,Y-.46,z,X+.46,Y+.46,z+(k==='block'?.3:.74)])
 }
 return (p,d,end=Infinity)=>{
  // All lander components are west of the starter rail.
  if(!w.yard&&(p[0]<0||d[0]<0))for(const [i,box] of ship.entries()){
   if(w.equipment&&((i===3&&!w.equipment.rails)||(i===5&&!w.equipment.sieve)||(i===6&&!w.equipment.furnace)))continue
   if(hit(p,d,end,box))return false
  }
  for(const box of boxes)if(hit(p,d,end,box))return false
  if(buildings){
   const origin=surfacePoint(w,p),ray=worldRay(w,d)
   for(const box of buildings)if(hit(origin,ray,end,box))return false
  }
  for(const plate of plates)if(plateHit(plate,p,d,end)){
   if(plate.panel&&blocked)blocked(plate.panel)
   return false
  }
  return true
 }
}

// Sight from the garage mast to the illuminated column in deck space.
export function clearSpectrum(w,eye,column,sun){
 const light=deckSun(w,sun),clear=sight(w,null,light)
 return clear(eye,delta(column,eye),1)&&clear(column,light)
}

// The high-gain feed is on the outboard side of the garage roof.
// A site may supply a different local Earth vector and horizon.
export function earthVisible(w,sun=w.sun){
 const [x,y,z]=w.earthDir||sun.earthDir||EARTH_DIR,eye=[-.43,-2.7,1.75]
 const mask=w.earthHorizon??horizon(...surfacePoint(w,eye).map(v=>Math.round(v*100)/100),Math.atan2(x,y),w)
 if(w.tip||z<=Math.sin(mask))return false
 return sight(w,null,deckSun(w,sun))(eye,deckSun(w,{x,y,z}))
}
// Averaged clear area on a two-axis tracker. Upright at low elevation.
// Use the terrain mask at the actual hub, even after the base loses light.
const masks=new WeakMap()
// Quantize tracker attitude to 10 microradians for the ship/plate
// intersection only. The current solar disc is still tested on every
// sample, including terrain edits. Compare the individual fields of
// the previous scene instead of joining a long key on each tick.
function sameScene(s,w,x,y,z){
 const e=w.equipment||{}
 if(s?.heavy!==(w.heavy?.length?habitatProfile(w):null))return false
 if(!s||s.x!==x||s.y!==y||s.z!==z||s.roll!==w.roll||s.pitch!==w.pitch||s.sink!==w.sink||
    s.solar!==e.solar||s.reactor!==e.reactor||s.remote!==w.realism?.remote||
    s.furnace!==e.furnace||s.sieve!==e.sieve||s.rails!==e.rails||
    s.cells.length!==w.cells.length||s.rev!==w.rev||s.terrain!==w.terrain?.rev||
    s.buildings!==w.buildings?.length||s.yards!==attitudes(w)||s.rooms.length!==(w.habitats?.length||0)||
    s.park.length!==(w.park?.units.length||0)||s.towers.length!==(w.winter?.towers.length||0))return false
 for(let i=0;i<s.cells.length;i++){
  const a=s.cells[i],b=w.cells[i]
  if(a.id!==b.id||a.k!==b.k||a.x!==b.x||a.y!==b.y||a.z!==b.z||a.h!==b.h||
     a.dx!==b.slide?.x||a.dy!==b.slide?.y||a.aim!==b.aim)return false
 }
 for(let i=0;i<s.park.length;i++){
  const a=s.park[i],b=w.park.units[i]
  if(a.ready!==b.ready||a.panels!==b.panels||a.fallen!==b.fallen||a.x!==b.x||a.y!==b.y||
     a.baseZ!==b.baseZ||a.tiltX!==b.tiltX||a.tiltY!==b.tiltY)return false
 }
 for(let i=0;i<s.towers.length;i++){
  const a=s.towers[i],b=w.winter.towers[i]
  if(a.ready!==b.ready||a.x!==b.x||a.y!==b.y||a.height!==b.height)return false
 }
 for(let i=0;i<s.rooms.length;i++)if(s.rooms[i]!==w.habitats[i].inflate)return false
 return true
}
const attitudes=w=>w.yards?.length?[w.host||w,...w.yards].map(y=>[y.pitch,y.roll,y.sink,!!y.tip]).join():undefined
function scene(w,x,y,z){
 const e=w.equipment||{}
 return {x,y,z,roll:w.roll,pitch:w.pitch,sink:w.sink,rev:w.rev,terrain:w.terrain?.rev,
  heavy:w.heavy?.length?habitatProfile(w):null,
  solar:e.solar,reactor:e.reactor,remote:w.realism?.remote,furnace:e.furnace,sieve:e.sieve,rails:e.rails,
  cells:w.cells.map(b=>({id:b.id,k:b.k,x:b.x,y:b.y,z:b.z,h:b.h,dx:b.slide?.x,dy:b.slide?.y,aim:b.aim})),
  park:w.park?.units.map(({x,y,ready,panels,fallen,baseZ,tiltX,tiltY})=>({x,y,ready,panels,fallen,baseZ,tiltX,tiltY}))||[],
  towers:w.winter?.towers.map(t=>({x:t.x,y:t.y,height:t.height,ready:t.ready}))||[],
  buildings:w.buildings?.length,yards:attitudes(w),rooms:w.habitats?.map(h=>h.inflate)||[]}
}
function trackerView(w,sun){
 let key
 if(sun.az!=null){
  const x=Math.round(sun.x*1e5),y=Math.round(sun.y*1e5),z=Math.round(sun.z*1e5)
  const saved=masks.get(w.yard||w)
  if(sameScene(saved?.key,w,x,y,z))return saved
  key=scene(w,x,y,z)
  const len=Math.hypot(x,y,z)
  sun={x:x/len,y:y/len,z:z/len}
 }
 const light=deckSun(w,sun),[u,v]=axes(light)
 const view={key,light,u,v,panels:new Map()}
 if(key)masks.set(w.yard||w,view)
 return view
}
function trackerMask(w,c,sun,slot,hub,pass){
 // A single call of rates samples an immutable scene. Only the tracker
 // geometry is shared. Terrain visibility and panel shadows stay local.
 const {light,u,v,panels}=pass?(pass.view??=trackerView(w,sun)):trackerView(w,sun)
 const id=c??slot,saved=panels.get(id)
 if(saved!=null)return saved
 const clear=sight(w,c,light,null,slot)
 const scale=slot===0?Math.sqrt(1000/(6*.3*SOLAR)):1
 let lit=0
 for(let i=-1;i<=1;i++)for(const j of [-.5,.5]){
  if(clear(hub.map((a,k)=>a+scale*(i*u[k]+j*v[k])),light))lit++
 }
 const mask=lit/6
 panels.set(id,mask)
 return mask
}
// Only the absolute receiver location is reusable. Keep the unrounded
// hub for ray tests and the original centimetre query for deck panels.
const sites=new WeakMap()
function trackerSite(w,c,slot){
 const key=c??shipPanels[slot]
 let p=sites.get(key)
 if(p&&p.roll===w.roll&&p.pitch===w.pitch&&p.sink===w.sink&&
    p.x===c?.x&&p.y===c?.y&&p.z===c?.z&&p.dx===c?.slide?.x&&p.dy===c?.slide?.y&&
    p.ridge===c?.ridge&&p.height===c?.height&&p.t===w.terrain&&p.rev===w.terrain?.rev)return p
 p={roll:w.roll,pitch:w.pitch,sink:w.sink,x:c?.x,y:c?.y,z:c?.z,dx:c?.slide?.x,dy:c?.slide?.y,
  ridge:c?.ridge,height:c?.height,t:w.terrain,rev:w.terrain?.rev}
 if(c?.ridge){
  p.Z=towerHub(w,c);p.X=c.x;p.Y=c.y
  p.hub=ridgePoint(w,c,p.Z)
 }else{
  p.hub=c?center(c):shipPanels[slot]
  const [x,y,z]=surfacePoint(w,p.hub)
  p.X=Math.round(x*100)/100;p.Y=Math.round(y*100)/100;p.Z=Math.round(z*100)/100
 }
 sites.set(key,p)
 return p
}
export function trackingLight(w,c,sun=w.sun,slot,pass){
 if(w.tip)return 0
 const {hub,X,Y,Z}=trackerSite(w,c,slot)
 const disc=terrainLight(sun,X,Y,Z,w)
 if(!disc)return 0
 return disc*trackerMask(w,c,sun,slot,hub,pass)
}
export const ICE_AREA=4
export const opticalClear=dust=>dust?.length?dust.reduce((s,t)=>s+Math.exp(-t),0)/dust.length:1
// A 2/3 m square facet images the extended solar disc, enlarged by
// mounting and slope errors. Approximate the sum by a uniform disc.
export function interception(distance,projectedArea){
 const radius=Math.sqrt(MIRROR.area/(9*Math.PI))+distance*Math.tan(SUN_RADIUS+.008)
 return clamp(projectedArea/(Math.PI*radius**2))
}
// Required height at the facet to see the finite-distance target. Cache
// only the terrain profile, using the same 10 cm spacing as excavation.
const profiles=new WeakMap()
function aboveGround(w,p,dest){
 const [x,y,z]=surfacePoint(w,p),u=Math.round(x*SCALE)/SCALE,v=Math.round(y*SCALE)/SCALE
 const [a,b,h]=dest,key=[u,v,a,b,h].join(',')
 const terrain=w.terrain||w
 let cache=profiles.get(terrain)
 if(!cache||cache.rev!==terrain.rev){
  cache={rev:terrain.rev,lines:new Map()}
  profiles.set(terrain,cache)
 }
 let min=cache.lines.get(key)
 if(min==null){
  min=-Infinity
  const n=Math.ceil(SCALE*Math.hypot(u-a,v-b))
  for(let i=1;i<=n;i++){
   const f=i/n
   min=Math.max(min,h+(ground(a+f*(u-a),b+f*(v-b),w)-h)/f)
  }
  if(cache.lines.size>=512)cache.lines.delete(cache.lines.keys().next().value)
  cache.lines.set(key,min)
 }
 return z>min
}
// An occluder is only an ordering hint. Verify that the panel is still
// installed and recompute the exact intersection with each current ray.
// A miss runs the complete live scene, including buildings and terrain.
const blockers=new WeakMap()
function mirrorSight(w,c,light){
 const prior=blockers.get(c)
 let candidate,clear
 if(prior&&prior!==c&&(prior.k==='solar'||prior.k==='pv')&&w.cells.includes(prior)){
  const [u,v]=axes(light)
  candidate={o:center(prior),n:light,u,v,half:1.5}
 }
 return (p,d,end=Infinity)=>{
  if(candidate&&plateHit(candidate,p,d,end))return false
  clear??=sight(w,c,light,null,undefined,panel=>blockers.set(c,panel))
  return clear(p,d,end)
 }
}
export function mirrorBeam(w,c,sun=w.sun){
 const points=[]
 const o=center(c),disc=aperture(w,sun,o),target=destination(w,c),distance=Math.hypot(...delta(target,o))
 if(!disc||w.tip)return {normal:up,cosine:0,visible:0,kw:0,points,target,distance,incident:0,absorbed:0,reflected:0,spill:0}
 const light=deckSun(w,sun),normal=aim(o,light,target)
 const cosine=clamp(dot(light,normal)),[u,v]=axes(normal),clear=mirrorSight(w,c,light)
 const local=c.k==='reflector',ice=target!==RECEIVER
 const dest=ice?[NEAR_ICE.x,NEAR_ICE.y,iceHeight(w)]:surfacePoint(w,target)
 const reflectance=local?.82*opticalClear(c.plantDust)*(1-(c.damage||0)):MIRROR.reflectance
 const projected=ice?ICE_AREA*clamp((surfacePoint(w,o)[2]-dest[2])/distance):.64
 const capture=local?interception(distance,projected):1
 // Count incident light before tracing the outgoing path. A blocked
 // reflection still heats the optic and goes into the spill budget.
 let lit=0
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const p=[o[0]+(i*u[0]+j*v[0])*2/3,o[1]+(i*u[1]+j*v[1])*2/3,o[2]+(i*u[2]+j*v[2])*2/3]
  if(!clear(p,light))continue
  lit++
  if(clear(p,delta(target,p),1)&&(!local||aboveGround(w,p,dest)))points.push(p)
 }
 const visible=points.length/9,power=SOLAR*disc*MIRROR.area*cosine
 const incident=power*(lit/9)/1000,reflected=incident*reflectance
 const kw=Math.min(reflected,power*reflectance*visible*capture/1000)
 return {normal,cosine,visible,kw,points,target,distance,incident,absorbed:incident-reflected,reflected,spill:reflected-kw}
}

// Fixed faces. Return cosine times illuminated fraction including the disc.
export function sunFactor(w,c,sun=w.sun){
 if(w.tip)return 0
 const light=deckSun(w,sun)
 if(light[2]<=0)return 0
 const clear=sight(w,c,light),film=c.k==='film'
 const [x,y]=center(c),rows=film?6:2,dy=film?.5:Math.sqrt(BLOCK.window)/2
 const start=y+(film?filmOffset(c):-dy),z=c.z+(film?.2:.3)
 let lit=0
 for(let i=0;i<rows;i++)for(const side of [-1,1]){
  if(clear([x+side*(film?.2:dy/2),start+(i+.5)*dy,z],light))lit++
 }
 return light[2]*lit/(2*rows)*aperture(w,sun,[x,start+dy*rows/2,z])
}

export function thermalSight(w,c,b){
 const [x,y]=center(c),p=[x,y,c.z+.23]
 const d=delta([b.x,b.y,b.z-b.h/2],p)
 return Number(sight(w,c,w.sun?.vis?deckSun(w,w.sun):null,b)(p,d,1))
}
