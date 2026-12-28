// The six-legged carrier. Without a load it is two separate three-legged
// machines that keep step. They stop on either side of a flat deck, clamp
// it and become one. Wheels on good ground, one leg at a time on steps.
import {MOON,SOIL,clamp} from './physics.mjs'
import {ground,inField} from './terrain.mjs'
import {CARRIER as spec} from './heavy-spec.mjs'
import {distance,travel,halt,failHeavy,gradeLimit,heavyMass,creep} from './heavy.mjs'
import {axis,steer,delta,obstructed} from './heavy-drive.mjs'
import {deck,palletKg,palletOf,palletSize,newPallet} from './pallets.mjs'

const g=MOON.g
export const WALK={speed:.035,slope:.95*Math.tan(SOIL.phi),step:.35,latch:60,lift:.05}
export const wheelAt=(t,u,v)=>({x:t.x+u*Math.cos(t.a)-v*Math.sin(t.a),y:t.y+u*Math.sin(t.a)+v*Math.cos(t.a)})
export function initializeCarrier(w,t){
 Object.assign(t,{height:spec.cruise,hang:null,gait:0,walking:false,rates:{},margin:spec.axle})
 // The own deck comes with the machine and starts between the halves.
 const p=newPallet(w,{x:t.x,y:t.y,a:t.a,z:ground(t.x,t.y,w)})
 clamp6(w,t,p)
 return t
}
function clamp6(w,t,p){
 p.on=t.id
 t.hang={id:p.id,kg:palletKg(p)}
}
// Heights of the six contacts, their mean, and slope and step of the fit.
export function stance(w,t,x=t.x,y=t.y,a=t.a){
 const feet=[],c=Math.cos(a),s=Math.sin(a)
 let mean=0,gu=0,gv=0
 for(const u of spec.axles)for(const side of [-1,1]){
  const v=side*spec.track,z=ground(x+c*u-s*v,y+s*u+c*v,w)
  feet.push([u,v,z]);mean+=z/6
 }
 const uu=4*spec.axle**2,vv=6*spec.track**2
 for(const [u,v,z] of feet){gu+=u*z/uu;gv+=v*z/vv}
 let step=0,low=Infinity,high=-Infinity
 for(const [u,v,z] of feet){
  step=Math.max(step,Math.abs(z-mean-gu*u-gv*v))
  low=Math.min(low,z);high=Math.max(high,z)
 }
 return {feet,mean,gu,gv,step,low,high,grade:Math.hypot(gu,gv)}
}
// The deck stays level while every leg can reach. After that it leans,
// and the centre of mass moves towards the lower feet.
export function carrierBalance(t,q,height=t.height){
 const reach=Math.max(0,height+q.mean-q.low-spec.high)+Math.max(0,q.high-q.mean+spec.low-height)
 const spread=Math.max(.01,q.high-q.low),lean=q.grade*Math.min(1,reach/spread)
 const offset=lean*(height+1)
 // With one corner leg in the air the nearest edge of the remaining
 // polygon passes 1.77 m from the centre. On six wheels it is the axle.
 const [a,b]=[spec.axle,spec.track],edge=t.walking?a*b/Math.hypot(a,2*b):a
 return {lean,offset,margin:edge-offset}
}
// Joint torque at the hip of one leg, N·m, on six feet and on five.
export const hipMoment=(kg,feet=6)=>kg*g/feet*3
export function legAngles(height,spread=spec.axle-spec.hip){
 // Two links from the hip to the axle. Null outside their reach.
 const d=Math.hypot(height-spec.D/2,spread),{thigh:a,shank:b}=spec
 if(d>a+b||d<Math.abs(a-b))return null
 return {d,hip:Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1)),knee:Math.acos(clamp((a*a+b*b-d*d)/(2*a*b),-1,1))}
}
export function carryEstimate(w,t,p){
 if(t.hang&&p.pallet==null)p={...p,pallet:t.hang.id}
 const q=palletOf(w,p.pallet)
 if(!q||q.kind!=='deck'||q.on!=null&&q.on!==t.id)return {err:'missing'}
 if(![p.x,p.y].every(Number.isFinite))return {err:'invalid'}
 if(!inField(p.x,p.y))return {err:'range'}
 const kg=palletKg(q),d=distance(t,q)+distance(q,p)
 if(kg>spec.limit)return {err:'heavy',kg}
 return {err:obstructed(w,p.x,p.y,5,{ignore:t,pallet:q}),kg,metres:d,seconds:d/spec.speed+4*WALK.latch+240}
}
export function carrierCommand(w,t,p){
 if(p.work==='carry'){
  const q=carryEstimate(w,t,p)
  if(q.err)return q.err
  if(t.v)return 'busy'
  const id=p.pallet??t.hang?.id
  if(t.hang&&t.hang.id!==id)return 'busy'
  halt(t)
  t.carry={pallet:id,x:p.x,y:p.y,a:p.a??Math.atan2(p.y-t.y,p.x-t.x),stage:t.hang?'haul':'approach'}
  t.phase='carry'
 }else if(p.work==='height'){
  if(!Number.isFinite(p.h)||p.h<spec.low||p.h>spec.high)return 'range'
  halt(t);t.want=p.h;t.phase='height'
 }else if(p.work==='release'){
  if(!t.hang)return 'missing'
  if(t.v)return 'busy'
  halt(t);t.phase='setdown'
 }else return 'invalid'
 w.span=null
 return ''
}
function release(w,t){
 const p=palletOf(w,t.hang.id)
 delete p.on;t.hang=null
 Object.assign(p,{x:t.x,y:t.y,a:t.a,z:ground(t.x,t.y,w)})
 w.rev++
}
const setHeight=(t,h,dt)=>axis(t,'height',h,WALK.lift,.02,dt)
// Wheels while they grip, legs where the ground is too steep or stepped.
function advance(w,t,p,dt,next){
 const c=Math.cos(t.a),s=Math.sin(t.a),q=stance(w,t),far=stance(w,t,t.x+c,t.y+s)
 const d=distance(t,p),aim=d<.055?p.a:Math.atan2(p.y-t.y,p.x-t.x),yaw=aim==null?0:delta(aim-t.a)
 const rough=Math.max(q.step,far.step)>WALK.step||Math.max(q.grade,far.grade)>.6*gradeLimit(heavyMass(t),spec)
 if(rough!==t.walking&&(rough||!(t.gait%1))){t.walking=rough;t.gait=0}
 if(!t.walking)return steer(w,t,p,dt,next)
 if(Math.max(q.grade,far.grade)>WALK.slope){halt(t,'steep');return 0}
 if(t.v)return travel(w,t,0,0,dt)
 if(d<.055&&Math.abs(yaw)<.003){t.walking=false;next();return 0}
 const da=clamp(yaw,-.006*dt,.006*dt),go=Math.abs(yaw)>.05||d<.055?0:Math.min(d,WALK.speed*dt)
 t.gait+=(go+Math.abs(da)*spec.track)/.9
 if(!creep(w,t,go*c,go*s,da))return 0
 const kg=heavyMass(t)
 return 1.2+Math.max(0,q.gu)*go*kg*g/.3/dt/1000+Math.abs(go+da)*kg*g*.08/.3/dt/1000
}
export function carrierOperate(w,t,dt){
 const from=t.height
 let kw=0
 const idle=()=>halt(t)
 if(t.phase==='go')kw=advance(w,t,t.goal,dt,idle)
 else if(t.phase==='drive'){
  t.walking=false
  kw=travel(w,t,t.controls.throttle*spec.speed,t.controls.turn,dt)
 }else if(t.phase==='height'){if(setHeight(t,t.want,dt))halt(t)}
 else if(t.phase==='setdown'){
  if(setHeight(t,spec.low,dt)){release(w,t);halt(t)}
 }else if(t.phase==='carry'){
  const j=t.carry,p=palletOf(w,j.pallet)
  if(!p){halt(t,'missing');return 0}
  // Drive in along the deck, never sideways into it.
  const back={x:p.x-11*Math.cos(p.a),y:p.y-11*Math.sin(p.a),a:p.a}
  if(j.stage==='approach'){if(setHeight(t,spec.cruise,dt))kw=advance(w,t,back,dt,()=>{j.stage='enter'})}
  else if(j.stage==='enter')kw=advance(w,t,{x:p.x,y:p.y,a:p.a},dt,()=>{j.stage='lower'})
  else if(j.stage==='lower'){if(setHeight(t,spec.low,dt)){j.stage='latch';j.left=WALK.latch}}
  else if(j.stage==='latch'){if((j.left-=dt)<=0){clamp6(w,t,p);w.rev++;j.stage='raise'}}
  else if(j.stage==='raise'){if(setHeight(t,spec.cruise,dt))j.stage='haul'}
  else if(j.stage==='haul'){
   if(setHeight(t,Math.max(t.height,spec.cruise),dt))kw=advance(w,t,j,dt,()=>{j.stage='down'})
  }else if(j.stage==='down'){if(setHeight(t,spec.low,dt)){j.stage='free';j.left=WALK.latch}}
  else if(j.stage==='free'){if((j.left-=dt)<=0){release(w,t);j.stage='leave'}}
  else if(j.stage==='leave'){
   if(!j.out){const s=-1;j.out={x:t.x+s*11*Math.cos(t.a),y:t.y+s*11*Math.sin(t.a)}}
   // Back out on the same track: the deck now stands between the legs.
   const d=distance(t,j.out)
   if(d<.1&&Math.abs(t.v)<.001){t.last={carry:j.pallet,end:w.t};delete t.carry;halt(t)}
   else kw=travel(w,t,-Math.min(spec.speed*.6,Math.sqrt(.2*Math.max(0,d-.05))),0,dt)
  }
 }else kw=travel(w,t,0,0,dt)
 if(t.fault)return kw
 const q=stance(w,t),b=carrierBalance(t,q)
 t.margin=b.margin;t.leanNow=b.lean
 if(t.hang){
  const p=palletOf(w,t.hang.id)
  Object.assign(p,{x:t.x,y:t.y,a:t.a,z:q.mean+t.height-deck.rest})
 }
 if(b.margin<0){
  if(t.hang)release(w,t)
  t.fallen=true;t.fallA=t.a+Math.atan2(-q.gv,-q.gu);t.fallAt=w.t
  failHeavy(w,t,'tipped')
 }
 return kw+Math.max(0,t.height-from)*heavyMass(t)*g/.35/dt/1000
}
export {palletSize}
