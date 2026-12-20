import {SOIL,sky,terrainLight,groundTemperature} from './physics.mjs'
import {movingTool} from './machine-duty.mjs'
import {ground,roadFactor} from './terrain.mjs'
import {townBlocked} from './town-space.mjs'
import {deckGround,shelter} from './building-space.mjs'
import {railObstacles,railClearance} from './line-physics.mjs'
import {LAMP_WATTS,lampRequest,roverLampWatts} from './lighting.mjs'

export const fieldLimit=620
// A blade pass preloads the running surface. Apply the changed modulus
// in the wheel law, including its effect on shear contact length.
export function roadSoil(f){
 return f?{...SOIL,kc:SOIL.kc*(1+f),kphi:SOIL.kphi*(1+f),K:f===7?SOIL.K/2:SOIL.K}:SOIL
}
export function roadPreference(w,x,y){
 const f=roadFactor(w,x,y)
 return f===7?.25:f>.04?.1*f:0
}
export const coldLoad=(kelvin,vis,watts=LAMP_WATTS.work*(1-vis))=>.45*Math.max(0,140-kelvin)+watts
// The vehicle samples its thermal surroundings in 0.5 m bins, once
// per minute when stationary. This cache is independent of frame size.
const samples=new WeakMap()
function fieldSample(w,r){
 const x=Math.round(r.x*2)/2,y=Math.round(r.y*2)/2,time=Math.floor(w.t/60),rev=w.terrain.rev
 let s=samples.get(r)
 const buildings=w.buildings?.length?w.rev:0
 if(!s||s.x!==x||s.y!==y||s.time!==time||s.rev!==rev||s.buildings!==buildings){
  const sun=skyAtMinute(time,w)
  const cover=shelter(w,x,y)
  const vis=cover?0:terrainLight(sun,x,y,ground(x,y,w)+.5,w)
  s={x,y,rev,time,vis,buildings,heatLoss:cover?.thermal??1,kelvin:groundTemperature(sun,x,y,w)}
  samples.set(r,s)
 }
 return s
}
export function auxiliaries(w,r){
 // Unloading and fitting at the intake use the fixed mechanical guides.
 // During recharge the motors are disconnected from the field harness.
 const pilot=r.remote&&w.pilot
 const tool=!!(pilot&&!pilot.stopped&&(pilot.grip||pilot.tool||pilot.armTarget!=null||pilot.wristTarget!=null)||
  movingTool(r)||r.lowered&&(r.goal||r.v)||r.dig||r.loading||r.waitDock||!r.goal&&(r.grade||r.service&&!r.recharging))
 const drive=!tool&&!!(pilot&&!pilot.stopped&&(pilot.drive||pilot.turn||pilot.waypoint)||r.goal||r.v||r.w||r.ramp)
 const {vis,kelvin,heatLoss}=tool||drive?fieldSample(w,r):{vis:1}
 const head=lampRequest(r.lights?.head??'linked',drive,vis)
 const work=lampRequest(r.lights?.work??'linked',tool,vis)
 const watts=roverLampWatts(head,work)
 return {head,work,vis,tool,aux:tool||drive?coldLoad(kelvin,vis,0)*heatLoss+watts:watts}
}
export const auxiliaryPower=(w,r)=>auxiliaries(w,r).aux
export const workLight=(w,r,supply)=>auxiliaries(w,r).work*supply
const skyAtMinute=(t,w)=>sky(t*60,undefined,w)

// Sparse half-metre grid. Octile distance to the destination avoids
// allocating the entire 620 by 1240 m field. The extra heuristic weight
// trades global optimality for a bounded detour search on long routes.
export function polarRoute(w,start,end,vehicle,footprint,guest){
 const obstacles=w.landers.map(l=>[l,footprint(l.tier)+.75])
 if(guest)obstacles.push([guest,footprint(guest.tier)+.75])
 if(w.fission)obstacles.push([w.fission,1.35])
 for(const t of w.winter?.towers||[])obstacles.push([t,1.6])
 for(const r of w.rovers)if(r!==vehicle&&!r.v&&!r.ramp&&!r.goal&&'v' in vehicle)obstacles.push([r,1.4])
 if(w.lines?.length)railObstacles(w,obstacles)
 const cache=new Map(),heap=[]
 const tx=Math.round(2*end.x),ty=Math.min(-4,Math.round(2*end.y))
 function node(i,j){
  const k=i+4096*j
  if(cache.has(k))return cache.get(k)
  const x=i/2,y=j/2
  if(Math.abs(x)>fieldLimit||y< -fieldLimit||y> -2||y> -3.5&&Math.abs(x+1)<1.2&&x!==-1||townBlocked(w,x,y,.64)||
     obstacles.some(([p,r])=>Math.abs(x-p.x)<r&&Math.hypot(x-p.x,y-p.y)<r&&
       !(p.s!=null&&[start,end].some(q=>Math.abs(x-q.x)<=.25&&Math.abs(y-q.y)<=.25&&Math.hypot(q.x-p.x,q.y-p.y)>railClearance)))){
   cache.set(k,null);return null
  }
  const a=Math.abs(tx-i),b=Math.abs(ty-j)
  const p={i,j,x,y,z:deckGround(x,y,w),cost:Infinity,h:(Math.max(a,b)+.41421356237*Math.min(a,b))*.6}
  cache.set(k,p)
  return p
 }
 function put(p,cost,prev){
  p.cost=cost;p.prev=prev
  const e={p,f:cost+p.h}
  let i=heap.length
  while(i>0){
   const j=(i-1)>>1
   if(heap[j].f<=e.f)break
   heap[i]=heap[j];i=j
  }
  heap[i]=e
 }
 function pop(){
  const p=heap[0].p,last=heap.pop()
  if(heap.length){
   let i=0
   while(i*2+1<heap.length){
    let j=2*i+1
    if(heap[j+1]?.f<heap[j].f)j++
    if(last.f<=heap[j].f)break
    heap[i]=heap[j];i=j
   }
   heap[i]=last
  }
  return p
 }
 const source=node(Math.round(start.x*2),Math.round(start.y*2)),dest=node(tx,ty)
 if(!source||!dest)return null
 put(source,0,null)
 while(heap.length&&cache.size<120000){
  const p=pop()
  if(p.closed)continue
  if(p===dest){
   const path=[]
   for(let a=p,b;a.prev;b=a,a=a.prev){
    if(!b||b.i-a.i!==a.i-a.prev.i||b.j-a.j!==a.j-a.prev.j)path.push({x:a.x,y:a.y})
   }
   return path.reverse()
  }
  p.closed=true
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const q=node(p.i+i,p.j+j)
   if(!q||q.closed||i&&(q.i===-2&&q.y>=-3.5||p.i===-2&&p.y>=-3.5))continue
   const d=i&&j?Math.SQRT1_2:.5,grade=Math.abs(q.z-p.z)/d
   if(grade>.2)continue
   const cost=p.cost+d*(1+.6*grade-roadPreference(w,q.x,q.y))
   if(cost<q.cost)put(q,cost,p)
  }
 }
 return null
}
