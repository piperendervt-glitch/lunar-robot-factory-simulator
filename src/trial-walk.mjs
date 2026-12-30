// Walking in the projected base. The headset code, the gait and the tracks
// expect a wearer inside a world. Give them the smallest one that is true
// here: a suit, the ground of this scene and what stands on it.
import {controllerPose} from './suit-fingers.mjs'
import {vrOptions} from './vr-options.mjs'
import {sampleWalk,finishWalk,walkOrder,directionOrder} from './vr-walk.mjs'
import {setPace,pacedStep} from './eva-pace.mjs'
import {stride} from './eva-physics.mjs'
import {SUIT,gripForce,footLift} from './eva-physics.mjs'
import {plan} from './future-plan.mjs'

const HZ=30,body=.27
export const paces={walk:stride().speed,lope:1.8}
// A boot can be set on a step this high in a pressurised suit.
export const stepUp=.32
// Ground: support(x,y,z) gives the floor under a boot near height z.
// solid(x,y,z,r) says whether a body of radius r meets something there.
// movers() lists the vehicles as boxes {x,y,yaw,l,w,z0,z1}.
export function moonWalk({support,solid,movers=()=>[]}){
 const e={unlimited:true,phase:'outside',person:1,x:0,y:0,z:0,move:{x:0,y:0},route:[],trail:[],distance:0,
  exertion:0,sample:0,part:null,suit:{damage:0,grit:.12,oxygen:SUIT.oxygen,kwh:SUIT.kwh,water:SUIT.water},
  fallen:false,task:null,auto:'',drop:null,ladder:false,visor:false}
 const w={t:0,sun:{vis:1},terrain:{pressure:{}},buildings:[],habitats:[],rovers:[],lines:[],teleop:{delay:0},
  crew:{eva:e,people:[]},support:p=>support(p.x,p.y,p.z),partition,status,
  foothold(p,x,y){const z=support(x,y,p.z);return z==null||z-p.z>stepUp||p.z-z>.6||!free(x,y,z,.1)?null:{x,y,z}}}
 let pending=0,fraction=0
 // The wrist display. An eight hour suit, used at an even rate, for show:
 // nothing in this visit runs out.
 const shift=8*3600,gait=stride()
 function status(){
  const left=Math.max(3600,shift-w.t),f=left/shift
  Object.assign(e.suit,{oxygen:SUIT.oxygen*f,kwh:SUIT.kwh*f,water:SUIT.water*f})
  return {pressure:SUIT.pressure,minutes:w.t/60,left,speed:gait.speed,grip:gripForce(),suit:e.suit,remaining:left,
   back:w.room?0:Math.hypot(e.x-plan.airlock.x,e.y-plan.airlock.y)/gait.speed,entrance:plan.airlock,depot:0,target:'EVA',
   bob:e.move.x||e.move.y?footLift(e.distance,gait):0}
 }
 const inBox=(b,x,y,z,r)=>{
  if(z>b.z1||z+1.9<b.z0)return false
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dy=y-b.y
  return Math.abs(c*dx+s*dy)<b.l/2+r&&Math.abs(-s*dx+c*dy)<b.w/2+r
 }
 const free=(x,y,z,r=body)=>!solid(x,y,z,r)&&!movers().some(b=>inBox(b,x,y,z,r))
 function partition(p,x,y,d){
  const far=Math.min(d,.35),n=Math.ceil(far/.05)
  for(let i=1;i<=n;i++){
   const q=far*i/n
   if(!free(p.x+x*q/d,p.y+y*q/d,p.z,.1))return far*(i-1)/n
  }
  return Infinity
 }
 function step(_,p,speed,fatigue,dt,dir){
  const n=Math.hypot(dir.x,dir.y)
  if(n<1e-8)return ''
  const d=speed*dt*Math.min(1,n),x=p.x+dir.x*d/n,y=p.y+dir.y*d/n
  const z=support(x,y,p.z)
  // Somebody already inside an obstacle, e.g. beside a vehicle that
  // has just driven up, may always walk out of it.
  if(z==null||z-p.z>stepUp||p.z-z>.6||!free(x,y,z)&&free(p.x,p.y,p.z,body-.02))return 'blocked'
  p.x=x;p.y=y;p.distance+=d
  return ''
 }
 function tick(speed){
  const dt=1/HZ
  w.t=(Math.round(w.t*HZ)+1)/HZ
  if(e.move.kind)pacedStep(w,e,speed,0,dt,step)
  else if(e.move.x||e.move.y){
   const {x,y}=e.move
   let hit=step(w,e,speed,0,dt,{x,y})==='blocked'
   // Slide along whatever was met.
   if(hit&&x&&y){
    const [a,b]=Math.abs(x)>Math.abs(y)?[{x,y:0},{x:0,y}]:[{x:0,y},{x,y:0}]
    if(step(w,e,speed,0,dt,a)==='blocked')step(w,e,speed,0,dt,b)
   }
   e.move.blocked=hit
  }
  // The knees take up a kerb over several ticks, not in one.
  const z=support(e.x,e.y,e.z)
  if(z!=null){const dz=z-e.z,most=1.1*dt;e.z=Math.abs(dz)<.03?z:e.z+Math.max(-1.6*most,Math.min(most,dz))}
  shove()
 }
 // A vehicle pulling in pushes a bystander aside rather than through.
 function shove(){
  for(const b of movers())if(b.v&&inBox(b,e.x,e.y,e.z,body)){
   const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=e.x-b.x,dy=e.y-b.y
   const v=-s*dx+c*dy,k=(v<0?-1:1)*(b.w/2+body+.02)-v
   e.x+=-s*k;e.y+=c*k
  }
 }
 function order(u,ticks,xr,keys){
  const v=u.helmet
  const way=directionOrder(u.az+(xr?v.yaw||0:0),keys.x,keys.y,xr?v:null)
  v.stickWalking=false
  if(xr&&v.tracking){
   const o=!way&&walkOrder(v,e,u.az,ticks,fraction)
   if(!o)v.tracking.metres=0
   v.tracking.follow=o?.[0]==='walk'
   if(o&&!v.gait?.freeze){if(!setPace(e,...o))v.moving=o[0];return}
  }
  if(!way||xr&&v.gait?.freeze){e.move={x:0,y:0};v.moving='';return}
  // The speed set for the stick on the title, as in the mission.
  if(way[0]==='pace')setPace(e,...way)
  else e.move={...way[1],blocked:e.move.blocked}
  v.moving='stick';v.stickWalking=xr&&!keys.x&&!keys.y
 }
 return {w,e,free,
  // Before the clock moves: the head and hands of this picture.
  sample(u,frame,space,now){if(frame&&space)sampleWalk(u,w,frame,space,now)},
  play(u,dt,{xr=false,keys={x:0,y:0},fast=false}={}){
   pending+=Math.min(dt,.25)*HZ
   const n=Math.floor(pending+1e-9)
   if(n){
    pending-=n
    order(u,n,xr,keys)
    for(let i=0;i<n;i++)tick(fast?paces.lope:paces.walk)
   }
   fraction=Math.max(0,Math.min(1,pending))
   u.walkFraction=fraction
   if(xr)finishWalk(u,w,fraction)
  },
  put(u,{x,y,z,yaw}){
   Object.assign(e,{x,y,z:support(x,y,z)??z,move:{x:0,y:0},phase:'outside'})
   pending=fraction=0
   if(yaw!==undefined)u.az=yaw-Math.PI/2-(u.helmet?.tracking?u.helmet.yaw||0:0)
   // A new anchor object makes the headset code start again from here.
   if(u.helmet?.anchor)u.helmet.anchor={...u.helmet.anchor}
  },
  sit(){e.phase='seat';e.move={x:0,y:0}},
  get mode(){return vrOptions.mode}}
}

// Hands of a seated visitor, from the tracked grips. The head may lean
// within the belt. eye is the seat's own eye point in the world.
export function seatPose(v,eye,az,out={}){
 const s=v.tracking,p=s?.viewer?.transform.position
 if(!p)return {eye:[...eye]}
 const a=v.seat??={x:p.x,y:p.y,z:p.z}
 const clip=(q,n)=>Math.max(-n,Math.min(n,q))
 const x=clip(p.x-a.x,.3),f=clip(a.z-p.z,.35),h=clip(p.y-a.y,.25)
 const c=Math.cos(az),d=Math.sin(az)
 out.controllers={}
 out.eye=[eye[0]+c*x-d*f,eye[1]+d*x+c*f,eye[2]+h]
 for(const side of ['left','right']){
  const g=s.grips?.[side]?.position
  out[side]=null
  if(!g)continue
  out.controllers[side]=controllerPose(s,side,az)
  const u=g.x-p.x,k=p.z-g.z
  out[side]=[out.eye[0]+c*u-d*k,out.eye[1]+d*u+c*k,out.eye[2]+g.y-p.y]
 }
 return out
}
