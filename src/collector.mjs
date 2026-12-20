// Field implements. Positions in metres, +X points out of the nose.
// A shower is a set of mass-carrying parcels. The view reads these same
// trajectories. It never chooses a target point for the material.
import {MOON,SOIL,clamp,blade,cutDepth,wheel} from './physics.mjs'
import {addSoil,ground,terrainDelta,paved,sweepBlade,settleCut,SCALE,iceGrade} from './terrain.mjs'
import {deckGround,onDeck} from './building-space.mjs'
import {surveyed} from './lola.mjs'
import {ROVER,PLANT} from './power.mjs'
import {armTime} from './realism.mjs'
import {mixOre,REFERENCE_ORE,cutOre,MIX_DEPTH} from './geology.mjs'
import {parcelDust,bladeDust} from './deposition.mjs'
import {pose} from './sim.mjs'

export const tiltTime=w=>PLANT.place*armTime(w)
export const liftTime=w=>.425/(w.realism.arm?.03:.6)

// The ramp ends at the far edge of the physical garage floor.
export function hubGround(x,y,height){
 if(Math.abs(x+1)>=.615||y<=-3.15||y>=-1.35)return height
 const q=clamp((-y-2.87)/.28)
 return Math.max(height,-.002-.14*q*q*(3-2*q))
}

// Six wheel contact patches and Euler order agree with the displayed
// suspension. Ground in an Earth report is measured at the vehicle only.
export function chassisPlane(w,r){
 const hx=Math.cos(r.a),hy=Math.sin(r.a)
 let z=0,forward=0,side=0
 for(const u of [-.418,0,.418])for(const v of [-.457,.457]){
  const X=r.x+hx*u-hy*v,Y=r.y+hy*u+hx*v
  const h=hubGround(X,Y,w.terrain?.estimated?r.z??0:deckGround(X,Y,w))
  z+=h;forward+=u*h;side+=v*h
 }
 return {z:z/6-.02-(r.sink||0),pitch:-Math.atan(forward/(4*.418**2)),roll:Math.atan(side/(6*.457**2))}
}

// First raise the tray free of the fixed cradle, then extend its lip
// rearwards. A pair of linear jacks connects the floor to the chassis.
export function trayPose(progress){
 const u=clamp(Math.min(progress,1-progress)/.32)
 return {x:-.53-.31*clamp((u-.8)/.2),z:.6+1.03*u,angle:-.77*clamp((u-.75)/.25)}
}
function lip(r,plane,lateral){
 const {x,z}=trayPose(.5),a=r.a
 const y=lateral*Math.cos(plane.roll)-z*Math.sin(plane.roll)
 const h=lateral*Math.sin(plane.roll)+z*Math.cos(plane.roll)
 const u=x*Math.cos(plane.pitch)+h*Math.sin(plane.pitch)
 return {x:r.x+Math.cos(a)*u-Math.sin(a)*y,y:r.y+Math.sin(a)*u+Math.cos(a)*y,
  z:plane.z+h*Math.cos(plane.pitch)-x*Math.sin(plane.pitch)}
}
export const parcelAt=({x,y,z,vx,vy},t)=>({x:x+vx*t,y:y+vy*t,z:z-.5*MOON.g*t*t})
export const fallTime=height=>Math.sqrt(2*Math.max(0,height)/MOON.g)
const WIDTH=9,ROWS=16,RIM=1.245
function stream(r,plane,lane){
 const f=2*lane/(WIDTH-1)-1,v=.056*f,d=-.04*(1-f*f)
 return {...lip(r,plane,.23*f),vx:Math.cos(r.a)*d-Math.sin(r.a)*v,vy:Math.sin(r.a)*d+Math.cos(r.a)*v}
}
// Intersect the falling grain with the inclined deck plane in base
// coordinates, then test the clear internal rectangle of the grate.
export function throat(body,p){
 const a=body.local(p.x,p.y,p.z)
 const vz=body.local(p.x+p.vx,p.y+p.vy,p.z).z-a.z
 const g=MOON.g*body.normal
 if(a.z<RIM||g<=0)return null
 const t=body.normal===1?fallTime(a.z-RIM):(vz+Math.sqrt(vz*vz+2*g*(a.z-RIM)))/g
 const {x,y,z}=parcelAt(p,t),at=body.local(x,y,z)
 return Math.abs(at.x+2.7)<.881/2&&Math.abs(at.y+1.54)<.509/2?t:null
}
export function dumpPreview(w,r){
 const body=pose(w),plane=chassisPlane(w,r),centre=lip(r,plane,0)
 const aim=body.point(-2.7,-1.54,RIM)
 let hits=0
 if(w.equipment.sieve)for(let k=0;k<WIDTH;k++)if(throat(body,stream(r,plane,k))!=null)hits++
 return {fraction:hits/WIDTH,dx:centre.x-aim.x,dy:centre.y-aim.y}
}

