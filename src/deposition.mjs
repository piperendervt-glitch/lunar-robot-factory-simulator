// Optical dust depth is accumulated by the fixed-step simulation. No camera,
// frame clock or random seed enters the exposure of an object.
import {MOON,SOIL,clamp,supplyHeight,SUPPLY} from './physics.mjs'
import {ground,excavate,paved} from './terrain.mjs'
import {slabAt,thickness,FIRED} from './slabs.mjs'
import {filmOffset,mirrorBeam} from './solar.mjs'
import {fallout} from './impact.mjs'
import {towerHub} from './ridge.mjs'
import {bodies} from './yards.mjs'
import {record} from './incidents.mjs'

export const DESCENT_JETS=[[-6.2,-1.03],[-6.2,1.03],[-.85,-1.03],[-.85,1.03]]
export const supplyRing=scale=>.6*scale
// Outer root of H(d)=0 at the original surface, measured from the nozzle.
const speed=9,slope=.25
export const supplyReach=scale=>supplyRing(scale)+speed**2/MOON.g*(slope+Math.sqrt(slope**2+.1*MOON.g/speed**2))

// Separate the slow, opaque fan seen in the last seconds of the film
// from the fast, dilute sheet of fragments swept out at final contact.
// Angular distribution is uniform in azimuth and launch slope dz/dr.
export const EJECTA={speed:80,slope:.34,kg:25,loose:.04}
export const fastReach=(v=EJECTA.speed,a=EJECTA.slope)=>2*v*v*a/MOON.g
// The plume of the giant class. Its engines burn as hard as 57 small
// pods, so the grains keep more of the gas speed. Published speeds run from
// 300 m/s to 2 km/s (arXiv 2104.06248). The slowest is used here, at three
// degrees, and the mass blown out follows the landed mass. Both assumed.
export const GIANT={speed:300,slope:.052,kg:EJECTA.kg*SUPPLY.giant.landed/SUPPLY.small.landed,core:12,spread:8.7}
// Dry ship and a full ascent charge over the landed mass.
export const LIFTOFF=.75
export const sheet=l=>l.tier==='giant'?GIANT:EJECTA
const fired=(w,x,y)=>{
 const e=slabAt(w,x,y)
 return e&&!e.hurt?e:null
}
// Thin tiles under the jets lift and break: the centre of a pad for this
// class needs the full thickness.
export const slabHolds=(w,l)=>{
 for(let i=0;i<13;i++){
  const r=i?GIANT.core-.5:0,a=i*Math.PI/6,x=l.x+r*Math.cos(a),y=l.y+r*Math.sin(a),e=fired(w,x,y)
  if(!e)continue
  const c=Math.cos(e.a),s=Math.sin(e.a),X=x-e.x,Y=y-e.y
  if(thickness(e,X*c+Y*s,Y*c-X*s)<FIRED.thick-1e-9)return false
 }
 return true
}
// Equal shares of the lifted soil. 85% leaves within 12 m of the axis.
const wide=new WeakMap()
function wideScour(w,l){
 if(!w.terrain?.slabs)return 1
 const key=[l.x,l.y,w.terrain.workRev,w.terrain.slabs.map(e=>e.stage+(e.hurt||'')).join()].join('/')
 const old=wide.get(w.terrain)
 if(old?.key===key)return old.share
 let loose=0
 const hold=slabHolds(w,l)
 for(let i=0;i<12;i++){
  const r=GIANT.spread*Math.sqrt(-Math.log(1-(i+.5)/12))
  for(let k=0;k<16;k++){
   const a=(k+.5*(i%2))*Math.PI/8
   loose+=hold&&fired(w,l.x+r*Math.cos(a),l.y+r*Math.sin(a))?EJECTA.loose:1
  }
 }
 const share=loose/192
 wide.set(w.terrain,{key,share})
 return share
}
// Coverage of the scour ring by actually delivered sections. The residual
// includes loose grit on the blocks. A damaged apron loses its benefit.
export function scour(w,l){
 if(l.tier==='giant')return wideScour(w,l)
 const pads=[w.port,...(w.aprons||[])].filter(p=>p?.tiles&&!p.damage)
 if(!pads.length&&!w.terrain?.slabs)return 1
 let loose=0
 const r=supplyRing(SUPPLY[l.tier].scale)
 for(let i=0;i<48;i++){
  const angle=i*Math.PI/24,x=l.x+r*Math.cos(angle),y=l.y+r*Math.sin(angle)
  const pad=pads.find(p=>{
   const u=Math.floor((x-p.x)/1.2+1.5),v=Math.floor((y-p.y)/1.2+1.5)
   return u>=0&&v>=0&&u<3&&v<3&&3*v+(v===1?2-u:u)<p.tiles
  })
  loose+=pad?pad.sealed?0:EJECTA.loose:fired(w,x,y)?EJECTA.loose:1
 }
 return loose/48
}

