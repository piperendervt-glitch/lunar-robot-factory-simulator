// Commission the first enclosed bay with the actual site rover. The task
// advances only on received positions and end stops, never on dispatch.
import {onDeck,quarter,shelter} from './building-space.mjs'
import {leadReady,need} from './easy-kit.mjs'
import {dock,docked} from './realism.mjs'
import {vehicle} from './rover.mjs'
import {plan} from './sim.mjs'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const access=()=>need('Clear a hangar door and the return route to the hopper.',
 '格納庫の入口とホッパーまでの往復経路を確認してください。')
const open=(w,p)=>p.kind==='door'&&!p.level&&!p.broken&&shelter(w,p)?.hangar
function reachable(w,i,p){
 const r=w.rovers[i]
 if(!plan(w,r,p))return false
 // Move only the route probe. Otherwise the parked rover at the hopper
 // would block its own return path.
 const probe={...r,x:p.x,y:p.y}
 return !!plan({...w,rovers:w.rovers.map(o=>o===r?probe:o)},probe,dock)
}
const inside=(w,r,p)=>onDeck(r.x,r.y,w)&&distance(r,p)<1&&shelter(w,r)?.hangar

export function checkBay(w,a,ctx,i){
 const c=a.bayCheck??={}
 if(c.done)return
 a.reason='bayCheck'
 const r=w.rovers[i],busy=leadReady(w,a,ctx,i)
 if(busy){
  // A path may have closed since dispatch. After normal recovery
  // attempts, release this failed approach before trying another door.
  if(busy.need&&r?.stalled&&c.i===i&&c.stage==='enter'&&r.stalled.id===-2&&
     w.buildings.some(p=>p.id===c.door&&distance(p,r.stalled)===0)){
   c.rejected??=[]
   c.rejected.push(c.door)
   delete c.door
   return {do:['stop',[i],i]}
  }
  return busy
 }
 const tool=action=>({do:['tool',[i,action],i]})
 const move=(x,y)=>({do:['target',[i,'point',null,{x,y}],i]})
 let door=c.i===i&&w.buildings.find(p=>p.id===c.door&&open(w,p))
 if(door&&c.stage!=='return'&&!inside(w,r,door)&&!reachable(w,i,door))door=null
 if(!door){
  door=w.buildings.find(p=>open(w,p)&&!c.rejected?.includes(p.id)&&reachable(w,i,p))
  if(!door){delete c.rejected;return access()}
  Object.assign(c,{i,door:door.id,stage:'enter'})
 }
 if(c.stage==='return'){
  if(docked(r)){c.done=true;c.stage='done';c.returned=w.t;return}
  if(!plan(w,r,dock))return access()
  return {do:['target',[i,'dock'],i]}
 }
 if(!inside(w,r,door)||c.stage==='enter'&&w.fieldControl&&distance(r,door)>.1){
  if(r.lowered)return tool('up')
  c.stage='enter'
  return move(door.x,door.y)
 }
 if(c.stage==='enter'){
  if(r.lowered)return tool('up')
  c.entered=w.t
  c.stage=vehicle(r).width?'lower':'roll'
 }
 if(c.stage==='lower'){
  if(!r.lowered||r.lift!==1)return tool('down')
  c.lowered=w.t
  c.stage='raise'
 }
 if(c.stage==='raise'&&(r.lowered||r.lift))return tool('up')
 if(c.stage==='roll'){
  // A hauler has no scoop. Roll toward the opening, then brake on
  // the two-metre floor without crossing the threshold.
  const [dx,dy]=quarter(0,-.4,door.rot)
  const p={x:door.x+dx,y:door.y+dy}
  if(distance(r,p)>.1)return move(p.x,p.y)
 }
 c.checked=w.t
 c.stage='return'
 return {wait:true}
}
