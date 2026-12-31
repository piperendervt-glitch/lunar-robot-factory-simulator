// Shared rolling chassis. kg, m, s, kW at the connectors, stored kWh.
import {MOON,SOIL,clamp,wheel,BLOCK,SUPPLY} from './physics.mjs'
import {CHARGE_EFF,DISCHARGE_EFF,SETPOINT,PACK_LIMIT,BOARD_LIMIT,heatLeak,sleepHeat} from './rover.mjs'
import {SCALE,STRIDE,ground,paved,stiffness,looseSoil,rockContact} from './terrain.mjs'
import {surveyLimit,surveyRadius} from './lola.mjs'
import {townBlocked} from './town-space.mjs'
import {parkContact} from './park-space.mjs'
import {heavyContact} from './heavy-space.mjs'
import {EXCAVATOR,machine,sweepOf} from './heavy-spec.mjs'
import {position as railPosition} from './line-physics.mjs'
import {doseRate,thickness,survival} from './reactor.mjs'
import {nuclearDose} from './nuclear.mjs'
import {record} from './incidents.mjs'
import {paverLoads,paverFeed,paverStep} from './paver-power.mjs'
import {printing,shelterLoads,headFeed} from './shelter.mjs'

export {EXCAVATOR,machine,sweepOf}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const heavyMass=t=>machine(t).mass+t.load+t.ballast+(t.hang?.kg||0)+(t.head||0)
export function initializeChassis(t){
 const m=machine(t)
 if(!m)return t
 return Object.assign(t,{a:t.a||0,v:0,wheelAngle:0,drumAngle:0,lift:1,spin:0,slip:0,
  load:0,ballast:0,kwh:m.pack,used:0,charged:0,gridKwh:0,chargeKW:0,charging:false,kw:0,
  hours:0,dust:0,dose:0,wear:0,inside:SETPOINT,sink:rolling(m.mass,0,.3,m).z,metres:0,
  fault:'',phase:'ready',ready:true,progress:1,cutKg:0,placedKg:0})
}
export function rolling(mass,grade=0,slip=.3,m=EXCAVATOR,soil=SOIL){
 const W=mass*MOON.g/Math.hypot(1,grade)/m.n
 const a=wheel(W,slip,m.D,m.b,soil)
 return {...a,W,pressure:W/(m.b*a.L),pull:m.n*(a.H-a.Rc),resistance:m.n*a.Rc}
}
export function gradeLimit(mass,m=EXCAVATOR){
 let lo=0,hi=1
 for(let i=0;i<40;i++){
  const grade=(lo+hi)/2,q=rolling(mass,grade,1,m)
  if(q.pull>m.n*q.W*grade)lo=grade
  else hi=grade
 }
 return lo
}
export function chargePoint(w,t){
 if(Math.hypot(t.x,t.y)<=15)return 'base'
 return w.park?.units.find(p=>p.ready&&!p.fallen&&distance(p,t)<=15)?.id
}
export function heavyLoads(w,load){
 for(const t of w.heavy)if(t.ready&&machine(t)&&t.charging&&chargePoint(w,t)&&t.kwh<machine(t).pack)
  load('heavyCharge'+t.id,'heavyCharge',machine(t).charge)
 paverLoads(w,load)
 shelterLoads(w,load)
}
const swaying=t=>t.swing&&!t.fallen&&t.swing.some(v=>Math.abs(v)>.02)
export const movingHeavy=t=>!!(t.ready&&machine(t)&&!t.fallen&&t.phase!=='crew'&&(t.v||swaying(t)||!t.charging&&(!t.fault||t.phase==='inspect')&&(t.kwh||t.lead)&&
 !['ready','blocked','charge','queue'].includes(t.phase)&&!printing(t)))
