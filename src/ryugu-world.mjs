// Ryugu, SI except lat/lon in degrees. +X is longitude zero, +Y east,
// +Z north (opposite the spin). Altitude z is clearance above the local rock.
import {SOLAR,SIGMA,G0,MIRROR} from './physics.mjs'
import {AU,DAY,RYUGU_YEAR,ryuguSky,ryuguPosition,lambert} from './ryugu-orbit.mjs'
import {radius,VOLUME} from './ryugu-shape.mjs'
export {radius}

const {PI,sin,cos,sqrt,hypot,atan2,abs,floor,min,max}=Math
const rad=PI/180,tau=2*PI,period=7.63262*3600,omega=tau/period,mass=4.50e11,mu=6.67430e-11*mass
// The density of loose material remains an independent assumption.
const rubbleDensity=1190
export const WORLD=Object.freeze({mu,period,omega,radius:radius(0,0),polar:radius(90,0),
 max:526,mean:Math.cbrt(3*VOLUME/(4*PI)),density:mass/VOLUME})
const lon=a=>a-360*floor((a+180)/360)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const norm=v=>hypot(...v)
const scale=(v,k)=>[v[0]*k,v[1]*k,v[2]*k]
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>scale(v,1/(norm(v)||1))
const rotate=([x,y,z],a)=>[x*cos(a)-y*sin(a),y*cos(a)+x*sin(a),z]
const spin=([x,y])=>[omega*y,-omega*x,0]
const up=p=>[cos(p.lat*rad)*cos(p.lon*rad),cos(p.lat*rad)*sin(p.lon*rad),sin(p.lat*rad)]
const east=p=>[-sin(p.lon*rad),cos(p.lon*rad),0]
const angles=([x,y,z])=>({lat:atan2(z,hypot(x,y))/rad,lon:atan2(y,x)/rad})
function project(p,v){
 const u=up(p),e=east(p)
 return {east:dot(e,v),north:dot(cross(u,e),v),up:dot(u,v)}
}
function vector(p,v){
 const u=up(p),e=east(p)
 return add(add(scale(u,v.up),e,v.east),cross(u,e),v.north)
}

