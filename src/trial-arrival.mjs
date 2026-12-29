// The second visit: down to pad 3 with the scheduled crew shuttle, through
// the movable bridge, and from there wherever one likes. No guide and no
// ride. The clock of the base is the other visit's, begun with its lock
// already open. No renderer, device or sound in here.
import {plan,futureGround} from './future-plan.mjs'
import {trialState} from './trial.mjs'
import {descentAt,flightTime,berth} from './arrival-path.mjs'
import {shuttleSpec} from './shuttle-spec.mjs'
import {craftYaw,origin,turn,toWorld,toLocal,cab,hall,lift,tube} from './arrival-spec.mjs'

const {cos,sin,PI,hypot,min,max,abs}=Math
// The passenger's eye in the cabin: beside the window of one bay, above
// its floor, and the way the seat faces.
export const seat={yaw:shuttleSpec.seat*PI/4,r:3.36,z:1.24}
// The engine stops, the craft settles on its legs, then the picture goes.
export const settle=4.5
export const cabinAt=p=>({x:p.x,y:p.y,z:p.z+shuttleSpec.floor,yaw:craftYaw})
export function seatEye(p){
 const a=craftYaw+seat.yaw
 return [p.x+seat.r*cos(a),p.y+seat.r*sin(a),p.z+shuttleSpec.floor+seat.z]
}
export function arrivalState({free}={}){
 const base=trialState({free}),{frame}=base
 base.skip('lock');base.take()
 let stage='seat',t=0,ready=false,docked=false
 const events=[]
 const a=frame.arrival={p:descentAt(0),t:0,landed:null,bridge:0,inside:'cabin',chair:null,prepare:true}
 function compose(){
  a.p=descentAt(min(t,flightTime));a.t=t
  a.landed=t>=flightTime?flightTime:null
  frame.stage=stage;frame.seated=false
  if(stage==='seat'){
   frame.rear=seatEye(a.p)
   a.chair={yaw:craftYaw+seat.yaw}
  }else a.chair=null
 }
 function advance(dt){
  base.advance(dt);base.take()
  if(ready){
   const was=t
   if(!was&&dt>0){events.push({type:'chair',yaw:craftYaw+seat.yaw});a.prepare=false}
   t+=max(0,dt)
   if(was<flightTime&&t>=flightTime)events.push({type:'touchdown'})
   if(!docked&&t>=flightTime+settle){docked=true;events.push({type:'dock'})}
  }
  compose()
  return frame
 }
 compose()
 return {frame,advance,board:()=>false,leave:()=>false,near:()=>Infinity,canLeave:()=>false,arrival:true,
  facing:craftYaw+seat.yaw,
  get stage(){return stage},get busy(){return false},get ready(){return ready},
  get left(){return max(0,flightTime-t)},
  open(){ready=true},
  // The bridge has come up in the dark, and the passenger is out of the seat.
  stand(){stage='foot';t=max(t,flightTime+settle);docked=true;a.bridge=1;compose()},
  take:()=>events.splice(0),
  skip(what){if(what==='lock')ready=true;if(what==='flight'){ready=true;t=max(t,flightTime-.5);compose()}}}
}

// ---- Doors. The names are what the prompt says.
const down=(x,y)=>futureGround(...toWorld(x,y).slice(0,2))
const step=toWorld(lift.x+3,lift.y),lawn=lift.x+1.28
export const bridgeDoor={room:'bridge',at:'lock',name:['Terminal of pad 3','第 3 発着場の待合室'],
 rails:[-1.02,1.02].map(s=>{const [x,y]=toWorld(lawn,lift.y+s);return [x,y,down(lift.x,lift.y)+1.3,2]}),
 out:{x:step[0],y:step[1],z:futureGround(step[0],step[1]),yaw:turn}}
export const cabinDoor={room:'cabin',at:'hatch',name:['Shuttle S04','連絡艇 S04'],rails:[],out:bridgeDoor.out}
const c=cos(cab.yaw),s=sin(cab.yaw),mouth=(x,y,z)=>[c*x-s*y,s*x+c*y,z,2]
export function bridgeExits(doors){
 // The homes nearest to the hub that the tube runs into.
 const hub=plan.hubs.reduce((a,b)=>hypot(b.x-574,b.y+1839)<hypot(a.x-574,a.y+1839)?b:a)
 const home=doors.filter(d=>d.room==='home').reduce((a,b)=>hypot(b.out.x-hub.x,b.out.y-hub.y)<hypot(a.out.x-hub.x,a.out.y-hub.y)?b:a)
 const [hx,hy]=mouth(0,cab.out-1.25,0)
 return [{name:cabinDoor.name,to:{...cabinDoor},from:'hatch',rails:[-1,1].map(q=>mouth(q*.82,cab.out-.62,1.2)),spawn:{x:hx,y:hy,yaw:cab.yaw-PI/2}},
  {name:['The Moon outside','外の月面'],to:null,out:bridgeDoor.out,from:'lock',rails:[-.92,.92].map(q=>[hall.w-.62,hall.lock.y+q,1.2,2]),spawn:{x:hall.w-1.6,y:hall.lock.y,yaw:PI}},
  {name:['The tube to '+home.name[0].toLowerCase(),home.name[1].replace(/（.*/,'')+'へ続く連絡通路'],to:home,from:'tube',rails:[[.95,tube.y1-.4,1.07,2]],spawn:{x:0,y:tube.y1-1.3,yaw:-PI/2}}]
}
export const cabinExits=room=>[{name:['The bridge','移動式通路'],to:{...bridgeDoor,at:'hatch'},from:'hatch',rails:[[...room.grip,2]],spawn:room.door}]
export const bridgeAt=()=>({...origin,yaw:turn})

// ---- What stands on the pad for this visit only, for a pair of boots.
export function arrivalGround(ground){
 const posts=[]
 for(let i=0;i<4;i++){const a=craftYaw+PI/4+i*PI/2;posts.push([berth.x+shuttleSpec.feet*cos(a),berth.y+shuttleSpec.feet*sin(a),1.15])}
 posts.push([berth.x,berth.y,1.6])
 for(const q of [-1,1]){
  posts.push([...toWorld(q*1.95,9.4),.75],[...toWorld(q*1.95,8.4),.6],[...toWorld(q*1.95,10.4),.6])
  for(const y of [hall.y0+3.4,hall.y1-2.2])posts.push([...toWorld(q*(hall.w-1.2),y),.95])
  for(const e of [-1,1])posts.push([...toWorld(lift.x+q*1.1,lift.y+e*1.25),.24])
 }
 const near=posts.map(p=>[p[0],p[1],p.at(-1)])
 return {get loaded(){return ground.loaded},support:ground.support,
  solid(x,y,z,r){
   for(const [a,b,q] of near)if((x-a)**2+(y-b)**2<(q+r)**2)return true
   // The lift stands at the bottom only for those who use its door.
   const [u,v]=toLocal(x,y,0)
   if(abs(u-lift.x)<1.1+r&&abs(v-lift.y)<1.25+r)return true
   return ground.solid(x,y,z,r)
  }}
}
