// The gait can still be turning on planted feet after a rapid XR turn.
// Move only what the waist carries, without altering the walk or the view.
import * as T from 'three'
import {suitFit} from './suit-model.mjs'

const rad=Math.PI/180
const rise=1.57-suitFit.hipHeight-suitFit.waist

export function wearerPose(root,rig){
 const legs=Object.values(rig.joints).filter(j=>/^(pelvis|thigh|knee|shin|boot)/.test(j.name))
 const base=new T.Matrix4(),local=new T.Matrix4(),world=new T.Matrix4()
 const yawPitch=new T.Euler(0,0,0,'ZXY'),pivot=new T.Vector3(),inverse=new T.Quaternion()
 let turned=false
 function hand(grip){
  if(!grip)return grip
  const p=grip.clone().applyMatrix4(world)
  if(grip.orientation)p.orientation=grip.orientation.clone().premultiply(inverse)
  p.fingers=grip.fingers
  p.hang=grip.hang
  return p
 }
 return body=>{
  const {pose,headYaw=0,headPitch=0}=body
  // Restore the gait's upright frame before solving the next pair of soles.
  if(turned){root.rotation.set(0,0,0);turned=false}
  if(!body.headset)return rig.pose(pose,body)
  // A bent neck has less room to swivel. Keep the usual 65 degree
  // follow range when looking ahead, then narrow it towards the poles.
  const side=70*rad*Math.cos(headPitch)
  const yaw=headYaw-T.MathUtils.clamp(headYaw,-side,side)
  // When the eye lifts above its fitted height the collar enters the
  // lower field earlier. Allow for that angle and the forward lean.
  const extra=Math.max(0,(body.eye?.z??0)-pose.z-pose.hip-suitFit.waist-rise)
  const lower=-75*rad+Math.atan2(extra,rise)
  const upper=75*rad-suitFit.lean*rad-pose.lean
  const beyond=headPitch-T.MathUtils.clamp(headPitch,lower,upper)
  // A single film lens needs less visor clearance than the XR pair.
  // Keep the yoke attached to the waist when looking at the boots.
  const pitch=body.film?T.MathUtils.clamp(beyond,-.105,.105):beyond
  if(!yaw&&!pitch)return rig.pose(pose,body)

  // Solve the legs in the gait frame. The second pass skips the legs and
  // sees the tracked eye and grips from the turned upper body's frame.
  rig.pose(pose,{headset:true})
  const waist=rig.joints.hut.position
  local.makeRotationFromEuler(yawPitch.set(pitch,0,yaw))
  local.setPosition(pivot.copy(waist).applyMatrix4(local).negate().add(waist)).invert()
  world.copy(root.matrix).multiply(local).multiply(base.copy(root.matrix).invert())
  inverse.setFromRotationMatrix(world)
  const result=rig.pose({...pose,feet:[]},{...body,headYaw:headYaw-yaw,headPitch:headPitch-pitch,
   eye:body.eye?.clone().applyMatrix4(world),left:hand(body.left),right:hand(body.right)})
  root.position.applyMatrix4(world.invert())
  root.quaternion.premultiply(inverse.invert())
  root.updateMatrix()
  turned=true
  // The skeleton is detached. Express the solved legs in the new frame
  // so the original world positions and orientations stay exact.
  inverse.setFromRotationMatrix(local)
  for(const leg of legs){
   leg.position.applyMatrix4(local)
   leg.quaternion.premultiply(inverse)
   leg.updateMatrixWorld()
  }
  return result
 }
}
