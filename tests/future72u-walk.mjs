// Verify support in the drawn skeleton, not just the intended footfall.
// Distances are metres, angles below are degrees unless explicitly radians.
import assert from 'node:assert/strict'
import * as T from 'three'
import {crew,crewAt} from '../src/future-crew.mjs'
import {rockFoot,casePeriod,delivery,dutyPeriod,balance} from '../src/future-walk.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideDuration} from '../src/future-ride.mjs'
import {suitFit} from '../src/suit-model.mjs'
import {pack} from '../src/assemblies.mjs'

const {PI,sin,cos,abs,max,min,acos,atan2,hypot,sqrt}=Math
const rad=PI/180,feet=[-1,1],fps=24
const {ankleHeight,thighLength,shinLength}=suitFit
const near=(x,y,e)=>assert.ok(abs(x-y)<e,[x,y,e])
// Three hand calculations before measuring the animated walk. Flat
// ground, nominal rocker endpoints, then the loaded and free knees.
for(const [y,angle,advance,height] of [[-.096,12,-.02372,.12169],[.196,-16,.03626,.15400]]){
 const f=rockFoot({x:0,y:0,z:0,yaw:PI/2,grade:0,bank:0},angle*rad,y)
 near(f.y,advance,5e-6);near(f.z,height,5e-6)
 const tip=new T.Vector3(0,y,-ankleHeight).applyQuaternion(f.q)
 near(tip.y+f.y,y,1e-8);near(tip.z+f.z,0,1e-8)
}
const knee=d2=>acos((d2-thighLength**2-shinLength**2)/(2*thighLength*shinLength))/rad
near(knee(.589889),35.75,.01)
near(knee(.491405),59.40,.01)
near(casePeriod,2*PI*sqrt(.254/1.624),1e-8)

let minHeel=Infinity,maxHeel=0
for(const {points,prints,sample} of delivery.pair){
 const steady=points.slice(3,-3)
 const step=(steady.at(-1).s-steady[0].s)/(steady.length-1)
 const period=points.at(-1).t/(points.length-1)
 for(let j=1;j<points.length;j++){
  const length=points[j].s-points[j-1].s,angle=prints[j+1].yaw-points[j].pose.yaw
  if(j>=4&&j<points.length-3){
   near(length/step,1,.05)
   const dt=points[j].t-points[j-1].t
   assert.ok(dt>=.70&&dt<=.80&&length>=.56&&length<=.64)
  }
  near((points[j].t-points[j-1].t)/period,1,.04)
  near(prints[j+1].width,.185,.010001)
  assert.ok(abs(angle)<=4*rad)
  // Probe heel strike itself. By the first 24 Hz sample after this
  // instant the foot will already have started to roll towards flat.
  const at=points[j].t-.605*(points[j].t-points[j-1].t)+1e-8
  const f=sample(at).feet.find(f=>f.print===prints[j+1])
  assert.ok(f.pivot<0&&f.angle>=8*rad&&f.angle<=15*rad)
  minHeel=min(minHeel,f.angle/rad);maxHeel=max(maxHeel,f.angle/rad)
  if(j>points.length-4)assert.ok(length<points[j-1].s-points[j-2].s)
 }
}

// World height includes the terrain. At 96 Hz a jump in vertical
// velocity is bounded by the integral of the acceleration over 1/96 s.
const hz=96,history=[[],[]]
let down=0,up=0,maxDelta=0,frames=0
for(let frame=Math.floor(delivery.start*hz);frame<=Math.ceil((delivery.start+dutyPeriod)*hz);frame++){
 const people=crewAt(plan,frame/hz)
 for(let i=0;i<2;i++){
  const p=people[i],row=history[i]
  if(p.job){row.length=0;continue}
  const height=p.z+balance(p).hip
  if(row.length===2){
   const v0=(row[1]-row[0])*hz,v1=(height-row[1])*hz
   maxDelta=max(maxDelta,abs(v1-v0))
   down=max(down,(v0-v1)*hz);up=max(up,(v1-v0)*hz)
   frames++
   row.shift()
  }
  row.push(height)
 }
}
console.log('96 Hz belt height, m/s, m/s²',{frames,maxDelta,down,up})
assert.ok(frames>54000&&down<=1.624&&up<=2&&maxDelta<.021)

