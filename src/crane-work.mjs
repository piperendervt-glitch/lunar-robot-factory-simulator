// The mobile crane. A 25 m lattice jib on a slewing deck, a hook on one
// fall of rope, and a tail box that only weighs what soil is put into it.
// Whether it stands or falls is decided by moments about the wheel line.
import {MOON,SOIL,clamp} from './physics.mjs'
import {ground,inField} from './terrain.mjs'
import {CRANE as spec} from './heavy-spec.mjs'
import {distance,travel,halt,failHeavy,machine} from './heavy.mjs'
import {earthwork,moveEarth} from './earthworks.mjs'
import {axis,slide,delta,steer,obstructed} from './heavy-drive.mjs'
import {checkPark} from './park.mjs'
import {record} from './incidents.mjs'
import {newPallet,palletKg,palletOf,palletSize} from './pallets.mjs'
import {cargoSpot,freight} from './supply.mjs'
import {CARRIER,DECK} from './heavy-spec.mjs'
import {printEstimate,startPrint,leavePrint,printStep} from './shelter-work.mjs'

const g=MOON.g
export const BOX={u:-4,z:2.4,volume:30}
export const HOOK={kg:180,gear:2.6,latch:60,swl:20000}
const {pin}=spec
const angle=r=>Math.acos(clamp(r/spec.arm,-1,1))
export const jibTop=t=>pin+spec.arm*Math.sin(angle(t.reach))
export const boomPoint=(t,slew=t.slew,reach=t.reach)=>({x:t.x+reach*Math.cos(t.a+slew),y:t.y+reach*Math.sin(t.a+slew)})
export const craneAim=(t,p)=>({slew:delta(Math.atan2(p.y-t.y,p.x-t.x)-t.a),reach:distance(t,p)})
export function initializeCrane(t){
 return Object.assign(t,{slew:0,reach:spec.minReach,hook:12,hang:null,swing:[0,0,0,0],rates:{},margin:9})
}
// Ground plane under the wheels, as rises per metre along u and v.
function lean(w,t){
 const c=Math.cos(t.a),s=Math.sin(t.a),h=(u,v)=>ground(t.x+c*u-s*v,t.y+s*u+c*v,w)
 const {axle:a,track:b}=spec,p=h(a,b),q=h(a,-b),r=h(-a,b),k=h(-a,-b)
 return [(p+q-r-k)/(4*a),(p+r-q-k)/(4*b)]
}
// [mass, u, v, height above the wheel line] of everything on the crane.
function bodies(t,slew,reach,load,swing){
 const {deck,upper,jib}=spec.masses,c=Math.cos(slew),s=Math.sin(slew),q=angle(reach)
 const at=(kg,r,z,side=0)=>[kg,r*c-side*s,r*s+side*c,z]
 const top=pin+spec.arm*Math.sin(q),list=[[deck,0,0,1.1],at(upper,spec.upperAt,3.4),at(t.print?.stage==='work'?0:t.head||0,0,1.9),at(t.ballast,BOX.u,BOX.z),
  at(jib,reach/2,pin+spec.arm/2*Math.sin(q))]
 // The rope pulls on the jib tip along its own line. A swinging load
 // therefore acts where that line would meet the ground.
 const rope=Math.max(1.5,top-t.hook)
 if(t.print?.stage==='work')load+=t.head
 list.push([...at(load+HOOK.kg,reach+swing[0]/rope*top,0,swing[1]/rope*top)])
 return list
}
// Restoring over overturning moment for the worst of the four edges.
// Below one the crane is already going over that edge.
export function craneMargin(w,t,{slew=t.slew,reach=t.reach,kg=t.hang?.kg||0,swing=t.swing||[0,0],tilt}={}){
 const [gu,gv]=tilt||lean(w,t),list=bodies(t,slew,reach,kg,swing)
 let margin=Infinity,edge
 for(const [axisOf,side,arm] of [[0,1,spec.axle],[0,-1,spec.axle],[1,1,spec.track],[1,-1,spec.track]]){
  let hold=0,over=0
  for(const [m,u,v,z] of list){
   // On a slope a mass stands above a point further downhill.
   const d=arm-side*(axisOf?v-z*gv:u-z*gu)
   if(d>0)hold+=m*d
   else over-=m*d
  }
  const f=over?hold/over:Infinity
  if(f<margin){margin=f;edge=[axisOf,side]}
 }
 return {margin:Math.min(99,margin),edge}
}
// Reach at which the given load tips the crane at this bearing.
export function tippingReach(w,t,kg,slew=t.slew,limit=1){
 const tilt=lean(w,t)
 const ok=r=>craneMargin(w,t,{slew,reach:r,kg,swing:[0,0],tilt}).margin>=limit
 let last=0
 for(let r=spec.minReach;r<=spec.maxReach+1e-9;r+=.25){
  if(!ok(r)){if(last)break;continue}
  last=r
 }
 return last
}
// Soil in the tail box that keeps the whole move at the given margin.
export function ballastFor(w,t,kg,poses,limit=1.33){
 const tilt=lean(w,t)
 const worst=b=>Math.min(...poses.flatMap(({slew,reach})=>[0,kg].map(m=>
  craneMargin(w,{...t,ballast:b},{slew,reach,kg:m,swing:[0,0],tilt}).margin)))
 let best={kg:0,margin:-1}
 for(let b=0;b<=spec.ballast;b+=500){
  const margin=worst(b)
  if(margin>=limit)return {kg:b,margin,ok:true}
  if(margin>best.margin)best={kg:b,margin}
 }
 return {...best,ok:false}
}
export const inReach=p=>p.reach>=spec.minReach-1e-6&&p.reach<=spec.maxReach+1e-6
// A net takes whole units until the limit. The rest waits for the next lift.
function netting(items,limit){
 const net={}
 let kg=0
 for(const [k,n] of Object.entries(items)){
  const m=Math.min(n,Math.floor((limit-kg)/freight[k].mass+1e-9))
  if(m>0){net[k]=m;kg+=m*freight[k].mass}
 }
 return net
}
// An empty place on a deck that already stands at the drop point.
export const deckAt=(w,x,y,ignore)=>w.pallets?.find(q=>q.kind==='deck'&&q.on==null&&q.lander==null&&q.id!==ignore&&Math.hypot(q.x-x,q.y-y)<1.5)
function source(w,p){
 if(p.lander!=null){
  const l=w.landers[p.lander]
  if(!l||!Object.values(l.items).some(n=>n>0)||l.items.rover||l.crew)return null
  const deck=deckAt(w,p.x,p.y),room=deck?CARRIER.limit-palletKg(deck):HOOK.swl
  const load={items:netting(l.items,room),bare:0,kind:'net',size:[2.2,2.2,2]},{x,y}=cargoSpot(l)
  return {x,y,z:ground(x,y,w)+1,kg:palletKg(load),lander:l,load}
 }
 const q=palletOf(w,p.pallet)
 return q&&q.on==null?{x:q.x,y:q.y,z:q.z,kg:palletKg(q),pallet:q}:null
}
export function liftEstimate(w,t,p){
 const from=source(w,p)
 if(!from)return {err:'missing'}
 if(![p.x,p.y].every(Number.isFinite))return {err:'invalid'}
 if(!inField(p.x,p.y))return {err:'range'}
 const start=craneAim(t,from),end=craneAim(t,p),size=palletSize(from.pallet||from.load)
 const poses=[]
 for(let i=0;i<=12;i++){
  const k=i/12
  poses.push({slew:start.slew+delta(end.slew-start.slew)*k,reach:start.reach+(end.reach-start.reach)*k})
 }
 const kg=from.kg,q={kg,start,end,from,size,err:''}
 if(!inReach(start)||!inReach(end))return {...q,err:'reach'}
 if(kg>HOOK.swl||!kg)return {...q,err:'heavy'}
 const deck=(from.lander||from.pallet?.kind==='net')&&deckAt(w,p.x,p.y,from.pallet?.id)
 if(deck&&kg+palletKg(deck)>CARRIER.limit+1e-6)return {...q,err:'heavy'}
 q.margin=Math.min(...poses.map(a=>craneMargin(w,t,{...a,kg,swing:[0,0]}).margin))
 q.ballast=ballastFor(w,t,kg,poses)
 q.limit=tippingReach(w,t,kg,end.slew)
 const site=!deck&&obstructed(w,p.x,p.y,Math.hypot(size[0],size[1])/2,{ignore:t,pallet:from.pallet,rovers:true})
 if(site)q.err=site
 if(deck)q.deck=deck.id
 q.seconds=Math.abs(delta(end.slew-start.slew))/spec.slewRate+Math.abs(end.reach-start.reach)/spec.luffRate+
  4*12/spec.hoist+2*HOOK.latch+40
 return q
}
export function craneCommand(w,t,p){
 if(p.work==='lift'){
  if(t.hang)return 'busy'
  const q=liftEstimate(w,t,p)
  if(q.err)return q.err
  if(t.v)return 'busy'
  halt(t)
  t.move={pallet:p.pallet??null,lander:p.lander!=null?{x:q.from.lander.x,y:q.from.lander.y,items:q.from.load.items}:null,...(q.deck?{deck:q.deck}:{}),x:p.x,y:p.y,a:p.a||0,stage:'over'}
  t.phase='lift'
 }else if(p.work==='boom'){
  const {slew=0,luff=0,hoist=0}=p
  if(![slew,luff,hoist].every(n=>Number.isFinite(n)&&Math.abs(n)<=1))return 'invalid'
  if(t.phase!=='boom')halt(t)
  t.phase='boom';t.controls={slew,luff,hoist}
 }else if(p.work==='hitch'){
  if(t.hang)return 'busy'
  const at=boomPoint(t),q=w.pallets?.find(a=>a.on==null&&distance(a,at)<1.2)
  if(!q||Math.abs(t.hook-HOOK.gear-(q.z-ground(at.x,at.y,w))-palletSize(q)[2])>1)return 'reach'
  attach(w,t,q)
 }else if(p.work==='release'){
  if(!t.hang)return 'missing'
  drop(w,t)
 }else if(p.work==='stow'){
  if(t.hang)return 'busy'
  halt(t);t.phase='stow'
 }else if(p.work==='spill'){
  if(!t.ballast)return 'missing'
  if(t.hang)return 'busy'
  halt(t);t.phase='spill'
 }else if(p.work==='print'){
  if(t.hang||t.v)return 'busy'
  if(t.print)leavePrint(w,t)
  const q=printQuote(w,t,p)
  if(q.err)return q.err
  startPrint(w,t,q,p.shelter)
 }else if(p.work==='unprint'){
  if(!t.print)return 'missing'
  leavePrint(w,t);halt(t);t.phase='stow'
 }else if(p.work==='assist'){
  const [key,id]=p.park!=null?['park',p.park]:['heavy',p.build]
  const site=key==='park'?w.park?.units.find(u=>u.id===id):w.heavy.find(u=>u.id===id&&!u.ready)
  if(!site)return 'missing'
  const at=craneAim(t,site)
  if(!inReach(at))return 'reach'
  if(t.hang)return 'busy'
  halt(t);t.helping={[key]:id};t.phase='assist'
 }else return 'invalid'
 w.span=null
 return ''
}
export const printQuote=(w,t,p)=>printEstimate(w,t,p,craneMargin,ballastFor)
function attach(w,t,q){
 q.on=t.id
 t.hang={id:q.id,kg:palletKg(q)}
 t.hang.gear=t.hook-(q.z-ground(q.x,q.y,w))
 w.rev++
}
function drop(w,t){
 const q=palletOf(w,t.hang.id),fall=Math.max(0,q.z-ground(q.x,q.y,w))
 delete q.on;t.hang=null
 q.z=ground(q.x,q.y,w)
 if(fall>.15){
  // Rigid crates on a rigid deck: the packed foam is good for 1.5 m/s.
  const v=Math.sqrt(2*g*fall)
  if(v>1.5)for(const k in q.items)q.items[k]=Math.floor(q.items[k]*Math.max(0,1-(v-1.5)/3))
  record(w,'failure','heavy'+t.id,'dropped')
 }
 w.rev++
}
// A light pendulum on an accelerating point: exact for constant a, so the
// result does not depend on how the interval is divided.
export function pendulum(s,i,rope,a,dt){
 const o=Math.sqrt(g/rope),z=.02,d=o*Math.sqrt(1-z*z),rest=-a/(o*o)
 const x=s[i]-rest,v=s[i+2],e=Math.exp(-z*o*dt),c=Math.cos(d*dt),q=Math.sin(d*dt)
 s[i]=rest+e*(x*c+(v+z*o*x)/d*q)
 s[i+2]=e*(v*c-(o*x+z*v)*o/d*q)
}
function overturn(w,t,edge){
 const [k,side]=edge,a=t.a+(k?side*Math.PI/2:side>0?0:Math.PI)
 if(t.hang)drop(w,t)
 t.fallen=true;t.fallA=a;t.fallAt=w.t;t.v=0
 // The jib sweeps everything under its line.
 const tip=boomPoint(t),L=Math.max(1,distance(t,tip)),c=(tip.x-t.x)/L,s=(tip.y-t.y)/L
 const hit=(p,r)=>{
  const dx=p.x-t.x,dy=p.y-t.y,u=dx*c+dy*s
  return u>3&&u<spec.arm+pin&&Math.abs(dy*c-dx*s)<r+.8
 }
 for(const r of w.rovers)if(hit(r,.6))r.damage=1
 for(const o of w.heavy)if(o!==t&&o.ready&&machine(o)&&hit(o,2.2))failHeavy(w,o,'collision')
 for(const p of w.park?.units||[])if(p.ready&&!p.fallen&&hit(p,4))checkPark(w,p,spec.masses.jib*g*8*c,spec.masses.jib*g*8*s)
 failHeavy(w,t,'tipped')
}
// Advance the hook, the load and the balance after the axes have moved.
function settle(w,t,dt,before){
 const now=boomPoint(t),rates=t.rates,rope=Math.max(1.5,jibTop(t)-t.hook)
 const radial=((rates.reach||0)-before[0])/dt-(rates.slew||0)**2*t.reach
 const tangent=((rates.slew||0)*t.reach-before[1])/dt+(rates.slew||0)*(rates.reach||0)
 pendulum(t.swing,0,rope,radial,dt);pendulum(t.swing,1,rope,tangent,dt)
 if(t.hang){
  const q=palletOf(w,t.hang.id),c=Math.cos(t.a+t.slew),s=Math.sin(t.a+t.slew),[u,v]=t.swing
  q.x=now.x+c*u-s*v;q.y=now.y+s*u+c*v
  const floor=ground(q.x,q.y,w)
  q.z=Math.max(floor,ground(t.x,t.y,w)+t.hook-t.hang.gear)
 }
 const {margin,edge}=craneMargin(w,t)
 t.margin=margin
 if(margin<1)overturn(w,t,edge)
}
const resting=(w,t)=>t.hang&&palletOf(w,t.hang.id).z<=ground(palletOf(w,t.hang.id).x,palletOf(w,t.hang.id).y,w)+.01
const still=t=>Math.hypot(t.swing[0],t.swing[1])<.12&&Math.hypot(t.swing[2],t.swing[3])<.05
const travelHook=t=>Math.min(12,jibTop(t)-2)
function hoistKW(t,from,dt){
 const dz=t.hook-from
 return Math.max(0,dz)*((t.hang?.kg||0)+HOOK.kg)*g/.7/dt/1000
}
function swingTo(t,p,dt){
 const goal=craneAim(t,p),target=t.slew+delta(goal.slew-t.slew)
 const a=axis(t,'slew',target,Math.min(spec.slewRate,1.1/Math.max(6,t.reach)),.04/Math.max(6,t.reach),dt)
 const b=axis(t,'reach',clamp(goal.reach,spec.minReach,spec.maxReach),spec.luffRate,.015,dt)
 return a&&b
}
function lifting(w,t,dt){
 const j=t.move
 const l=j.lander&&w.landers.find(l=>l.x===j.lander.x&&l.y===j.lander.y)
 const q=palletOf(w,t.hang?.id??j.pallet)
 if(!q&&!l){halt(t,'missing');return}
 const spot=l&&cargoSpot(l),from=q||{...spot,z:ground(spot.x,spot.y,w)+1},top=palletSize(q||{size:[2.2,2.2,2]})[2]
 const base=ground(t.x,t.y,w)
 switch(j.stage){
 case 'over':
  // Raise the block clear of the works before moving over anything.
  if(axis(t,'hook',travelHook(t),spec.hoist,.05,dt)&&swingTo(t,from,dt)&&still(t))j.stage='down'
  return
 case 'down':
  if(axis(t,'hook',from.z-base+top+HOOK.gear,spec.hoist,.05,dt)){j.stage='hitch';j.left=HOOK.latch}
  return
 case 'hitch':
  if((j.left-=dt)>0)return
  if(q){if(q.on!=null){halt(t,'missing');return}attach(w,t,q)}
  else{
   // Rovers may have fetched some of it since the order was given.
   const items={}
   for(const [k,n] of Object.entries(j.lander.items||l.items)){
    const m=Math.min(n,l.items[k]||0)
    if(m>0){items[k]=m;l.items[k]-=m}
   }
   const load=newPallet(w,{x:spot.x,y:spot.y,z:from.z,kind:'net',bare:0,size:[2.2,2.2,2],items})
   attach(w,t,load)
  }
  j.stage='up'
  return
 case 'up':
  if(axis(t,'hook',Math.max(travelHook(t),t.hang.gear+3),spec.hoist,.05,dt)&&still(t))j.stage='swing'
  return
 case 'swing':
  if(swingTo(t,j,dt)&&still(t))j.stage='lower'
  return
 case 'lower':
  if(resting(w,t)||j.deck&&palletOf(w,j.deck)&&t.hook<=j.top){j.stage='unhitch';j.left=HOOK.latch;t.rates.hook=0;return}
  {
   const deck=palletOf(w,j.deck),rise=deck?palletSize(deck)[2]:0,floor=ground(j.x,j.y,w)+rise
   j.top=floor-base+t.hang.gear+.01
   axis(t,'hook',floor-base+t.hang.gear-(deck?0:.05),Math.min(spec.hoist,Math.max(.03,(q.z-floor)/6)),.05,dt)
  }
  return
 case 'unhitch':
  if((j.left-=dt)>0)return
  t.last={lift:q.id,end:w.t}
  j.stage='clear'
  {
   // Set down on a deck, the net is opened and its crates lashed there.
   const deck=palletOf(w,j.deck)
   if(!deck||deck.on!=null||distance(deck,q)>1.6)drop(w,t)
   else{
    t.hang=null
    for(const [k,n] of Object.entries(q.items))deck.items[k]=(deck.items[k]||0)+n
    w.pallets.splice(w.pallets.indexOf(q),1);w.rev++
   }
  }
  return
 case 'clear':
  if(axis(t,'hook',travelHook(t),spec.hoist,.05,dt)){delete t.move;halt(t)}
 }
}
// The bottom gates let the box run out while the crane creeps forward.
function spill(w,t,dt,power){
 const kw=travel(w,t,.12,0,dt)
 if(t.fault)return kw
 const x=t.x-6.6*Math.cos(t.a),y=t.y-6.6*Math.sin(t.a),works=w.terrain.works??=[]
 let e=works[t.heap]
 if(!e||Math.hypot(e.x-x,e.y-y)>1.4){
  e=earthwork({x,y,width:3.5,shape:'circle',depth:1.2},true,w,true)
  if(!e){halt(t,'site');return kw}
  t.heap=works.push(e)-1
 }
 const kg=moveEarth(w,e,Math.min(t.ballast,400*dt))
 t.ballast-=kg;t.placedKg+=kg
 if(t.ballast<1e-6){t.ballast=0;delete t.heap;halt(t)}
 return kw+.4
}
export function craneOperate(w,t,dt,power){
 const r=t.rates??={},before=[r.reach||0,(r.slew||0)*t.reach],hook=t.hook
 let kw=0
 if(t.phase==='boom'){
  const {slew,luff,hoist}=t.controls,low=t.hang?.gear??.6
  slide(t,'slew',slew*spec.slewRate,.02,dt)
  slide(t,'reach',luff*spec.luffRate,.08,dt,spec.minReach,spec.maxReach)
  slide(t,'hook',hoist*spec.hoist,.2,dt,low-2,jibTop(t)-1.5)
  kw=1+3*Math.abs(slew)+(luff<0?4:0)
 }else if(t.phase==='lift'){lifting(w,t,dt);kw=1+3*(r.slew?1:0)+4*(r.reach<0?1:0)}
 else if(t.phase==='stow'){
  if(swingTo(t,boomPoint(t,0,spec.minReach),dt)&axis(t,'hook',12,spec.hoist,.05,dt))halt(t)
  kw=3
 }else if(t.phase==='assist'){
  // Follow the work that this hook is holding. Hoist duty is one stroke
  // of a three-member assembly every few minutes.
  const site=t.helping.park!=null?w.park?.units.find(u=>u.id===t.helping.park):w.heavy.find(u=>u.id===t.helping.heavy)
  if(!site||site.ready||site.fallen){delete t.helping;halt(t);return 0}
  swingTo(t,site,dt)
  const j=w.lineWork,busy=j&&j.phase==='assemble'&&(j.plan?.id===site.id||j.id===site.id)
  axis(t,'hook',busy?clamp(4+18*Math.abs(((j.q*3)%1)*2-1),4,jibTop(t)-3):travelHook(t),spec.hoist,.05,dt)
  kw=busy?4:.3
 }else if(t.phase==='spill')return spill(w,t,dt,power)
 else if(t.phase==='print'){
  kw=printStep(w,t,dt,poses=>{
   // The head goes on the hook. The soil in the box decides the rest.
   let worst={margin:99}
   for(const p of poses){
    const m=craneMargin(w,t,{...p,kg:t.head,swing:[0,0]})
    if(m.margin<worst.margin)worst=m
   }
   t.margin=worst.margin
   if(worst.margin<1)overturn(w,t,worst.edge)
   return worst.margin>=1
  })
  if(t.print?.stage==='work'||t.fault)return Math.min(power,kw)
 }
 else if(t.phase==='go'||t.phase==='drive'){
  // Travel with the box full is allowed. The soil decides what happens.
  kw=t.phase==='go'?steer(w,t,t.goal,dt,()=>halt(t)):travel(w,t,t.controls.throttle*spec.speed,t.controls.turn,dt)
  if(t.fault)return kw
 }else kw=travel(w,t,0,0,dt)
 if(!t.fault)settle(w,t,dt,before)
 return Math.min(power,kw+hoistKW(t,hook,dt))
}
export const craneBusy=t=>t.phase==='boom'
export const heapKg=SOIL.rho*BOX.volume
