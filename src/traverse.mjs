import {parkShade,parkObstacles} from './park-space.mjs'
import {SOIL,sky,terrainLight,groundTemperature} from './physics.mjs'
import {movingTool} from './machine-duty.mjs'
import {vehicle,heatLeak,sleepHeat,SETPOINT} from './rover.mjs'
import {ground,roadFactor,SCALE} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {townBlocked,townClearance} from './town-space.mjs'
import {deckGround,shelter} from './building-space.mjs'
import {position,railClearance} from './line-physics.mjs'
import {LAMP_WATTS,lampRequest,roverLampWatts} from './lighting.mjs'

// Vehicle centre clearance around the landing frame and the garage
// with a narrow opening on its south side.
export function landerWall(x,y){
 return x> -8.8&&x<.75&&y> -2.04&&y<2.04||
  y> -3.45&&y<=-2.04&&Math.abs(x+1)<1.2&&Math.abs(x+1)>.12
}
export const inLane=(x,y)=>y>=-3.5&&y<=-2&&Math.abs(x+1)<=.12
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
export function fieldSample(w,r){
 if(w.terrain?.estimated)return {vis:1,heatLoss:r.cover??1,kelvin:r.surface??SETPOINT}
 const x=Math.round(r.x*2)/2,y=Math.round(r.y*2)/2,time=Math.floor(w.t/60),rev=w.terrain.rev
 let s=samples.get(r)
 const buildings=w.buildings?.length||w.park?.units.length?w.rev:0
 if(!s||s.x!==x||s.y!==y||s.time!==time||s.rev!==rev||s.buildings!==buildings){
  const sun=skyAtMinute(time,w)
  const cover=shelter(w,x,y)
  const eye=ground(x,y,w)+.5
  const vis=cover||parkShade(w,x,y,eye,sun)?0:terrainLight(sun,x,y,eye,w)
  s={x,y,rev,time,vis,buildings,heatLoss:cover?.thermal??1,kelvin:groundTemperature(sun,x,y,w)}
  samples.set(r,s)
 }
 return s
}
export function auxiliaries(w,r,standby=false){
 // Unloading and fitting at the intake use the fixed mechanical guides.
 // During recharge the motors are disconnected from the field harness.
 const pilot=r.remote&&w.pilot
 const lamps=r.spec?.lamps!==false
 const sleeping=standby||r.retreat==='wait'||r.serviced||r.coldBoard
 const tool=!sleeping&&!!(pilot&&!pilot.stopped&&(pilot.grip||pilot.tool||pilot.armTarget!=null||pilot.wristTarget!=null)||
  movingTool(r)||r.lowered&&(r.goal||r.v)||r.dig||r.loading||r.waitDock||!r.goal&&(r.grade||r.service&&!r.recharging))
 const drive=!sleeping&&!tool&&!!(pilot&&!pilot.stopped&&(pilot.drive||pilot.turn||pilot.waypoint)||r.goal||r.v||r.w||r.ramp)
 const {vis,kelvin,heatLoss}=fieldSample(w,r)
 const head=lamps?lampRequest(r.lights?.head??'linked',drive,vis):0
 const work=lamps?lampRequest(r.lights?.work??'linked',tool,vis):0
 const watts=roverLampWatts(head,work)
 const m=vehicle(r),inside=r.inside??SETPOINT
 const loss=heatLeak(m,kelvin,inside,heatLoss)
 const heat=tool||drive?(m.heater?coldLoad(kelvin,vis,0)*heatLoss:0):sleepHeat(m,kelvin,inside,heatLoss)
 return {head,work,vis:tool||drive?vis:1,tool,aux:heat+watts,heat,loss,kelvin,heatLoss}
}
export const auxiliaryPower=(w,r)=>auxiliaries(w,r).aux
export const workLight=(w,r,supply)=>auxiliaries(w,r).work*supply
const skyAtMinute=(t,w)=>sky(t*60,undefined,w)

