// A control-room eye looks through the actual outdoor scene. Keep the
// asymmetric projection supplied by the headset, including roll. Clip
// the panes before dividing by w, even with the viewer against the sill.
import * as T from 'three'
import {control} from './future-control.mjs'

const tower=new T.Matrix4().makeRotationZ(control.yaw)
// Keep the former outlook point at the centre of the forward sill,
// at the visitor's standing eye height.
tower.setPosition(new T.Vector3(0,-2.2,-1.65).applyMatrix4(tower)
 .add(new T.Vector3(control.x,control.y,control.z+control.window)))
const edge=(v,i)=>v.w+(i&1?-1:1)*v.getComponent(i>>1)
// The 16 x 10 m deck ends at y=-5. The solid base of the forward
// sill reaches to -4.68. Include a margin under the rounded join.
export function controlFloor(){
 const slab=new T.Box3(new T.Vector3(-8.02,-4.72,-.22),new T.Vector3(8.02,5.02,.01))
 const clip=new T.Matrix4(),volume=new T.Frustum()
 return eye=>{
  eye.updateWorldMatrix(true,false)
  clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  return volume.setFromProjectionMatrix(clip).intersectsBox(slab)
 }
}
// Keep the near map and both eyes live at all times. Only a stationary
// view can retain the far shadow for one intervening refresh, matching
// the tour's alternate far-map draws at intervals below 22 ms.
export function towerShadow(){
 const position=new T.Vector3(),focus=new T.Vector3()
 let previous,quality,time,elapsed,held=false
 const reset=()=>{previous=null;quality=null;held=false}
 function reuse(u,eye,aim,shadow,presenting){
  const {frame:f,graphics:g}=u
  if(!presenting||!g.tourVR||g.distance!==240||![1,2].includes(g.shadow)||u.camera||u.freeze||
     f.fade||f.car.v||!shadow.map||!shadow.autoUpdate||shadow.needsUpdate){
   reset()
   return false
  }
  // The parked car has zero speed even before the first departure.
  // Check both clocks: a seek or a replay jump may move only one.
  const dt=f.time-time,step=f.elapsed-elapsed
  held=!held&&previous===shadow.map&&quality===g&&position.equals(eye)&&focus.equals(aim)&&
   dt>0&&dt<.022&&step>0&&step<.022
  previous=shadow.map;quality=g;time=f.time;elapsed=f.elapsed
  position.copy(eye);focus.copy(aim)
  return held
 }
 return {reuse,reset}
}
export function towerWindow(panes){
 const shadow=towerShadow()
 const lens=new T.PerspectiveCamera(60,1,.055,13000)
 lens.userData.towerPane=true
 const pv=new T.Matrix4(),points=panes.map(p=>p.map(v=>new T.Vector4(...v,1)))
 const a=Array.from({length:12},()=>new T.Vector4()),b=a.map(v=>v.clone())
 const rect=new T.Vector4(),axis=new T.Vector3(),pose=new T.Matrix4()
 const centre=new T.Vector3(),look=new T.Vector3()
 function project(eye,width,height){
  // XR updates the eye transform immediately before the draw callback.
  eye.updateMatrixWorld()
  pv.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  let x=1,y=1,X=-1,Y=-1
  for(const pane of points){
   let n=4,from=a,to=b
   for(let j=0;j<n;j++)from[j].copy(pane[j]).applyMatrix4(pv)
   for(let i=0;i<5&&n;i++){
    let q=from[n-1],d=edge(q,i),m=0
    for(let j=0;j<n;j++){
     const r=from[j],e=edge(r,i)
     if((d>=0)!==(e>=0))to[m++].copy(q).lerp(r,d/(d-e))
     if(e>=0)to[m++].copy(r)
     q=r;d=e
    }
    n=m
    const swap=from;from=to;to=swap
   }
   for(let j=0;j<n;j++){
    const p=from[j],s=p.x/p.w,t=p.y/p.w
    x=Math.min(x,s);X=Math.max(X,s);y=Math.min(y,t);Y=Math.max(Y,t)
   }
  }
  if(X<=x||Y<=y)return null
  // One guard pixel for the MSAA sample pattern and one for the lens jitter.
  const l=Math.max(0,Math.floor((1+x)*.5*width)-2),r=Math.min(width,Math.ceil((1+X)*.5*width)+2)
  const low=Math.max(0,Math.floor((1+y)*.5*height)-2),high=Math.min(height,Math.ceil((1+Y)*.5*height)+2)
  const w=r-l,h=high-low
  rect.set(l,low,w,h)
  pose.multiplyMatrices(tower,eye.matrixWorld).decompose(lens.position,lens.quaternion,lens.scale)
  lens.updateMatrixWorld()
  // The distant model of the tower is batched with the surrounding
  // buildings. Clip its observation deck out of this eye only. It stays
  // in the sun maps and the service road below remains visible.
  eye.getWorldDirection(axis)
  const e=eye.position
  const near=lens.near=Math.max(.055,
   Math.abs(axis.x)*7+Math.abs(axis.y)*4.7+Math.abs(axis.z)*3.5+
   axis.y*2.2+axis.z*2.15-axis.dot(e))
  const far=lens.far
  const p=lens.projectionMatrix.copy(eye.projectionMatrix).elements
  p[0]*=width/w;p[5]*=height/h
  p[8]=(p[8]*width+2*l+w-width)/w
  p[9]=(p[9]*height+2*low+h-height)/h
  p[10]=-(far+near)/(far-near);p[14]=-2*far*near/(far-near)
  lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
  return rect
 }
 // Share the base clock, LOD decisions and sun projections across the eyes.
 function anchor(camera){
  centre.copy(camera.position).applyMatrix4(tower)
  camera.getWorldDirection(look).transformDirection(tower).add(centre)
  return {eye:centre.toArray(),target:look.toArray(),fov:camera.fov,shadow}
 }
 return {lens,project,anchor,reset:shadow.reset}
}
