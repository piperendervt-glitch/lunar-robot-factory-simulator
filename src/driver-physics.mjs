// Lunar coil launcher. Distances in m, speeds in m/s, powers
// in kW, energy in kWh. Bearings clockwise from north, angles in degrees.
import {G0,MOON,SOIL,clamp} from './physics.mjs'
import {ground} from './terrain.mjs'
import {SITES,surveyed as mapped,surveyLimit} from './lola.mjs'
import {railJoint} from './line-physics.mjs'
import {driverAxis,driverDrop,arcPoint,nextArc,bore,frameKg} from './driver-profile.mjs'

const rad=Math.PI/180,R=MOON.radius,mu=MOON.mu,ref=R+SITES[0].height
export {driverDrop}
export const driverLength=(speed,g)=>speed*speed/(2*G0*g)
export const driverEnergy=(kg,speed,eta=1)=>kg*speed*speed/(7.2e6*eta)
export const driverExpansion=(length,deltaK,gap=4)=>({
 metres:railJoint(length,deltaK,0).mm/1000,...railJoint(1,deltaK,gap)
})
export const driverSpeed={test:120,orbit:1680,l1:2345,escape:2380,asteroid:2600}
const anchor=(w,l)=>l.z0??ground(l.x,l.y,w)
function point(w,l,s,z0,dx,dy,p){
 const {d,h,beta,k}=p,x=l.x+d*dx,y=l.y+d*dy
 return {s,x,y,d,beta,k,z:z0+bore(l)+h,ground:ground(x,y,w)}
}
export function driverPoint(w,l,s){
 const a=l.az*rad
 if(l.follow&&!l.sections?.length&&!l.job?.seg?.arc&&s>0){
  const q=driverSurvey(w,l,s)
  if(q.ok)return q.points.at(-1)
 }
 return point(w,l,s,anchor(w,l),Math.sin(a),Math.cos(a),driverAxis(l,s))
}
const amounts=()=>({cut:0,fill:0,pier:0,high:0,deep:0,column:0})
// The existing 2 m bench retains the first metre. Higher embankments
// need a shoulder on both sides at the soil friction angle.
const slope=Math.tan(SOIL.phi)
export const driverShoulder=(h,fillHeight=1,size=1)=>h>size+fillHeight?0:Math.max(0,h-2*size)/slope
export function driverSection(h,ds,fillHeight=1,size=1){
 const deep=Math.max(0,size-h),high=Math.max(0,h-size)
 const fill=high<=fillHeight?ds*(2*size*high+Math.max(0,high-size)**2/slope):0
 return {cut:2*size*ds*deep,fill,pier:high>fillHeight?ds*high/10:0,high,deep}
}
function add(a,b){
 a.cut+=b.cut;a.fill+=b.fill;a.pier+=b.pier
 a.high=Math.max(a.high,b.high);a.deep=Math.max(a.deep,b.deep)
 a.column=Math.max(a.column,b.column||0)
}
function survey(w,l,length,detailed){
 const q={...amounts(),length:0,points:[],segments:[],err:'range',ok:false}
 const fillHeight=l?.fillHeight??1,level=l?.levelAt??0,rc=l?.rc??9000,size=bore(l)
 if(!l||![l.x,l.y,l.az,l.pitch,length,fillHeight,level,rc].every(Number.isFinite)||Math.abs(l.pitch)>=90||
    length<=0||fillHeight<0||level<0||level%100||!mapped(l.x,l.y))return q
 if(l.follow&&(rc<1000||level&&Math.abs(l.pitch*rad)>level/rc))return {...q,err:'model'}
 const a=l.az*rad,dx=Math.sin(a),dy=Math.cos(a),z0=anchor(w,l)
 let endPoint=driverAxis(l,0),prev=point(w,l,0,z0,dx,dy,endPoint),s=0
 q.err=''
 if(detailed){prev.shoulder=0;q.points.push(prev)}
 while(s<length){
  const start=s,end=Math.min(s+100,length),seg=amounts(),built=l.sections?.[s/100]
  seg.fillHeight=built?.fillHeight??fillHeight
  if(l.follow)seg.arc=built?.arc??nextArc(w,l,endPoint,z0,start)
  if(!s&&seg.arc)prev.k=seg.arc.k
  while(s<end){
   const stop=Math.min(s+(s<200?1:s<3000?5:10),end)
   endPoint=seg.arc?arcPoint(seg.arc,stop-start):driverAxis(l,stop)
   const p=point(w,l,stop,z0,dx,dy,endPoint),h=p.z-p.ground,h0=prev.z-prev.ground
   if(!mapped(p.x,p.y)){q.err='survey';break}
   if(Math.max(h,h0)>800+size||Math.min(h,h0)<size-12){q.err='grade';break}
   if(detailed){
    add(seg,driverSection((h+h0)/2,stop-s,seg.fillHeight,size))
    seg.high=Math.max(seg.high,h-size,h0-size)
    seg.deep=Math.max(seg.deep,size-h,size-h0)
    p.shoulder=driverShoulder(h,seg.fillHeight,size)
    q.points.push(p)
   }
   prev=p;s=stop
  }
  if(q.err)break
  q.length=end
  q.x=prev.x;q.y=prev.y
  if(detailed){seg.column=seg.pier?seg.high:0;q.segments.push(seg);add(q,seg)}
 }
 q.ok=!q.err
 return q
}
export const driverSurvey=(w,line,length)=>survey(w,line,length,true)
// The measured square is traversed by at most its diagonal divided by
// cos(45°), including a curved profile's maximum inclination.
export function driverOptions(w,line,length=4*surveyLimit){
 const rays=[]
 for(let az=0;az<360;az+=15){
  const l={...line,az,sections:null,job:null},q=survey(w,l,length,false)
  rays.push({az,length:q.length,x:q.x??l.x,y:q.y??l.y})
 }
 return rays
}

