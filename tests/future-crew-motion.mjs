// Additional joint checks for the crossing, handover and the two
// approach posts. The long-duty tread and clearance checks remain in
// future72u-walk, future72u-people and future72u-path.
import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plan} from '../src/future-plan.mjs'
import {yardZero} from '../src/future-ride.mjs'
import {crew,crewAt} from '../src/future-crew.mjs'
import {balance,bearing,delivery} from '../src/future-walk.mjs'

const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,[x,y])
const party=crew(plan,{mesh:f=>new T.Mesh(pack(f))})
const actors=party.root.children
const bone=(j,k)=>actors[j].skeleton.getBoneByName(k)
function pose(t,vr=true){
 party.update(plan.stop,{elapsed:yardZero+t},{density:vr?1:2,tourVR:vr})
 party.root.updateMatrixWorld(true)
}
const poseOf=j=>actors[j].skeleton.bones.map(b=>b.matrixWorld.clone())
const q=new T.Quaternion(),v=new T.Vector3()
const axis=new T.Euler()
const peak=a=>a.indexOf(Math.max(...a))

// In one stride isolate the arm swing from the slower breathing and
// glances. At 0.75 s per footfall, .51/pi and .88/pi step of delay are
// 122 ms and 210 ms. The case-bearing elbow yields less than the free one.
for(const [j,p] of crewAt(plan,43).slice(0,2).entries()){
 const lift=[],bend=[],glove=[],laden=[]
 for(let i=0;i<=200;i++){
  const at={...p,phase:i/100}
  const {arms}=bearing(at,balance(at),43)
  const a=arms[1-j]
  lift.push(axis.setFromQuaternion(a.arm).x)
  bend.push(axis.setFromQuaternion(a.fore).x)
  glove.push(a.wrist)
  laden.push(axis.setFromQuaternion(arms[j].fore).x)
 }
 near((peak(bend)-peak(lift))*.0075,.122,.008)
 near((peak(glove)-peak(lift))*.0075,.210,.008)
 const flex=Math.max(...laden)-Math.min(...laden)
 assert.ok(flex>.02&&flex<.05&&Math.max(...bend)-Math.min(...bend)>6*flex)
}
// The front carrier looks east before their own boots leave the north
// tangent. Heading of the lens is measured from the actual helmet.
pose(27)
near(actors[1].rotation.z,0)
v.set(0,1,0).transformDirection(bone(1,'helmet').matrixWorld)
assert.ok(v.x>.035&&v.y>.9)

// 2.2 s for the lowering, 2.3 s for the release. Halfway times are
// 1+1.1 and 3.6+1.15 after the individual delay at either end of work.
for(const [j,wait] of [0,.72].entries())for(const sign of [1,-1]){
 const job=t=>crewAt(plan,delivery.end+(sign>0?0:206)+sign*(t+wait))[j].job
 near(job(2.1).down,.5)
 near(job(4.75).free,.5)
 near(job(1).down,0)
 assert.ok(job(1).glance>.65)
}

// Track the actual palm leaving the handle and the rests between
// inspections. The case stays behind and the feet do not move.
for(let j=0;j<2;j++){
 const side=j?1:-1,bag=actors[j].getObjectByName('case')
 const palm=bone(j,'hand'+side),shin=bone(j,'shin'+side)
 pose(delivery.end+4.4)
 const park=bag.matrixWorld.clone(),rest=poseOf(j),ref=shin.quaternion.clone()
 const ankle=bone(j,'boot'+side).matrixWorld.clone()
 const start=palm.quaternion.clone()
 let wrist=0,knee=0
 for(let k=0;k<=720;k++){
  const t=delivery.end+4.4+k/24
  pose(t)
  assert.deepEqual(bag.matrixWorld,park)
  const boot=bone(j,'boot'+side).matrixWorld.elements
  for(let i=0;i<16;i++)near(boot[i],ankle.elements[i])
  v.set(-side*.049,0,-.104).applyMatrix4(palm.matrixWorld).applyMatrix4(park.clone().invert())
  assert.ok(v.z>=-1e-6)
  wrist=Math.max(wrist,start.angleTo(palm.quaternion))
  knee=Math.max(knee,ref.angleTo(shin.quaternion))
 }
 assert.ok(wrist>.4&&knee>.12)
 pose(delivery.end+4.4,false)
 assert.deepEqual(poseOf(j),rest)
}

// The shoulder leads the salute, then elbow, then palm. While waiting,
// the two spotters continue to shift weight and ease the resting glove.
for(const j of [2,3]){
 const side=j===2?-1:1
 let salute=0,remaining=0,wrist=0,shift=0
 pose(15)
 const palm=bone(j,'hand'+side),ref=palm.quaternion.clone()
 const base=bone(j,'pelvis').position.z
 for(let k=-14*24;k<=25*24;k++){
  const t=k/24,{wave,elbow,palm:height}=crewAt(plan,t)[j].gesture
  if(!wave){near(elbow,0);near(height,0)}
  if(wave>elbow+.035&&elbow>height+.035)salute++
  if(t<15)continue
  pose(t)
  if(wave)continue
  remaining++
  wrist=Math.max(wrist,q.copy(palm.quaternion).angleTo(ref))
  shift=Math.max(shift,Math.abs(base-bone(j,'pelvis').position.z))
 }
 assert.ok(salute>8&&remaining>150&&wrist>.05&&shift>.002)
}
console.log('PASS crossing gaze, staggered unloading, arm lag, independent rests and signals')
