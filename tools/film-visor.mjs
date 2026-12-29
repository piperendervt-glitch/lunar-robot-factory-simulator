// Visor sheets are written once per tracked picture. Draw their existing
// ink as another eye. Advancing a second visor would also advance the
// wearer's clock and the gaze, page and warning timers during a take.
import {Matrix4,PerspectiveCamera} from 'three'
import {visorHud as headset} from '../src/visor-hud.mjs'
import {walkOverlay} from '../src/vr-walk-view.mjs'
export {nextPage} from '../src/visor-hud.mjs'

const sheets=new WeakMap(),centre=new PerspectiveCamera(),m=new Matrix4(),cues=walkOverlay()
export function visorHud(display=headset()){
 return {...display,draw(renderer,cam,v,rig,pose,params){
  display.draw(renderer,cam,v,rig,pose,params)
  if(params.first)sheets.set(v,{display,rig,pose})
 }}
}

export function hud(renderer,cam,helmet){
 const sheet=sheets.get(helmet)
 if(!sheet)return
 const {display,rig,pose}=sheet
 // The sheets already carry the measured lag relative to the head.
 // Keep that angle when the tracked camera is interpolated or smoothed.
 m.fromArray(pose.transform.matrix).premultiply(rig).decompose(centre.position,centre.quaternion,centre.scale)
 centre.projectionMatrix.copy(cam.projectionMatrix)
 centre.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
 centre.updateMatrixWorld()
 const v={...helmet,tracking:{...helmet.tracking,dim:0}}
 display.draw(renderer,centre,v,rig,pose,{first:false})
 cues(renderer,centre,v,rig,pose)
}
