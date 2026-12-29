// Moving solids other than the two passenger vehicles and the returning
// excavators. All positions are in the survey frame, including z limits.
import {Box3,Euler,Matrix4} from 'three'
import {MOON,clamp} from '../../src/physics.mjs'
import {rolling} from '../../src/heavy.mjs'
import {plan,futureGround} from '../../src/future-plan.mjs'
import {yardZero} from '../../src/future-ride.mjs'
import {travel as opening} from '../../src/future-airlock-spec.mjs'
import {crewAt} from '../../src/future-crew.mjs'
import {trainAt} from '../../src/future-rail.mjs'
import {truckAt,truckHubs} from '../../src/future-haul.mjs'
import {haulSpec,roverAt} from '../../src/future-machine-spec.mjs'
import {hoist} from '../../src/future-machines.mjs'
import {bridgeY,trolleyX,runwayRate,traverseRate} from '../../src/future-room-light.mjs'
import {armAt} from '../../src/future-weld.mjs'
import {inspectAt} from '../../src/future-depot.mjs'
import {flight,arrivalLead} from '../../src/future-flight.mjs'
import {cargoPose} from '../../src/cargo-lander-crane.mjs'
import {transferX,wheelY,errands,errandAt,gantryY,jibYaw,plotOffsets} from '../../src/future-stages.mjs'

const {sin,cos,abs,sqrt,PI,max,min}=Math
const shops=[...plan.stages.flatMap(p=>p.shops),...plan.shops]
const tile=plan.homes.find(p=>p.building)
const fitters=[[-9.31,-.31,5],[-5.5,1,12],[-4.76,7.42,9]]
const rover=plan.rovers[0],sink=rolling(rover.mass,0,0,rover).z