export function chassisInterval(w,s,until){
 for(const t of w.heavy)if(t.ready&&machine(t)){
  const m=machine(t),l=t.charging&&s.rates.loads.find(l=>l.id==='heavyCharge'+t.id)
  const charge=l?l.kw*l.fraction:0,heat=sleepHeat(m,w.temp,t.inside),loss=heatLeak(m,w.temp,t.inside)
  const rate=s.dose?.rate||0,reactor=s.rates.fission
  const gy=nuclearDose(w,t)-nuclearDose(w,{x:0,y:0})+(reactor?rate-reactor.rate+doseRate(distance(w.fission,t),thickness(w.fission.shield),reactor.kw):rate)
  const active=movingHeavy(t)
  // Standby heat and the charger are continuous bus loads. Even a
  // command halfway through a weather sample must retain those joules.
  const {kwh,used,inside,dose,gridKwh,charged}=t
  ;(s.chassis??=[]).push({id:t.id,charge,heat,loss,gy,active,feed:active?paverFeed(w,s,t):t.kind==='crane'?headFeed(w,s,t)&&Math.min(.5,headFeed(w,s,t)):0,
   origin:active?null:{kwh,used,inside,dose,gridKwh,charged}})
  if(charge)until((m.pack-t.kwh)*3600/(charge*CHARGE_EFF))
  else if(t.charging&&t.kwh>=m.pack)until(1/30)
  if(active)until(t.phase==='drive'||t.phase==='boom'?1/30:t.kind==='paver'?paverStep(t):.5)
 }
}
export function halt(t,why=''){
 t.phase=why?'blocked':'ready';t.wait=why;t.spin=0
 t.chargeKW=0;t.charging=false
 delete t.controls
}
export function failHeavy(w,t,reason){
 if(!t.fault)record(w,'failure','heavy'+t.id,reason)
 halt(t,reason);t.fault=reason
}
// Pressure is the saved peak normal stress. Sample the entire track, not
// just its centreline. Tread teeth themselves go through wheel-marks.
function tread(w,t,m,c,s,pressure){
 const a=w.terrain,p=Math.round(pressure)
 if(paved(w,t.x,t.y))return
 for(const x of m.axles)for(const b of [-m.track,m.track]){
  for(let k=-4;k<=4;k++){
   const y=b+k*(m.b-.08)/8,i=Math.round((t.x+c*x-s*y)*SCALE),j=Math.round((t.y+s*x+c*y)*SCALE)
   const node=i+STRIDE*j
   if((a.pressure[node]||0)<p){
    a.pressure[node]=p;a.trackRev++
    if(Math.max(Math.abs(i),Math.abs(j))<=16*SCALE)a.footRev++
   }
  }
 }
}
export const sweepRadius=sweepOf({kind:'excavator'})
export const sectionRadius=u=>Math.abs(u)>2?1.78:2.3
// The display can enlarge each section to rule out a whole interval
// in one query. Motion always uses the unmodified contact surfaces.
export function heavyCollision(w,t,x,y,a,pad=0,move=false){
 // Cover the frame with overlapping transverse sections. The two drums
 // have narrower end caps than the wheel arches.
 const c=Math.cos(a),s=Math.sin(a),m=machine(t)||EXCAVATOR
 const sweep=w.terrain?.rough&&move,ca=sweep?Math.cos(t.a):c,sa=sweep?Math.sin(t.a):s
 const bend=sweep?(a-t.a)**2/2:0
 for(const {u,v,r:body,tall} of m.sections){
  const X=x+c*u-s*v,Y=y+s*u+c*v,r=body+pad
  const near=(p,d)=>p&&Math.abs(X-p.x)<d+r&&Math.abs(Y-p.y)<d+r&&Math.hypot(X-p.x,Y-p.y)<d+r
  if(tall){
   // A raised deck clears rovers, crates and the low works on the ground.
   const mast=parkContact(w,X,Y,r,undefined,pad)
   if(mast)return {u,park:mast}
   const high=w.heavy.find(p=>p!==t&&p.ready&&p.kind!=='excavator'&&p.kind!=='paver'&&p.kind!=='cruiser'&&p.kind!=='lights'&&(['depot','home','shelter','tower','passage','nuclear','fusionLab','heliumMill','fusionPlant'].includes(p.kind)?heavyContact({heavy:[p]},X,Y,r):near(p,p.kind==='shop'?6:3)))
   if(high)return {u,other:high}
   if(w.winter?.towers.some(p=>near(p,.85)))return {u,kind:'tower'}
   continue
  }
  const rover=w.rovers.find(p=>near(p,.6))
  if(rover)return {u,rover}
  const other=heavyContact(w,X,Y,r,t)
  if(other)return {u,other}
  const park=parkContact(w,X,Y,r,undefined,pad)
  if(park)return {u,park}
  if(w.crew?.eva?.phase==='outside'&&near(w.crew.eva,.46))return {u,walker:w.crew.eva}
  if(!(surveyRadius(X,Y)<=surveyLimit-pad))return {u,kind:'edge'}
  if(w.terrain?.rough){
   // Bound the interpolation error by half the angular step squared
   // times the lever arm, even when the machine is also translating.
   const x0=sweep?t.x+ca*u-sa*v:X,y0=sweep?t.y+sa*u+ca*v:Y
   if(rockContact(w,x0,y0,X,Y,r,m.D,bend?bend*Math.hypot(u,v):0))return {u,kind:'site',rock:true}
  }
  if(X<.75+r&&X> -8.8-r&&Math.abs(Y)<2.04+r)return {u,kind:'base'}
  if(townBlocked(w,X,Y,r,false,t))return {u,kind:'site'}
  if(near(w.fission,1))return {u,kind:'reactor'}
  if(w.landers.some(p=>near(p,SUPPLY[p.tier].foot)))return {u,kind:'lander'}
  if(w.cells.some(p=>near(p,.71)))return {u,kind:'frame'}
  if(w.winter?.towers.some(p=>near(p,.85)))return {u,kind:'tower'}
  if(w.debris.some(p=>p.landed&&near(p,.71)))return {u,kind:'debris'}
  if(w.lines?.some(l=>l.kind==='rail'&&l.carts?.some(q=>near(railPosition(l,q.s),.7))))return {u,kind:'cart'}
 }
}
// The common outcome of touching something, at walking pace or faster.
function strike(w,t,hit,force){
 if(hit.rock){
  t.v=0
  return halt(t,'rock')
 }
 if(hit.rover)hit.rover.damage=1
 if(hit.walker)hit.walker.collision=w.t
 if(hit.other&&machine(hit.other))failHeavy(w,hit.other,'collision')
 if(hit.park)t.impact={id:hit.park.id,force}
 t.v=0;failHeavy(w,t,'collision')
}
export function creep(w,t,dx,dy,da){
 const hit=(dx||dy||da)&&heavyCollision(w,t,t.x+dx,t.y+dy,t.a+da,0,true)
 if(hit){strike(w,t,hit,0);return false}
 t.x+=dx;t.y+=dy;t.a+=da;t.metres+=Math.hypot(dx,dy)
 return true
}
export function travel(w,t,target,turn,dt){
 const m=machine(t),mass=heavyMass(t),c=Math.cos(t.a),s=Math.sin(t.a)
 const z=u=>(ground(t.x+c*u-s*m.track,t.y+s*u+c*m.track,w)+ground(t.x+c*u+s*m.track,t.y+s*u-c*m.track,w))/2
 const grade=(z(m.axle)-z(-m.axle))/(2*m.axle)
 const X=t.x+m.axle*c-m.track*s,Y=t.y+m.axle*s+m.track*c
 const f=paved(w,t.x,t.y)?8:stiffness(X,Y,w,m.b,m.D)
 const soil=f!==1?{...SOIL,kc:SOIL.kc*f,kphi:SOIL.kphi*f}:w.terrain?.rough?looseSoil(w,X,Y):SOIL
 const max=rolling(mass,grade,1,m,soil),slope=m.n*max.W*grade
 // Motor torque and contact shear are separate limits. Braking the
 // heavier payload at the same motor torque takes longer. No regeneration.
 const drive= Math.min(m.n*max.H,m.drive*survival(t.dose)*(1-.3*t.dust))
 const brake=Math.min(m.n*max.H,m.brake)
 const drag=max.resistance*(1+.2*t.dust)
 const sign=Math.sign(t.v||target)
 const desired=(target-t.v)*mass/dt+slope+sign*drag
 const force=clamp(desired,sign<0?-drive:-brake,sign>0?drive:brake)
 let speed=t.v+(force-slope-sign*drag)*dt/mass
 if(!target&&Math.abs(slope)<=m.n*max.Hmax+drag&&(!sign||speed*sign<0))speed=0
 if(Math.abs(speed)<1e-10)speed=0
 let lo=0,hi=1
 for(let k=0;k<10;k++){
  const u=(lo+hi)/2
  if(wheel(max.W,u,m.D,m.b,soil).H*m.n<Math.abs(force))lo=u
  else hi=u
 }
 t.slip=Math.sign(force)*lo;t.sink=max.z
 const yaw=clamp(turn,-1,1)*.18*dt,d=(speed+t.v)*.5*dt
 const x=t.x+c*d,y=t.y+s*d,a=t.a+yaw
 const hit=(d||yaw)&&heavyCollision(w,t,x,y,a,0,true)
 if(hit){
  strike(w,t,hit,mass*speed/dt)
  return 0
 }
 const rim=speed+t.slip*Math.min(.5,Math.max(.08,Math.abs(speed))/Math.max(.01,1-lo))
 t.x=x;t.y=y;t.a=a;t.v=speed;t.wheelAngle+=rim*dt*2/m.D
 t.metres+=Math.abs(d)
 if(d||yaw){
  if(!t.mark||distance(t,t.mark)+3*Math.abs(t.a-t.mark.a)>.042){
   const prev=t.mark
   if(prev){
    const n=Math.ceil((distance(prev,t)+3*Math.abs(a-prev.a))/.075)
    for(let i=1;i<n;i++){
     const f=i/n,q=prev.a+(a-prev.a)*f
     tread(w,{x:prev.x+(x-prev.x)*f,y:prev.y+(y-prev.y)*f},m,Math.cos(q),Math.sin(q),max.pressure)
    }
   }
   tread(w,t,m,Math.cos(a),Math.sin(a),max.pressure)
   t.mark={x,y,a}
  }
  if(!paved(w,x,y))t.dust=clamp(t.dust+(Math.abs(d)+2*Math.abs(yaw))*(1+Math.abs(t.slip))/1e5)
 }
 return (Math.max(0,force*rim)+Math.abs(yaw)*drag*m.track/dt)/800
}
export function chassisStep(w,t,b,dt,operate,end){
 if(b.origin)Object.assign(t,b.origin)
 const m=machine(t),active=b.active,hours=dt/3600
 if(t.inside<BOARD_LIMIT&&active)halt(t,'cold')
 const idle=(active?160:8)/1000
 const limit=t.inside<PACK_LIMIT?m.pack/2:0
 // A machine on a lead draws from the bus first, then from its battery.
 const feed=b.feed||0
 if(t.kind==='paver')t.feedKW=feed
 const available=Math.max(0,t.kwh-limit)*DISCHARGE_EFF/hours+feed
 const aux=Math.min(idle+b.heat/1000,t.kwh*DISCHARGE_EFF/hours+feed)
 let kw=0
 if(active&&t.inside>=BOARD_LIMIT&&available>aux){
  kw=operate(w,t,dt,available-aux)
  t.hours+=hours
  if(w.realism.wear)t.wear+=hours*(1+2*t.dust)/1200
  if(t.wear>=1&&t.phase!=='inspect')failHeavy(w,t,'wear')
 }else if(active){
  halt(t,limit?'cold':'empty')
  if(t.v)travel(w,t,0,0,dt)
 }
 t.kw=Math.min(t.kwh*DISCHARGE_EFF/hours+feed,kw+aux)
 const used=Math.max(0,t.kw-feed)*hours/DISCHARGE_EFF
 if(feed){
  t.gridKwh+=feed*hours
  const spare=Math.min(m.pack-t.kwh,Math.max(0,feed-t.kw)*hours*CHARGE_EFF)
  t.kwh+=spare;t.charged+=spare
 }
 t.used+=used;t.kwh=Math.max(0,t.kwh-used)
 t.dose+=hours*b.gy
 t.inside+=(Math.max(0,aux-idle)*1000-b.loss)*dt/(m.mass*BLOCK.cp)
 t.chargeKW=b.charge
 if(t.charging){
  const charged=Math.min(m.pack-t.kwh,b.charge*hours*CHARGE_EFF)
  t.gridKwh+=b.charge*hours;t.kwh+=charged;t.charged+=charged
  if(end&&(t.kwh>=m.pack-1e-8||!b.charge&&t.kwh>m.pack-.001)){
   halt(t)
   if(t.job?.recharge&&t.job.cycling){t.phase='approach';delete t.job.cycling}
  }
 }
 if(!t.kwh&&!t.charging&&!feed&&active)halt(t,'empty')
}