// The same contact radii as the wheel solver. Capture the current
// positions for one search only, including vehicles that are moving.
export const travelClearance={tower:1.3,fission:1.23,guest:2.13,walker:1.02,lander:.53}
export const roverSeparation=(a,b)=>2*.418+(vehicle(a).D+vehicle(b).D)/2
export function routeObstacles(w,r,footprint,guest){
 const list=[]
 const add=(p,kind,index,radius=travelClearance[kind])=>list.push({p,radius,kind,index})
 w.landers.forEach((l,i)=>add(l,'lander',i,footprint(l.tier)+travelClearance.lander))
 if(guest)add(guest,'guest')
 if(w.fission)add(w.fission,'fission')
 if(w.park?.units.length)for(const p of parkObstacles(w))add(p,'park',null,p.radius+.55)
 w.winter?.towers.forEach((p,i)=>add(p,'tower',i))
 if(w.crew?.eva?.phase==='outside')add(w.crew.eva,'walker')
 // A survey from an unassigned dock has no rover yet. Check traffic
 // when dispatching the real one.
 if(r)w.rovers.forEach((p,i)=>{if(p!==r)add(p,'rover',i,roverSeparation(r,p))})
 w.lines?.forEach((l,i)=>{
  if(l.kind==='rail'&&l.ready)for(const c of l.carts)add(position(l,c.s),'rail',i,railClearance)
 })
 return list
}
// The same 1 m square and rounded corners as the pilot's chassis sweep.
function debrisGap(p,x,y){
 const a=Math.abs(p.x-x)-.5,b=Math.abs(p.y-y)-.5
 return a>0&&b>0?Math.hypot(a,b):Math.max(a,b)
}
export function debrisBlocked(w,r,x,y){
 const radius=roverSeparation(r,r)/2
 return w.debris.some(p=>p.landed&&debrisGap(p,x,y)<radius&&debrisGap(p,x,y)<debrisGap(p,r.x,r.y))
}

// Slab intersection against the hull and the two sides of the bay.
// The last row of the grid represents the southern face, not its interior.
export const routeY=(x,y)=>y===-2&&x> -8.8&&x<.75?-2.04:y
function crossesHull(x,y,u,v){
 if(Math.max(y,v)<=-3.45||Math.min(y,v)>=2.04||Math.min(x,u)>=.75||Math.max(x,u)<=-8.8)return false
 function crosses(l,r,b,t){
  const dx=u-x,dy=v-y
  if(!dx&&(x<=l||x>=r)||!dy&&(y<=b||y>=t))return false
  const enter=Math.max(0,dx?((dx>0?l:r)-x)/dx:0,dy?((dy>0?b:t)-y)/dy:0)
  const exit=Math.min(1,dx?((dx>0?r:l)-x)/dx:1,dy?((dy>0?t:b)-y)/dy:1)
  return enter<exit
 }
 return crosses(-8.8,.75,-2.04,2.04)||crosses(-2.2,-1.12,-3.45,-2)||crosses(-.88,.2,-3.45,-2)
}