export function motionBoxes(t){
 // rideState holds elapsed at zero until departure. The doors, shop
 // equipment and hoists use time since entry at the film's 7.5 s mark.
 const elapsed=max(0,t),time=max(0,t+7.5),stop=elapsed-yardZero
 const port=stop+arrivalLead,out=[]
 function add(id,p,l,w,low,high,u=0,v=0,group,turn=0){
  const yaw=p.yaw??0,c=cos(yaw),s=sin(yaw)
  const box={id,x:p.x+c*u-s*v,y:p.y+s*u+c*v,yaw:yaw+turn,l,w,
   z0:p.z+low,z1:p.z+high,group}
  out.push(box)
  return box
 }
 function wheels(b,v){
  b.wheeled=true
  b.v=v
  return b
 }
 // Project the pitched vehicle envelope onto its heading and vertical
 // axes. Adjacent cars have their own headings on the tight rail bend.
 function vehicle(id,p,l,w,low,high,group,offset=0){
  const a=p.pitch??0,h=high-low,m=(high+low)/2,d=(h*cos(a)+l*abs(sin(a)))/2
  const z=m*cos(a)+offset*sin(a),u=offset*cos(a)-m*sin(a)
  return wheels(add(id,p,l*cos(a)+h*abs(sin(a)),w,z-d,z+d,u,0,group),p.v)
 }
 for(const [i,p] of trainAt(plan,stop).entries()){
  // Only flanges extend below the rails. The end guards are 165 mm
  // above them. Projecting wheel height out to the drawbar would put
  // the uphill nose in the gravel beside the last stretch of track.
  const high=i?max(1.97,.88+1.007*p.load+.62):2.588
  vehicle('train'+i,p,6.722,i?2.704:2.65,.165,high,'train').railcar=i
  for(const side of [-1,1])
   vehicle('axle'+i+'/'+side,p,.722,2.28,-.026,.696,'train',side*1.78).railcar=i
 }
 const van=truckAt(plan,stop)
 vehicle('tanker',van,haulSpec.length,haulSpec.width,-.01,4.03,'tanker')
 if(van.curvature){
  for(const [i,p] of truckHubs(van,futureGround).entries()){
   // Steering can take a wheel outside the straight-ahead footprint.
   const z=p.h*cos(van.pitch)+p.u*sin(van.pitch),r=haulSpec.D/2
   wheels(add('hub'+i,van,2*r,haulSpec.b,z-r,z+r,p.u*cos(van.pitch)-p.h*sin(van.pitch),p.v,'tanker',p.steer),van.v)
  }
 }
 const sleeve=.2+3.28*van.service,h=2.64*cos(van.pitch)
 add('sleeve',van,.314,sleeve,h-.157,h+.157,-2.64*sin(van.pitch),1.52+sleeve/2,'tanker')
 const r=roverAt(plan,stop)
 vehicle('rover',r,r.length,r.width,-sink,r.height-sink)
 for(const [i,p] of crewAt(plan,stop).entries()){
  // Local forward limits include the tool case, the boot at full
  // stride and the raised glove of either signalling station.
  const carry=p.task==='carry'
  add(p.task+i,p,carry?1.10:1.24,carry?.96:1.08,-.06,1.82,carry?.08:.15).person=true
 }

 const lock=plan.airlock,f=clamp((time-2)/5),travel=opening*f*f*(3-2*f)
 for(const side of [-1,1]){
  const x=lock.length/2
  add('door'+side,lock,.33,2.424,.024,4.6,x-.30,side*(1.212+travel),'airlock')
  add('yoke'+side,lock,.57,.262,4.53,5.81,x-.058,side*(2.301+travel),'airlock')
 }

 // Both six-wheel service carts have two independently posed links in
 // the vertical north/south plane. Keep the arms clear of the ground.
 function cart(id,p,v,group){
  wheels(add(id,p,4.84,3.33,0,2.60,0,0,group,PI/2),v)
 }
 function service(id,p,z,length,angles,radius){
  let y=1.75
  for(const [i,a] of angles.entries()){
   const dy=length*cos(a),dz=length*sin(a)
   add(id+'Arm'+i,p,2*radius,abs(dy)+2*radius,z+min(0,dz)-radius,z+max(0,dz)+radius,0,y+dy/2,id)
   y+=dy
   z+=dz
  }
 }
 const weld=armAt(plan.welder,time)
 cart('welder',plan.welder,0,'pipe')
 service('pipe',plan.welder,1.934,3.95,[weld.shoulder,weld.elbow],.37)
 const valve=inspectAt(port),check={x:plan.tanks.x+3,y:plan.tanks.y+valve.y,z:plan.tanks.z}
 cart('inspection',check,(inspectAt(port+.01).y-inspectAt(port-.01).y)/.02,'depot')
 service('depot',check,1.9,1.45,[valve.first,valve.last],.23)

 const origin=plan.lander,pad=plan.pads[origin.pad],state=flight(port)
 const wait=sqrt(65**2-(origin.x-pad.x)**2)
 const tugY=s=>18+(wait-18)*(-s.truckY-18)/47
 cart('tug',{x:origin.x,y:pad.y+tugY(state),z:pad.z},(tugY(flight(port+.01))-tugY(flight(port-.01)))/.02)
 // Each L27 has its own jib, spreader and two pods. The delivered
 // pods stay on the pad during ascent. Separate mast and lower body
 // boxes leave the two stowage spaces on the deck open.
 const {boxes,angle,radius,hook,seat}=cargoPose(state.t)
 for(const [id,p] of [['supply',origin],['approach',{...pad,z:pad.z+state.height}]]){
  add(id,p,12.754,12.754,0,7.70,0,0,id)
  add(id+'Mast',p,1.25,1.25,7.70,12.64,0,-3.2,id)
  add(id+'Seat',p,.30,.36,7.70,11.99+seat,0,-1.50,id)
  const distance=(radius+.18-.62)/2
  add(id+'Jib',p,radius+.80,1.28,12.64,13.67,-sin(angle)*distance,cos(angle)*distance-3.2,id,angle+PI/2)
  add(id+'Hook',p,1.27,1.60,hook[2],13.15,hook[0],hook[1],id)
  for(const [i,[x,y,z]] of boxes.entries()){
   const base=state.t>=160&&id==='approach'?z-state.height:z
   add(id+'Pod'+i,p,2.80,4.60,base,base+3.60,x,y)
  }
 }

 // Apply the XYZ pendulum rotations used by the two interior lifts
 // before projecting their local boxes to the horizontal survey frame.
 const bounds=new Box3(),rotation=new Matrix4()
 function swing(id,p,x,y,z,l,w,top,bottom,group){
  bounds.min.set(-l/2,-w/2,-bottom)
  bounds.max.set(l/2,w/2,-top)
  bounds.applyMatrix4(rotation)
  const {min:a,max:b}=bounds
  add(id,p,b.x-a.x,b.y-a.y,z+a.z,z+b.z,x+(a.x+b.x)/2,y+(a.y+b.y)/2,group)
 }
 function pendulum(w,drop,amplitude){
  const w0=sqrt(MOON.g/drop)
  return amplitude*w*w/(MOON.g-drop*w*w)*(sin(w*time)-w/w0*sin(w0*time))
 }
 const hallY=-7.768+7.63*sin(.099*time),track=16.352
 wheels(add('hallBridge',plan.hall,30.1,5.84,track,track+3.30,0,hallY,'hall'),7.63*.099*cos(.099*time))
 rotation.makeRotationFromEuler(new Euler(pendulum(.099,10.04,7.63),0,0))
 swing('hallLines',plan.hall,0,hallY,track+2.61,2.11,2.73,0,10.34,'hall')
 swing('hallLoad',plan.hall,0,hallY,track+2.61,9.37,1.38,10.04,13.33,'hall')
 const x=trolleyX(time),y=bridgeY(time),rate=traverseRate
 // The projecting lamp brackets are near the middle of the bridge.
 // Only the end trucks and girders sweep along the rows of posts.
 const speed=3.6*runwayRate*cos(runwayRate*time)
 wheels(add('factoryBridge',plan.factory,plan.factory.aisle+2.40,4.128,17.262,18.55,0,y,'factory'),speed)
 for(const side of [-1,1])
  add('bridgeLight'+side,plan.factory,1.68,2.42,17.31,18.36,3.5*side,y+2.4,'factory')
 wheels(add('factoryTrolley',plan.factory,4.78,2.94,18.25,19.73,x,y,'factory'),Math.hypot(speed,4.71*rate*cos(rate*(time-6))))
 rotation.makeRotationFromEuler(new Euler(pendulum(runwayRate,7.16,3.6),-x*rate*rate/(MOON.g-7.16*rate*rate),PI/2))
 swing('factoryLines',plan.factory,x,y,18.52,1.63,1.82,0,7.46,'factory')
 swing('factoryDrum',plan.factory,x,y,18.52,2,3.5,7.16,9.53,'factory')
 const [ox,oy]=plotOffsets[1]
 add('frameHoist',plan.stages[1],4.30,.74,2.18,5.89,ox+transferX(time),oy+4.48,'lineHoist')
 add('wheelBridge',plan.stages[5],12.76,1.78,9.4,11.95,0,wheelY(time),'wheelHoist')
 add('wheelLoad',plan.stages[5],2.2,1.94,3.93,10.11,0,wheelY(time),'wheelHoist')
 wheels(add('blockGantry',plan.stages[3],7.4,2.1,.62,3.6,0,gantryY(time),'blocks'),.17)
 const swingJib=jibYaw(time)
 add('jib',plan.stages[4],6.6,.6,5.4,7.2,6.9+1.9*cos(swingJib),10.5+1.9*sin(swingJib),'jib',swingJib)
 add('jibHook',plan.stages[4],1.9,1.9,2.6,5.6,6.9+4.6*cos(swingJib),10.5+4.6*sin(swingJib),'jib')
 // Couriers between the sites: tray, stowed arm and a banked body.
 for(let i=0;i<errands.length;i++){
  const p=errandAt(i,time)
  wheels(add('courier'+i,{...p,z:futureGround(p.x,p.y)},2.14,1.66,-.05,1.6,.25),p.v)
 }
 for(const [i,p] of shops.entries()){
  const a=.24*time+i*2.37,u=-4.16+2.283*sin(a),id='shop'+i
  wheels(add(id+'Bridge',p,1.99,11.66,7.31,8.15,u,0,id),.24*2.283*cos(a))
  add(id+'Hook',p,.54,.58,4.03,7.60,u,0,id)
 }
 for(const [i,[start,v,length]] of fitters.entries()){
  const run=length-2.6,a=time*1.03/run+2.2*i,u=start+.441+run*(.5-.5*cos(a))
  const turn=.164+.44*cos(a+.7),p=plan.stages[i],id='fitter'+i,[ox,oy]=plotOffsets[i]
  wheels(add(id,p,.65,.92,.94,1.33,u+ox,v+oy,id),1.03*.5*sin(a))
  // The wide wrist collar passes over the plant row. The cassette
  // beneath it is narrower and sweeps just beside the fittings.
  function tool(label,from,to,width,low,high){
   const d=(from+to)/2
   add(id+label,p,to-from,width,low,high,u+ox+d*cos(turn),v+oy+d*sin(turn),id,turn)
  }
  tool('Shoulder',-.071,.90,.324,1.246,2.874)
  tool('Arm',.30,1.656,.630,1.680,2.874)
  tool('Jaw',1.075,1.545,.474,1.348,1.680)
 }
 for(const [i,m] of plan.cranes.entries())if(m.target&&m.target.onArm==null){
  const p=hoist(m,time),width=2*tile.tile/sqrt(3)+.11,id='crane'+i
  add(id+'Tile',p,width,width,-.07,1.99,0,0,id)
  const dx=m.target.x-p.x,dy=m.target.y-p.y
  add(id+'Lines',p,abs(dx)+.10,abs(dy)+.44,1.60,p.tip-p.z,dx/2,dy/2,id)
 }
 return out
}
