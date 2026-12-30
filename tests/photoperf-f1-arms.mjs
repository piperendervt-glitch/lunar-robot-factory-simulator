// The walking wearer's real bones, measured in metres in the suit frame.
// Grip samples use fakeHeadset.hands() axes, mirrored about the viewer.
import assert from 'node:assert/strict'
import {Vector3,Quaternion,Euler,Triangle} from 'three'
import {suitFit,suitModel} from '../src/suit-model.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {handTargets} from '../src/suit-motion.mjs'

const v=(...a)=>new Vector3(...a),down=v(0,0,-1),eye=v(0,0,1.57),rad=Math.PI/180
const rest=suitGait({},{x:0,y:0,z:0,time:0,yaw:0,ground:()=>0},suitFit)
const root=suitModel({far:true,head:true,firstPerson:true}),rig=suitRig(root,{firstPerson:true})
const base=[.22,-.23,-.26,.1,-.26],waist=[.34,-.76,-.08,0,-1.25]
const samples={
 default:[-.64,base],reach:[-.36,[.23,-.20,-.68,0,0]],face:[-.12,[.12,-.05,-.25,.25,.75],base],
 side:[-.19,[.86,-.20,0,-1.5,0]],chest:[-.95,[.11,-.33,-.19,.9,.15]],waist:[-1.17,waist],
 cross:[-.64,[-.23,-.29,-.38,-1.1,0],waist],overhead:[1.14,[.25,.48,-.1,0,1.35]],none:[-.6,null]
}
const grip=(s,h)=>{
 if(!h)return null
 const [x,y,z,yaw,pitch,roll=0]=h
 const {x:a,y:b,z:c,w}=new Quaternion().setFromEuler(new Euler(pitch,-s*yaw,roll,'YXZ'))
 return {position:{x:s*x,y,z},orientation:{x:a,y:b,z:c,w}}
}
function draw(name,left,right=left,hang=0,headPitch=0){
 const yaw=name==='side'?1.19:0,headYaw=Math.min(65*rad,yaw)
 const grips={left:grip(-1,left),right:grip(1,right)},viewer={transform:{position:v()}}
 const feet=hang?{locks:{left:{weight:hang},right:{weight:hang}}}:null
 const hands=handTargets({grips,viewer,feet},eye,headYaw-yaw,rest)
 assert.equal(rig.pose(rest,{eye,headPitch,headYaw,headset:true,...hands}).display,null)
 return hands
}
const point=name=>rig.joints[name].position.clone()
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
function angles(s){
 const shoulder=point('arm'+s),elbow=point('elbow'+s),wrist=point('hand'+s)
 const a=elbow.clone().sub(shoulder),b=wrist.clone().sub(elbow)
 close(a.length(),suitFit.upperLength)
 close(b.length(),suitFit.forearmLength)
 const raise=down.angleTo(a)/rad,flex=a.angleTo(b)/rad
 assert.ok(raise>=0&&raise<=170,'shoulder '+raise)
 assert.ok(flex>=0&&flex<=150+1e-7,'elbow '+flex)
 return {shoulder,elbow,wrist,raise,flex}
}
// The facing needs clearance, not just a joint centre outside the torso.
// Use the deformed triangles, including the pack, hoses and tilted helmet.
const body=root.userData.links.filter(l=>['hut','console','plss','hatch','helmet'].includes(l.name))
function clearance(elbow){
 const mesh=root.children[0],t=new Triangle(),p=v()
 let min=Infinity
 for(const {first,end} of body)for(let i=first;i<end;i+=3){
  mesh.getVertexPosition(i,t.a);mesh.getVertexPosition(i+1,t.b);mesh.getVertexPosition(i+2,t.c)
  min=Math.min(min,t.closestPointToPoint(elbow,p).distanceTo(elbow))
 }
 return min
}
draw('none',null)
const sockets=[point('arm-1'),point('arm1')],hanging=point('hand1')
const [mesh]=root.children,full=mesh.geometry.drawRange.count
const rows={}
for(const [name,[pitch,l,r]] of Object.entries(samples)){
 const hands=draw(name,l,r,0,pitch)
 assert.equal(mesh.geometry.drawRange.count,full)
 rows[name]=[-1,1].map((s,i)=>{
  const {shoulder,elbow,wrist,raise,flex}=angles(s)
  assert.ok(shoulder.distanceTo(sockets[i])<=.0550001)
  assert.ok(clearance(elbow)>.095,name+' hits body')
  const target=i?hands.right:hands.left
  if(target){
   const hand=rig.joints['hand'+s],sleeve=rig.joints['forearm'+s]
   assert.ok(hand.quaternion.angleTo(sleeve.quaternion)<1e-6)
   const weight=mesh.geometry.attributes.lining.getX(root.userData.links.find(l=>l.name===hand.name).first)
   const palm=v(-s*.044,0,-.096).applyMatrix4(hand.matrixWorld)
   palm.addScaledVector(mesh.material.userData.liningOffset.value,weight)
   assert.ok(palm.distanceTo(target)<.07,name+' tracking')
   if(['default','face','side','waist'].includes(name))close(palm.distanceTo(target),0)
   if(['default','chest','waist'].includes(name))assert.ok(s*elbow.x>.29&&elbow.y<wrist.y)
  }else assert.ok(wrist.z<.94&&s*wrist.x>.29)
  return [raise,flex].map(n=>n.toFixed(1)).join('/')
 }).join(' ')
}
// A roll turns the sleeve without changing the elbow or bending the wrist.
draw('default',base)
const elbow=point('elbow1'),before=rig.joints.forearm1.quaternion.clone()
draw('roll',base,[...base,.45])
close(elbow.distanceTo(point('elbow1')),0)
assert.ok(before.angleTo(rig.joints.forearm1.quaternion)>.3)
// A near hand hides its own arm in both eyes, and never removes its shadow.
draw('near',base,[.10,-.05,-.12,0,0])
assert.ok(mesh.geometry.drawRange.count<full)
mesh.onBeforeShadow()
assert.ok(mesh.geometry.drawRange.count>=mesh.geometry.index.count)
mesh.onAfterShadow()
// Tracking loss and handing a grip over to the boots both let the arm hang.
draw('lost',base,null)
close(point('hand1').distanceTo(hanging),0)
assert.equal(mesh.geometry.drawRange.count,full)
for(const h of [base,[.3,0,.22,0,0],[-.5,-.9,0,0,0],[.4,-.3,0,0,0]]){
 for(let i=0;i<=20;i++){
  draw('step',h,h,i/20)
  angles(-1);angles(1)
 }
 close(point('hand1').distanceTo(hanging),0)
}
// Sweep both controllers past the shoulders, out to the sides and above
// the helmet. Check the actual skinned sleeve as well as the bone frames:
// a flipped bisector can turn the elbow facing while the hand stays put.
const tags=['arm','elbow','forearm','hand']
const peaks={turn:0,cloth:0,elbow:0}
for(const [x,z] of [[.26,.10],[.30,.10],[.30,.25],[.48,-.18],[.65,0],[.23,-.25]]){
 const last={}
 for(let mm=-550;mm<=560;mm+=2){
  const h=[x,mm/1000,z,0,.002*mm]
  const hands=draw('lift',h)
  for(const s of [-1,1]){
   const {elbow}=angles(s)
   const target=s<0?hands.left:hands.right
   const palm=v(-s*.044,0,-.096).applyMatrix4(rig.joints['hand'+s].matrixWorld).add(mesh.userData.palmShift)
   if(x===.23&&mm>=-300&&mm<=-50)close(palm.distanceTo(target),0)
   for(const tag of tags){
    const name=tag+s,q=rig.joints[name].quaternion
    const {first,end}=root.userData.links.find(l=>l.name===name)
    const pts=[first,(first+end)>>1,end-1].map(i=>mesh.getVertexPosition(i,v()))
    const prev=last[name]
    if(prev){
     peaks.turn=Math.max(peaks.turn,q.angleTo(prev.q)/rad)
     peaks.elbow=Math.max(peaks.elbow,elbow.distanceTo(prev.elbow))
     for(let i=0;i<pts.length;i++)peaks.cloth=Math.max(peaks.cloth,pts[i].distanceTo(prev.pts[i]))
    }
    last[name]={q:q.clone(),elbow,pts}
   }
  }
 }
}
console.log('lift',peaks)
assert.ok(peaks.turn<3&&peaks.cloth<.012&&peaks.elbow<.012,JSON.stringify(peaks))
rig.dispose()
console.log('PASS F1 · headset shoulder/elbow degrees, left then right',rows)