// Return on the guideway from rest to rest under a separate low-speed
// drive (5 m/s, 1 m/s²). The brake dumps kinetic energy locally.
function returnDrive(distance){
 const cruise=Math.min(5,Math.sqrt(distance))
 return {cruise,duration:distance/cruise+cruise}
}
// Integral kg of cradle, including a 10 kg running frame. The second
// constraint is imposed by the clamps, the third by the thrust attachment.
export const bucketMass=(kg,g,frame=10)=>Math.ceil(Math.max(frame,kg/15,kg*g/1200))
export function driverShot({target='test',kg=10,g=30,storage='capacitor',switching='silicon',
 seconds=3600,banks=1,built=0,speed=driverSpeed[target],pitch=0,line}={}){
 if(![speed,kg,g,seconds,built,banks,pitch].every(Number.isFinite)||kg<=0||g<=0||
    speed<=0||built<0||seconds<=0||!Number.isInteger(banks)||banks<1||
    Math.abs(pitch)>=90||!['capacitor','flywheel'].includes(storage)||!['silicon','local'].includes(switching)||
    !(Object.hasOwn(driverSpeed,target)||target==='surface'))return {err:'range'}
 const trial=target==='test',axis=s=>driverAxis(line??{pitch},s)
 const length=driverLength(speed,g),brake=driverLength(speed,trial?g:1000),total=length+brake
 // Beyond 1% of c the Newtonian kinetic energy and the conic model
 // are outside our error budget. Time is recorded in 30 Hz integer ticks.
 if(speed>2997924.58||!Number.isSafeInteger(banks)||!(length>0&&brake>0)||
   !Number.isSafeInteger(Math.ceil(total*30))||seconds>Number.MAX_SAFE_INTEGER/30)return {err:'model'}
 let payloadG=g
 for(const [i,seg] of (line?.sections||[]).entries()){
  if(!seg.arc||i*100>=(trial?total:length))continue
  const v2=speed**2*Math.min(1,(i+1)*100/length,(total-100*i)/brake)
  payloadG=Math.max(payloadG,Math.hypot(g,v2*seg.arc.k/G0))
 }
 const requiredBucket=bucketMass(kg,payloadG,frameKg(line)),bucket=line?line.bucket??frameKg(line):requiredBucket
 const returnKg=bucket+(trial?kg:0)
 const release=2*length/speed,stop=release+2*brake/speed,back=returnDrive(total),cycle=stop+back.duration
 const eta=(storage==='capacitor'?.9:.8)*(switching==='silicon'?.8:.55)
 const height=s=>axis(s).h
 const load=kg+bucket,kinetic=driverEnergy(load,speed),potential=load*MOON.g*height(length)/3.6e6
 const pulse=(kinetic+potential)/eta
 const recovery=.02*back.duration/3600+Math.max(0,driverEnergy(returnKg,back.cruise)+
  returnKg*MOON.g*(.008*total-height(total))/3.6e6)/.7
 const energy=pulse+recovery
 const heat=energy-(trial?0:(kinetic+potential)*kg/load)
 if(![pulse,energy,heat,cycle,energy*3600/seconds].every(Number.isFinite)||pulse<0||
   !Number.isSafeInteger(requiredBucket))return {err:'model'}
 const run=built||100*Math.ceil(total/100),stages=[]
 const grade=s=>{
  const {beta,d}=axis(s),b=beta*rad
  return Math.sin(b)+d*Math.cos(b)/R
 }
 const thrust=s=>load*(G0*g+MOON.g*grade(s))
 const power=s=>thrust(s)*speed*Math.sqrt(s/length)/(1000*eta)
 const rated=switching==='silicon'?1e6:1.5e5
 let peak=power(length),peakLimit=rated*banks,stage=0
 let capacity=0
 if(line?.sections?.length){
  for(const a of line.sections){
   if(a.broken)break
   capacity+=2*(a.banks??banks)
  }
 }else capacity=run/100*2*banks
 let err=run+1e-8<total?'length':''
 // Keep the unbuilt, homogeneous calculation analytic even for a very
 // long low-g estimate. A constructed line is bounded by the DEM.
 const count=Math.ceil(Math.min(total,run)/100),last=Math.ceil(length/100)-1
 const indices=count>Math.max(1024,line?.sections?.length||0)?
  new Set([...(line?.sections||[]).keys(),0,last-1,last,count-1]):Array(count).keys()
 for(const i of indices){
  if(i<0||i>=count)continue
  const at=i*100,seg=line?.sections?.[i],n=seg?.banks??banks
  const end=Math.min(at+100,length),active=end>at
  const work=active?load*(G0*g*(end-at)+MOON.g*(height(end)-height(at)))/(3.6e6*eta):0
  if(work<0)return {err:'model'}
  const use=work+(i===0?recovery:0)
  const kw=active?Math.max(power(at),power(end)):0
  const force=Math.max(active?Math.max(thrust(at),thrust(end)):0,
   at+100>length?returnKg*G0*(trial?g:1000):0)
  const forceLimit=n*120000
  const problem=seg?.broken?'broken':use>2*n?'capacity':kw>rated*n?'peak':force>forceLimit?'force':''
  stages.push({at,banks:n,energy:use,peak:kw,peakLimit:rated*n,force,forceLimit,err:problem})
  err||=problem
  if(kw>=peak){peak=kw;peakLimit=rated*n}
  stage=Math.max(stage,use)
 }
 if(!bucket&&!err)err='bucket'
 err||=requiredBucket>bucket?'bucket':''
 return {target,kg,g,storage,switching,seconds,banks,built:run,speed,pitch,err,length,brake,total,
  stages,requiredBucket,payloadG,
  release,stop,cycle,eta,bucket,kinetic,potential,pulse,recovery,energy,heat,peak,peakLimit,stage,capacity,
  average:energy*3600/seconds,heatKW:heat*3600/seconds}
}

