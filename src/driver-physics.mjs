// Straight lunar coil launcher. Distances in m, speeds in m/s, powers
// in kW, energy in kWh. Bearings clockwise from north, angles in degrees.
import {G0,MOON,clamp} from './physics.mjs'
import {ground} from './terrain.mjs'
import {SITES} from './lola.mjs'
import {railJoint} from './line-physics.mjs'

const rad=Math.PI/180,R=MOON.radius,mu=MOON.mu,ref=R+SITES[0].height
const ca=Math.cos(MOON.lon),sa=Math.sin(MOON.lon)
// Stop at the last regional LOLA cell instead of reusing clamped edges.
const mapped=(x,y)=>Math.max(Math.abs(ca*x+sa*y),Math.abs(sa*x-ca*y))<=12500
export const driverDrop=d=>d*d/(2*R)
export const driverLength=(speed,g)=>speed*speed/(2*G0*g)
export const driverEnergy=(kg,speed,eta=1)=>kg*speed*speed/(7.2e6*eta)
export const driverExpansion=(length,deltaK,gap=4)=>({
 metres:railJoint(length,deltaK,0).mm/1000,...railJoint(1,deltaK,gap)
})
export const driverSpeed={test:120,orbit:1680,l1:2345,escape:2380,asteroid:2600}
const anchor=(w,l)=>l.z0??ground(l.x,l.y,w)
function point(w,l,s,z0,cp,sp,dx,dy){
 const d=s*cp,x=l.x+d*dx,y=l.y+d*dy
 // The game renderer uses LOLA elevations, relative to a local datum
 // that falls away beneath this straight line.
 return {s,x,y,z:z0+1+s*sp+driverDrop(d),ground:ground(x,y,w)}
}
export function driverPoint(w,l,s){
 const a=l.az*rad,b=l.pitch*rad
 return point(w,l,s,anchor(w,l),Math.cos(b),Math.sin(b),Math.sin(a),Math.cos(a))
}
const amounts=()=>({cut:0,fill:0,pier:0,high:0,deep:0})
// 2 m retained bench, or trestles with an equivalent pier every 10 m.
export function driverSection(h,ds){
 const deep=Math.max(0,1-h),high=Math.max(0,h-1)
 return {cut:2*ds*deep,fill:high<=1?2*ds*high:0,pier:high>1?ds*high/10:0,high,deep}
}
function add(a,b){
 a.cut+=b.cut;a.fill+=b.fill;a.pier+=b.pier
 a.high=Math.max(a.high,b.high);a.deep=Math.max(a.deep,b.deep)
}
function survey(w,l,length,detailed){
 const q={...amounts(),length:0,points:[],segments:[],err:'range',ok:false}
 if(!l||![l.x,l.y,l.az,l.pitch,length].every(Number.isFinite)||Math.abs(l.pitch)>=90||
    length<=0||length>200000||!mapped(l.x,l.y))return q
 const a=l.az*rad,b=l.pitch*rad,cp=Math.cos(b),sp=Math.sin(b),dx=Math.sin(a),dy=Math.cos(a),z0=anchor(w,l)
 const sample=s=>point(w,l,s,z0,cp,sp,dx,dy)
 let prev=sample(0),s=0
 q.err=''
 if(detailed)q.points.push(prev)
 while(s<length){
  const end=Math.min(s+100,length),seg=amounts()
  while(s<end){
   const stop=Math.min(s+(s<200?1:s<3000?5:10),end)
   const p=sample(stop),h=p.z-p.ground,h0=prev.z-prev.ground
   if(!mapped(p.x,p.y)){q.err='survey';break}
   if(Math.max(h,h0)>801||Math.min(h,h0)< -11){q.err='grade';break}
   if(detailed){
    add(seg,driverSection((h+h0)/2,stop-s))
    seg.high=Math.max(seg.high,h-1,h0-1)
    seg.deep=Math.max(seg.deep,1-h,1-h0)
    q.points.push(p)
   }
   prev=p;s=stop
  }
  if(q.err)break
  q.length=end
  if(detailed){q.segments.push(seg);add(q,seg)}
 }
 q.ok=!q.err
 return q
}
export const driverSurvey=(w,line,length)=>survey(w,line,length,true)
export function driverOptions(w,line,length=12000){
 const rays=[]
 for(let az=0;az<360;az+=15){
  const l={...line,az},metres=survey(w,l,length,false).length
  const {x,y}=driverPoint(w,l,metres)
  rays.push({az,length:metres,x,y})
 }
 return rays
}