// Minimum launch slope to clear every intervening terrain sample.
// Include cuts and berms without treating a completed job as a shield.
export function screenSlope(w,origin,ux,uy,d,v,low=0){
 const {x,y,z}=origin
 for(let s=.2;s<d;s+=s<12?.1:s<50?.5:2){
  low=Math.max(low,(ground(x+ux*s,y+uy*s,w)-z)/s+MOON.g*s/(2*v*v))
 }
 // A 2 m steel-faced crest acts only on rays crossing its actual plane.
 for(const a of w?.aprons||[])if(a.wall&&!a.damage){
  const b=a.wall,den=ux*b.u+uy*b.v
  if(Math.abs(den)<1e-10)continue
  const s=((b.x-x)*b.u+(b.y-y)*b.v)/den
  if(s>0&&s<d&&Math.abs((x+ux*s-b.x)*b.v-(y+uy*s-b.y)*b.u)<=1)
   low=Math.max(low,(ground(b.x,b.y,w)+.6-z)/s+MOON.g*s/(2*v*v))
 }
 return low
}

// Fraction of a strip penetrated by the sheet. normal is the actual
// exposed face normal. A round detector uses its projected aperture.
export function intercept({kg,d,z,height,area,normal,ux,uy,limit,low=0,v=EJECTA.speed,a=EJECTA.slope,tilt=0}){
 const sag=MOON.g*d/(2*v*v),mid=z/d+sag
 const from=Math.max(low,mid-height/(2*d)),to=Math.min(a+tilt,mid+height/(2*d))
 const fraction=clamp((to-from)*d/height)
 const gradient=(to+from)/2-2*sag
 const projection=normal?Math.abs(normal[0]*ux+normal[1]*uy+normal[2]*gradient):1
 const caught=kg*fraction*area*projection/(2*Math.PI*a*d*d)
 const energy=caught*v*v*(1+gradient*gradient)/2
 const damage=-Math.expm1(-energy/(area*limit))
 return {fraction,projection,caught,energy,damage,tau:.01*caught/area}
}

