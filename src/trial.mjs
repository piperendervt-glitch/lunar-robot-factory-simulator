// The playable visit to the projected base. One clock runs the lock, the
// drive and the guided tour. No renderer, device or sound in here.
//   lock   closed doors, machines running, then the air is let out
//   foot   the visitor walks. The tender waits where it last stopped
//   seat   the visitor rides, or sits in the parked tender
// frame.elapsed is the clock of the base: trains, tankers, crew, landers.
// It only ever goes forward. A jump happens while the visor is black.
import {clamp} from './physics.mjs'
import {plan,futureGround} from './future-plan.mjs'
import {traffic,rideCar,rideDuration,emitters,travel,speed} from './future-ride.mjs'
import {riderMotion} from './future-rider-motion.mjs'
import {leadPosition} from './future-ride.mjs'
import {localFrame} from './future-suspension.mjs'
import {seatedEye} from './future-car.mjs'
import {truckAt} from './future-haul.mjs'
import {trainAt} from './future-rail.mjs'
import {roverAt} from './future-machine-spec.mjs'
import {drives,approach} from './trial-path.mjs'

const ease=t=>clamp(t)**2*(3-2*clamp(t))
export const lockTimes={noise:7,vent:17,open:5}
// Cabin pressure of the base. The last trace goes out with the doors.
export const lockPressure0=56
// Free outflow through a fixed valve: exponential in time.
const tau=lockTimes.vent/6.2
export const ventPressure=t=>t<=0?1:t>=lockTimes.vent?0:Math.exp(-t/tau)*(1-t/lockTimes.vent)
// Down, a dark interval for the climb and the belt, and up again.
export const shade={down:.36,hold:2.9,up:.62}
const shadeEnd=shade.down+shade.hold+shade.up
// Belt check and a word from the driver before the wheels turn.
const settle=3.2
// Upright grips at the back of the cabin, in the tender's axes.
export const handles=[[-.814,-1.03,1.6],[-.814,1.03,1.6]]
export const reach=2.3
const alight=[[-.75,-2.15],[-.75,2.15],[-3.1,-1.2],[-3.1,1.2],[3.1,-1.4],[3.1,1.4]]
const occupants=riderMotion(travel,rideDuration())
const outriders=riderMotion(leadPosition,rideDuration(),(plan.cars[1].s-18)/speed,true)
const before=7200

// Everything that moves by the clock and shares ground with the tour.
function moving(t){
 return [{...truckAt(plan,t),r:4.4},{...roverAt(plan,t),r:2.6},...trainAt(plan,t).map(p=>({...p,r:3.4}))]
}
function clearTime(drive,from){
 // The tanker keeps to the middle of the same streets and turns round
 // twice per circuit. Leave when the whole half is free of it.
 let best=from,most=-Infinity
 for(let start=from;start<from+3600;start+=6){
  let gap=Infinity
  for(let t=0;t<=drive.duration&&gap>.6;t+=1.5){
   const c=drive.sample(t)
   for(const p of moving(start+t))gap=Math.min(gap,Math.hypot(p.x-c.x,p.y-c.y)-p.r-2.6)
  }
  if(gap>.6)return start
  if(gap>most){most=gap;best=start}
 }
 return best
}

