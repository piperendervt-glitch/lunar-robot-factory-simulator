// Exercise the same detached skeleton and collar used by the film renderer.
// These are pose checks. No renderer, HMD, audio device or account required.
import assert from 'node:assert/strict'
import {Euler,Quaternion,Vector3,MathUtils} from 'three'
import {suitFit,suitModel} from '../src/suit-model.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {wearerPose} from '../src/trial-neck.mjs'
import {filmMotion,filmStance} from '../tools/film-motion.mjs'
import {sample,snapshot} from '../tools/film-sample.mjs'

const vector=(...args)=>new Vector3(...args)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const pose=suitGait({},{x:0,y:0,z:0,time:0,yaw:0,ground:()=>0},suitFit)
const saved=JSON.stringify(pose)
const root=suitModel({firstPerson:true,head:true,far:true})
root.userData.filmCut=true
const rig=suitRig(root,{firstPerson:true}),fit=wearerPose(root,rig)
const mesh=root.children[0],g=mesh.geometry,{lining}=g.attributes,[left,body]=g.userData.ranges
const {liningOffset,liningCowl}=mesh.material.userData
const bone=k=>rig.joints[k].position.clone().applyMatrix4(root.matrix)
// Top of the thigh tucks inside the waistband. Test each side in the
// actual detached-skin attributes, including the byte quantisation.
const {links}=root.userData
const {position,skinIndex,skinWeight}=g.attributes
const waist=links.find(l=>l.name==='hut').matrix.clone().invert()
for(const side of [-1,1]){
 const leg=links.find(l=>l.name==='thigh'+side)
 const inverse=leg.matrix.clone().invert()
 let seam=0
 for(let i=leg.first;i<leg.end;i++){
  const v=vector().fromBufferAttribute(position,i)
  if(v.clone().applyMatrix4(inverse).z<.04)continue
  const t=MathUtils.smoothstep(v.applyMatrix4(waist).z,-.082,-.012)
  assert.equal(links[skinIndex.getX(i)].name,'pelvis')
  assert.equal(links[skinIndex.getY(i)].name,'hut')
  near(skinWeight.getY(i),Math.round(t*255)/255)
  if(t>.5)seam++
 }
 assert.ok(seam>0)
}
const camera=(turn,pitch)=>new Quaternion().setFromEuler(new Euler(Math.PI/2+pitch,0,turn,'ZXY'))
const grip=(x,y,z)=>Object.assign(vector(x,y,z),{fingers:[.2,.4,.5,.6,.8],orientation:camera(0,0)})

function dress(height,yaw,pitch,dx=0,dy=0){
 const eye=vector(dx,dy,height),q=camera(yaw,pitch)
 const gaze=vector(0,0,-1).applyQuaternion(q)
 const bearing=Math.atan2(-gaze.x,gaze.y)
 const v={headset:true,headPitch:Math.asin(gaze.z),headYaw:bearing,pose,eye,
  left:grip(-.23,.24,-.41).add(eye),right:grip(.235,.175,-.60).add(eye)}
 const before=[...eye.toArray(),...q.toArray(),...v.left.toArray(),...v.right.toArray()]
 filmStance({body:v,eye,q,pitch:v.headPitch,bearing})
 fit(v)
 assert.deepEqual([...eye.toArray(),...q.toArray(),...v.left.toArray(),...v.right.toArray()],before)
 assert.equal(JSON.stringify(pose),saved)
 // Compare visible segment lengths. A post-skinning shift of the knee
 // used to shorten the shin even when the joint transforms were correct.
 near(liningOffset.value.length(),0)
 for(const s of [-1,1]){
  const a=name=>bone(name+s)
  near(a('arm').distanceTo(a('elbow')),suitFit.upperLength)
  near(a('elbow').distanceTo(a('hand')),suitFit.forearmLength)
  near(a('thigh').distanceTo(a('knee')),suitFit.thighLength)
  near(a('knee').distanceTo(a('boot')),suitFit.shinLength)
  near(a('boot').distanceTo(pose.feet.find(f=>f.side===s).ankle),0)
  assert.ok(a('knee').z>a('boot').z)
  if(height<1.3)assert.ok(a('knee').y>a('boot').y)
 }
 // Recess only the woven backing. The back of the neck must never enter
 // the single 96 degree lens, even in a low crouch looking sideways.
 const inverse=q.clone().invert()
 for(let i=left+body-42;i<left+body;i++){
  const id=g.index.getX(i)
  const x=mesh.getVertexPosition(id,vector()).addScaledVector(liningCowl.value,lining.getY(id))
   .applyMatrix4(root.matrix).sub(eye).applyQuaternion(inverse)
  assert.ok(x.z>=-.047||Math.abs(x.x)>=-1.111*x.z||Math.abs(x.y)>=-.625*x.z)
 }
 return v
}
for(const h of [1.10,1.35,1.57,1.81])for(const yaw of [-2.3,-1.35,0,1.35,2.3])
 for(const pitch of [-1.56,-1.38,-.32,.25,1.2])for(const [dx,dy] of [[0,0],[.15,0],[0,.13]])
  dress(h,yaw,pitch,dx,dy)
const before=dress(1.42,.15,-Math.PI/2+.01).headYaw
near(dress(1.42,.15,-Math.PI/2-.01).headYaw,before)
fit({headset:true,pose,eye:vector(0,0,1.57)})
assert.ok(liningOffset.value.y<-.30)
near(liningCowl.value.distanceTo(vector(0,-.186,.048)),0)
rig.dispose()

function take(ms,hand,seated=false,events=[]){
 const eye=[0,0,1.57],az=0
 const frame={eye,rear:eye,car:{yaw:Math.PI/2},elapsed:ms/1000}
 const point={now:ms,world:[...eye,az],events,head:[0,0,0,0,0,0,1]}
 const hands=seated&&{controllers:{right:hand},right:hand?.toArray(),left:null}
 const walk=!seated&&{pose,left:null,right:hand}
 return snapshot({frame,az,hands},walk,point,{d:vector(),q:new Quaternion()},[0,0,0])
}
const motion=filmMotion()
const initial=filmMotion()
initial(take(0,null))
const acquired=take(15,grip(.26,.2,1.37))
initial(acquired)
assert.ok(acquired.body.right.hang>.9)
const original=grip(.24,.3,1.22),coordinate=original.toArray()
const a=take(0,original)
motion(a)
const absent=take(60,null)
motion(absent)
const between=sample(a,absent,.5)
near(between.body.right.distanceTo(original),0)
assert.deepEqual(between.body.right.fingers,original.fingers)
const recovered=take(80,grip(.72,.23,1.7))
motion(recovered)
assert.ok(recovered.body.right.distanceTo(original)<=3.6*.02+1e-9)
const reset=take(90,grip(.71,.21,1.7),false,[{name:'recenter'}])
motion(reset)
near(reset.body.right.x,.71)
let idle
for(let ms=100;ms<=700;ms+=10){idle=take(ms,null);motion(idle)}
near(idle.body.right.hang,1)
assert.deepEqual(original.toArray(),coordinate)
const seat=take(800,grip(.17,.14,.6),true),source=seat.hands
motion(seat)
assert.ok(seat.hands.right[2]>=1.57-.56)
assert.equal(source.right[2],.6)
assert.deepEqual(seat.hands.controllers.right.fingers,source.controllers.right.fingers)
const lost=take(820,null,true)
motion(lost)
near(lost.hands.right[2],seat.hands.right[2])
console.log('PASS Vlog crouch, anchored boots, neck clearance, stable vertical gaze, dropped grips and seated lap')
