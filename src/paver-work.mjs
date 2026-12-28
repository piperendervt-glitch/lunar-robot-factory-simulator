// The paving machine: a grader blade in front, seven microwave sources in
// a shoe behind the wheels, and a cable that pays out from a reel.
import {clamp} from './physics.mjs'
import {inField} from './terrain.mjs'
import {PAVER as spec} from './heavy-spec.mjs'
import {distance,travel,halt,failHeavy,heavyMass,machine} from './heavy.mjs'
import {steer,obstructed} from './heavy-drive.mjs'
import {FIRED,slabPlan,slabBill,lane,firing,place,show,slabHeat} from './slabs.mjs'

// 2 kV pair in 35 mm² aluminium: one kilometre of conductor at 500 m.
export const LEAD={volts:2000,ohm:2*2.82e-8/35e-6,max:spec.reel,kg:.189}
export const GRADE={speed:.12,J:220}
export const leadLoss=(kw,m)=>(kw*1000/LEAD.volts)**2*LEAD.ohm*m/1000
const slabOf=(w,t)=>w.terrain.slabs?.find(e=>e.id===t.pave?.slab)
export const leadLength=t=>t.lead?distance(t.lead,t.lead.via)+distance(t.lead.via,t):0
// Nearest connection that can reach every corner of the job.
export function leadFrom(w,p){
 const r=Math.max(p.width,p.length||p.width)/2+12,points=[{x:0,y:4,id:'base'}]
 for(const u of w.park?.units||[])if(u.ready&&!u.fallen)points.push({x:u.x,y:u.y+5,id:u.id})
 return points.map(q=>({...q,d:distance(q,p)})).filter(q=>q.d+2*r<=LEAD.max).sort((a,b)=>a.d-b.d)[0]
}
export function initializePaver(t){
 return Object.assign(t,{lead:null,blade:.4,shoe:.4,feedKW:0,laid:0})
}
export function paveEstimate(w,t,p){
 if(!p||![p.x,p.y].every(Number.isFinite))return {err:'invalid'}
 const from=leadFrom(w,p)
 const e=slabPlan({...p,entry:from},w)
 if(!e)return {err:'invalid'}
 const bill=slabBill(e),r=Math.max(e.width,e.length)/2,q={slab:e,bill,from,err:''}
 q.metres=from?from.d+2*r+24:0
 q.loss=leadLoss(spec.kw,q.metres)
 q.grading=bill.metres/GRADE.speed+e.lanes*400
 q.seconds=bill.kwh/spec.kw*3600+e.lanes*500+q.grading
 q.total=bill.kwh*(1+q.loss/spec.kw)
 if(!inField(Math.abs(p.x)+r+12,Math.abs(p.y)+r+12))return {...q,err:'range'}
 if(!from)return {...q,err:'cable'}
 if(e.relief>1.2||Math.hypot(e.gu,e.gv)>.18)return {...q,err:'relief'}
 // Clear ground over the slab and one machine width around it.
 for(let u=-e.length/2-4;u<=e.length/2+4;u+=3)for(let v=-e.width/2-4;v<=e.width/2+4;v+=3){
  if(e.shape==='circle'&&Math.hypot(u,v)>r+5)continue
  const a=place(e,u,v),why=obstructed(w,a.x,a.y,1.5,{ignore:t})
  if(why)return {...q,err:why}
 }
 return q
}
export function paverCommand(w,t,p){
 if(p.work==='pave'){
  if(t.pave)return 'busy'
  const q=paveEstimate(w,t,p)
  if(q.err)return q.err
  halt(t)
  const e=q.slab
  e.id=w.uid++;e.start=w.t
  ;(w.terrain.slabs??=[]).push(e)
  t.lead={x:q.from.x,y:q.from.y,id:q.from.id,via:{x:q.from.x,y:q.from.y},wear:0}
  t.pave={slab:e.id,stage:'reach'}
  t.phase='pave'
 }else if(p.work==='rewind'){
  if(t.pave||!t.lead)return 'missing'
  halt(t);t.phase='rewind'
 }else if(p.work==='abandon'){
  if(!t.pave)return 'missing'
  halt(t)
  const e=slabOf(w,t)
  if(e)show(w,e,true)
  delete t.pave
 }else return 'invalid'
 w.span=null
 return ''
}
const connected=(w,t)=>t.lead&&(t.lead.id==='base'||w.park?.units.some(u=>u.id===t.lead.id&&u.ready&&!u.fallen))
// What the machine asks of the bus. The lead warms with the square of
// the current, so its loss is part of the request.
export function paverLoads(w,load){
 for(const t of w.heavy)if(t.kind==='paver'&&t.ready&&!t.fault&&t.lead&&t.phase==='pave'&&connected(w,t)){
  const kw=t.pave.stage==='fire'?spec.kw:12
  load('paver'+t.id,'paver',kw+leadLoss(kw,leadLength(t)))
 }
}
export function paverFeed(w,s,t){
 const l=t.kind==='paver'&&s.rates.loads.find(l=>l.id==='paver'+t.id)
 if(!l)return 0
 const input=l.kw*l.fraction,k=leadLoss(1,leadLength(t))
 return 2*input/(1+Math.sqrt(1+4*k*input))
}
export const paverStep=t=>t.phase==='pave'&&t.pave.stage==='fire'?20:.5
// The next place to stand. Fired strips are never driven on: the machine
// comes back over ground that is still waiting, or around the last strip.
function start(e,i,offset){
 const {v,half}=lane(e,i)
 return {...place(e,-half+offset,v),a:e.a}
}
function wayBack(e,i,offset){
 const next=lane(e,i),turn=Math.max(...[i-1,i].map(k=>lane(e,k).half))+9
 const side=i+1<e.lanes?lane(e,i+1).v:next.v-e.side*next.pitch
 return [place(e,turn,lane(e,i-1).v),place(e,turn,side),place(e,-turn,side),place(e,-turn,next.v),start(e,i,offset)]
}
const lift=(t,key,h,dt)=>{
 const d=clamp(h-t[key],-dt/20,dt/20)
 t[key]+=d
 return t[key]===h
}
function follow(w,t,j,dt,next){
 const p=j.path[0]
 return steer(w,t,p,dt,()=>{j.path.shift();if(!j.path.length){delete j.path;next()}})
}
function finishLane(w,t,j,e){
 e.s=2*lane(e,e.lane).half
 show(w,e,true)
 e.lane++;e.s=e.shown=0
 j.stage='lift'
}
function paving(w,t,dt,power){
 const j=t.pave,e=slabOf(w,t)
 if(!e){delete t.pave;halt(t);return 0}
 const fire=e.stage==='sinter',offset=fire?-spec.shoe:-spec.blade-.1
 if(!connected(w,t)){halt(t,'cable');return 0}
 if(leadLength(t)>LEAD.max){halt(t,'cable');return travel(w,t,0,0,dt)}
 if(j.stage==='reach'){
  j.path??=[place(e,-lane(e,e.lane).half-14,lane(e,e.lane).v),start(e,e.lane,offset)]
  // The lead turns the corner beside the area, on the unfired side.
  const r=Math.max(e.width,e.length)/2+8
  t.lead.via=place(e,0,-e.side*r)
  return follow(w,t,j,dt,()=>{j.stage='lower'})
 }
 if(j.stage==='lift'){
  if(!(lift(t,'blade',.4,dt)&lift(t,'shoe',.4,dt)))return .5+travel(w,t,0,0,dt)
  if(e.lane<e.lanes)j.path=wayBack(e,e.lane,offset)
  else if(!fire){
   // Everything is level. Go round once more and start to fire.
   e.stage='sinter';e.lane=0;e.s=e.shown=0;e.pass=1
   show(w,e,true)
   const out=place(e,lane(e,e.lanes-1).half+14,lane(e,e.lanes-1).v)
   const far=e.length/2+14,v=-e.side*(e.width/2+4)
   j.path=[out,place(e,far,v),place(e,-far,v),place(e,-far,lane(e,0).v),start(e,0,-spec.shoe)]
  }else{
   e.stage='done';e.end=w.t;show(w,e,true)
   t.last={slab:e.id,start:e.start,end:w.t};delete t.pave
   w.rev++
   halt(t);t.phase='rewind'
   return 0
  }
  j.stage='back'
  return 0
 }
 if(j.stage==='back')return follow(w,t,j,dt,()=>{j.stage='lower'})
 if(j.stage==='lower'){
  if(lift(t,fire?'shoe':'blade',0,dt)&&Math.abs(t.v)<.001)j.stage=fire?'fire':'grade'
  return .5+travel(w,t,0,0,dt)
 }
 const {half}=lane(e,e.lane),u=-half+e.s,left=2*half-e.s
 if(!fire){
  // Level ground costs only the scraping of what stands above the plane.
  const joules=GRADE.J*e.cut/Math.max(1,e.lanes*2*half)
  const kw=travel(w,t,Math.min(GRADE.speed,Math.sqrt(.1*left)+.004,power*600/Math.max(1,joules)),0,dt)
  if(t.fault)return kw
  e.s=Math.min(2*half,e.s+Math.max(0,t.v)*dt)
  e.moved=(e.moved||0)+joules/GRADE.J*Math.max(0,t.v)*dt
  if(e.s>=2*half-.01)finishLane(w,t,j,e)
  else show(w,e)
  return kw+joules*Math.max(0,t.v)/1000
 }
 // Heat first. The machine only moves on when the strip under the shoe
 // has had its kilowatt-hours, so a weak supply simply paves slower.
 const q=firing(e,e.lane,u+Math.min(.02,left/2)),kw=Math.min(spec.kw,Math.max(0,t.feedKW-4))
 const ds=Math.min(left,q.kwh>1?kw*dt/3600/q.kwh:Math.min(left,.1))
 const p=start(e,e.lane,-spec.shoe+e.s+ds)
 t.wheelAngle+=ds*2/spec.D;t.x=p.x;t.y=p.y;t.v=0;t.metres+=ds
 e.s+=ds;e.kwh+=q.kwh*ds;e.kg+=q.kg*ds;e.area+=q.area*ds;t.laid+=q.area*ds
 if(e.s>=2*half-1e-6)finishLane(w,t,j,e)
 else show(w,e)
 return ds&&q.kwh>1?q.kwh*ds*3600/dt:1
}
// Any wheel that crosses the lead bends the strands under its load.
const cross=(a,b,c,d)=>{
 const s=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)
 return s(a,b,c)*s(a,b,d)<0&&s(c,d,a)*s(c,d,b)<0
}
export function leadTraffic(w,t){
 const l=t.lead
 if(!l)return
 const seen=l.seen??={},all=[...w.rovers.map((r,i)=>['r'+i,r,300]),
  ...w.heavy.filter(o=>o!==t&&o.ready&&machine(o)).map(o=>['h'+o.id,o,heavyMass(o)])]
 for(const [k,o,kg] of all){
  const was=seen[k]
  if(was&&(was.x!==o.x||was.y!==o.y)&&(cross(was,o,l,l.via)||cross(was,o,l.via,t)))l.wear+=kg/30000
  if(!was||was.x!==o.x||was.y!==o.y)seen[k]={x:o.x,y:o.y}
 }
 if(l.wear>=1&&!t.fault)failHeavy(w,t,'cable')
}
// Hot glass and warm tyres: the mesh loses its temper above 450 K.
export function slabTraffic(w,dt){
 for(const e of w.terrain.slabs||[]){
  if(!e.log.length)continue
  for(const r of w.rovers){
   if(distance(r,e)>e.width+e.length)continue
   const T=slabHeat(w,r.x,r.y)
   if(T>FIRED.cold)r.damage=clamp((r.damage||0)+dt*(T-FIRED.cold)/60000)
  }
  for(const t of w.heavy)if(t.ready&&machine(t)&&!t.fault){
   const T=slabHeat(w,t.x,t.y)
   if(T>FIRED.cold&&!(t.kind==='paver'&&t.pave?.slab===e.id))t.wear+=dt*(T-FIRED.cold)/1e6
  }
 }
}
export function paverOperate(w,t,dt,power){
 leadTraffic(w,t)
 if(t.fault)return 0
 if(t.phase==='pave')return paving(w,t,dt,power)
 if(t.phase==='rewind'){
  // The reel pulls the lead in while the machine stands still.
  t.lead.back=(t.lead.back??leadLength(t))-.5*dt
  if(t.lead.back<=0){t.lead=null;halt(t)}
  return 1.5
 }
 if(t.lead&&(t.phase==='go'||t.phase==='drive')&&leadLength(t)>LEAD.max){halt(t,'cable');return travel(w,t,0,0,dt)}
 if(t.phase==='go')return steer(w,t,t.goal,dt,()=>halt(t))
 if(t.phase==='drive')return travel(w,t,t.controls.throttle*spec.speed,t.controls.turn,dt)
 return travel(w,t,0,0,dt)
}
