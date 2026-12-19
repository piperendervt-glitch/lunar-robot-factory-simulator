import {clamp} from './physics.mjs'
import {rates} from './power.mjs'
import {DIRECT_MBPS,RELAY_MBPS} from './radio.mjs'
import {advanced} from './chip-store.mjs'
import {actuate,pilotState} from './actuation.mjs'
import {capture} from './remote-sensor.mjs'
import {propagation,frameTicks} from './remote-clock.mjs'
import {predict,predictionError} from './predict.mjs'
import {localDesk} from './residency.mjs'
import {initEarth,earthTick} from './earth.mjs'

export function initTeleop(w){
 const preset=w.realism.preset
 w.teleop={active:false,kind:'rover',model:'twin',mode:'B',overlay:true,smooth:false,vignette:false,
  delay:preset==='realistic'||preset==='standard'&&w.realism.radio,path:'moon',minutes:3,
  processing:0,relay:0,reflex:{force:0,tilt:0,loss:false},spacing:4.5,
  queue:[],flight:[],seq:0,ack:0,next:0,nextFrame:0,history:[],commands:[],frames:[],forecast:[],errors:[]}
 initEarth(w)
}
const earthChannel=(w,bus)=>w.tip||bus?.loads.find(l=>l.id==='base')?.fraction<1?0:w.radio?.mbps??DIRECT_MBPS
const channel=(w,bus)=>localDesk(w)&&(!bus||bus.loads.find(l=>l.id==='base')?.fraction===1)?DIRECT_MBPS:earthChannel(w,bus)
const reachable=(w,kind)=>kind!=='rover'||!w.radio||w.radio.local[0]!==false
const delayAt=(w,mbps)=>localDesk(w)?0:propagation(w.teleop,mbps===RELAY_MBPS)
const tickAt=t=>Math.ceil(t*30-1e-8)
const limit=(x,a,b)=>Number.isFinite(x)?clamp(x,a,b):0
function trim(list,max){
 if(list.length>max)list.splice(0,list.length-max)
}
// Expected reception is calculated when the packet leaves Earth. Delayed
// acknowledgements, not the onboard queue, drive the pending counter.
export function transmit(w,input={}){
 const p=w.teleop
 if(!p.active&&!input.exit)return
 const mbps=channel(w),delay=delayAt(w,mbps)
 const c={kind:p.kind,seq:++p.seq,t:w.t+delay,sent:w.t,
  drive:limit(input.drive,-1,1),turn:limit(input.turn,-1,1),tool:limit(input.tool,-1,1),
  grip:!!input.grip,reflex:{...p.reflex}}
 if(input.resume)c.resume=true
 if(input.exit)c.exit=true
 if(input.waypoint>0)c.waypoint=limit(input.waypoint,.1,4.5)
 if(Number.isFinite(input.armTarget))c.armTarget=limit(input.armTarget,0,.6)
 if(Number.isFinite(input.wristTarget))c.wristTarget=limit(input.wristTarget,-Math.PI/2,Math.PI/2)
 // Only the latest unsent joystick sample matters. Keep discrete plans.
 const last=p.queue.at(-1)
 if(last&&!last.due&&!last.c.exit&&!last.c.waypoint&&!last.c.resume&&last.c.kind===p.kind){
  p.queue.pop()
 }
 const packet={c}
 p.queue.push(packet)
 w.span=null
 const bus=rates(w)
 dispatch(w,channel(w,bus))
 if(!delay)receive(w,rates(w))
}
export function openPilot(w,kind='rover'){
 const p=w.teleop
 if(p.active)closePilot(w)
 Object.assign(p,{kind,active:true,history:[],commands:[],forecast:[],nextFrame:0,error:null,recovery:null,
  fault:'',opened:w.t,ack:p.seq,frames:[],lastInput:'',downDelay:null})
 transmit(w)
}
export function closePilot(w){
 if(!w.teleop.active)return
 transmit(w,{exit:true})
 w.teleop.active=false
 w.span=null
}
function dispatch(w,mbps){
 const p=w.teleop,tick=Math.round(w.t*30)
 if(!mbps){
  // An uplink missing its reception window has to traverse the path again.
  for(const packet of p.queue)if(packet.due<=tick)delete packet.due
  return
 }
 if(tick>=p.next){
  const pending=p.queue.find(q=>q.due==null)
  if(pending){
   const d=delayAt(w,mbps)
   pending.due=tickAt(w.t+d)
   pending.c.t=w.t+d
   // An unsent joystick position is not an input to the predictor.
   // A retransmission has its own timestamp. Keep the first attempt.
   const {c}=pending
   if(p.active&&!c.exit&&c.seq>p.ack)p.commands.push(structuredClone({...c,sent:w.t}))
   p.next=tick+(d?mbps===RELAY_MBPS?2:1:0)
  }
 }
 while(p.queue.length){
  const {c,due}=p.queue[0]
  if(due==null||tick<due||!reachable(w,c.kind))break
  p.queue.shift()
  const fault=actuate(w,c)
  p.applied=c.seq
  if(fault)p.flight.push({due:tickAt(w.t+delayAt(w,mbps)),fault,seq:c.seq})
 }
}
function receive(w,bus){
 const p=w.teleop,tick=Math.round(w.t*30),mbps=channel(w,bus)
 if(p.active&&w.pilot&&mbps&&advanced(w)&&reachable(w,w.pilot.kind)&&tick>=p.nextFrame){
  const delay=delayAt(w,mbps),period=frameTicks(mbps-(bus.guestMbps||0),delay)
  const state=pilotState(w,w.pilot.kind,bus)
  if(state?.powered&&Number.isFinite(period)){
   const obs=capture(w,state,30/period)
   p.flight.push({obs,seq:p.applied,due:tickAt(obs.t+delay),delay})
   p.nextFrame=tick+period
  }
 }
 // The last packets sent before a blackout can still arrive. A route
 // change can also reorder packets, but cannot reverse the display clock.
 for(let i=0;i<p.flight.length;){
  const f=p.flight[i]
  if(f.due>tick){i++;continue}
  p.flight.splice(i,1)
  if(!p.active||f.seq<p.ack)continue
  p.ack=f.seq
  p.fault=f.fault||''
  if(f.obs&&f.obs.kind===p.kind&&!(p.history.at(-1)?.t>=f.obs.t))accept(p,f.obs,f.delay,w.t)
 }
}
export function teleopTick(w,s){
 if(!w.teleop)return
 const p=w.teleop
 if(!p.active&&!w.pilot&&!p.queue.length&&!p.flight.length&&!w.downlink)return
 const mbps=channel(w,s.rates)
 if(p.queue.length)dispatch(w,mbps)
 if(w.pilot||p.flight.length)receive(w,s.rates)
 if(w.downlink)earthTick(w,s,earthChannel(w,s.rates))
}

