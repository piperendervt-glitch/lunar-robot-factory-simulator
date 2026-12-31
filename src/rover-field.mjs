import {parkShade} from './park-space.mjs'
import {terrainLight,sky,groundTemperature} from './physics.mjs'
import {ATLAS} from './lola.mjs'
import {polarIndex} from './atlas-terrain.mjs'
import {shearDust} from './deposition.mjs'
import {lampRequest,cameraRate,LAMP_WATTS} from './lighting.mjs'
import {ground,roadFactor,paved} from './terrain.mjs'
import {shelter} from './building-space.mjs'
import {roadSoil,coldLoad,routeHeight,routeKnownAt} from './traverse.mjs'
import {chassisPlane,mastStowed} from './chassis.mjs'
import {vehicle,vehicleMass,capacity,panelHeight,solarWatts,dustDepth,trackerWatts,batteryKW,roadPoint,parkedHours} from './rover.mjs'

// Sample the receiver position on the same grid as the driving lamps.
// Do not turn a downlinked, estimated ground plane into an illuminated one.
const samples=new WeakMap(),receivers=new WeakMap()
export function receiver(w,r,sun){
 const m=vehicle(r),x=Math.round(2*r.x)/2,y=Math.round(2*r.y)/2
 if(m.mount!=='side'&&mastStowed(r))return 0
 // Each vehicle retains only its current receiver site. Deck changes
 // invalidate roofs, terrain edits invalidate height, and a buried room
 // can lose cover on a foundation failure without changing the deck.
 let p=receivers.get(r)
 if(!p||p.x!==x||p.y!==y||p.m!==m||p.t!==w.terrain||p.rev!==w.terrain?.rev||
    p.deck!==w.rev||p.parts!==w.buildings||p.n!==w.buildings?.length||
    p.rooms!==w.habitats||p.count!==w.habitats?.length||p.room?.broken!==p.broken){
  const room=w.habitats?.find(h=>h.method&&h.x===x&&h.y===y)
  const dark=!!(ATLAS.psr[polarIndex(x,y)]||shelter(w,x,y))
  p={x,y,m,t:w.terrain,rev:w.terrain?.rev,deck:w.rev,parts:w.buildings,n:w.buildings?.length,
   rooms:w.habitats,count:w.habitats?.length,room,broken:room?.broken,dark,z:dark?0:ground(x,y,w)+panelHeight(m)}
  receivers.set(r,p)
 }
 return p.dark||parkShade(w,x,y,p.z,sun)?0:terrainLight(sun,x,y,p.z,w)
}
export function roverSolar(w,r,sun){
 if(w.terrain?.estimated)return r.solar||0
 const m=vehicle(r)
 if(!m.panels||!sun||!w.terrain||!Number.isFinite(r.x))return 0
 const vis=receiver(w,r,sun)
 if(!vis)return 0
 let p=samples.get(r)
 if(!p||p.t!==w.terrain||p.rev!==w.terrain.rev||p.deck!==w.rev||p.x!==r.x||p.y!==r.y||p.a!==r.a){
  const {pitch,roll}=chassisPlane(w,r)
  p={t:w.terrain,rev:w.terrain.rev,deck:w.rev,x:r.x,y:r.y,a:r.a,pitch,roll}
  samples.set(r,p)
 }
 return solarWatts(m,sun,r.a,vis,dustDepth(r),p.pitch,p.roll)
}

// Reverse the same polyline. Use a loaded return as the conservative
// reference for an outbound mining order. No excavation or dock dwell.
export function estimatePath(world,r,points){
 // Predict light and temperature against orbital relief. The real
 // crater seed must not leak through the range or battery forecast.
 const w=world.terrain?.rough?{...world,terrain:{...world.terrain,rough:null}}:world
 const m=vehicle(r),mass=vehicleMass(r)
 let seconds=0,climb=0,length=0,lit=0,depth=dustDepth(r)
 function leg(path,payload,initial){
  let wh=0,peak=0
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
   if(!d)continue
   const count=Math.ceil(d/Math.max(4,d/64)),dist=d/count
   let z=routeHeight(world,a.x,a.y)
   for(let j=1;j<=count;j++){
    const h=routeHeight(world,a.x+dx*j/count,a.y+dy*j/count)
    const x=a.x+dx*(j-.5)/count,y=a.y+dy*(j-.5)/count
    const shade=sky(w.t+seconds,undefined,w)
    const eye=ground(x,y,w)+.5
    const vis=parkShade(w,x,y,eye,shade)?0:terrainLight(shade,x,y,eye,w)
    const head=m.lamps?lampRequest(r.lights?.head??'linked',true,vis):0
    const known=routeKnownAt(world,x,y)
    const rate=(m.camera?cameraRate(vis,head):.5)*(known?1:.5)
    const drive=roadPoint(m,mass+payload,(h-z)/dist,w.realism.drive,roadSoil(known?roadFactor(w,x,y):0),r.machine?.efficiency,rate)
    if(!drive.speed)return {wh:Infinity,peak:Infinity}
    const dt=dist/drive.speed,sun=sky(w.t+seconds+dt/2,undefined,w)
    // Two wheels each capture 3/2 of the shear dose on one end.
    // Average the front and rear optics, sampling at mid-segment.
    const increase=1.5*shearDust(m,drive.sink,drive.slip*drive.rim*dt,paved(w,x,y)?.1:1)
    const at={x,y,a:Math.atan2(dy,dx),spec:r.spec,dust:{front:depth,rear:depth+increase}}
    const solar=roverSolar(w,at,sun)
    depth+=increase
    const heat=m.heater?coldLoad(groundTemperature(sun,x,y,w),vis,0):0
    const lamps=head*LAMP_WATTS.head+(m.lamps&&r.lights?.work===true?LAMP_WATTS.work:0)
    const kw=batteryKW(solar-trackerWatts(m,solar)-drive.watts-heat-lamps-(r.machine?.watts||0))
    wh=Math.max(wh-kw*dt/3.6,initial-capacity(r)*1000)
    peak=Math.max(peak,wh)
    length+=dist;lit+=vis*dist;seconds+=dt;climb+=Math.max(0,h-z)
    z=h
   }
  }
  return {wh,peak}
 }
 const stored=r.kwh*1000,first=leg(points,r.load,stored),distance=length,outSeconds=seconds
 // Sample the destination before integrating the return. The parked
 // estimate uses the last outbound heading and predicted panel fouling.
 const end=points.at(-1),prev=points.at(-2)??end
 const arrival=sky(w.t+seconds,undefined,w),remaining=Math.max(0,stored-first.wh)
 const at={x:end.x,y:end.y,a:Math.atan2(end.y-prev.y,end.x-prev.x),spec:r.spec,dust:{front:depth,rear:depth}}
 const surface=groundTemperature(arrival,at.x,at.y,w),solar=roverSolar(w,at,arrival)
 const cover=shelter(w,at.x,at.y)?.thermal??1
 const psr=!!ATLAS.psr[polarIndex(at.x,at.y)]
 const stay=parkedHours(m,remaining/1000,surface,solar,cover)
 const second=leg([...points].reverse(),m.cap,remaining)
 const stranded=first.peak>stored
 return {distance,climb,sun:length?lit/length:0,out:first.peak,back:second.peak,seconds,outSeconds,
  psr,stay,stranded,short:stranded||second.peak>Math.min(1000*capacity(r),remaining)}
}