// Return on the guideway from rest to rest under a separate low-speed
// drive (5 m/s, 1 m/s²). The brake dumps kinetic energy locally.
function returnDrive(distance){
 const cruise=Math.min(5,Math.sqrt(distance))
 return {cruise,duration:distance/cruise+cruise}
}
export function driverShot({target='test',kg=10,g=30,storage='capacitor',switching='silicon',
 seconds=3600,banks=1,built=0,speed=driverSpeed[target],pitch=0}={}){
 if(![speed,kg,g,seconds,built,banks,pitch].every(Number.isFinite)||kg<=0||kg>300||g<1||g>300||
    speed<=0||speed>3000||built<0||seconds<=0||!Number.isInteger(banks)||banks<1||banks>20||
    Math.abs(pitch)>=90||!['capacitor','flywheel'].includes(storage)||!['silicon','local'].includes(switching)||
    !(Object.hasOwn(driverSpeed,target)||target==='surface'))return {err:'range'}
 const trial=target==='test',bucket=10,returnKg=bucket+(trial?kg:0)
 const length=driverLength(speed,g),brake=driverLength(speed,trial?g:1000),total=length+brake
 const release=2*length/speed,stop=release+2*brake/speed,back=returnDrive(total),cycle=stop+back.duration
 const eta=(storage==='capacitor'?.9:.8)*(switching==='silicon'?.8:.55)
 const height=s=>s*Math.sin(pitch*rad)+driverDrop(s*Math.cos(pitch*rad))
 const load=kg+bucket,kinetic=driverEnergy(load,speed),potential=load*MOON.g*height(length)/3.6e6
 const pulse=(kinetic+potential)/eta
 const recovery=.02*back.duration/3600+Math.max(0,driverEnergy(returnKg,back.cruise)+
  returnKg*MOON.g*(.008*total-height(total))/3.6e6)/.7
 const energy=pulse+recovery
 const heat=energy-(trial?0:(kinetic+potential)*kg/load)
 const peak=load*speed*(G0*g+MOON.g*(Math.sin(pitch*rad)+length*Math.cos(pitch*rad)**2/R))/(1000*eta)
 const peakLimit=(switching==='silicon'?1e6:1.5e5)*banks
 const run=built||100*Math.ceil(total/100),capacity=run/100*2*banks
 // Each 100 m stage supplies its own pulse. An unused extension cannot
 // cure the overloading of a stage, even if its bank is fully charged.
 const start=Math.max(0,length-100)
 const stage=(kinetic*(length-start)/length+load*MOON.g*(height(length)-height(start))/3.6e6)/eta+recovery
 const err=run+1e-8<total?'length':energy>capacity||stage>2*banks?'capacity':peak>peakLimit?'peak':''
 return {target,kg,g,storage,switching,seconds,banks,built:run,speed,pitch,err,length,brake,total,
  release,stop,cycle,eta,bucket,kinetic,potential,pulse,recovery,energy,heat,peak,peakLimit,stage,capacity,
  average:energy*3600/seconds,heatKW:heat*3600/seconds}
}

