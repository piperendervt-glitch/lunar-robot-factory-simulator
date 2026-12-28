// The pressurised rover carries a crew between a landing pad and a home of
// the base. It drives on its own battery and holds its cabin air on the way.
import {clamp} from './physics.mjs'
import {CRUISER as spec} from './heavy-spec.mjs'
import {distance,heavyCollision,rolling,halt} from './heavy.mjs'
import {delta} from './heavy-drive.mjs'
import {DISCHARGE_EFF} from './rover.mjs'
import {HOME} from './shelter.mjs'
import {footprint} from './supply.mjs'

// Three kilowatts keep the cabin alive. Five minutes to board, two to mate.
export const CABIN={kw:3,board:300,mate:120,wait:600}
export const besideShip=s=>({x:s.x,y:s.y+footprint(s.tier)+4.3})
export const besideHome=h=>({x:h.x,y:h.y+HOME.lock-HOME.porch-4.3})
const length=path=>path.slice(1).reduce((n,p,i)=>n+distance(path[i],p),0)
// A wide machine with crew aboard keeps to plain straight legs: directly,
// or round one or two corners.
function open(w,t,a,b){
 const n=Math.max(1,Math.ceil(distance(a,b))),h=Math.atan2(b.y-a.y,b.x-a.x)
 for(let i=0;i<=n;i++){
  const hit=heavyCollision(w,t,a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,h)
  if(hit&&!hit.rover)return false
 }
 return true
}
export function cruiserRoute(w,t,a,b){
 if(open(w,t,a,b))return [a,b]
 const d=distance(a,b)||1,c=(b.x-a.x)/d,s=(b.y-a.y)/d
 let best=null
 const offer=path=>{if(!best||length(path)<length(best))best=path}
 for(const side of [10,-10,20,-20,35,-35,60,-60]){
  for(const f of [0,.25,.5,.75,1]){
   const p={x:a.x+c*d*f-s*side,y:a.y+s*d*f+c*side}
   if(open(w,t,a,p)&&open(w,t,p,b))offer([a,p,b])
  }
  if(best)return best
  const p={x:a.x-s*side,y:a.y+c*side},q={x:b.x-s*side,y:b.y+c*side}
  if(open(w,t,a,p)&&open(w,t,p,q)&&open(w,t,q,b))return [a,p,q,b]
 }
 return null
}
export const kwhPerMetre=()=>rolling(spec.mass,0,.3,spec).resistance/.8/3.6e6
export function cruiserLeg(w,ship,h,returning){
 if(!h.home)return null
 const a=returning?besideHome(h):besideShip(ship),b=returning?besideShip(ship):besideHome(h)
 for(const t of w.heavy||[]){
  if(t.kind!=='cruiser'||!t.ready||t.fault||t.v||!['ready','charge','blocked'].includes(t.phase))continue
  const fetch=distance(t,a)<.5?[a,a]:cruiserRoute(w,t,t,a),ride=fetch&&cruiserRoute(w,t,a,b)
  if(!ride)continue
  const near=length(fetch),far=length(ride),seconds=Math.round((near+far)/spec.speed+CABIN.board+CABIN.mate)
  const kwh=((near+far)*kwhPerMetre()+CABIN.kw*seconds/3600)/DISCHARGE_EFF
  if(kwh>t.kwh-.1*spec.pack)continue
  halt(t);t.phase='crew'
  return {path:[...fetch.map(({x,y})=>({x,y})),...ride.slice(1)],cruiser:t.id,near,far,length:near+far,left:seconds,duration:seconds,x:t.x,y:t.y}
 }
 return null
}
// Metres along the way, with the halt for boarding in between.
function progress(j,left){
 const s=j.duration-left,a=j.near/spec.speed
 return s<a?s*spec.speed:Math.min(j.near+j.far,j.near+Math.max(0,s-a-CABIN.board)*spec.speed)
}
export const boarded=j=>j.duration-j.left>j.near/spec.speed+CABIN.board/2
export function moveCruiser(w,j,left){
 const t=w.heavy.find(t=>t.id===j.cruiser)
 if(!t?.ready||t.fault||t.phase!=='crew')return 'gone'
 const was=progress(j,j.left),now=progress(j,left),dt=j.left-left
 let metres=now,x=j.path.at(-1).x,y=j.path.at(-1).y,a=t.a
 for(let i=1;i<j.path.length;i++){
  const p=j.path[i-1],q=j.path[i],d=distance(p,q)
  if(d<1e-6)continue
  a=Math.atan2(q.y-p.y,q.x-p.x)
  if(metres<=d){x=p.x+(q.x-p.x)*metres/d;y=p.y+(q.y-p.y)*metres/d;break}
  metres-=d
 }
 const da=clamp(delta(a-t.a),-.6*dt,.6*dt)
 const hit=now>was&&heavyCollision(w,t,x,y,a)
 // Rovers pass first. A wall that was built since stops the ride.
 if(hit)return hit.rover?'wait':'blocked'
 const kwh=((now-was)*kwhPerMetre()+CABIN.kw*dt/3600)/DISCHARGE_EFF
 if(kwh>t.kwh)return 'blocked'
 t.x=x;t.y=y;t.a+=da;t.kwh-=kwh;t.used+=kwh;t.metres+=now-was
 t.v=dt?(now-was)/dt:0;t.wheelAngle+=(now-was)*2/spec.D;t.kw=dt?kwh*DISCHARGE_EFF*3600/dt:0
 return ''
}
export function freeCruiser(w,id){
 const t=w.heavy?.find(t=>t.id===id)
 if(t?.phase==='crew'){halt(t);t.v=0}
}
