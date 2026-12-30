// Sampling for the visit's wheel survey. Use ground metres and the clocks of
// the actual vehicles so that a seek never depends on the last picture.
import {plan,forecourt,futureGround} from './future-plan.mjs'
import {gradedApron} from './future-relief.mjs'
import {localFrame} from './future-suspension.mjs'
import {rideDuration} from './future-ride.mjs'
import {courierSeat,errandAt} from './future-stages.mjs'
import {flight,arrivalLead} from './future-flight.mjs'

const {abs,min,max,floor,sqrt,hypot,cos,sin}=Math
const {road,airlock,factory,hall,tanks,rail,pads,lander,route}=plan
const half=road.width/2
const ramp=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

// firedRoad uses distance to the closest *segment*, including the round
// ends. Its first line is the old worn track, not a strip of paving.
const cells=new Map(),cell=x=>floor(x/12),key=(i,j)=>i+4096*j
for(const line of plan.roads)for(let i=1;i<line.length;i++){
 const a=line[i-1],b=line[i],dx=b.x-a.x,dy=b.y-a.y
 const length2=dx*dx+dy*dy
 if(!length2)continue
 const piece={x:a.x,y:a.y,dx,dy,length2,worn:line===route}
 for(let j=cell(min(a.y,b.y)-5);j<=cell(max(a.y,b.y)+5);j++){
  for(let u=cell(min(a.x,b.x)-5);u<=cell(max(a.x,b.x)+5);u++){
   const k=key(u,j)
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(piece)
  }
 }
}
const inside=(x,y,p,w=p.width/2,l=p.length/2)=>abs(x-p.x)<=w&&abs(y-p.y)<=l
const empty=[]
export function soilFactor(x,y){
 // The crossing planks follow the rail, 1.61 m to the middle of a
 // 1.305 m outer plank. Their long edge spans the entire road.
 const plank=1.61+1.305/2
 if(inside(x,y,airlock,airlock.length/2,airlock.diameter/2)||
    inside(x,y,rail.crossing,rail.crossing.width/2,plank)||
    inside(x,y,rail.gate,plank,rail.gate.width/2)||
    inside(x,y,forecourt,factory.width/2,forecourt.half)||
    inside(x,y,factory)||inside(x,y,hall)||inside(x,y,tanks,16,12))return 0
 for(const p of pads)if((x-p.x)**2+(y-p.y)**2<=(p.diameter/2)**2)return 0
 let bed=Infinity,fired=Infinity
 for(const p of cells.get(key(cell(x),cell(y)))??empty){
  const u=x-p.x,v=y-p.y,t=max(0,min(1,(u*p.dx+v*p.dy)/p.length2))
  const d2=(u-t*p.dx)**2+(v-t*p.dy)**2
  if(p.worn)bed=min(bed,d2)
  else fired=min(fired,d2)
 }
 if(fired<=half**2)return 0
 // The repaired 4 x 6 m lot in future-road keeps the old worn lane.
 // Two wheels run on this raked shoulder west of the machine ramp.
 if(abs(x-662)<39&&abs(y+2150)<48&&bed>3**2)return 0
 // Relative loose fraction, not a mass measurement. A tyre compacts
 // the old lane more than the grader. Ease in only on the soil side.
 const base=inside(x,y,gradedApron,gradedApron.halfWidth,gradedApron.halfLength)? .7:1
 const loose=.55+(base-.55)*ramp((sqrt(bed)-1.4)/1.9)
 return loose*ramp((sqrt(fired)-half)/.1)
}

const pad=pads[lander.pad],hold=sqrt(65**2-(lander.x-pad.x)**2)
const lugY=t=>pad.y+18+(hold-18)*(-flight(t).truckY-18)/47
const dt=.001
export function serviceWheels(frame,age,emit){
 // Stable numbers per vehicle: rear, middle and front axles, right
 // then left. Retain idle wheels at zero speed for interpolation.
 const t=frame.time-age
 for(let i=0;i<3;i++){
  const p=errandAt(i,t)
  const pose=courierSeat(p.x,p.y,p.yaw,.418,.457)
  const at=localFrame({...pose,roll:pose.bank})
  const c=cos(p.yaw),s=sin(p.yaw)
  // Only differentiate within a pivot. At a stop the wheels do
  // not roll, even if the arm is still swinging over the tray.
  const rate=p.v||p.busy?0:(errandAt(i,t+dt).turned-errandAt(i,t-dt).turned)/(2*dt)
  for(let j=0;j<6;j++){
   const u=((j>>1)-1)*.418,w=(j%2?1:-1)*.457
   // Centre of tread, with the 24 mm body sink and 160 mm radius.
   const {x,y}=at(u,w,.18-.024-.16)
   const along=p.v-w*rate,lateral=u*rate,v=hypot(along,lateral)
   const dx=v?(along*c-lateral*s)/v:c,dy=v?(along*s+lateral*c)/v:s
   // Estimate shear from the same grade term as the tender. A
   // skid-steer turn also drags the end tyres across the ground.
   const slip=v?min(.29,.06+.44*abs(pose.pitch)+.23*abs(lateral)/v):0
   emit(6*i+j,x,y,futureGround(x,y),dx,dy,v,slip,.144)
  }
 }
 // The shuttle holds this tug fixed for the entire visit.
 if(frame.arrival)return
 const time=frame.elapsed-age-rideDuration()+arrivalLead
 const y=lugY(time),velocity=(lugY(time+dt)-lugY(time-dt))/(2*dt)
 const v=abs(velocity)<1e-4?0:abs(velocity)
 for(let j=0;j<6;j++){
  const x=lander.x+(j%2?-1:1)*1.32,b=y+((j>>1)-1)*1.64
  emit(18+j,x,b,futureGround(x,b),0,velocity<0?-1:1,v,v?.06:0,.42)
 }
}