// Horizontal distances on a map are shorter than station distances.
// On each arc d/ds is cos(beta) >= cos(45°), hence monotonic.
function station(line,along,end){
 if(!line.follow)return along/Math.cos(line.pitch*rad)
 let s=clamp(along,0,end)
 for(let i=0;i<8;i++){
  const p=driverAxis(line,s)
  if(Math.abs(p.d-along)<1e-8)break
  s=clamp(s+(along-p.d)/Math.cos(p.beta*rad),0,end)
 }
 return s
}
// Unpowered two-body flight. Use the release tangent, not the starting
// angle of a curved profile. b = e sin(nu), c = e cos(nu).
function conic(w,line,length,speed,da,dp){
 const p=driverPoint(w,line,length),a=(line.az+da)*rad,d=p.d
 const phi=(p.beta+dp)*rad+d/R,r=ref+p.z,vt=speed*Math.cos(phi),vr=speed*Math.sin(phi)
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
export function driverFlight(w,line,shot,dv=0,dAz=0,dPitch=0,survey=true){
 const v=shot.speed+dv
 if(!(v>0)||!(shot.length>0))return {err:'range'}
 if(shot.target==='test'){
  const p=driverPoint(w,line,shot.total),range=p.d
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
 const end=driverAxis(line,shot.built).d,size=bore(line)
 const margin=(d,p)=>{
  if(p.range<=end){
   const r=driverPoint(w,line,station(line,p.range,shot.built)),side=Math.abs(d*Math.sin(dAz*rad))
   if(side<=size)return p.z-r.z+.45*size
   const fill=line.sections?.[Math.floor(r.s/100)]?.fillHeight??line.fillHeight
   if(side<=size+driverShoulder(r.z-r.ground,fill,size))return p.z-Math.max(ground(p.x,p.y,w),r.z-2*size-slope*(side-size))
  }
  return p.z-ground(p.x,p.y,w)
 }
 let previous=0
 for(let d=.5;survey&&d<=40000;d+=d<100?.5:d<2000?5:20){
  const p=flightPoint(o,d/R)
  if(!mapped(p.x,p.y))break
  if(margin(d,p)<=0){
   let lo=previous,hi=d
   for(let n=0;n<26;n++){
    const mid=(lo+hi)/2
    if(margin(mid,flightPoint(o,mid/R))>0)lo=mid
    else hi=mid
   }
   return result(hi/R,true,false,hi+o.d<=end?'track':'')
  }
  previous=d
 }
 // Off the DEM, quote the first intercept, never an automatically
 // circularised orbit. A failed surface shot has no surveyed receiver.
 const edge=flightPoint(o,previous/R)
 const edgeRadius=ref+ground(edge.x,edge.y,w)
 // A descending hyperbola can strike the far slope before reaching
 // periapsis. Intersect the same last measured shell used below.
 if(survey&&o.b<0){
  const cos=(o.r*(1+o.c)/edgeRadius-1)/Math.hypot(o.c,o.b)
  const inbound=-Math.acos(cos)-Math.atan2(o.b,o.c)
  if(inbound>previous/R)return result(inbound,true,false,'survey')
 }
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
 const impact=crossing(o,edgeRadius,true)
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
 const metres=d.length+(!j||j.work&&j.work!=='extend'?0:reserve?100:j.phase!=='deliver'?100*(j.trip+Number(j.phase==='back'))/j.trips:0)
 if(!metres&&!j?.s)return false
 const dx=x-d.x,dy=y-d.y,a=d.az*Math.PI/180
 const along=dx*Math.sin(a)+dy*Math.cos(a)
 const end=Math.max(metres,j?.s||0)
 if(along< -r||along>driverAxis(d,end).d+r)return false
 const cross=Math.abs(dx*Math.cos(a)-dy*Math.sin(a))
 const p=driverPoint(w,d,station(d,along,end))
 const i=Math.floor(p.s/100),seg=d.sections?.[i],size=bore(d)
 const fill=(j?.at===i*100?j.seg.fillHeight:null)??seg?.fillHeight??d.fillHeight??1
 if(cross>size+r+driverShoulder(p.z-p.ground,fill,size))return false
 // After collapse, fallen beams close the openings between pier seats.
 return !!seg?.broken||p.z-p.ground<1.5+size||p.z-p.ground<=size+fill||Math.abs(p.s-Math.round(p.s/10)*10)<r+.5*size
}