export function startTip(r){
 r.tipping={progress:0,rows:0,parcel:r.load/(WIDTH*ROWS),frozen:(r.ice||0)/r.load,
  ore:r.ore??REFERENCE_ORE,fe:r.fe??14,air:[],caught:0,lost:0}
}
// Power advances the jacks and metering gate. If power is lost, all
// material already in flight continues under gravity on the world clock.
export function tipTick(w,r,dt){
 const q=r.tipping
 q.progress=Math.min(1,q.progress+dt/tiltTime(w))
 if(q.progress>=.32&&q.rows<ROWS){
  const plane=chassisPlane(w,r),body=pose(w)
  while(q.rows<ROWS&&q.progress>=.32+.36*(q.rows+.5)/ROWS){
   q.rows++
   for(let k=0;k<WIDTH;k++){
    const p=stream(r,plane,k)
    const kg=q.rows===ROWS&&k===WIDTH-1?r.load:q.parcel
    r.load-=kg
    if(r.ice)r.ice=q.frozen*r.load
    const drop=w.equipment.sieve?throat(body,p):null
    q.air.push({...p,kg,drop,start:w.t,last:0})
   }
  }
 }
 for(let n=q.air.length-1;n>=0;n--){
  const p=q.air[n],t=w.t-p.start
  if(p.drop!=null){
   if(t<p.drop)continue
   const ice=p.kg*q.frozen,dry=p.kg-ice
   w.rawOre=mixOre(w.raw,w.rawOre,dry,q.ore)
   w.rawFe=mixOre(w.raw,w.rawFe,dry,q.fe)
   w.raw+=dry;w.delivered+=dry;w.ice+=ice
   w.autoSieve=false
   q.caught+=p.kg
   parcelDust(w,pose(w),parcelAt(p,p.drop),p.kg,Math.hypot(p.vx,p.vy,MOON.g*p.drop))
  }else{
   const {x,y,z}=parcelAt(p,t)
   if(z>deckGround(x,y,w)){p.last=t;continue}
   // Refine the crossing of the actual 10 cm surface, including piles
   // from earlier grains. Use the existing conservative terrain stencil.
   let lo=p.last,hi=t
   for(let k=0;k<10;k++){
    const m=(lo+hi)/2,h=parcelAt(p,m)
    if(h.z>deckGround(h.x,h.y,w))lo=m
    else hi=m
   }
   const at=parcelAt(p,hi)
   parcelDust(w,pose(w),at,p.kg,Math.hypot(p.vx,p.vy,MOON.g*hi))
   addSoil(w,at.x,at.y,p.kg,ROVER.scoop.w)
   q.lost+=p.kg
   r.spilled=(r.spilled||0)+p.kg
  }
  q.air.splice(n,1)
 }
 return q.progress>=1&&!q.air.length
}

// At working speed leave enough thrust to compact the tyre tracks
// and climb the local slope. A jam, reverse motion or wheelspin with
// no forward progress cannot mine any soil.
export function bite(W,grade,soil,vmax,speed,drag,hardness=1){
 const {wheels,D,b,scoop}=ROVER
 const trial=wheel(W,clamp((vmax-speed)/Math.max(.15,vmax)),D,b,soil)
 const available=wheels*(trial.H-trial.Rc*drag)-grade
 return Math.min(scoop.d,cutDepth(Math.max(0,available)/hardness,scoop.w))
}
export const cutMass=(metres,depth,kgps,seconds)=>Math.min(kgps*seconds,
 Math.max(0,metres)*depth*ROVER.scoop.w*SOIL.rho)