// Each midpoint test covers the complete interval by adding its half
// length to the swept radius. Subdivide only near a wall. This shares
// the live door, bridge, work site, return pod and rail/debris shapes.
const townMargin=.64-townClearance
export function routeCheck(w,start,end,r,footprint,guest){
 const obstacles=routeObstacles(w,r,footprint,guest)
 // A row of foundations has many separate contact circles. Index their
 // expanded bounds once per route. Long edges use the complete list.
 const grid=obstacles.length>=64?new Map():null
 const bin=x=>Math.floor(x/16)
 if(grid)for(const item of obstacles){
  const {p,radius,kind}=item,extent=radius+(kind==='tower'?.3:.25)
  for(let i=bin(p.x-extent);i<=bin(p.x+extent);i++)
   for(let j=bin(p.y-extent);j<=bin(p.y+extent);j++){
    const id=i*65536+j
    if(!grid.has(id))grid.set(id,[])
    grid.get(id).push(item)
   }
 }
 const empty=[]
 const pits=w.realism?.drive&&w.park?.units.flatMap(t=>t.pits||[])
 // Two grid nodes on the rim may be at equal height even though the
 // intervening wall stops the wheels. Use the rover's actual 0.6 m grade
 // baseline on the edited terrain, once per terrain cell along that edge.
 // A pit only bounds the extra sampling. Grading it reopens the route.
 function rim(x,y,u,v,dx,dy,d2){
  for(const pit of pits){
   const pad=pit.radius+.3+1/SCALE
   if(pit.x<Math.min(x,u)-pad||pit.x>Math.max(x,u)+pad||
      pit.y<Math.min(y,v)-pad||pit.y>Math.max(y,v)+pad)continue
   const length=Math.sqrt(d2),hx=.3*dx/length,hy=.3*dy/length
   const n=Math.ceil(length*SCALE)
   for(let i=0;i<=n;i++){
    const a=x+dx*i/n,b=y+dy*i/n
    if(Math.abs(deckGround(a+hx,b+hy,w)-deckGround(a-hx,b-hy,w))>.2*.6)return false
   }
   break
  }
  return true
 }
 const debris=w.debris?.filter(p=>p.landed)||[],body=roverSeparation(r,r)/2
 const built=w.buildings?.length||w.habitats?.length||w.port?.bridge?.open||w.driver||
  w.yards?.length||w.lineWork||w.ryuguLog?.landings?.length||debris.length||w.heavy?.length
 function occupied(x,y,margin){
  return townBlocked(w,x,y,townClearance+margin)||debris.some(p=>debrisGap(p,x,y)<body+margin)
 }
 const escaping=built&&occupied(start.x,start.y,townMargin*2)
 function town(x,y,u,v,half){
  const a=(x+u)/2,b=(y+v)/2
  // After a collision the actual start can be inside the extra margin.
  // Rebuild that margin over the first half metre. Even at the first
  // point the entire physical contact radius must remain clear.
  const margin=escaping?townMargin*Math.min(1,Math.max(0,Math.hypot(a-start.x,b-start.y)-half)/.5):townMargin
  if(!occupied(a,b,margin+half))return true
  if(half<=(margin<townMargin?1e-6:townMargin/2)||occupied(a,b,margin))return false
  return town(x,y,a,b,half/2)&&town(a,b,u,v,half/2)
 }
 return function clear(x,y,u,v){
  if(crossesHull(x,y,u,v))return false
  const dx=u-x,dy=v-y,d2=dx*dx+dy*dy
  const nearby=grid&&bin(x)===bin(u)&&bin(y)===bin(v)?grid.get(bin(x)*65536+bin(y))||empty:obstacles
  for(const {p,radius,kind} of nearby){
   const limit=radius+(kind==='tower'?.3:.25)
   if(p.x<Math.min(x,u)-limit||p.x>Math.max(x,u)+limit||
      p.y<Math.min(y,v)-limit||p.y>Math.max(y,v)+limit)continue
   const a=p.x-x,b=p.y-y,k=a*dx+b*dy
   // At a contact the only legal escape is a non-inward segment.
   if(k<=0&&d2&&x===start.x&&y===start.y)continue
   // Rail transfer points can be closer to the cart than a grid
   // margin. Approach only if the nearest point is the safe endpoint.
   if(kind==='rail'&&k>=d2&&u===end.x&&v===end.y&&Math.hypot(u-p.x,v-p.y)>radius)continue
   const t=d2?Math.max(0,Math.min(1,k/d2)):0
   if(Math.hypot(a-dx*t,b-dy*t)<=limit)return false
  }
  if(d2&&pits?.length&&!rim(x,y,u,v,dx,dy,d2))return false
  return !built||town(x,y,u,v,Math.sqrt(d2)/2)
 }
}