const impulse=(w,l)=>({
 x:l.x,y:l.y,z:ground(l.x,l.y,w)+.05,t:w.t,
 kg:(l.tier==='giant'?GIANT.kg:EJECTA.kg*SUPPLY[l.tier].scale**2)*scour(w,l)*(l.thrust??1),
 ...(l.tier==='giant'?{v:GIANT.speed,a:GIANT.slope,...lay(w,l)}:{})
})
// The thin sheet hugs the ground it leaves, so it follows its slope.
function lay(w,l){
 const r=GIANT.core,h=(u,v)=>ground(l.x+u,l.y+v,w)
 return {gx:(h(r,0)-h(-r,0))/(2*r),gy:(h(0,r)-h(0,-r))/(2*r)}
}
export function startPlume(w,l){
 slowScreens.delete(l)
 const q=impulse(w,l)
 if(l.tier==='giant'&&!slabHolds(w,l)){
  const e=fired(w,l.x,l.y)||fired(w,l.x+GIANT.core-.5,l.y)
  if(e){
   e.hurt=1;w.terrain.workRev=(w.terrain.workRev||0)+1
   record(w,'failure','slab'+e.id,'plume')
  }
 }
 if(l.hydro)w.port.hydroReused=(w.port.hydroReused||0)+1
 if(!q.kg){
  w.port.cleanLandings=(w.port.cleanLandings||0)+1
  return
 }
 ;(w.plumes??=[]).push(q)
 // Record the source debit even though diffuse returns do not make
 // a new surveyable stock. The depth stencil is common to excavation.
 if(!slabAt(w,l.x,l.y))excavate(w,q,q.kg,1.2*SUPPLY[l.tier].scale)
 w.scoured=(w.scoured||0)+q.kg
}

// Process each vertical strip once as the front reaches it. Keep the
// same receiver definitions for the quote and the moving world.
function fastSheet(w,body,q,sun,apply){
 const risk={pv:0,film:0,radiator:0,optics:0,rover:0}
 const rotate=(n,at=body)=>{
  const up=at.point(0,0,0),p=at.point(...n)
  return [p.x-up.x,p.y-up.y,p.z-up.z]
 }
 const light=[sun.x,sun.y,sun.z],v=q.v||EJECTA.speed,spread=q.a||EJECTA.slope
 let open=0,hit=0,joules=0,caught=0
 const age=w.t-q.t
 const face=(type,p,height,area,normal,limit,owner,key='damage')=>{
  const d=Math.max(1,distance(q,p))
  if(apply){
   if(d>v*age+1e-7)return
   if(type==='rover'){
    // Even a moving vehicle is crossed at most once. The pod's
    // recently disembarked collectors start behind the passing front.
    const id=w.rovers.indexOf(owner)
    if(q.passed?.[id]||d<v*(age-1/30)-.1)return
    ;(q.passed??={})[id]=true
   }else if(d<=v*(age-1/30)+1e-7)return
  }
  const ux=(p.x-q.x)/d,uy=(p.y-q.y)/d
  const tilt=q.a?q.gx*ux+q.gy*uy:0
  const low=screenSlope(w,q,ux,uy,d,v,tilt)
  const args={kg:q.kg,d,z:p.z-q.z,height,area,normal,ux,uy,limit,v,a:spread,tilt}
  const exposed=intercept({...args,low})
  if(!apply)open+=intercept({...args,low:tilt}).caught
  if(!exposed.caught)return
  hit++
  joules+=exposed.energy;caught+=exposed.caught
  risk[type]=type==='radiator'?1-(1-risk[type])*(1-exposed.damage):Math.max(risk[type],exposed.damage)
  if(!apply)return
  if(typeof owner==='number')owner=((w.arrays??={})[owner]??={})
  owner[key]=1-(1-(owner[key]||0))*(1-exposed.damage)
  if(type==='pv'||type==='film'||owner.k==='mirror'||owner.k==='reflector'){
   const nodes=owner.plantDust??=Array(8).fill(0)
   for(let i=0;i<8;i++)nodes[i]+=exposed.tau
  }else if(type==='rover')collector(owner).front+=exposed.tau
 }
 for(let i=0;i<=w.equipment.solar;i++)if(i||!w.equipment.reactor||w.realism?.remote)
  face('pv',body.point([-1.93,-4.43,-7.55][i],i?2.77:2.07,i?2.07:2.46),i?2:1.28,i?6:2.45,light,1000,i)
 for(const {cells,body:at} of bodies(w,body))for(const c of cells){
  const x=c.x+(c.slide?.x||0),y=c.y+(c.slide?.y||0)
  if(c.k==='solar'||c.k==='pv')face('pv',at.point(x,y,c.z+1.94),2,6,light,1000,c)
  if(c.k==='film')face('film',at.point(x,y+filmOffset(c)+1.5,c.z+.2),.02,2.4,rotate([0,0,1],at),50,c)
  if(c.k==='mirror'||c.k==='reflector')face('optics',body.point(x,y,c.z+1.94),2,4,rotate(mirrorBeam(w,c,sun).normal),200,c)
 }
 for(const t of w.park?.units||[])if(t.ready)
  face('pv',{x:t.x,y:t.y,z:t.baseZ+20},20,240,light,1000,t)
 if(w.winter?.towers.length)for(const t of w.winter.towers)if(t.ready)
  face('pv',{x:t.x,y:t.y,z:towerHub(w,t)},2,6,light,1000,t)
 // The two doors have separate projections and share the rejection loop.
 for(const sign of [-1,1])
  face('radiator',body.point(-6.7,sign*1.55,3.9),2,11,rotate([0,.6*sign,.8]),1500,w,'radiatorDamage')
 if(w.equipment.science)face('optics',body.point(-1,-2.1,2.155),.2,.04,null,200,w,'opticsDamage')
 for(const r of w.rovers){
  // A collector arriving in this pod is still behind the closed cargo
  // shell when the leading sheet crosses the nozzle ring.
  const ship=r.ramp&&w.landers[r.ramp.index]
  if(ship&&ship.x===q.x&&ship.y===q.y)continue
  face('rover',{x:r.x,y:r.y,z:ground(r.x,r.y,w)+.4},.8,.8,null,2000,r)
 }
 return {risk,hit,joules,caught,shielded:open?clamp(1-caught/open):0}
}
export function plumeForecast(w,body,l,sun=w.sun){
 const q=impulse(w,l)
 return {...fastSheet(w,body,q,sun,false),kg:q.kg,scour:scour(w,l),reach:fastReach(sheet(l).speed,sheet(l).slope),
  seconds:Math.hypot(l.x,l.y)/sheet(l).speed}
}
export function advancePlumes(w,body){
 for(const q of w.plumes)fastSheet(w,body,q,w.sun,true)
 // The entire driveable region fits inside a 1.8 km diagonal.
 w.plumes=w.plumes.filter(q=>(w.t-q.t)*(q.v||EJECTA.speed)<1800)
}

