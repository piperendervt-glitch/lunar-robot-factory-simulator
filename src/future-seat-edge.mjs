// The headset's opaque rim is shaded by the depth samples under it,
// up to twelve HDR texels away. Keep the original cut for those
// samples. The two sides of the stencil share the same depth buffer,
// so a closer glove or handrail still wins exactly as in the light car.
import * as T from 'three'

export function seatEdge(seat,light,cab,crew){
 const mask=new T.Mesh(new T.CircleGeometry(1,96),new T.MeshBasicMaterial({
  colorWrite:false,depthWrite:false,depthTest:false,side:T.DoubleSide,
  stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp
 }))
 mask.renderOrder=-100
 mask.frustumCulled=false
 mask.userData.cabCaster=false
 const size=new T.Matrix4()
 mask.onBeforeRender=(renderer,scene,eye)=>{
  const target=renderer.getRenderTarget()
  if(!target?.stencilBuffer)return
  // One extra texel at each end for the outermost MSAA sample and
  // the resolve. The aperture is inscribed, never circumscribed.
  const radius=1.048-28*Math.max(.91/target.width,.94/target.height)
  mask.matrixWorld.multiplyMatrices(eye.matrixWorld,eye.projectionMatrixInverse)
   .multiply(size.makeScale(radius/.91,radius/.94,1))
 }
 seat.add(mask)

 // Materials can be shared with the distant car. Limit the stencil
 // state to this draw, including the frame's early depth fill.
 function half(o,inside){
  const before=o.onBeforeRender,after=o.onAfterRender
  o.onBeforeRender=function(r,s,c,g,m,group){
   if(r?.getRenderTarget()?.stencilBuffer){
    m.stencilWrite=true
    m.stencilFunc=T.EqualStencilFunc
    m.stencilRef=inside?1:0
   }
   before.call(this,r,s,c,g,m,group)
  }
  o.onAfterRender=function(r,s,c,g,m,group){
   m.stencilWrite=false
   m.stencilFunc=T.AlwaysStencilFunc
   m.stencilRef=0
   after.call(this,r,s,c,g,m,group)
  }
 }
 function outside(fine,low){
  const piece=low.isSkinnedMesh?new T.SkinnedMesh(low.geometry,low.material):new T.Mesh(low.geometry,low.material)
  if(low.isSkinnedMesh){
   piece.bindMode=fine.bindMode
   piece.bind(fine.skeleton,fine.bindMatrix)
   piece.boundingSphere=fine.boundingSphere
  }
  piece.receiveShadow=low.receiveShadow
  piece.userData.cabCaster=false
  half(piece,false)
  fine.add(piece)
 }
 if(cab){
  const frame=seat.children[2],old=light.children[2]
  half(frame,true)
  half(frame.children[0],true)
  outside(frame.children[0],old.children[0])
  outside(frame,old)
 }
 if(crew)for(let i=0;i<2;i++){
  const [suit,film]=seat.children[i].children
  half(suit,true)
  half(film,true)
  for(const part of suit.children)if(part.isSkinnedMesh&&!part.castShadow)half(part,true)
  outside(suit,light.children[i].children[0])
 }
}