// Unpowered two-body flight. At release, resolve the *same* straight
// line in the new local tangent plane. b = e sin(nu), c = e cos(nu).
function conic(w,line,length,speed,da,dp){
 const p=driverPoint(w,line,length),a=(line.az+da)*rad,d=length*Math.cos(line.pitch*rad)
 const phi=(line.pitch+dp)*rad+d/R,r=ref+p.z,vt=speed*Math.cos(phi),vr=speed*Math.sin(phi)
 const c=r*vt*vt/mu-1,b=r*vt*vr/mu,e=Math.hypot(c,b),alpha=2/r-speed*speed/mu
 return {p,d,r,vt,vr,c,b,phi,alpha,dx:Math.sin(a),dy:Math.cos(a),speed,
  escape:alpha<=0,perilune:r*(1+c)/(1+e)-R}
}
// r(nu + theta) = p/(1 + e cos(nu + theta)). Subtracting
// the radius first avoids subtracting two large numbers at short range.
function state(o,theta){
 const m=2*Math.sin(theta/2)**2,s=Math.sin(theta),u=o.c*m+o.b*s
 const den=1+o.c-u,rise=o.r*u/den,r=o.r+rise
 return {r,z:o.p.z+rise,q:o.r*m/den,s}
}
// Exact conic time from Lagrange's g = r sin(theta)/vt and the change
// of eccentric anomaly. The series includes the parabolic limit.
function elapsed(o,theta){
 const {r,q,s}=state(o,theta),x=o.alpha*q
 const late=o.alpha>0&&theta>Math.PI-2*o.phi
 let integral
 if(!late&&Math.abs(x)<1e-4)integral=(2*q)**1.5/6*(1+.15*x+9*x*x/224)
 else if(x>=0){
  const E=Math.acos(clamp(1-x,-1,1)),u=late?2*Math.PI-E:E
  integral=(u-Math.sin(u))/o.alpha**1.5
 }else{
  const H=Math.acosh(1-x)
  integral=(Math.sinh(H)-H)/(-o.alpha)**1.5
 }
 return r*s/o.vt+integral/Math.sqrt(mu)
}
function flightPoint(o,theta){
 const d=theta*R
 return {x:o.p.x+d*o.dx,y:o.p.y+d*o.dy,z:state(o,theta).z,range:d+o.d}
}
// Invert the polar equation for a given target elevation. Re-evaluate
// release distance because it changes with the requested speed.
export function driverAim(w,line,range=10000,g=30){
 const a=line.az*rad,x=line.x+range*Math.sin(a),y=line.y+range*Math.cos(a)
 if(range<=0||g<=0||!mapped(x,y))return NaN
 const r1=ref+ground(x,y,w)
 let length=0,speed=0
 for(let i=0;i<20;i++){
  const o=conic(w,line,length,1,0,0),theta=(range-o.d)/R
  const q=o.r-r1*(Math.cos(theta)-Math.tan(o.phi)*Math.sin(theta))
  if(theta<=0||q<=0)return NaN
  speed=Math.sqrt(mu*r1*2*Math.sin(theta/2)**2/(o.r*q*Math.cos(o.phi)**2))
  const next=driverLength(speed,g)
  if(Math.abs(next-length)<1e-7)return speed
  length=next
 }
 return NaN
}
// First crossing of a specified radius on either leg of a conic.
function crossing(o,r,returning=false){
 const cos=(o.r*(1+o.c)/r-1)/Math.hypot(o.c,o.b)
 if(!Number.isFinite(cos)||Math.abs(cos)>1+1e-12||returning&&o.escape)return null
 const theta=Math.acos(clamp(cos,-1,1)),nu=Math.atan2(o.b,o.c)
 return (returning?2*Math.PI-theta:theta)-nu
}
export function driverFlight(w,line,shot,dv=0,dAz=0,dPitch=0){
 const v=shot.speed+dv
 if(!(v>0)||!(shot.length>0))return {err:'range'}
 if(shot.target==='test'){
  const p=driverPoint(w,line,shot.total),range=shot.total*Math.cos(line.pitch*rad)
  return {...p,range,downrange:range,time:shot.stop-shot.release,arrival:0,impact:false,escape:false,capture:false,err:''}
 }
 const o=conic(w,line,shot.length,v,dAz,dPitch)
 const {escape,perilune}=o
 // Beyond the survey a bound shot may hit the mean sphere. Even
 // when its periapsis is higher, its orbit contains the release point.
 // For an initially inbound trajectory take the next inbound crossing.
 const sphere=crossing(o,R,true)
 const back=escape?null:sphere>0&&sphere<=2*Math.PI?sphere:
  2*(Math.PI-Math.max(0,Math.atan2(o.b,o.c)))
 const result=(theta,impact,capture,err)=>{
  const p=flightPoint(o,theta),arrival=Math.sqrt(Math.max(0,v*v+2*mu*(1/(ref+p.z)-1/o.r)))
  return {...p,downrange:p.range,time:elapsed(o,theta),arrival,impact,escape,capture,perilune,err,
   theta,bearing:(line.az+dAz)*rad,returnRange:impact?p.range:back==null?null:o.d+R*back}
 }
 // The guideway roof is open. A sagging projectile can hit the line
 // before it clears the last stage. A cut is clear only where built.
 const margin=(d,p)=>{
  if(p.range<=shot.built&&Math.abs(d*Math.sin(dAz*rad))<=1){
   return p.z-driverPoint(w,line,p.range/Math.cos(line.pitch*rad)).z+.45
  }
  return p.z-ground(p.x,p.y,w)
 }
 let previous=0
 for(let d=.5;d<=40000;d+=d<100?.5:d<2000?5:20){
  const p=flightPoint(o,d/R)
  if(!mapped(p.x,p.y))break
  if(margin(d,p)<=0){
   let lo=previous,hi=d
   for(let n=0;n<26;n++){
    const mid=(lo+hi)/2
    if(margin(mid,flightPoint(o,mid/R))>0)lo=mid
    else hi=mid
   }
   return result(hi/R,true,false,hi+o.d<=shot.built?'track':'')
  }
  previous=d
 }
 // Off the DEM, quote the first intercept, never an automatically
 // circularised orbit. A failed surface shot has no surveyed receiver.
 const orbit=shot.target==='orbit',l1=shot.target==='l1'
 const theta=orbit?Math.PI/2:crossing(o,l1?58e6:60e6)
 if(shot.target!=='surface'&&theta>0&&(!orbit||!escape&&state(o,theta).r>o.r)&&
    (orbit||l1||escape)&&(escape||back>theta)){
  const at=result(theta,false,true,'')
  if(!escape)at.returnFlight=result(back,true,false,'survey')
  return at
 }
 // Extend the elevation at the last measured point as a spherical shell.
 // A descending projectile over a deep basin can already be well below
 // the launch elevation at the edge of the raster.
 const edge=flightPoint(o,previous/R)
 const impact=crossing(o,ref+ground(edge.x,edge.y,w),true)
 if(impact>previous/R)return result(impact,true,false,'survey')
 if(back>previous/R)return result(back,true,false,'survey')
 return result(theta>0?theta:Math.PI/4,false,false,'survey')
}
export function driverMiss(p,q){
 if(!p.capture||!q.capture)return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
 const u=(ref+p.z)*Math.sin(p.theta),v=(ref+q.z)*Math.sin(q.theta)
 return Math.hypot(u-v*Math.cos(q.bearing-p.bearing),v*Math.sin(q.bearing-p.bearing),
  (ref+p.z)*Math.cos(p.theta)-(ref+q.z)*Math.cos(q.theta))
}
export function driverCatch(nominal,actual,g=300,stroke=10,aperture=40){
 const miss=driverMiss(nominal,actual),brake=driverLength(actual.arrival,g)
 return {miss,brake,caught:!!(actual.impact&&!actual.err&&miss<=aperture&&brake<=stroke)}
}
export function driverPrediction(w,line,shot){
 const nominal=driverFlight(w,line,shot)
 if(shot.target==='test'||nominal.err==='range'){
  return {nominal,short:nominal,long:nominal,failure:nominal,failureMiss:0,down:0,cross:0,miss:0,dv:0,dAz:0,dPitch:0}
 }
 const k=shot.switching==='local'?4:1,dv=k*.0001*shot.speed,dAz=k*.01,dPitch=k*.005
 const fly=(...args)=>driverFlight(w,line,shot,...args)
 const short=fly(-dv),long=fly(dv),failure=fly(-shot.speed*.5)
 const down=Math.max(driverMiss(nominal,short),driverMiss(nominal,long))
 const cross=Math.max(driverMiss(nominal,fly(0,-dAz)),driverMiss(nominal,fly(0,dAz)))
 const vertical=Math.max(driverMiss(nominal,fly(0,0,-dPitch)),driverMiss(nominal,fly(0,0,dPitch)))
 const envelope=[]
 for(const v of [-dv,dv])for(const a of [-dAz,dAz])for(const b of [-dPitch,dPitch]){
  const p=fly(-shot.speed*.5+v,a,b)
  envelope.push({x:p.x,y:p.y,z:p.z,impact:p.impact})
 }
 const failureMiss=Math.max(...envelope.map(p=>driverMiss(failure,p)))
 return {nominal,short,long,failure,failureMiss,envelope,down,cross,vertical,miss:Math.hypot(down,cross,vertical),dv,dAz,dPitch}
}
export function driverMotion(w,line,shot,t){
 const {length,brake,total,speed,release,stop,cycle,target}=shot
 t=Math.max(0,t)
 let s=0
 if(t<release)s=length*(t/release)**2
 else if(t<stop)s=total-brake*((stop-t)/(stop-release))**2
 else if(t<cycle){
  const {cruise}=returnDrive(total),dt=t-stop
  s=dt<cruise?total-.5*dt*dt:cycle-t<cruise?.5*(cycle-t)**2:total-cruise*(dt-.5*cruise)
 }
 const bucket=driverPoint(w,line,s)
 if(t<=release||target==='test')return {bucket,payload:bucket}
 const o=conic(w,line,length,speed+(shot.dv||0),shot.dAz||0,shot.dPitch||0)
 let lo=0,hi=o.escape?Math.acos(-1/Math.hypot(o.c,o.b))-Math.atan2(o.b,o.c):2*Math.PI
 for(let i=0;i<46;i++){
  const theta=(lo+hi)/2
  if(elapsed(o,theta)<t-release)lo=theta
  else hi=theta
 }
 const p=flightPoint(o,lo)
 return {bucket,payload:{...p,s:p.range}}
}

export function driverFootprint(w,x,y,r,reserve=false){
 const d=w.driver
 if(!d)return false
 const j=d.job
 const metres=d.length+(j&&reserve?100:j&&j.phase!=='deliver'?100*(j.trip+Number(j.phase==='back'))/j.trips:0)
 if(!metres&&!j?.s)return false
 const dx=x-d.x,dy=y-d.y,a=d.az*Math.PI/180
 const along=dx*Math.sin(a)+dy*Math.cos(a)
 if(along< -r||along>Math.max(metres,j?.s||0)*Math.cos(d.pitch*Math.PI/180)+r)return false
 if(Math.abs(dx*Math.cos(a)-dy*Math.sin(a))>1+r)return false
 const p=driverPoint(w,d,along/Math.cos(d.pitch*Math.PI/180))
 return p.z-p.ground<2.5||Math.abs(p.s-Math.round(p.s/10)*10)<r+.5
}