// Integral of the four engines' common emission ramp in the landing film.
// The simulator starts after touchdown, even when the film is skipped.
export function plumeSeconds(t){
 const start=3.85*(1-Math.sqrt(3/8.6))
 const emitted=t=>{
  const u=clamp((t-1.5)/1.5)
  return 1.5*(u**3-.5*u**4)+Math.max(0,t-3)
 }
 return emitted(clamp(t,start,3.85))-emitted(start)
}
export const landingDust=()=>({landing:plumeSeconds(3.85)})
const cloud=w=>(w.dust??=landingDust())
const collector=r=>(r.dust??={rear:0,front:0,scoop:0})

// Four lower and four upper receivers per object. Coordinates are fixed in
// deck space for the lander, in part space for a frame or a sliding machine.
// Bounds are the feet, garage mouth, hopper grate, frame posts and machine base.
const ship=[-6.88,-1.69,.05,4.95,3.38,1],garage=[-1.64,-2.9,0,1.28,1.55,1.54]
const hopper=[-3.18,-1.835,.83,.96,.59,.415],plant=[-.46,-.46,0,.92,.92,.74]
const blanket=[-.4,0,0,.8,3,.2]
const frame=h=>[-.445,-.445,-h,.89,.89,h]
const g=MOON.g
// Highest parabola through a horizontal radius d from any launch angle
// at speed v. A smooth taper assigns the least dose near the range limit.
export const envelope=(v,d)=>v*v/(2*g)-g*d*d/(2*v*v)
function jet(d,z,v,slope){
 const top=.05+slope*d-g*d*d/(2*v*v)
 return top>0?clamp(1-z/top)/(1+d*d):0
}
// Cache the height mask during the short powered approach. Recheck
// whenever either the antenna/structure or the terrain changes.
const slowScreens=new WeakMap()
function lowFan(w,x,y,z,p,d,v,scale){
 const ring=supplyRing(scale),r=Math.max(0,d-ring),h=p.z-z
 const optical=jet(r,h,v,slope)
 if(!optical||!r)return optical
 let screen=slowScreens.get(w.order)
 if(screen?.rev!==w.terrain.rev){
  screen={rev:w.terrain.rev,receivers:new Map()}
  slowScreens.set(w.order,screen)
 }
 const key=p.x+','+p.y
 let low=screen.receivers.get(key)
 if(low==null){
  const ux=(p.x-x)/d,uy=(p.y-y)/d
  low=screenSlope(w,{x:x+ring*ux,y:y+ring*uy,z:z+.05},ux,uy,r,v)
  screen.receivers.set(key,low)
 }
 const required=(h-.05)/r+g*r/(2*v*v)
 return optical*clamp((slope-Math.max(required,low))/(slope-required))
}
function spray(w,body,x,y,z,dose,v,scale=0){
 if(!(dose>0))return
 const source=body.local(x,y,z),rise=v*v/(2*g)
 const range=scale?supplyReach(scale):2*rise
 function expose(owner,key,b,X=0,Y=0,Z=0,at=body,from=source){
  // Reject distant objects before testing each corner in world coordinates.
  const dx=Math.max(0,Math.abs(from.x-X-b[0]-b[3]/2)-b[3]/2)
  const dy=Math.max(0,Math.abs(from.y-Y-b[1]-b[4]/2)-b[4]/2)
  if(dx*dx+dy*dy>(range+Math.max(0,from.z-Z-b[2]))**2)return
  for(let i=0;i<8;i++){
   const p=at.point(X+b[0]+(i&1?b[3]:0),Y+b[1]+(i&2?b[4]:0),Z+b[2]+(i&4?b[5]:0))
   const d=Math.hypot(p.x-x,p.y-y),h=p.z-z
   const fraction=scale?lowFan(w,x,y,z,p,d,v,scale):clamp((envelope(v,d)-h)/rise)/(1+d*d+h*h)
   if(fraction>0)(owner[key]??=Array(8).fill(0))[i]+=dose*fraction
  }
 }
 const a=cloud(w)
 expose(a,'ship',ship);expose(a,'garage',garage)
 if(w.equipment.sieve)expose(a,'hopper',hopper)
 for(const t of w.park?.units||[])if(t.ready&&Math.hypot(t.x-x,t.y-y)<range+12){
  const p=body.local(t.x,t.y,t.baseZ+20)
  expose(t,'plantDust',[-6,-.1,-10,12,.2,20],p.x,p.y,p.z)
 }
 if(w.winter?.towers.length)for(const t of w.winter.towers)if(t.ready&&Math.hypot(t.x-x,t.y-y)<range+2){
  const p=body.local(t.x,t.y,towerHub(w,t))
  expose(t,'plantDust',[-1.5,-.1,-1,3,.2,2],p.x,p.y,p.z)
 }
 for(const {cells,body:at} of bodies(w,body)){
  const from=at===body?source:at.local(x,y,z)
  for(const c of cells){
   expose(c,'dust',frame(c.h),c.x,c.y,c.z,at,from)
   if(c.k)expose(c,'plantDust',c.k==='film'?blanket:plant,c.x+(c.slide?.x||0),c.y+(c.slide?.y||0)+(c.k==='film'?filmOffset(c):0),c.z,at,from)
  }
 }
}

