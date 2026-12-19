// Optical dust depth is accumulated by the fixed-step simulation. No camera,
// frame clock or random seed enters the exposure of an object.
import {MOON,SOIL,clamp,supplyHeight,SUPPLY} from './physics.mjs'
import {ground} from './terrain.mjs'
import {filmOffset} from './solar.mjs'
import {fallout} from './impact.mjs'

export const DESCENT_JETS=[[-6.2,-1.03],[-6.2,1.03],[-.85,-1.03],[-.85,1.03]]
export const supplyRing=scale=>.6*scale
// Outer root of H(d)=0 at the original surface, measured from the nozzle.
const speed=9,slope=.25
export const supplyReach=scale=>supplyRing(scale)+speed**2/MOON.g*(slope+Math.sqrt(slope**2+.1*MOON.g/speed**2))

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
function spray(w,body,x,y,z,dose,v,scale=0){
 if(!(dose>0))return
 const source=body.local(x,y,z),rise=v*v/(2*g)
 const range=scale?supplyReach(scale):2*rise
 function expose(owner,key,b,X=0,Y=0,Z=0){
  // Reject distant objects before testing each corner in world coordinates.
  const dx=Math.max(0,Math.abs(source.x-X-b[0]-b[3]/2)-b[3]/2)
  const dy=Math.max(0,Math.abs(source.y-Y-b[1]-b[4]/2)-b[4]/2)
  if(dx*dx+dy*dy>(range+Math.max(0,source.z-Z-b[2]))**2)return
  for(let i=0;i<8;i++){
   const p=body.point(X+b[0]+(i&1?b[3]:0),Y+b[1]+(i&2?b[4]:0),Z+b[2]+(i&4?b[5]:0))
   const d=Math.hypot(p.x-x,p.y-y),h=p.z-z
   const fraction=scale?jet(Math.max(0,d-supplyRing(scale)),h,v,slope):clamp((envelope(v,d)-h)/rise)/(1+d*d+h*h)
   if(fraction>0)(owner[key]??=Array(8).fill(0))[i]+=dose*fraction
  }
 }
 const a=cloud(w)
 expose(a,'ship',ship);expose(a,'garage',garage)
 if(w.equipment.sieve)expose(a,'hopper',hopper)
 for(const c of w.cells){
  expose(c,'dust',frame(c.h),c.x,c.y,c.z)
  if(c.k)expose(c,'plantDust',c.k==='film'?blanket:plant,c.x+(c.slide?.x||0),c.y+(c.slide?.y||0)+(c.k==='film'?filmOffset(c):0),c.z)
 }
}

// Dose is optical depth, not a second withdrawal from the terrain or bin.
// Nominal 0.001 per kg moved by the bucket. A rolling grouser is in direct
// contact with sheared soil. Assume threefold capture there, uncalibrated.
const perKg=.001
export const trailingAxle=v=>v>=0?-.418:.418
export const onGarageFloor=(x,y)=>Math.abs(x+1)<.615&&y> -2.9&&y< -1.35
export function wheelDust(w,r,body,dt,rover){
 const shear=Math.abs(r.slip*r.w)*dt
 if(!shear)return
 const amount=perKg*SOIL.rho*rover.wheels*rover.b*r.sink*shear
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
 collector(r).scoop+=perKg*kg
 spray(w,body,x,y,ground(x,y,w)+.05,perKg*kg,1.5)
}
export function intakeDust(w,body,r){
 // The powered roller throws the stream to the grate. Split the exposure
 // equally between launch and impact using the film's mean flight time.
 const p=body.point(-2.7,-1.54,1.245),flight=1.88,hx=Math.cos(r.a),hy=Math.sin(r.a)
 const x=r.x+.023*hx+.19*hy,y=r.y+.023*hy-.19*hx,z=ground(r.x,r.y,w)+.74-r.sink
 const speed=Math.hypot(x-p.x,y-p.y)/flight,vz=(p.z-z)/flight+g*flight/2
 spray(w,body,x,y,z,perKg*r.load/2,Math.hypot(speed,vz))
 spray(w,body,p.x,p.y,p.z,perKg*r.load/2,Math.hypot(speed,vz-g*flight))
}
export function supplyDust(w,body,left,dt){
 const {x,y,tier}=w.order,height=supplyHeight(left)
 if(left>0&&height<4)spray(w,body,x,y,ground(x,y,w),Math.min(dt,left)*(1-height/4),speed,SUPPLY[tier].scale)
}

// The annuli cross the horizontal footprints of the receivers. Test the
// live positions each step: a moving collector can miss or enter a ring.
function receivers(w,body,visit){
 const deck=(type,key,x,y,z,owner=w)=>visit(type,key,body.point(x,y,z),owner)
 deck('base','ship',-4.4,0,1.61)
 deck('base','garage',-1,-2.1,.8)
 if(w.equipment.sieve)deck('base','hopper',-2.7,-1.54,1.245)
 for(let i=0;i<=w.equipment.solar;i++)if(i||!w.equipment.reactor)
  deck('pv',i,[-1.93,-4.43,-7.55][i],i?2.77:2.07,i?2.07:2.46)
 for(const c of w.cells){
  deck('base','dust',c.x,c.y,c.z-c.h/2,c)
  if(!c.k)continue
  const film=c.k==='film',solar=c.k==='solar'
  deck(film||solar?'pv':'base','plantDust',c.x+(c.slide?.x||0),
   c.y+(c.slide?.y||0)+(film?filmOffset(c)+1.5:0),c.z+(film?.2:solar?1.94:.37),c)
 }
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
  if(type==='pv')damage(owner,1000)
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
 const stamp=rover?[kind,rear,front,scoop].join():[location,t,q].join()
 const prev=stamps.get(geometry)
 if(prev?.stamp===stamp)return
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
 stamps.set(geometry,{stamp,location,jets})
 if(hull&&!q){
  for(let i=0;i<p.count;i++)dust.setX(i,t?coverage(t*jets[i]):0)
  dust.needsUpdate=true
  return
 }
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i),dose
  if(rover){
   if(kind==='wheel')dose=(rear+front)*clamp(Math.hypot(x,y)/.16)
   else if(kind==='scoop')dose=scoop
   else{
    // Local +X points forward. The lower tub and trailing bogies see most
    // wheel splash. The front and the cargo rim collect bucket spill.
    const low=clamp((.71-z)/.53),aft=clamp(.5-x)
    dose=low*(rear*(.25+.75*aft)+front*(1-.75*aft))
      +scoop*(.5*low*(1-aft)+.3*clamp(1-Math.abs(z-.64)/.12)*aft)
   }
  }else{
   if(kind==='shutter'){x-=1;y-=2.9;z+=(opt.index+.5)*.089}
   if(hull){x+=opt.x||0;y+=opt.y||0;z+=opt.z||0}
   dose=sample(q,b,x,y,z)
   if(hull&&t>0)dose+=t*jets[i]
  }
  dust.setX(i,coverage(dose))
 }
 dust.needsUpdate=true
}
