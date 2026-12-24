// The landing point of the mass driver. A separate lander brings a folded
// net, eight masts and one small robot with its own panel and battery. The
// robot sets the net up, then winches every parcel out of it to the store.
import {record} from './incidents.mjs'
import {terrainLight} from './physics.mjs'
import {ground} from './terrain.mjs'

const speed=.18,winch=.05
export const RADIUS=40,MASTS=8,STORE=46
export const ROBOT={kw:.15,idle:.01,panel:.35,pack:3}
// Walk the ring, anchor and raise each mast, then pull the net across.
export const deploySeconds=MASTS*(2*Math.PI*RADIUS/MASTS/speed+600)+2*RADIUS/winch
export const fetchSeconds=m=>2*m/speed+240+m/winch
export const receivers=d=>d?[...d.depots||[],...d.net?[d.net]:[]]:[]
// The store stands beside the net, away from the incoming cargo.
export function storePoint(n,az){
 const a=az*Math.PI/180
 return {x:n.x+STORE*Math.cos(a),y:n.y-STORE*Math.sin(a)}
}
// The robot anchors one mast after another, then pulls the net over them.
export function deployPose(done){
 const hem=2*RADIUS/winch,each=(deploySeconds-hem)/MASTS,k=Math.min(MASTS,done/each)
 return {masts:k,net:Math.max(0,(done-MASTS*each)/hem)}
}
// Walk out, unlace the net and hook up, winch the parcel in, lace the net
// again and walk home. Both fractions run from the store to the parcel.
export function fetchPose(m,done){
 const walk=m/speed,pull=m/winch,a=done-walk-120,b=a-pull-120
 return {robot:done<walk?done/walk:b>0?Math.max(0,1-b/walk):1,cargo:1-Math.max(0,Math.min(1,a/pull))}
}
const held=n=>(n.waiting||[]).reduce((kg,p)=>kg+p.kg,0)
// Every set stops 300 kg. A parcel still lying in the net uses its share.
export const room=n=>n?Math.max(0,300*(n.units??1)-held(n)):0
// Every set at the site once its robot has finished the work in hand.
export const cleared=n=>n?300*((n.units??1)+(n.pending||0)):0
export function landReceiver(w,d,order,event){
 const site=receivers(d).find(n=>Math.hypot(n.x-order.x,n.y-order.y)<1)
 if(site){
  site.pending=(site.pending||0)+(order.units??1)
  site.kg+=order.kg
  site.robot??={kwh:ROBOT.pack}
 }else{
  if(d.net)(d.depots??=[]).push(d.net)
  d.net={...order,units:0,pending:order.units??1,cargo:{},waiting:[],robot:{kwh:ROBOT.pack}}
 }
 event(w,'netLanded')
}
export function catchParcel(n,f,az){
 const a=f.flight,s=storePoint(n,az)
 n.robot??={kwh:ROBOT.pack}
 ;(n.waiting??=[]).push({key:f.key,net:f.net,kg:f.kg,x:a.x,y:a.y,metres:Math.hypot(a.x-s.x,a.y-s.y)})
}
export function task(n){
 if(n.pending)return {kind:'deploy',seconds:deploySeconds}
 const p=n.waiting?.[0]
 return p?{kind:'fetch',seconds:fetchSeconds(p.metres),parcel:p}:null
}
// Hills around the site decide when its panel sees the Sun, not the base.
export function siteSun(w,n){
 if(!w.sun)return 1
 const s=storePoint(n,w.driver.az)
 return terrainLight(w.sun,s.x,s.y,ground(s.x,s.y,w)+1,w)
}
export function receiverInterval(w,until){
 return receivers(w.driver).map(n=>{
  const r=n.robot,t=task(n)
  if(!r)return null
  const sun=ROBOT.panel*siteSun(w,n),need=t?ROBOT.kw:ROBOT.idle
  const rate=!t?0:r.kwh>1e-9||sun>=need?1:sun/need
  const flow=t&&rate<1?0:sun-need
  if(flow<0&&r.kwh>1e-9)until(r.kwh/-flow*3600)
  if(rate)until((t.seconds-(r.done||0))/rate)
  return {kwh:r.kwh,done:r.done||0,rate,flow,seconds:t?.seconds}
 })
}
export function receiverStep(w,state,dt,end,event){
 receivers(w.driver).forEach((n,i)=>{
  const s=state[i],r=n.robot
  if(!s||!r)return
  r.kwh=Math.max(0,Math.min(ROBOT.pack,s.kwh+s.flow*dt/3600))
  if(!s.rate)return
  r.done=Math.min(s.seconds,s.done+s.rate*dt)
  if(!end||r.done<s.seconds-1e-6)return
  delete r.done
  if(n.pending){
   n.units=(n.units??1)+1;n.pending--
   if(!n.pending){delete n.pending;event(w,'netReady')}
  }else{
   const p=n.waiting.shift()
   n.cargo[p.key]=(n.cargo[p.key]||0)+p.net
   // Shells in the store, for the view. The sums above are the stock.
   n.pile=[...n.pile||[],p.kg].slice(-18)
  }
 })
}
export function lostReceiver(w,kg){
 record(w,'landingLost','driver','net',kg)
}
