// Test deformed fingertips after recording and replay, at full elevation.
import assert from 'node:assert/strict'
import {Vector3,Quaternion,Euler} from 'three'
import {suitModel,suitFit} from '../src/suit-model.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {handTargets} from '../src/suit-motion.mjs'
import {handOf,padOf} from '../src/play-lines.mjs'

const root=suitModel({firstPerson:true,far:true}),rig=suitRig(root,{firstPerson:true})
const [mesh]=root.children,eye=new Vector3(0,0,1.57)
const gait=suitGait({},{time:0,x:0,y:0,z:0,yaw:0,ground:()=>0},suitFit)
function draw(trigger=0,squeeze=0,touch=false,roll=0){
 const buttons=[{value:trigger,touched:touch},{value:squeeze},{},{touched:touch}]
 const source={gamepad:{buttons,axes:[]}}
 const tracking={grips:{},viewer:{transform:{position:new Vector3()}}}
 for(const [i,key] of ['left','right'].entries()){
  const s=i*2-1
  tracking[key]=padOf(handOf(source))
  tracking.grips[key]={position:new Vector3(.25*s,.48,-.1),
   orientation:new Quaternion().setFromEuler(new Euler(1.35,0,s*roll,'YXZ'))}
 }
 rig.pose(gait,{eye,headset:true,...handTargets(tracking,eye,0,gait)})
 return [-1,1].map(s=>{
  const {digits,end}=root.userData.links.find(l=>l.name==='hand'+s)
  const inv=rig.joints['hand'+s].matrixWorld.clone().invert()
  return digits.map((first,i)=>{
   const p=new Vector3(),last=digits[i+1]??end
   for(let j=last-18;j<last;j++)p.add(mesh.getVertexPosition(j,new Vector3()))
   return p.divideScalar(18).applyMatrix4(inv)
  })
 })
}
const open=draw(),touch=draw(0,0,true),point=draw(0,1),half=draw(.5,.5),closed=draw(1,1,true)
for(let i=0;i<2;i++){
 for(let k=0;k<4;k++){
  assert.ok(open[i][k].z<-.155)
  assert.ok(open[i][k].z<half[i][k].z&&half[i][k].z<closed[i][k].z)
  assert.ok(point[i][k].distanceTo((k?closed:open)[i][k])<1e-6)
 }
 assert.ok(touch[i][0].distanceTo(open[i][0])>.008)
 assert.ok(touch[i][4].distanceTo(open[i][4])>.02)
 assert.ok(touch[i][1].distanceTo(open[i][1])<1e-6)
}
const rad=Math.PI/180
for(const sign of [-1,1]){
 let prev=null
 for(let k=0;k<=115;k++){
  draw(0,0,false,k*sign*rad)
  const angles=[-1,1].map(s=>{
   const q=name=>rig.joints[name+s].quaternion
   const d=q('arm').clone().invert().multiply(q('hand'))
   return Math.atan2(2*d.z*d.w,d.w*d.w-d.z*d.z)*sign*s
  })
  if(prev)angles.forEach((a,i)=>assert.ok(a>=prev[i]-.0001&&a-prev[i]<.025))
  prev=angles
 }
 assert.ok(prev.every(a=>a>1.3))
}
rig.dispose()
console.log('PASS mirrored overhead grip, trigger, touch and axial rotation')
