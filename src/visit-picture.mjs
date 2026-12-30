// The two eyes share the head's decision, never a distance from an individual pupil.
const full={sceneScale:1,aa:4}
export const roomPictures={
 home:full,control:full,works:full,cabin:full,bridge:full,
 dome:{sceneScale:.72,aa:0}
}
// The greenhouse can draw through the exterior scene or the room
// camera. In a 1:1 visit both must keep the native multisample target.
// Retain the older dome preset for saved economy selections.
export function roomPicture(name,graphics){
 return name==='dome'&&graphics.exteriorScale===1?full:roomPictures[name]
}
// The old mirror was 45% of the native viewport even when the scene
// was at 86%. Enlarge both images by the same linear ratio.
export const floorScale=picture=>.45*picture.sceneScale/.86

// The same solar disc and multisample target now cover the whole
// approach, including the pressure shell and both sides of the sill.
export const outsideSun=()=>1

export function outsidePicture(viewport,u,eye,lock,indoor){
 const f=u.frame
 // The passenger meters the Moon through the window. The picture size
 // still belongs to the cabin, even while the outdoor meter is in use.
 if(f.arrival?.inside)return Object.assign(viewport,roomPicture(f.arrival.inside,u.graphics))
 if(indoor)return Object.assign(viewport,roomPicture('dome',u.graphics))
 viewport.sceneScale=u.graphics.exteriorScale??.72
 viewport.aa=u.primeAA??u.graphics.aa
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
// Smaller presets keep a single-sample dome. At native resolution rooms and
// outdoors share the same multisample target, never two full-size copies.
export function visitTargets(renderer,make){
 let single,multi,room,session
 function release(){
  for(const t of [single,multi,room])t?.dispose()
  single=multi=room=session=null
 }
 function reserve(viewport,exterior){
  if(!session){
   session=renderer.xr.getSession()
   session.addEventListener('end',release,{once:true})
   multi=make()
   multi.samples=Math.min(4,renderer.capabilities.maxSamples)
  }
  // With a full-size dome the entire visit uses the same MSAA
  // attachment. Do not allocate the unused 72% colour/depth buffers.
  if(exterior!==1&&!single)single=make()
  for(const t of [single,multi]){
   if(!t)continue
   const scale=t===single?roomPictures.dome.sceneScale:exterior
   const w=Math.round(viewport.width*scale),h=Math.round(viewport.height*scale)
   if(t.width===w&&t.height===h)continue
   t.setSize(w,h)
   renderer.initRenderTarget(t)
  }
 }
 return (viewport,native,samples,exterior=.72)=>{
  reserve(viewport,exterior)
  if(native&&exterior!==1)return room??=make()
  if(single&&!samples&&(viewport.sceneScale??.72)===roomPictures.dome.sceneScale)return single
  return multi
 }
}