// Dose is optical depth, not a second withdrawal from the terrain or bin.
// Nominal 0.001 per kg moved by the bucket. A rolling grouser is in direct
// contact with sheared soil. Assume threefold capture there, uncalibrated.
const perKg=.001
export const trailingAxle=v=>v>=0?-.418:.418
export const onGarageFloor=(x,y)=>Math.abs(x+1)<.615&&y> -2.9&&y< -1.35
export const shearDust=(rover,sink,shear,factor)=>perKg*SOIL.rho*rover.wheels*rover.b*sink*shear*factor
export function wheelDust(w,r,body,dt,rover){
 const shear=Math.abs(r.slip*r.w)*dt
 if(!shear)return
 r.dustFactor=paved(w,r.x,r.y)?.1:1
 const amount=shearDust(rover,r.sink,shear,r.dustFactor)
 const forward=r.v>=0,hx=Math.cos(r.a),hy=Math.sin(r.a),rear=trailingAxle(r.v)
 for(const side of [-.457,.457]){
  const x=r.x+rear*hx-side*hy,y=r.y+rear*hy+side*hx
  if(onGarageFloor(x,y))continue
  collector(r)[forward?'rear':'front']+=3*amount/2
  spray(w,body,x,y,ground(x,y,w)+.04,amount/2,Math.SQRT2*Math.abs(r.w))
 }
}
export function bladeDust(w,r,body,kg,x,y){
 if(!kg)return
 // Only cutting wears the edge. Dust from a plume or electrostatic
 // deposition on the scoop must not be credited as excavated soil.
 if(w.realism?.wear)r.cutKg=(r.cutKg||0)+kg
 collector(r).scoop+=perKg*kg
 spray(w,body,x,y,ground(x,y,w)+.05,perKg*kg,1.5)
}
export function intakeDust(w,body,r){
 // Legacy benchmark trajectories use the pre-v30 exposure convention.
 // The moving tray uses parcelDust below at actual impact.
 const p=body.point(-2.7,-1.54,1.245),flight=1.88,hx=Math.cos(r.a),hy=Math.sin(r.a)
 const x=r.x+.023*hx+.19*hy,y=r.y+.023*hy-.19*hx,z=ground(r.x,r.y,w)+.74-r.sink
 const speed=Math.hypot(x-p.x,y-p.y)/flight,vz=(p.z-z)/flight+g*flight/2
 spray(w,body,x,y,z,perKg*r.load/2,Math.hypot(speed,vz))
 spray(w,body,p.x,p.y,p.z,perKg*r.load/2,Math.hypot(speed,vz-g*flight))
}
export function parcelDust(w,body,at,kg,speed){
 if(speed>0)spray(w,body,at.x,at.y,at.z,perKg*kg,speed)
}
export function supplyDust(w,body,left,dt){
 const {x,y,tier}=w.order,height=supplyHeight(left)
 if(left>0&&height<4)spray(w,body,x,y,ground(x,y,w),scour(w,w.order)*Math.min(dt,left)*(1-height/4),speed,SUPPLY[tier].scale)
}