// v38 used this axisymmetric surface. Keep only its reserve addresses
// and the datum needed to recover absolute positions during migration.
const shoulder=hypot(1,.08)-.08
function ledgerRadius(lat){
 const u=sin(lat*rad)
 const q=(sqrt(u*u+.0064)-.08)/shoulder
 return 502-64*q-161.44781*q*(1-q)
}
const base=p=>radius(p.lat,p.lon)
const chord=(a,b)=>sqrt((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2)
export const distance=(a,b)=>chord(up(a),up(b))*(base(a)+base(b))/2

// The 410 m sphere and the rejected candidates are part of the seeded
// sequence. The live search sphere must fit below even the new valleys.
const bins=new Map(),id=(i,j,k)=>i+128*(j+128*k)
const cell=x=>floor(x/16)
const inside=370
function visit(u,r,fn,sphere=inside){
 const [x,y,z]=scale(u,sphere)
 for(let k=cell(z-r);k<=cell(z+r);k++)
  for(let j=cell(y-r);j<=cell(y+r);j++)
   for(let i=cell(x-r);i<=cell(x+r);i++)if(fn(id(i,j,k)))return true
 return false
}
function index(b,sphere){
 visit(b.u,b.a+4,key=>{
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(b)
 },sphere)
}
const catalogue=[],retired=[]
export const rockById=id=>rocks()[id-350]
export function rocks(){
 if(catalogue.length)return catalogue
 let seed=40
 const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const n4=4400*(5/4)**2.65,n13=4400*(5/13)**2.65
 const transition=Math.log(20/13)/Math.log(n13/129)
 for(let n=1;n<=n4*2**1.8;n++){
  const diameter=n<=129?20*(129/n)**(1/2.65):n<=n13?13*(n13/n)**transition:
   n<=n4?5*(4400/n)**(1/2.65):4*(n4/n)**(1/1.8)
  const a=diameter/2
  for(;;){
   const lat=Math.asin(2*rand()-1)/rad,lon=360*rand()-180,u=up({lat,lon})
   if(visit(u,a,key=>bins.get(key)?.some(b=>410*chord(u,b.u)<a+b.a),410))continue
   const rock={id:n,lat,lon,diameter,mass:PI*a**3/2*rubbleDensity,u,a,r:radius(lat,lon)}
   if(diameter>=13)retired.push(rock)
   else catalogue.push(rock)
   index(rock,410)
   break
  }
 }
 bins.clear()
 for(const rock of catalogue)index(rock,inside)
 return catalogue
}
// Read the old cap as well as the old datum. This is only used when
// loading pre-v39 airborne positions, never to resolve new contacts.
export function oldGround(p){
 const u=up(p),r=ledgerRadius(p.lat)
 rocks()
 for(const list of [retired,catalogue])for(const b of list){
  const d=chord(u,b.u)*(r+ledgerRadius(b.lat))/2
  if(d<b.a)return r+b.a-d*d/b.a
 }
 return r
}
function inBin(u){
 if(!catalogue.length)rocks()
 return bins.get(id(cell(u[0]*inside),cell(u[1]*inside),cell(u[2]*inside)))
}
export function nearby(p,reach=4){
 const u=up(p),r=base(p),result=[],seen=new Set()
 if(!catalogue.length)rocks()
 visit(u,max(0,reach-4),key=>{
  for(const b of bins.get(key)||[]){
   if(seen.has(b.id))continue
   seen.add(b.id)
   const gap=max(0,chord(b.u,u)*(r+b.r)/2-b.a)
   if(gap<=reach)result.push({...b,gap})
  }
 })
 return result.sort((a,b)=>a.gap-b.gap||a.id-b.id)
}
function bump(u,r){
 const list=inBin(u)
 let h=0
 if(list)for(const b of list){
  const d=chord(u,b.u)*(r+b.r)/2
  if(d<b.a)h=max(h,b.a-d*d/b.a)
 }
 return h
}
export const height=p=>bump(up(p),base(p))
const shell=u=>{const r=base(angles(u));return r+bump(u,r)}
function normalVector(p){
 const u=up(p),e=east(p),n=cross(u,e),d=.005/shell(u)
 const slope=v=>(shell(unit(add(u,v,d)))-shell(unit(add(u,v,-d))))/.01
 return unit(add(add(u,e,-slope(e)),n,-slope(n)))
}
export const normal=p=>project(p,normalVector(p))

// One approximately 3 m patch shares one reserve. Its thickness varies
// spatially, with 5% loose recoverable rubble in the sampled top layer.
const rows=469
export function deposit(p){
 const row=min(rows-1,max(0,floor((p.lat+90)*rows/180)))
 const lat=(row+.5)*180/rows-90,r=ledgerRadius(lat)
 const columns=Math.round(tau*r*cos(lat*rad)/3)
 const col=abs(p.lat)===90?0:(Math.round(lon(p.lon)*columns/360)+columns)%columns
 let h=Math.imul(row*1024+col+40,0x9e3779b1)
 h=Math.imul(h^(h>>>16),0x85ebca6b)
 const depth=.015+.165*((h^(h>>>13))>>>0)/4294967296
 const area=PI*r/rows*tau*r*cos(lat*rad)/columns
 return {key:'g'+row+'-'+col,lat,lon:lon(col*360/columns),kg:area*depth*rubbleDensity*.05}
}

export function gravityAt(p,withRocks=true){
 const r=base(p)+(withRocks?height(p):0)+(p.z||0),lat=p.lat*rad
 const g=mu/r**2,speed=r*omega*cos(lat),centrifugal=omega*speed
 const effective=g-centrifugal*cos(lat)
 return {g,effective,north:-centrifugal*sin(lat),centrifugal,escape:sqrt(2*mu/r),spin:speed}
}

// Epoch perihelion defines +X. Tilt the geographic north pole toward the
// orbital tangent by 8.36 degrees, then rotate retrograde about this pole.
const start=ryuguPosition(0),X=unit(start.r),tangent=unit(start.v),obliquity=8.36*rad
const Y=add(scale(tangent,cos(obliquity)),cross(X,tangent),-sin(obliquity)),Z=cross(X,Y)
export const bodyVector=(v,t)=>rotate([dot(v,X),dot(v,Y),dot(v,Z)],omega*t)
export function skyAt(t){
 const s=ryuguSky(t)
 return {sun:angles(bodyVector(s.sun,t)),earth:angles(bodyVector(s.earth,t)),au:s.au}
}

// One thermally active slab exchanging heat with deeper rubble. Reuse
// diurnal cycles at nearby latitudes and dates, interpolating in all axes.
const gamma=300,capacity=gamma/sqrt(omega),conductance=gamma*sqrt(omega)
const seasonal=gamma*sqrt(tau/RYUGU_YEAR),emission=.95*SIGMA,steps=128
const cycles=new Map()
export const slabRate=(T,deep,watts)=>(.955*watts-emission*T**4+conductance*(deep-T))/capacity
function cycle(lat,day){
 const key=day*512+lat
 let data=cycles.get(key)
 if(data)return data
 const t=day*DAY,{r}=ryuguPosition(t),au=norm(r)/AU
 const z=-dot(unit(r),Z),a=sin(lat*rad)*z,b=cos(lat*rad)*sqrt(1-z*z)
 const flux=SOLAR/au**2,forcing=new Float64Array(steps)
 let mean=0
 for(let j=0;j<steps;j++){
  forcing[j]=flux*max(0,a+b*cos(tau*(j+.5)/steps))
  mean+=forcing[j]/steps
 }
 // A weak seasonal connection keeps permanently dark patches from an
 // instantaneous drop to absolute zero. Solve for the initial mean first.
 const base=190
 let T=300
 for(let i=0;i<10;i++)T-=(emission*T**4-.955*mean+seasonal*(T-base))/(4*emission*T**3+seasonal)
 let deep=T
 data=new Float64Array(steps+1)
 for(let i=0;i<10;i++){
  let average=0
  for(let j=0;j<steps;j++){
   data[j]=T
   average+=T/steps
   T+=slabRate(T,deep,forcing[j])*period/steps
  }
  deep=(conductance*average+seasonal*base)/(conductance+seasonal)
 }
 data[steps]=data[0]
 if(cycles.size>=512)cycles.delete(cycles.keys().next().value)
 cycles.set(key,data)
 return data
}
function ground(lat,hour,t){
 // At local noon round-off can place the wrapped hour a few ulps
 // outside [−180, 180). Samples 0 and steps have identical values.
 const k=max(0,min(steps,(lon(hour)+180)*steps/360))
 const j=min(steps-1,floor(k)),l=floor(lat),d=floor(t/DAY)
 const mix=(a,b,x)=>a+(b-a)*x
 const sample=(y,day)=>{
  const table=cycle(y,day)
  return mix(table[j],table[j+1],k-j)
 }
 const at=day=>mix(sample(l,day),sample(min(l+1,90),day),lat-l)
 return mix(at(d),at(d+1),t/DAY-d)
}

// Project nearby peaks onto the tangent plane. Maximise the clearance
// of each parabolic cap above the incoming ray, on its actual footprint.
let local
function shaded(p,v){
 if(v.up<=0||v.up>=1||p.z>64)return false
 if(!local||local.lat!==p.lat||local.lon!==p.lon){
  const r=base(p)
  local={lat:p.lat,lon:p.lon,z:height(p)+1.5,peaks:nearby(p,32).map(b=>{
   const q=project(p,scale(b.u,b.r))
   return {x:q.east,y:q.north,z:q.up-r,a:b.a}
  })}
 }
 const h=local.z+(p.z||0),f=hypot(v.east,v.north),m=v.up/f
 for(const {x,y,z,a} of local.peaks){
  if(z+a<=h)continue
  const s=(x*v.east+y*v.north)/f
  const d=max(0,s-a*m/2)
  const r2=(s-d)**2+(x*v.north/f-y*v.east/f)**2
  if(r2<a*a&&z+a-r2/a>h+m*d)return true
 }
 return false
}
export function lightAt(p,t){
 const {r}=ryuguPosition(t),au=norm(r)/AU
 const sun=bodyVector(scale(unit(r),-1),t),v=project(p,sun)
 const R=base(p),shadow=shaded(p,v)
 const visible=!shadow&&(v.up>=0||(p.z>0&&hypot(v.east,v.north)*(R+p.z)>R))
 const temperature=ground(p.lat,angles(sun).lon-p.lon+180,t)
 return {...v,au,flux:visible?SOLAR/au**2:0,temperature,shadow}
}

const exhaust=420*G0
export function thruster(v,mass,fuel){
 const dv=hypot(v.east,v.north,v.up),required=-mass*Math.expm1(-dv/exhaust)
 const burn=min(fuel,required),k=burn===required?1:-exhaust*Math.log1p(-burn/mass)/dv
 return {east:k*v.east,north:k*v.north,up:k*v.up,burn}
}

// Even with ideal gearing, traction is limited by the light normal load.
// Return a single impulse for the drive cycle. The subsequent slide uses
// the collision solver's kinetic friction, including any rocks in the way.
export function wheel(p,speed,duration,mass){
 const limit=.5*gravityAt(p).effective*normal(p).up
 const velocity=min(abs(speed),limit*duration)
 const energy=(8+mass*limit*abs(speed)/.2)*duration
 return {east:Math.sign(speed)*velocity,north:0,up:0,energy,
  slip:speed?1-velocity/abs(speed):0}
}

const xyz=p=>scale(up(p),base(p)+height(p)+(p.z||0))
const gravity=x=>scale(x,-mu/norm(x)**3)
// Pressure in inertial launch axes. Project onto the moving local frame
// only to determine illumination and the folded mirror's frontal area.
function pressure(x,t,elapsed,mass,mirror,area){
 const {r}=ryuguPosition(t+elapsed),au=norm(r)/AU,sun=bodyVector(scale(unit(r),-1),t)
 const R=norm(x),z=x[2]/R
 if(dot(sun,x)<0&&norm(cross(x,sun))<base(angles(rotate(x,omega*elapsed))))return [0,0,0]
 const north=unit([-x[0]*z,-x[1]*z,R*(1-z*z)])
 const face=1+area*1.12+(mirror?MIRROR.area*Number(mirror)*abs(dot(north,sun))*1.82:0)
 return scale(sun,-SOLAR*face/(au*au*299792458*mass))
}

// Incoming/outgoing velocities on the same sample keep interpolation
// from smoothing across a bounce, or through the rock that caused it.
export function collision(v,n){
 const vn=dot(v,n),u=add(v,n,-vn)
 const bounce=vn<-.025?-.5*vn:0
 const tangential=max(0,norm(u)-.5*max(0,bounce-vn))
 if(!bounce&&tangential<1e-8)return [0,0,0]
 return add(scale(n,bounce),unit(u),tangential)
}

// Controlled descent ends on the same solid, with the same normal,
// restitution threshold and friction as the end of a ballistic hop.
export function impact(p,v){
 return project(p,collision(vector(p,v),normalVector(p)))
}
function compact(path,top,apex){
 // Keep all impact samples and both ends. Thin the remaining spans
 // uniformly so that long flights do not dominate the radio/save data.
 if(path.length<=160)return path
 const stride=Math.ceil(path.length/150)
 return path.filter((p,i)=>!i||i===path.length-1||p.incoming||i===top||i===apex||i%stride===0)
}

// Velocity Verlet in inertial axes frozen at launch. The ground rotates
// by -ωt, so transforming positions AND velocities recovers centrifugal
// and Coriolis accelerations without integrating two more force terms.
export function trajectory(p,v,t,{mass=200,mirror=true,area=6}={}){
 const velocity={east:v.east,north:v.north,up:v.up}
 let x=xyz(p),u=add(vector(p,velocity),spin(x)),a=gravity(x)
 let seconds=0,maxHeight=p.z||0,bounces=0,escape=false,first=null
 // Report both clearances over the same samples before path thinning.
 // A rock under the highest orbital point lowers the local clearance.
 const launchGround=base(p)+height(p)
 let maxRadial=maxHeight,top=0,apex=0
 let end={lat:p.lat,lon:p.lon,z:p.z||0}
 const path=[{...end,...velocity,seconds}]
 const energy=mass*dot(vector(p,v),vector(p,v))/.4
 let stopped=false
 // End a long prediction at a finite horizon. A subsequent call with
 // the final position and velocity continues the actual orbit.
 while(seconds<3*DAY){
  const R=norm(x),ground=R-base(end),speed=norm(add(u,spin(x),-1))
  const step=ground<65?min(10,max(.5,ground*.07)/max(.01,speed)):min(120,R/24/max(.01,speed))
  let dt=min(step,3*DAY-seconds)
  if(!end.z)dt=min(dt,max(.1,speed/.002))
  const light=pressure(x,t,seconds,mass,mirror,area)
  const accel=add(a,light)
  const at=d=>add(add(x,u,d),accel,d*d/2)
  const clearance=(point,d)=>{
   const r=norm(point),u=rotate(scale(point,1/r),omega*(seconds+d))
   return r-shell(u)
  }
  // A steep wall can be taller than the local clearance at either
  // end of a long step. Probe the swept segment at the same 0.5 m
  // spacing as near contact, only inside the sphere enclosing all caps.
  let lo=0
  const samples=Math.ceil(speed*dt/.5)
  if(samples>1&&R-speed*dt<=WORLD.max+6.5){
   for(let i=1;i<samples;i++){
    const d=dt*i/samples
    if(clearance(at(d),d)<=0){dt=d;break}
    lo=d
   }
  }
  let y=at(dt),z=clearance(y,dt)
  const hit=z<=0
  if(hit){
   // If already sliding, integrate the finite contact impulse over the
   // step. Otherwise solve for the intersection before applying rebound.
   if(end.z>1e-7||dot(rotate(add(u,spin(x),-1),omega*seconds),normalVector(end))>1e-6){
    let hi=dt
    for(let i=0;i<24;i++){
     const d=(lo+hi)/2
     if(clearance(at(d),d)>0)lo=d
     else hi=d
    }
    dt=hi
    y=at(dt)
   }
   z=0
  }
  seconds+=dt
  const angle=omega*seconds
  end={...angles(rotate(y,angle)),z}
  if(hit)y=scale(y,shell(up(end))/norm(y))
  const next=gravity(y)
  u=add(u,add(add(accel,next),light),dt/2)
  x=y;a=next
  let local=rotate(add(u,spin(x),-1),angle),incoming
  if(hit){
   first??={...end,seconds}
   const before=local
   const n=normalVector(end)
   local=collision(before,n)
   if(path.at(-1).z||first.seconds===seconds)incoming=project(end,before)
   if(dot(local,n)>1e-6)bounces++
   u=add(rotate(local,-angle),spin(x))
   if(!norm(local))stopped=true
  }
  const point={...end,...project(end,local),seconds}
  if(incoming)point.incoming=incoming
  const altitude=norm(x)-launchGround
  if(maxHeight<z){top=path.length;maxHeight=z}
  if(maxRadial<altitude){apex=path.length;maxRadial=altitude}
  path.push(point)
  if(stopped)break
  if(norm(x)>570&&dot(x,u)>0&&dot(u,u)>=2*mu/norm(x)){escape=true;break}
 }
 return {end,first,seconds,maxHeight,maxRadial,bounces,escape,pending:!escape&&!stopped,
  path:compact(path,top,apex),velocity,energy}
}

export function positionAt(arc,seconds){
 const points=arc.path
 let i=0,j=points.length-1
 const pose=({lat,lon,z,east,north,up})=>({lat,lon,z,east,north,up})
 if(seconds<=0)return pose(points[0])
 if(seconds>=arc.seconds)return pose(points[j])
 while(i+1<j){
  const k=(i+j)>>1
  if(points[k].seconds<=seconds)i=k
  else j=k
 }
 const a=points[i],b=points[j],dt=b.seconds-a.seconds,q=(seconds-a.seconds)/dt
 const x=xyz(a),d=add(xyz(b),x,-1),v=vector(a,a),w=vector(b,b.incoming||b)
 const r=add(add(add(x,d,q*q*(3-2*q)),v,dt*q*(1-q)**2),w,-dt*q*q*(1-q))
 const speed=add(add(scale(d,6*q*(1-q)/dt),v,(1-q)*(1-3*q)),w,q*(3*q-2))
 const p=angles(r)
 return {...p,z:max(0,norm(r)-shell(unit(r))),...project(p,speed)}
}

// Solve the vacuum boundary problem in the plane spanned by the two
// radii. Rotate the site to where it will actually be on arrival.
function shoot(p,target,time){
 const x=xyz(p),u=up(p),y=rotate(xyz(target),-omega*time)
 const f=dot(u,y),lateral=add(y,u,-f)
 const arc=lambert([norm(x),0,0],[f,norm(lateral),0],time,mu)
 if(!arc)return null
 return project(p,add(add(scale(u,arc.v1[0]),unit(lateral),arc.v1[1]),spin(x),-1))
}
export function jumps(p,target,t,opts={}){
 const site={lat:target.lat,lon:target.lon,z:0},d=max(.2,distance(p,site))
 const g=gravityAt(p).effective,base=sqrt(2*d/g),down=sqrt(2*(p.z||0)/g)
 const choices=[]
 for(const factor of [.72,1.55]){
  let best
  const previous=choices[0]?.first?.seconds||0
  const initial=max(hypot(down,base*factor),1.35*previous)
  for(const stretch of [1,1.25,1.55,1.9,2.3,2.8,3.4,4.2]){
   const time=initial*stretch
   let aim=site,settle=d<100
   for(let i=0;i<7;i++){
    const v=shoot(p,aim,time)
    if(!v||!p.z&&dot(vector(p,v),normalVector(p))<=0)break
    const arc=trajectory(p,v,t,opts)
    if(arc.pending||arc.escape)break
    const miss=distance(arc.end,site),firstMiss=distance(arc.first,site)
    if(!best||min(miss,firstMiss)<min(best.miss,best.firstMiss)||
       miss<.5&&best.miss>=.5)best={...arc,miss,firstMiss}
    if(miss<.15||arc.first.seconds<time*.7)break
    if(settle&&i===3){settle=false;aim=site;continue}
    const end=settle?arc.end:arc.first
    if(!settle&&firstMiss<.1)break
    // Correct for light pressure, and on short hops, for travel after
    // impact. Long hops can hit the requested site but rebound far away.
    aim=angles(add(up(aim),add(up(site),up(end),-1)))
   }
   if(best&&min(best.miss,best.firstMiss)<.5)break
  }
  if(best)choices.push(best)
 }
 return choices.sort((a,b)=>a.maxHeight-b.maxHeight)
}