// Earth side. These functions receive only extracted measurements and the
// log of the operator's transmissions. Predictions for scoring are frozen
// at issue time and matched to a later sample at the SAME surface time.
function recordError(p,obs,state,model,horizon,recovery=false,mode=p.mode){
 const key=obs.grip||obs.tool||obs.phase==='lock'?'probe':'platform'
 const error=predictionError(state,obs,key)
 p.error=error
 if(recovery)p.recovery={t:obs.t,error}
 p.errors.push({t:obs.t,kind:obs.kind,model,horizon,mode,...error})
 trim(p.errors,240)
}
function lean(state){
 const {points,indices,objects,...rest}=state
 return rest
}
function accept(p,obs,delay,now){
 const last=p.history.at(-1)
 const gap=last&&obs.t-last.t>2/last.fps+1e-6
 if(gap){
  // Replay only inputs which Earth knew before reception of this fix.
  const dt=obs.t-last.t
  const state=predict(p.history,p.commands,dt,p.model).state
  recordError(p,obs,state,p.model,dt,true)
  p.forecast=[]
 }
 for(const e of p.forecast)if(Math.abs(e.state.t-obs.t)<1e-6)
  recordError(p,obs,e.state,e.model,e.horizon,false,e.mode)
 p.forecast=p.forecast.filter(e=>e.state.t>obs.t+1e-6)
 if(last){
  p.history[p.history.length-1]=lean(last)
  const f=p.frames.at(-1)
  if(!f||Math.hypot(f.x-last.x,f.y-last.y)>.35||Math.abs(f.a-last.a)>.25){
   p.frames.push({points:last.points,indices:last.indices,x:last.x,y:last.y,a:last.a})
   trim(p.frames,8)
  }
 }
 p.history.push(obs)
 trim(p.history,60)
 p.commands=p.commands.filter(c=>c.t>=obs.t-1e-8||c.seq>=p.ack)
 p.arrived=now
 p.downDelay=delay
 const h=Math.round(2*delay*obs.fps)/obs.fps
 const state=predict(p.history,p.commands,h,p.model).state
 if(!h)recordError(p,obs,state,p.model,h)
 else p.forecast.push({state:lean(state),model:p.model,horizon:h,mode:p.mode})
 trim(p.forecast,40)
}
export function pilotFrame(p,now){
 const obs=p.history.at(-1),delay=p.downDelay??propagation(p)
 const age=obs?now-obs.t:0
 const horizon=delay?Math.max(2*delay,age+delay):0
 const prediction=obs?predict(p.history,p.commands,horizon,p.model):null
 const online=!!obs&&now-p.arrived<2/obs.fps+.1
 return {obs,prediction,mode:p.mode,external:false,overlay:p.overlay,frames:p.frames,
  age,delay,horizon,online,pending:p.seq-p.ack,smooth:p.smooth,vignette:p.vignette,
  error:p.error,recovery:p.recovery}
}