// Sparse half-metre grid. For regional journeys outside the local work
// zone use longer edges, sampling the same grade and obstacles all the
// way along each edge. Keep short edges at the ends and near the lander.
export function polarRoute(w,start,end,vehicle,footprint,guest){
 if(!surveyed(end.x,end.y)||landerWall(end.x,end.y))return null
 const clear=routeCheck(w,start,end,vehicle,footprint,guest)
 const cache=new Map(),heap=[]
 const tx=Math.round(2*end.x),ty=Math.round(2*end.y)
 const sx=Math.round(2*start.x),sy=Math.round(2*start.y)
 if(sx===tx&&sy===ty)return clear(start.x,start.y,end.x,end.y)?[]:null
 const regional=Math.hypot(start.x-end.x,start.y-end.y)>900
 const pristine=!w.buildings?.length&&!w.terrain.rev&&!w.terrain.estimated
 function node(i,j){
  const k=i+131072*j
  if(cache.has(k))return cache.get(k)
  let x=i/2,y=routeY(x,j/2)
  const origin=i===sx&&j===sy
  if(origin){x=start.x;y=start.y}
  if(i===tx&&j===ty&&!clear(x,y,end.x,end.y)){x=end.x;y=end.y}
  if(!surveyed(x,y)||!origin&&!clear(x,y,x,y)){
   cache.set(k,null);return null
  }
  const a=Math.abs(tx-i),b=Math.abs(ty-j)
  const p={i,j,x,y,z:deckGround(i/2,j/2,w),cost:Infinity,h:(Math.max(a,b)+.41421356237*Math.min(a,b))*.6}
  cache.set(k,p)
  return p
 }
 function traversable(p,q,d){
  const n=Math.max(Math.abs(p.i-q.i),Math.abs(p.j-q.j))
  let z=p.z
  for(let k=1;k<n;k++){
   const x=p.x+(q.x-p.x)*k/n,y=p.y+(q.y-p.y)*k/n
   const h=pristine?ground(x,y):deckGround(x,y,w)
   if(Math.abs(h-z)>.2*d/n)return false
   z=h
  }
  return Math.abs(z-q.z)<=.2*d/n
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
 const source=node(sx,sy),dest=node(tx,ty)
 if(!source||!dest)return null
 put(source,0,null)
 while(heap.length&&cache.size<(regional?42000:120000)){
  const p=pop()
  if(p.closed)continue
  if(p===dest){
   const path=[]
   for(let a=p,b;a.prev;b=a,a=a.prev){
    const last=path.at(-1)
    if(!b||(b.i-a.i)*(a.j-a.prev.j)!==(b.j-a.j)*(a.i-a.prev.i)||
       // An off-grid endpoint may turn a collinear shortcut into a chord.
       (last.x-a.x)*(a.y-a.prev.y)!==(last.y-a.y)*(a.x-a.prev.x)&&
       !clear(a.prev.x,a.prev.y,last.x,last.y))
     path.push({x:a.x,y:a.y})
   }
   return path.reverse()
  }
  p.closed=true
  const dist=Math.min(Math.max(Math.abs(tx-p.i),Math.abs(ty-p.j)),Math.max(Math.abs(p.i),Math.abs(p.j)))
  const jump=!regional||dist<=48?1:dist<320?16:64
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const q=node((Math.round(p.i/jump)+i)*jump,(Math.round(p.j/jump)+j)*jump)
   if(!q||q.closed||p.i!==q.i&&(inLane(q.x,q.y)||inLane(p.x,p.y)))continue
   const d=jump>1?Math.hypot(p.x-q.x,p.y-q.y):i&&j?Math.SQRT1_2:.5,grade=Math.abs(q.z-p.z)/d
   if(grade>.2)continue
   const cost=p.cost+d*(1+.6*grade-roadPreference(w,q.x,q.y))
   if(cost<q.cost&&clear(p.x,p.y,q.x,q.y)&&(jump===1||traversable(p,q,d)))put(q,cost,p)
  }
 }
 return null
}
