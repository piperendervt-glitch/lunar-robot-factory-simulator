// The control tower people can climb, and the closed way from it to the
// rooms the base already has. SI, kg, kW, local origin on the ground floor.
// All rooms join the habitats of the base, so air, water, heat, dose and
// crew follow the same rules as everywhere else.
import {ground} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {SUPPLY} from './physics.mjs'
import {townOccupied} from './town-space.mjs'
import {parkFootprint} from './park-space.mjs'
import {standing} from './yards.mjs'
import {HOME} from './shelter.mjs'
import {makeRoom,join} from './home.mjs'

// Ground floor, shaft with stair and lift, cab. Eight millimetres of iron.
// The cab is finished on the ground. Jacks then lift it, ring by ring.
export const HIGH={gate:{r:2.7,h:3},shaft:{r:1.38},cab:{r:3.75,z:27.6,h:3},eye:29.2,radar:32.4,top:35,port:4.3,rings:12}
// The floor of the way has treads and rises at most 10°. The tube is 2.1 m across
// and stands on legs of up to 1.6 m.
export const WAY={r:1.04,half:1.15,axis:1.1,slope:.18,leg:1.6,max:80,step:1}
const {abs,max,min,hypot,ceil}=Math
const dirs=[[1,0],[0,1],[-1,0],[0,-1]]
const near=(a,b)=>hypot(a.x-b.x,a.y-b.y)
export const towers=w=>(w.heavy||[]).filter(t=>t.kind==='tower')
export const ways=w=>(w.heavy||[]).filter(t=>t.kind==='passage')
export const wayOf=(w,t)=>ways(w).find(p=>p.tower===t.id)
const span=ps=>{let s=0;return ps.map((p,i)=>s+=i?hypot(p[0]-ps[i-1][0],p[1]-ps[i-1][1]):0)}
export function alongWay(ps,s){
 const at=span(ps)
 let i=1
 while(i<ps.length-1&&at[i]<s)i++
 const f=max(0,min(1,(s-at[i-1])/(at[i]-at[i-1]||1)))
 return {x:ps[i-1][0]+(ps[i][0]-ps[i-1][0])*f,y:ps[i-1][1]+(ps[i][1]-ps[i-1][1])*f,leg:i}
}
export const wayLength=ps=>span(ps).at(-1)
// Height of the floor every metre: as low as the ground and the slope
// allow, from the floor of the room to the floor of the tower.
export function wayFloor(w,ps,a,b){
 const L=wayLength(ps),n=ceil(L),low=[]
 for(let i=0;i<=n;i++){
  const p=alongWay(ps,L*i/n),h=.6
  low.push(max(ground(p.x,p.y,w),ground(p.x+h,p.y,w),ground(p.x-h,p.y,w),ground(p.x,p.y+h,w),ground(p.x,p.y-h,w)))
 }
 const need=low.map((z,i)=>i===0?a:i===n?b:z+.1)
 const z=low.map((_,i)=>max(...need.map((v,j)=>v-WAY.slope*abs(i-j)*L/n)))
 const err=z[0]>a+.02||z[n]>b+.02||z.some((v,i)=>i&&i<n&&v-low[i]>WAY.leg)?'grade':''
 return {z,err}
}
// Doors of the base a way can start from: any side of a pod, the free end
// of a tunnel, the two closed ports of a home.
function exits(w){
 const list=[]
 for(const h of w.habitats||[]){
  if(h.broken||h.inflate<1||h.method||h.shell==='glass'||h.kind==='lock')continue
  if(h.home&&h.room!=='floor1')continue
  for(const [i,[u,v]] of dirs.entries()){
   if(h.home?v:h.kind==='tunnel'&&(h.rot%2?u:v))continue
   if(h.home&&h.doors.some(d=>{const o=w.habitats.find(a=>a.id===d.to);return o&&Math.sign(o.x-h.x)===u}))continue
   const k=h.home?HOME.lower.r+.34:1
   list.push({h,u,v,x:h.x+k*u,y:h.y+k*v,z:h.z+(h.home?.18:0),side:i})
  }
 }
 return list
}
function courses(a,b){
 const c=[-b.u,-b.v],gap=(b.x-a.x)*a.u+(b.y-a.y)*a.v,off=(b.x-a.x)*a.v-(b.y-a.y)*a.u
 const A=[a.x,a.y],B=[b.x,b.y]
 if(a.u===c[0]&&a.v===c[1]){
  if(gap<.8)return []
  if(abs(off)<1e-6)return [[A,B]]
  if(abs(off)<3||gap<4)return []
  return [.5,.25,.75].map(f=>max(2,min(gap-2,gap*f))).map(g=>[A,[a.x+a.u*g,a.y+a.v*g],[b.x-a.u*(gap-g),b.y-a.v*(gap-g)],B])
 }
 if(a.u*c[0]+a.v*c[1])return []
 const back=(a.x-b.x)*b.u+(a.y-b.y)*b.v
 return gap>=2&&back>=2?[[A,[a.x+a.u*gap,a.y+a.v*gap],B]]:[]
}
// The same clearances as a room of the base, along the whole tube. Only the
// first stretch may touch its room and only the last one its tower.
export function wayBlocked(w,p,self){
 const ps=p.points,L=wayLength(ps),r=1.25,t=w.heavy.find(t=>t.id===p.tower),h=w.habitats.find(h=>h.id===p.to)
 if(!t?.ready||!h||h.broken)return 'tower'
 const heavy=w.heavy.filter(o=>o!==self&&o!==t),home=h.home
 const last={...w,heavy},first={...last,heavy:heavy.filter(o=>!home||o.id!==home),habitats:w.habitats.filter(o=>o!==h&&(!home||o.home!==home))}
 const locks=w.habitats.filter(o=>o.kind==='lock'&&!o.home).map(o=>{
  const a=w.habitats.find(b=>b.id===o.doors[0]?.to)
  return a&&{x:2*o.x-a.x,y:2*o.y-a.y}
 }).filter(Boolean)
 for(let s=r;s<=L-r+1e-9;s+=min(WAY.step,max(.05,L-r-s))){
  const q=alongWay(ps,s),{x,y}=q
  if(!surveyed(x,y))return 'range'
  if(q.leg<ps.length-1&&abs(x-t.x)<HIGH.port+r&&abs(y-t.y)<HIGH.port+r)return 'site'
  if(x>-10.3&&x<3.2&&abs(y)<4.3)return 'site'
  if(townOccupied(q.leg===1?first:last,q,r)||parkFootprint(w,x,y,r)||standing(w).some(c=>near(c,q)<r+.5)||
   [...w.landers,w.order].some(l=>l&&near(l,q)<SUPPLY[l.tier].foot+r)||w.rovers.some(c=>near(c,q)<r+.6)||
   w.port&&near(w.port,q)<3.1+r||w.fission&&near(w.fission,q)<3+r||w.winter?.towers.some(c=>near(c,q)<r+1)||
   locks.some(c=>near(c,q)<r+.8)||
   w.lines?.some(l=>l.kind==='rail'&&l.points.some(c=>abs(c.x-x)<r&&abs(c.y-y)<r))||
   heavy.some(o=>!o.ready&&o.x!=null&&near(o,q)<9))return 'site'
  if(s>=L-r-1e-9)break
 }
 return ''
}
// The shortest way that fits, straight or with one or two square turns.
export function wayPlan(w,t){
 const h=w.habitats?.find(h=>h.home===t.id&&h.room==='gate')
 if(!h)return {err:'tower'}
 if(wayOf(w,t))return {err:'linked'}
 const ends=dirs.map(([u,v])=>({u,v,x:t.x+HIGH.port*u,y:t.y+HIGH.port*v})),list=[],from=exits(w)
 if(!from.length)return {err:'base'}
 for(const a of from)for(const b of ends)for(const points of courses(a,b)){
  const L=wayLength(points)
  if(L<=WAY.max)list.push({points,L:L+2*(points.length-2),a})
 }
 if(!list.length)return {err:'far'}
 // Without a way that fits, name what is wrong with the shortest one.
 let err=''
 for(const {points,a} of list.sort((p,q)=>p.L-q.L)){
  const p={points,tower:t.id,to:a.h.id},why=wayBlocked(w,p)
  if(why){err||=why;continue}
  const f=wayFloor(w,points,a.z,h.z+.18)
  if(f.err){err||=f.err;continue}
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=(min(...xs)+max(...xs))/2,y=(min(...ys)+max(...ys))/2
  const boxes=points.slice(1).map(([c,d],i)=>{
   const [a,b]=points[i],k=WAY.half
   return [(a+c)/2-x,(b+d)/2-y,abs(a-c)/2+(a===c?k:0),abs(b-d)/2+(b===d?k:0)]
  })
  const width=max(...xs)-min(...xs)+2*WAY.half,depth=max(...ys)-min(...ys)+2*WAY.half
  return {err:'',...p,x,y,boxes,width,depth,reach:hypot(width,depth)/2,floor:f.z,metres:ceil(wayLength(points)-1e-9)}
 }
 return {err}
}
// Where rovers set the parts down: beside the longest stretch.
export function wayPost(w,t){
 const at=span(t.points)
 let i=1
 for(let j=2;j<at.length;j++)if(at[j]-at[j-1]>at[i]-at[i-1])i=j
 const p=alongWay(t.points,(at[i]+at[i-1])/2),flat=t.points[i][1]===t.points[i-1][1]
 const side=s=>flat?{x:p.x,y:p.y+s*1.9}:{x:p.x+s*1.9,y:p.y}
 return [1,-1].map(side).find(q=>!w||!townOccupied({...w,heavy:w.heavy.filter(o=>o!==t)},q,1.2))||side(1)
}
// The floor clears the highest ground under the footing.
export const towerBase=(w,t,road=(x,y)=>ground(x,y,w))=>max(...[-2,-1,0,1,2].flatMap(i=>[-2,-1,0,1,2].map(j=>road(t.x+2.1*i,t.y+2.1*j))))+.12
export function settleTower(w,t){
 const base=towerBase(w,t)
 const made=[['gate',0],['shaft',HIGH.gate.h],['cab',HIGH.cab.z]].map(([room,z])=>makeRoom(w,t,{room,kind:'pod',use:'work',x:t.x,y:t.y,z:base+z,window:false}))
 join(made[0],made[1]);join(made[1],made[2])
 t.lit=false
}
export function settleWay(w,t){
 const p=alongWay(t.points,wayLength(t.points)/2)
 const h=makeRoom(w,t,{room:'passage',kind:'tunnel',use:'work',x:p.x,y:p.y,z:t.floor[t.floor.length>>1],window:false,length:t.metres})
 for(const o of [w.habitats.find(a=>a.id===t.to),w.habitats.find(a=>a.home===t.tower&&a.room==='gate')])if(o)join(h,o)
}
// The switch of the tower also serves the way that leads to it.
export function towerCommand(w,t,p,room){
 if(p.work!=='life'||typeof p.on!=='boolean')return 'invalid'
 const ids=t.kind==='tower'?[t.id,wayOf(w,t)?.id]:[t.id]
 for(const h of w.habitats)if(h.home&&ids.includes(h.home)&&h.on!==p.on){
  const err=room(w,h.id,p.on?'start':'stop')
  if(err)return err
 }
 return ''
}