const rig=crew(plan,{mesh:fn=>new T.Mesh(pack(fn))}),eye=new T.Vector3().copy(plan.stop)
function pose(t,density=1,at=eye){
 rig.update(at,{elapsed:rideDuration()+t},{density})
 rig.root.updateMatrixWorld(true)
}
pose(43,3)
const one=rig.root.children[0],v=new T.Vector3(),q=new T.Quaternion(),identity=new T.Quaternion()
const {position,skinIndex,skinWeight}=one.geometry.attributes
const {bones,boneInverses}=one.skeleton
// Sample the actual lower hull of the overshoes, including both
// edges of the heel and toe. A sole parallel to the ground is only
// one of the configurations encountered during contact.
function probes(s){
 const index=bones.findIndex(b=>b.name==='boot'+s)
 const directions=[]
 for(const pitch of [-20,-10,-5,0,5,10,20])for(const cross of [-.045,.045])
  directions.push({pitch:Math.tan(pitch*rad),cross,h:Infinity})
 for(let i=0;i<position.count;i++){
  if(skinIndex.getX(i)!==index)continue
  v.fromBufferAttribute(position,i).applyMatrix4(boneInverses[index])
  if(v.z>-.08)continue
  assert.equal(skinWeight.getX(i),1)
  for(const a of directions){
   const h=v.z+v.y*a.pitch+v.x*a.cross
   if(h<a.h){a.h=h;a.p=v.clone()}
  }
 }
 return directions.map(a=>a.p)
}
const tread=feet.map(probes)
const lower=new T.Vector3(),upper=new T.Vector3(),inv=new T.Matrix4()
// Distance from the leg centre line to a box enclosing both the
// casing and the catches. Sampling the line at 10 mm intervals costs
// at most 0.11 mm at a 120 mm radius, by Pythagoras.
function legMargin(bone,length,radius){
 let best=Infinity
 const matrix=new T.Matrix4().multiplyMatrices(inv,bone.matrixWorld)
 for(let i=0;i<=42;i++){
  const {x,y,z}=v.set(0,0,-length*i/42).applyMatrix4(matrix)
  const d2=max(0,abs(x)-.119)**2+max(0,abs(y)-.244)**2+max(0,abs(z+.254)-.141)**2
  best=min(best,d2)
 }
 return sqrt(best)-radius-.00011
}
const readings={},minima={},maxima={}
function measure(name,d,t){
 assert.ok(Number.isFinite(d),name+' '+t)
 if(!(d>=minima[name]))minima[name]=d
 if(!(d<=maxima[name]))maxima[name]=d
}
const cache=new Map(),marks=[[],[]],moved=[0,0],previous=[],parked=new Map()
const delta=new T.Quaternion()
let slip=0,fixed=0,count=0
const t0=delivery.start
for(let frame=Math.floor(t0*fps);frame<=Math.ceil((t0+dutyPeriod)*fps);frame++){
 const time=frame/fps,people=crewAt(plan,time)
 pose(time)
 const [p,r]=people
 measure('distance',hypot(p.x-r.x,p.y-r.y),time)
 for(let i=0;i<2;i++){
  const person=people[i],mesh=rig.root.children[i],{job,side}=person
  const bone=name=>mesh.skeleton.getBoneByName(name)
  const bag=mesh.getObjectByName('case')
  const steady=person.load===1&&person.speed>.70
  const visible=time>=-60&&time<=80
  if(steady){
   const b=balance(person),body=bone('hut')
   measure('speed',person.speed,time)
   measure('sway',b.sway,time);measure('roll',b.bank/rad,time);measure('twist',b.turn/rad,time)
   measure('hip',b.hip,time)
   v.set(0,0,1).transformDirection(body.matrixWorld)
   measure('lean',Math.asin(v.x*cos(person.yaw)+v.y*sin(person.yaw))/rad,time)
   v.set(0,0,-1).transformDirection(bone('arm'+side).matrixWorld)
   measure('loadedArm',Math.asin(abs(v.x*sin(person.yaw)-v.y*cos(person.yaw)))/rad,time)
   measure('loadedElbow',bone('forearm'+side).quaternion.angleTo(identity)/rad,time)
   measure('elbow',bone('forearm'+(-side)).quaternion.angleTo(identity)/rad,time)
  }
  measure('neck',bone('helmet').quaternion.angleTo(identity),time)
  for(const joint of [...mesh.skeleton.bones,bag]){
   q.setFromRotationMatrix(joint.matrixWorld)
   const last=cache.get(joint)
   if(last){
    const change=q.angleTo(last.q)/rad
    measure('rotation',change,time)
    // Compare successive rotations in the same world frame. A reversal
    // within one sample can leave the unsigned angular speed unchanged.
    delta.copy(last.q).invert().premultiply(q)
    if(last.delta){
     measure('change',delta.angleTo(last.delta)/rad,time)
     last.delta.copy(delta)
    }else last.delta=delta.clone()
    last.q.copy(q)
   }else cache.set(joint,{q:q.clone()})
  }
  inv.copy(bag.matrixWorld).invert()
  if(!job?.free){
   lower.set(-side*.049,0,-.104).applyMatrix4(bone('hand'+side).matrixWorld)
   near(lower.distanceTo(upper.setFromMatrixPosition(bag.matrixWorld)),0,1e-7)
   parked.delete(bag)
  }else{
   const rest=parked.get(bag)
   if(rest)assert.deepEqual(bag.matrixWorld,rest)
   else parked.set(bag,bag.matrixWorld.clone())
  }
  let bottom=Infinity
  for(const x of [-.103,.103])for(const y of [-.169,.169]){
   v.set(x,y,-.395).applyMatrix4(bag.matrixWorld)
   bottom=min(bottom,v.z-futureGround(v.x,v.y))
  }
  measure('caseGround',bottom,time)
  if(job?.free)near(bottom,0,.001)
  for(const [j,s] of feet.entries()){
   const f=person.feet[j],shoe=bone('boot'+s),calf=bone('shin'+s),leg=bone('thigh'+s)
   const bend=calf.quaternion.angleTo(identity)/rad
   if(steady){
    const forward=w=>w.x*cos(person.yaw)+w.y*sin(person.yaw)
    const axis=joint=>{
     v.set(0,0,1).transformDirection(joint.matrixWorld)
     return atan2(forward(v),v.z)
    }
    const shin=axis(calf),hip=axis(bone('hut'))-axis(leg)
    v.set(0,1,0).transformDirection(shoe.matrixWorld)
    measure('hipFlexion',hip/rad,time)
    measure('ankle',(atan2(v.z,forward(v))+shin)/rad,time)
   }
   const clear=min(legMargin(leg,thighLength,.132),legMargin(calf,shinLength,.120))
   measure('caseLeg',clear,time)
   v.setFromMatrixPosition(shoe.matrixWorld)
   near(hypot(v.x-f.x,v.y-f.y,v.z-f.z),0,1e-7)
   let floor=Infinity
   for(const point of tread[j]){
    v.copy(point).applyMatrix4(shoe.matrixWorld)
    floor=min(floor,v.z-futureGround(v.x,v.y))
   }
   measure('sole',floor,time)
   const before=previous[2*i+j]
   if(f.swing){
    if(steady&&f.swing>.97)measure('midSwing',bend,time)
    measure('swing',bend,time)
   }else{
    measure(job?'work':'stance',bend,time)
    measure('contact',floor,time)
    if(visible&&before?.swing&&f.angle>0){
     marks[i].push(time)
    }
    if(before&&!before.swing){
     const y=f.pivot||before.pivot
     const distance=lower.set(0,y,-ankleHeight).applyMatrix4(shoe.matrixWorld)
      .distanceTo(upper.set(0,y,-ankleHeight).applyMatrix4(before.matrix))
     slip=max(slip,distance);fixed++
    }
   }
   previous[2*i+j]={pivot:f.pivot,matrix:shoe.matrixWorld.clone(),swing:f.swing}
  }
  if(time>=delivery.start&&time<=delivery.end)moved[i]+=person.speed/fps
 }
 count++
}
for(const name in minima)readings[name]=[minima[name],maxima[name]]
let streak=0,best=0
for(const t of marks[0]){
 streak=marks[1].some(u=>abs(t-u)<1.01/fps)?streak+1:0
 best=max(streak,best)
}
console.log('24 Hz duty',count,{...readings,minHeel,maxHeel,fixed,slip,moved,steps:marks.map(a=>a.length),best})
assert.ok(fixed>30000&&slip<.003&&best<5&&marks.every(a=>a.length>150))
near(moved[0],moved[1],.001)
function within(name,lo,hi){
 assert.ok(minima[name]>=lo&&maxima[name]<=hi,name+' '+readings[name])
}
within('speed',.70,.876);within('distance',1.6,2.6)
within('midSwing',55,65);within('swing',15,65);within('stance',15,45)
within('work',15,108);within('neck',0,.20);within('lean',8,16);within('elbow',50,80)
within('hipFlexion',-10,60);within('ankle',-10,40)
within('loadedArm',0,20);within('loadedElbow',10,20)
within('caseGround',-.001,.50);within('caseLeg',0,1)
within('contact',-.005,.012);within('sole',-.005,.12)
within('rotation',0,12);within('change',0,7)
assert.ok(maxima.sway>=.03&&maxima.sway<=.05&&minima.sway<-.03)
assert.ok(maxima.roll>=3&&maxima.roll<=5&&maxima.twist>=5&&maxima.twist<=8)
// Seeking far away, changing detail and rewinding must not alter a pose.
const capture=()=>rig.root.children.flatMap(m=>[...m.skeleton.bones,m.getObjectByName('case')].filter(Boolean)
 .map(a=>a.matrixWorld.clone()))
for(const t of [-32.25,43.533,53.2,67.32,145.2]){
 pose(t,3)
 const ref=capture()
 pose(t+99)
 pose(t+.03,1,new T.Vector3(825,-2160,-190))
 pose(t,1,new T.Vector3(825,-2160,-190))
 assert.ok(rig.root.visible)
 assert.deepEqual(capture(),ref)
}
console.log('PASS two independent walking rigs, tread contacts, case, angular limits and seeks')