export const resistance=depth=>blade(depth,ROVER.scoop.w)

// The two 0.40 m links straighten at the lowest wrist position.
// Use the shoulder, wrist and lip of assemblies.scoopAt and hardware.arm.
const lowest=.635-Math.sqrt(.8**2-.47**2-.02**2)-.125
export const hardnessAt=top=>Math.max(1,top/MIX_DEPTH)
export function bladeContact(w,r,thrust){
 const hx=Math.cos(r.a),hy=Math.sin(r.a),plane=chassisPlane(w,r)
 const x=r.x+hx*.88+hy*.11,y=r.y+hy*.88-hx*.11
 const width=ROVER.scoop.w,teeth=[],count=Math.round(width*SCALE)
 const c=Math.cos(plane.pitch),vertical=c*Math.cos(plane.roll),cross=c*Math.sin(plane.roll)
 const base=plane.z-.88*Math.sin(plane.pitch)-.11*cross,min=base+vertical*lowest
 let highest=-Infinity,hardness=1
 for(let i=0;i<count;i++){
  const v=(i-(count-1)/2)/SCALE,X=x-v*hy,Y=y+v*hx
  const z=ground(X,Y,w)-cross*v,top=-terrainDelta(X,Y,w)
  const hard=hardnessAt(top)
  if(z>min)hardness=Math.max(hardness,hard)
  highest=Math.max(highest,z)
  teeth.push({x:X,y:Y,z,top,hard})
 }
 const reach=Math.max(0,highest-min)
 const cut=thrust?bite(...thrust,hardness):ROVER.scoop.d
 const z=Math.max(min,highest-cut)
 let depth=0,force=0
 for(const t of teeth){
  t.depth=!surveyed(t.x,t.y)||onDeck(t.x,t.y,w)||paved(w,t.x,t.y)?0:Math.max(0,t.z-z)
  depth+=t.depth/count
  force+=resistance(t.depth)*t.hard/count
 }
 return {x,y,z,hx,hy,teeth,width,reach,depth,force,hardness,wrist:(z-base)/vertical+.125}
}

// Transfer only soil debited from the terrain. Use the local ore layers
// and ice grade under each strip. Spoil falls beside the two blade ends.
export function collectSweep(w,r,edge,metres){
 const mass=sweepBlade(w,edge,metres)
 if(!mass)return
 const loaded=Math.min(ROVER.cap-r.load,mass),excess=mass-loaded
 if(loaded>0){
  let ice=0,ore=0,fe=0
  for(const t of edge.teeth)if(t.depth){
   const kg=loaded*t.depth/(edge.depth*edge.teeth.length)
   const frozen=kg*iceGrade(t.x,t.y,w.seed)
   ice+=frozen
   ore+=(kg-frozen)*cutOre(w,t.x,t.y,t.top,t.top+t.depth)
   fe+=(kg-frozen)*cutOre(w,t.x,t.y,t.top,t.top+t.depth,'fe')
  }
  const dry=loaded-ice,prior=r.load-(r.ice||0)
  r.ore=mixOre(prior,r.ore,dry,ore/dry)
  r.fe=mixOre(prior,r.fe,dry,fe/dry)
  if(ice)r.ice=(r.ice||0)+ice
  r.load+=loaded
 }
 if(excess>0){
  const radius=edge.width/2
  for(const sign of [-1,1]){
   const v=sign*(edge.width/2+radius/2)
   addSoil(w,edge.x-edge.hy*v,edge.y+edge.hx*v,excess/2,radius)
  }
  r.overflowKg=(r.overflowKg||0)+excess
 }
 r.cutDepth=edge.depth
 r.cutWrist=edge.wrist
 r.cutTravel=(r.cutTravel||0)+metres
 if(r.cutTravel>=1/SCALE){
  settleCut(w,edge.x-edge.hx*edge.width/2,edge.y-edge.hy*edge.width/2,edge.width)
  r.cutTravel-=1/SCALE
 }
 bladeDust(w,r,pose(w),mass,edge.x,edge.y)
}
