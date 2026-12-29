import {DepthStencilFormat,UnsignedInt248Type} from 'three'

// The two eyes share the head's decision, never a distance from an individual pupil.
const full={sceneScale:1,aa:4}
export const roomPictures={
 home:full,control:full,works:full,
 dome:{sceneScale:.72,aa:0}
}
// The old mirror was 45% of the native viewport even when the scene
// was at 86%. Enlarge both images by the same linear ratio.
export const floorScale=picture=>.45*picture.sceneScale/.86

function clearance(eye,lock){
 return Math.max(Math.abs(eye.x-lock.x)-lock.length/2,Math.abs(eye.y-lock.y)-lock.diameter/2)
}

export function outsideAA(previous,seated,eye,lock){
 // The outer sill is 10 m from the centre, beyond the 8 m lighting
 // boundary. Keep a metre of clearance on return, two going out.
 const d=clearance(eye,lock)
 return seated||(previous?d>1:d>=2)
}

// Retire this exception with the pressure shell's surface work.
// Crossfade the two visibility results between the AA thresholds.
// Shrinking the disc instead would change which blockers are found.
const lightLock=true
export function outsideSun(eye,lock){
 if(!lightLock)return 1
 const t=Math.max(0,Math.min(1,clearance(eye,lock)-1))
 return t*t*(3-2*t)
}

export function outsidePicture(viewport,u,eye,lock,indoor){
 if(indoor)return Object.assign(viewport,roomPictures.dome)
 const f=u.frame
 const seated=f.seated&&(!f.boarding||f.boarding.inSeat)
 const enabled=outsideAA(u.outsideAA,seated,eye,lock)
 u.outsideAA=enabled
 viewport.sceneScale=.72
 viewport.aa=u.primeAA??(enabled?u.graphics.aa:0)
}

// Keep the first four draws behind the hatch while uploads drain.
// A long first draw already counts towards the 0.4 s overlap. Replaying
// that time under black would unnecessarily delay the reveal.
export function revealTime(pass,dt){
 const elapsed=pass.t-.4-pass.way.hold
 pass.pictureFrames=(pass.pictureFrames??0)+1
 if(pass.pictureFrames<=4)return Math.min(0,elapsed)
 return pass.pictureTime=Math.min(elapsed,Math.max(0,pass.pictureTime??0)+dt)
}

// Single-sample and multisample HDR use different renderbuffers. Keep
// the pair across steps and window captures, but only for this XR session.
// The room target is separate, so returning outdoors never evicts the pair.
export function visitTargets(renderer,make){
 let single,multi,room,session
 function release(){
  for(const t of [single,multi,room])t?.dispose()
  single=multi=room=session=null
 }
 function reserve(viewport){
  if(!session){
   session=renderer.xr.getSession()
   session.addEventListener('end',release,{once:true})
   single=make();multi=make()
   // Outside only. The car's edge mask is local to one eye draw.
   for(const t of [single,multi])if(t.depthTexture){
    t.stencilBuffer=true
    t.resolveStencilBuffer=false
    t.depthTexture.format=DepthStencilFormat
    t.depthTexture.type=UnsignedInt248Type
   }
   multi.samples=Math.min(4,renderer.capabilities.maxSamples)
  }
  const w=Math.round(viewport.width*.72),h=Math.round(viewport.height*.72)
  for(const t of [single,multi]){
   if(t.width===w&&t.height===h)continue
   t.setSize(w,h)
   renderer.initRenderTarget(t)
  }
 }
 return (viewport,indoor,samples)=>{
  if(indoor)return room??=make()
  reserve(viewport)
  return samples?multi:single
 }
}