// The annuli cross the horizontal footprints of the receivers. Test the
// live positions each step: a moving collector can miss or enter a ring.
function receivers(w,body,visit){
 const deck=(type,key,x,y,z,owner=w,at=body)=>visit(type,key,at.point(x,y,z),owner)
 deck('base','ship',-4.4,0,1.61)
 deck('base','garage',-1,-2.1,.8)
 if(w.equipment.sieve)deck('base','hopper',-2.7,-1.54,1.245)
 for(let i=0;i<=w.equipment.solar;i++)if(i||!w.equipment.reactor||w.realism?.remote)
  deck('pv',i,[-1.93,-4.43,-7.55][i],i?2.77:2.07,i?2.07:2.46)
 for(const {cells,body:at} of bodies(w,body))for(const c of cells){
  deck('base','dust',c.x,c.y,c.z-c.h/2,c,at)
  if(!c.k)continue
  const film=c.k==='film',solar=c.k==='solar'||c.k==='pv'||c.k==='reflector'
  deck(film||solar?'pv':'base','plantDust',c.x+(c.slide?.x||0),
   c.y+(c.slide?.y||0)+(film?filmOffset(c)+1.5:0),c.z+(film?.2:solar?1.94:.37),c,at)
 }
 for(const t of w.park?.units||[])if(t.ready)visit('pv','plantDust',t,t)
 if(w.winter?.towers.length)for(const t of w.winter.towers)if(t.ready)visit('pv','plantDust',t,t)
 for(const r of w.rovers)visit('rover','',r,r)
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function exposed(w,body,hit){
 const risk={}
 receivers(w,body,(type,key,p)=>{
  const d=distance(p,hit)
  if(d<=hit.reach)risk[type]=Math.min(risk[type]??Infinity,d)
 })
 return risk
}
export function impactDust(w,body,hit,age,dt){
 const sample=fallout(hit,age,dt)
 receivers(w,body,(type,key,p,owner)=>{
  const q=sample(distance(p,hit))
  if(!q?.kg)return
  const tau=.01*q.kg
  const damage=(part,limit)=>{
   part.damage=1-(1-(part.damage||0))*Math.exp(-q.joules/limit)
   hit.damage[type]=Math.max(hit.damage[type]||0,part.damage)
  }
  if(type==='rover'){
   const a=collector(owner)
   a.rear+=tau/2;a.front+=tau/2;a.scoop+=tau
   damage(owner,2000)
   return
  }
  if(typeof key==='number'){
   owner=((w.arrays??={})[key]??={});key='plantDust'
  }
  if(type==='pv')damage(owner,owner.k==='reflector'?200:1000)
  if(key==='ship')damage(w,5000)
  const part=owner===w?cloud(w):owner
  const nodes=part[key]??=Array(8).fill(0)
  for(let i=0;i<8;i++)nodes[i]+=tau
 })
}

// Interpolate the same attached receivers after a slide, a drop or a reload.
function sample(q,b,x,y,z){
 if(!q)return 0
 // Above the last receiver interpolate towards zero over one more spacing,
 // otherwise a splash on a leg would also paint the top of the spacecraft.
 const u=clamp((x-b[0])/b[3]),v=clamp((y-b[1])/b[4]),a=Math.max(0,(z-b[2])/b[5])
 if(a>=2)return 0
 const layer=i=>(q[i]*(1-u)+q[i+1]*u)*(1-v)+(q[i+2]*(1-u)+q[i+3]*u)*v
 return a>1?layer(4)*(2-a):layer(0)*(1-a)+layer(4)*a
}
export const coverage=tau=>1-Math.exp(-tau)
const stamps=new WeakMap()
// Every wheel turn adds a trace of dust, but repainting thousands of
// vertices is only visible once coverage can move by a half of one 8-bit
// step. Coverage never changes faster than dose, so comparing the dose with
// the last painted one bounds the error. Cleaning is always shown at once.
const VISIBLE_DOSE=1/512
const unseen=(prev,next)=>prev?.length===next.length&&
 next.every((v,i)=>v===prev[i]||v>0&&prev[i]>0)&&
 next.reduce((n,v,i)=>n+Math.abs(v-prev[i]),0)<VISIBLE_DOSE
// The share of each dose that a vertex receives never changes. Vertices of one
// share have one coverage: thousands on a wheel need only some dozens.
const shares=new WeakMap()
function doseShares(p,kind){
 const known=shares.get(p)
 if(known?.kind===kind)return known
 const part=[],index=new Uint32Array(p.count),seen=new Map()
 for(let i=0;i<p.count;i++){
  let a,b,c=0
  if(kind==='wheel')a=b=clamp(Math.hypot(p.getX(i),p.getY(i))/.16)
  else if(kind==='scoop'){a=b=0;c=1}
  else{
   // Local +X points forward. The lower tub and trailing bogies see most
   // wheel splash. The front and the cargo rim collect bucket spill.
   const x=p.getX(i),z=p.getZ(i),low=clamp((.71-z)/.53),aft=clamp(.5-x)
   a=low*(.25+.75*aft);b=low*(1-.75*aft)
   c=.5*low*(1-aft)+.3*clamp(1-Math.abs(z-.64)/.12)*aft
  }
  const key=a+','+b+','+c
  let k=seen.get(key)
  if(k==null){seen.set(key,k=part.length/3);part.push(a,b,c)}
  index[i]=k
 }
 const next={kind,part,index}
 shares.set(p,next)
 return next
}
export function stain(geometry,kind,owner,opt={}){
 if(kind==='array'){
  const tau=owner.plantDust?.[0]||0
  if(stamps.get(geometry)===tau)return
  stamps.set(geometry,tau)
  const {dust}=geometry.attributes
  dust.array.fill(coverage(tau));dust.needsUpdate=true
  return
 }
 const rover=kind==='rover'||kind==='wheel'||kind==='scoop'
 const hull=kind==='ship'||kind==='leg'||kind==='foot'
 const a=owner.dust
 const b=hull?ship:kind==='frame'?frame(owner.h):kind==='plant'?(owner.k==='film'?blanket:plant):kind==='hopper'?hopper:garage
 const q=kind==='frame'?a:kind==='plant'?owner.plantDust:hull?a?.ship:b===garage?a?.garage:a?.hopper
 const t=hull?(opt.intro<3.85?plumeSeconds(opt.intro):a?.landing??plumeSeconds(3.85)):0
 const {rear=0,front=0,scoop=0}=a||{}
 const location=[kind,opt.x,opt.y,opt.z,opt.index].join()
 // A scoop cycle changes the bucket and tub, never the rotating hubs.
 const stamp=kind==='wheel'?'wheel,'+(rear+front):kind==='scoop'?'scoop,'+scoop:
  rover?[kind,rear,front,scoop].join():[location,t,q].join()
 const prev=stamps.get(geometry)
 const doses=rover?kind==='wheel'?[rear+front]:kind==='scoop'?[scoop]:[rear,front,scoop]:null
 if(prev?.stamp===stamp||rover&&unseen(prev?.doses,doses))return
 const {position:p,dust}=geometry.attributes
 // Each articulated mesh has one fixed landing exposure in its deployed
 // pose. During the film only the integrated emission changes.
 let jets=prev?.location===location?prev.jets:null
 if(hull&&t>0&&!jets){
  jets=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)+(opt.x||0),y=p.getY(i)+(opt.y||0),z=p.getZ(i)+(opt.z||0)
   for(const [a,b] of DESCENT_JETS)
    jets[i]+=jet(Math.max(0,Math.hypot(x-a,y-b)-.24),z,12,.16)
  }
 }
 stamps.set(geometry,{stamp,location,jets,doses})
 if(hull&&!q){
  for(let i=0;i<p.count;i++)dust.setX(i,t?coverage(t*jets[i]):0)
  dust.needsUpdate=true
  return
 }
 if(rover){
  const {part,index}=doseShares(p,kind),values=new Float64Array(part.length/3)
  for(let j=0;j<values.length;j++)values[j]=coverage(rear*part[3*j]+front*part[3*j+1]+scoop*part[3*j+2])
  for(let i=0;i<index.length;i++)dust.setX(i,values[index[i]])
  dust.needsUpdate=true
  return
 }
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(kind==='shutter'){x-=1;y-=2.9;z+=(opt.index+.5)*.089}
  if(hull){x+=opt.x||0;y+=opt.y||0;z+=opt.z||0}
  let dose=sample(q,b,x,y,z)
  if(hull&&t>0)dose+=t*jets[i]
  dust.setX(i,coverage(dose))
 }
 dust.needsUpdate=true
}
