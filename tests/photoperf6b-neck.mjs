// Test the displayed torso, not the heading requested by the walking controls.
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {suitFit} from '../src/suit-model.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {ownSuit} from '../src/trial-suit.mjs'

const rad=Math.PI/180,X=new Vector3(1,0,0),Z=new Vector3(0,0,1)
const suit=ownSuit(),{root}=suit,[mesh]=root.children
const [g]=root.userData.visitGeometry(new EventTarget())
const [left,body]=g.userData.ranges
const pose=suitGait({},{time:0,x:810,y:-1928.35,z:-192.75,yaw:1.45,ground:()=>-192.75},suitFit)
const eye=new Vector3(pose.x,pose.y,pose.z+1.57)
const joint=name=>root.matrix.clone().multiply(mesh.skeleton.getBoneByName(name).matrixWorld)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const close=n=>assert.ok(Math.abs(n)<1e-8,n)
const atRest=s=>new Vector3(s*.28,-.05,-.75).add(eye)
const rest={pose,eye,headset:true,left:atRest(-1),right:atRest(1)}
const original=structuredClone(pose)
suit.wear({...rest})
const legs=mesh.skeleton.bones.filter(b=>/^(pelvis|thigh|knee|shin|boot)/.test(b.name))
 .map(b=>[b.name,joint(b.name).elements])

// Evaluate the same skinned vertices and liner displacements used by
// the colour pass. Find a separating plane for the entire collar cap
// in each of the two asymmetric frusta from fake-headset.js.
const v=new Vector3(),curve=new Vector3(0,-.186,.048)
function project(i,yaw,pitch,centre){
 const j=g.index.getX(i),a=g.attributes.lining
 mesh.getVertexPosition(j,v)
 v.addScaledVector(mesh.material.userData.liningOffset.value,a.getX(j)).addScaledVector(curve,a.getY(j))
 return v.applyMatrix4(root.matrix).sub(centre).applyAxisAngle(Z,-yaw).applyAxisAngle(X,-pitch)
}
function check(yaw,pitch,centre=eye,lean=0){
 const frame={...rest,pose:{...pose,lean},headYaw:yaw,headPitch:pitch,eye:centre}
 suit.wear(frame)
 assert.equal(frame.display,null)
 const m=joint('hut').elements,heading=Math.atan2(-m[4],m[5]),tilt=Math.asin(m[6])
 const gaze=pose.yaw+yaw
 assert.ok(Math.abs(wrap(gaze-heading))<=70*rad+1e-8)
 assert.ok(Math.abs(pitch-tilt)<=75*rad+1e-8)
 if(Math.abs(yaw)<=65*rad&&Math.abs(pitch)<.2)close(wrap(heading-pose.yaw))
 for(const [name,base] of legs)joint(name).elements.forEach((n,i)=>close(n-base[i]))
 for(const s of [-1,1]){
  const planes=Array(5).fill(-Infinity)
  for(let i=left+body-42;i<left+body;i++){
   const {x,y,z}=project(i,gaze,pitch,centre),u=x-s*.032
   const d=[y-.047,z+1.43*y,y-z,u+(s<0?1.38:.84)*y,(s<0?.84:1.38)*y-u]
   for(let j=0;j<5;j++)planes[j]=Math.max(planes[j],d[j])
  }
  assert.ok(Math.min(...planes)<0,'collar in eye '+s+' at '+[yaw,pitch])
 }
 return heading
}

for(const s of [-1,1])for(const degrees of [90,155,180]){
 const yaw=s*degrees*rad
 for(const pitch of [-.17,-.03]){
  check(yaw,pitch)
  // With both arms hanging low, even the top of the short upper sleeve
  // must remain in the bottom fifth of the view or outside it.
  for(const first of [0,left+body])for(let i=first;i<first+756;i++){
   const {y,z}=project(i,pose.yaw+yaw,pitch,eye)
   assert.ok(z<(1-.8*2.43)*y)
  }
 }
 for(const pitch of [-89*rad,0,89*rad]){
  const heading=check(yaw,pitch)
  const grip=side=>{
   const point=new Vector3(side*.22,.26,-.23).applyAxisAngle(Z,heading).add(eye)
   point.orientation=new Quaternion().setFromAxisAngle(Z,heading)
   return point
  }
  const hands=[grip(-1),grip(1)]
  suit.wear({...rest,left:hands[0],right:hands[1],headYaw:yaw,headPitch:pitch})
  for(const [i,side] of [-1,1].entries()){
   const palm=new Vector3(-side*.044,0,-.096)
   palm.applyMatrix4(mesh.skeleton.getBoneByName('hand'+side).matrixWorld)
   palm.add(mesh.userData.palmShift).applyMatrix4(root.matrix)
   close(palm.distanceTo(hands[i]))
  }
 }
}
for(const up of [-.6,0,.25])for(const yaw of [-155,-65,0,65,155])for(let p=-90;p<=90;p+=5)
 check(yaw*rad,p*rad,eye.clone().add(new Vector3(.25,-.24,up)),8*rad)
assert.deepEqual(pose,original)
suit.wear({...rest,headset:false,headYaw:Math.PI,headPitch:-1.55})
close(wrap(root.rotation.z-pose.yaw))
close(root.rotation.x)
close(root.rotation.y)
console.log('PASS P6b · XR neck limits, both collar frusta, tracking and unchanged legs')
