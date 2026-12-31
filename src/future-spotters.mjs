// Two people cover the western approach and the returning machines.
// Cue a gesture by the remaining metres to the crossing, so stopping
// the tour or seeking to a shot never advances a separate wave clock.
import {plan,rideAt} from './future-plan.mjs'
import {chainAt,convoyStart,leadPosition,speed,travel,yardZero} from './future-ride.mjs'
import {EXCAVATOR} from './heavy.mjs'
import {clamp} from './physics.mjs'

const {atan2,cos,sin,tanh}=Math
const wrap=a=>atan2(sin(a),cos(a))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
// Metres still upstream, peak fraction of shoulder height, seconds
// to raise the arm, hold, lower. The two stations acknowledge in turn.
const shuttles=[
 [[32,.92,1.18,.56,1.24],[18,.81,1.06,.36,1.13]],
 [[25,.83,1.09,.48,1.14]],
 [[15,.96,1.25,.61,1.29]],
 [[28,.99,1.24,.53,1.31],[13,.86,1.09,.23,1.16]]
]
const ramp=[
 [[14,.97,1.23,.73,1.27],[6,.82,1.03,.58,1.28]],
 [[13,.83,1.15,.81,1.29],[9,.91,1.15,.48,1.19],[6,.77,.99,.42,1.12]],
 [[23,.81,1.05,.59,1.07],[15,.95,1.21,.83,1.26],[7,.86,1.11,.49,1.13]],
 [[19,.92,1.16,.76,1.28],[12,.79,1.01,.43,1.18]],
 [[21,.87,1.11,.48,1.14],[10,.78,.99,.71,1.21]],
 [[24,.94,1.19,.83,1.24],[14,.84,1.06,.44,1.11],[8,.92,1.18,.62,1.22]]
]

// Chainage of the course beside each of the two.
const stations=new Map()
export function spotter({x,y,yaw,side},t){
 const i=side>0?1:0
 let wave=0,sweep=0,elbow=0,palm=0
 function acknowledge(events,remaining,speed){
  for(const [start,height,up,hold,down] of events){
   const u=(start-remaining)/speed,end=up+hold+down
   if(u<=0||u>=end)continue
   wave=height*ease(u/up)*ease((end-u)/down)
   // Give the glove time to follow the sleeve at either reversal.
   // Keep the whole signal inside the same approach interval.
   elbow=height*ease((u-.09)/up)*ease((end-u)/(down-.09))
   palm=height*ease((u-.18)/up)*ease((end-u)/(down-.18))
   // One outward sweep of the wrist, delayed behind the shoulder.
   sweep=.28*wave*sin(Math.PI*(u-up)/(.5*up+hold+.5*down))
  }
 }
 let aim=.05*sin(.34*t+side)+.021*sin(.17*t-.9*side),attention=0
 // The ramp is straight. All cues are between acceleration and
 // braking, where the one-second launch ramp costs half a second.
 const v=EXCAVATOR.speed
 for(let j=0;j<3;j++){
  const q=plan.excavators[j],south=y-q.y-v*(t+yardZero-convoyStart-.5)
  const weight=ease((29-south)/4)*ease((south+5)/6)
  if(!weight)continue
  aim+=wrap(atan2(-Math.max(0,south),q.x-x)-yaw-aim)*weight
  attention+=(1-attention)*weight
  acknowledge(ramp[2*j+i],south,v)
 }
 // The escort is 18 m ahead. Watch it pass, transfer attention to
 // the passenger shuttle, then look back up the road.
 const elapsed=yardZero+t,here=stations.get(side)??stations.set(side,chainAt(x,y)).get(side)
 const front=leadPosition(elapsed),back=travel(elapsed)
 const lead=rideAt(front),rear=rideAt(back)
 const a=here-front,b=here-back
 const focus=ease((55-a)/22)*ease((b+33)/18)
 if(focus){
  const next=ease((3-a)/12)
  const bearing=atan2(lead.y-y+next*(rear.y-lead.y),lead.x-x+next*(rear.x-lead.x))
  // Nobody turns further than this without moving the feet.
  aim+=(clamp(wrap(bearing-yaw),-1.2,1.2)-aim)*focus
  attention+=(1-attention)*focus
  acknowledge(shuttles[i],a,speed)
  acknowledge(shuttles[2+i],b,speed)
 }
 const turn=.5*tanh(aim/.66)
 const look=.17*tanh((aim-turn)/.17)+.016*sin(.71*t+side)
 const nod=.043+.019*sin(.47*t+1.9*side)-.029*attention
 const sway=.034*tanh(1.9*sin(.31*t+side)+.8*sin(.51*t-.7*side)-side*wave)
 return {wave,sweep,elbow,palm,sway,turn,look,nod}
}