export function trialState({free=()=>true}={}){
 let clock=0,base=-before,stage='lock',waited=0,ready=false,opened=0
 // leg 0 is the first ride to the lookout. Then round and round: 1 down
 // to the pad, 2 to the stop before the works, 3 up to the lookout.
 let leg=0,run=null,lap=0,parked=0,stopTime=0,job=null,cue=0
 const events=[]
 const frame={time:0,elapsed:0,door:0,seated:false,stopped:false,boarding:null,dust:[],fade:0,pressure:1}
 const duration=()=>leg?drives[leg-1].duration:rideDuration()
 function car(){
  const t=run??0
  if(!leg){const p=rideCar(t);p.crew=occupants(t||Math.min(0,-.5));return p}
  const p=drives[leg-1].car(t)
  p.lap=lap
  // The survey starts over on each circuit. Wheel angles carry on.
  if(lap>1)for(const w of p.wheels){
   const side=w.side>0?'left':'right'
   w.offset+=(lap-1)*(drives[2].end[side]-drives[0].line[0][side])
  }
  return p
 }
 const tell=(type,data={})=>events.push({type,...data})
 function advance(dt){
  dt=Math.max(0,dt)
  if(stage==='lock'){
   // Hold the machines' roar until the scene outside can be drawn.
   waited=ready?waited+dt:Math.min(lockTimes.noise,waited+dt)
   if(waited>=lockTimes.noise&&ready&&!opened){opened=1;tell('vent')}
   if(waited>=lockTimes.noise+lockTimes.vent&&opened===1){opened=2;tell('doors')}
   if(waited>=lockTimes.noise+lockTimes.vent+lockTimes.open&&opened===2){opened=3;stage='foot';tell('out')}
  }else waited+=dt
  const L=lockTimes.noise+lockTimes.vent
  // The film's door clock: the leaves part from 2 s to 7 s.
  clock=waited<L?1.99*waited/L:1.99+waited-L
  frame.pressure=ventPressure(waited-lockTimes.noise)
  base+=dt
  if(job){
   job.t+=dt
   if(!job.done&&job.t>=shade.down+.1){job.done=true;job.swap()}
   if(job.t>=shadeEnd)job=null
  }
  frame.fade=job?ease(job.t/shade.down)-ease((job.t-shade.down-shade.hold)/shade.up):0
  if(run!==null&&stage==='seat'){
   const was=run
   run=Math.min(duration(),run+dt)
   const now=Math.max(0,run)
   if(was<0&&run>=0)tell('depart',{leg})
   for(const list=leg?drives[leg-1].cues:approach;cue<list.length&&list[cue].t<=now;cue++)tell('say',{id:list[cue].id})
   if(was<duration()&&run>=duration()){parked=0;stopTime=base-(was+dt-run);tell('arrive',{leg})}
   if(run>=duration()){
    parked+=dt
    // On the way round, the driver waits a while for a visitor who stays.
    if((leg===1||leg===2)&&parked>45&&!job)start()
   }
  }
  compose()
  return frame
 }
 function compose(){
  const t=base,shown=run===null?0:Math.max(0,run)
  const p=leg?car():rideCar(shown),at=localFrame(p)
  if(!leg)p.crew=occupants(shown||-.5)
  Object.assign(frame,traffic(t),{time:clock,elapsed:t,door:ease((clock-2)/5),car:p,
   seated:stage==='seat',stopped:t>=rideDuration()&&!p.v,
   driver:Object.values(at(...seatedEye(plan.car,p,0))),rear:Object.values(at(...seatedEye(plan.car,p,2)))})
  frame.lead.crew=outriders(Math.min(t,rideDuration()))
  frame.dust=emitters(frame,plan.car)
  frame.handles=handles.map(q=>Object.values(at(...q)))
  frame.leg=leg;frame.run=run;frame.stage=stage
  // Let the final arcs fall while the driving clock is clamped, even on foot.
  frame.wheelTime=run===null?0:run+(run>=duration()?base-stopTime:0)
  frame.moving=p.v>.01
  return frame
 }
 // Begin the next leg from the present pose, wheels still.
 function start(){
  if(run!==null&&run>=duration()){
   leg=leg%3+1
   if(leg===1||!lap)lap++
  }
  if(!leg)base=-settle
  else base=clearTime(drives[leg-1],Math.max(base,rideDuration()+40)+settle)-settle
  run=-settle;cue=0;parked=0
  tell('belt',{leg})
 }
 const near=(x,y,z)=>{
  let best=Infinity
  for(const h of frame.handles)best=Math.min(best,Math.hypot(h[0]-x,h[1]-y))
  return best
 }
 function board(){
  if(stage!=='foot'||job)return false
  tell('grab')
  job={t:0,done:false,swap(){stage='seat';start()}}
  return true
 }
 const canLeave=()=>stage==='seat'&&!job&&(run===null||run>=duration()||run<0&&run<-settle+.01)
 function leave(){
  if(!canLeave())return false
  tell('release')
  job={t:0,done:false,swap(){
   stage='foot'
   const p=car(),at=localFrame(p)
   const spots=alight.map(([x,y])=>({...at(x,y,0),face:p.yaw+(y<0?-Math.PI/2:Math.PI/2)}))
   const spot=spots.find(q=>free(q.x,q.y,p.z))||spots[0]
   tell('stand',{x:spot.x,y:spot.y,z:futureGround(spot.x,spot.y),yaw:spot.face})
  }}
  return true
 }
 advance(0)
 return {frame,advance,board,leave,near,canLeave,
  get stage(){return stage},get busy(){return !!job},get ready(){return ready},
  open(){ready=true},
  take(){return events.splice(0)},
  // For the checks only. Skip along without changing any rule.
  skip(what){
   if(what==='lock'){ready=true;advance(lockTimes.noise+lockTimes.vent+lockTimes.open-waited+.01)}
   if(what==='drive'&&run!==null)advance(Math.max(0,duration()-run-.5))
  }}
}
