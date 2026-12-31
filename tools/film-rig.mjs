// Adapter for the two renderers (the excursion and the baked rooms).
// The live path runs once per input, even between output pictures or
// when resuming. A film sample must never call the input path again.
import {helmetView as headset} from '../src/helmet.mjs'
import {suitModel as model} from '../src/suit-model.mjs'
import {ownSuit as suit} from '../src/trial-suit.mjs'
import {helmetAirView} from '../src/helmet-air-view.mjs'
export {soilSuit} from '../src/suit-model.mjs'
export {litGrips} from '../src/trial-suit.mjs'

// The same first-person pattern at its full cut. The wearer keeps the
// tracked material (including light in the shadow of the torso).
export function suitModel(options){
 const root=model({...options,far:false})
 root.userData.filmCut=true
 return root
}
export function ownSuit(...args){
 const s=suit(...args)
 return {...s,light:(xr,install)=>s.light(xr||!!filming,install)}
}

let filming=false
const rigs=new WeakMap()
export function helmetView(scene,renderer){
 const live=headset(scene,renderer)
 let air
 const rig={
  ...live,
  step(w,u,dt){return u.shot?u.shot.body:live.step(w,u,dt)},
  position(w,u){return u.shot?u.shot.eye:live.position(w,u)},
  update(w,u,cam,dt,light){
   if(!u.shot)return live.update(w,u,cam,dt,light)
   const {eye,q,fov,bearing,pitch,breath}=u.shot
   cam.position.copy(eye);cam.quaternion.copy(q)
   cam.fov=fov;cam.aspect=16/9
   cam.updateProjectionMatrix()
   if(!scene.userData.lensHood&&u.filmSample){
    // Exterior samples use sensor.mjs's fixed-exposure film projection.
    const m=cam.projectionMatrix
    m.elements[8]+=2*u.filmSample.x/innerWidth
    m.elements[9]+=2*u.filmSample.y/innerHeight
    cam.projectionMatrixInverse.copy(m).invert()
   }
   cam.updateMatrixWorld()
   if(breath!=null){
    air??=helmetAirView(scene)
    air.place(eye,u.shot.body?.pose.yaw??bearing,bearing,pitch)
    // The headset's film sees the shadow-tested beam. The desktop
    // approximation to daylight would make breath glow in shadow.
    // A baked room keeps the measured irradiance from its own probe.
    if(light&&scene.userData.lensHood)light={...light,around:[0,0,0]}
    air.update(u.filmSample?.hold?0:dt,{light,flow:breath})
   }else air?.hide()
  },
  draw(u,cam,render){
   if(u.shot)return
   return live.draw(u,cam,render)
  },
  // The helmet normally samples snap turns in step and dispatches the
  // button edges in draw. Give it its original two eyes, but no expensive
  // scene passes. Motion, poses, controls and stance run at the logged dt.
  input(u,dt,cam){
   const w=u.walker.w,body=live.step(w,u,dt)
   if(body)u.frame.eye=live.position(w,u).toArray()
   cam.position.set(...(u.frame.eye||u.frame.rear))
   // Update the visor data, without integrating a second copy of the fog.
   live.update(w,u,cam,0)
   live.draw(u,cam,()=>{})
   globalThis.helmetAir?.hide()
  }
 }
 rigs.set(scene,rig)
 return rig
}

// Interpose only on the QA replay's draw calls. Preparation and window
// captures still use the scene's own draw closure. Restore it on exit.
export function reader(view){
 const {draw,camera,scene}=view,rig=rigs.get(scene)
 if(!rig)throw Error('Use the page built with --film')
 view.draw=(u,dt)=>rig.input(u,dt,camera)
 return {draw,restore(){view.draw=draw}}
}

export async function onScreen(renderer,fn){
 const xr=renderer.xr,{enabled,isPresenting}=xr,target=renderer.getRenderTarget()
 xr.enabled=xr.isPresenting=false
 filming=true
 try{
  renderer.setRenderTarget(null)
  if(renderer.domElement.width!==innerWidth||renderer.domElement.height!==innerHeight){
   renderer.setPixelRatio(1)
   renderer.setSize(innerWidth,innerHeight,false)
  }
  return await fn()
 }finally{
  renderer.setRenderTarget(target)
  xr.enabled=enabled;xr.isPresenting=isPresenting
  filming=false
 }
}
