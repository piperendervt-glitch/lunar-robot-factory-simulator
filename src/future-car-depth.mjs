// A close body panel covers much of the expensive metal behind it.
// Fill only depth from the rigid parts already in this eye's draw list.
// Use their actual geometry and transform, with no proxy or depth bias.
import * as T from 'three'

function rigid(o,g,m){
 return o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&m?.isMeshPhysicalMaterial&&
  !m.transparent&&!m.transmission&&!m.alphaTest&&!m.alphaHash&&!m.alphaMap&&!m.wireframe&&
  m.depthTest&&m.depthWrite&&m.depthFunc===T.LessEqualDepth&&m.side===T.DoubleSide&&
  !m.polygonOffset&&!m.clippingPlanes?.length&&!m.displacementMap&&!m.userData.optical&&
  !g.morphAttributes.position&&g.drawRange.count>0&&(g.index||g.attributes.position).count>=12000
}

export function carDepth(root,detail,headset=false){
 const depth=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 const parts=new Set()
 let last=-1
 detail.traverse(o=>{
  if(!rigid(o,o.geometry,o.material))return
  parts.add(o)
  // The XR cut shares the opaque double-sided depth program with the
  // greenhouse. Include it in the entry queue even if the beds are hidden.
  if(headset)o.userData.depthPrograms=()=>[new T.Mesh(o.geometry,depth)]
  const before=o.onBeforeRender
  o.onBeforeRender=function(renderer,scene,camera,g,m,group){
   before.call(this,renderer,scene,camera,g,m,group)
   if(scene.userData.drive?.root!==root||!camera.isPerspectiveCamera||!!renderer.xr.isPresenting!==headset||
      headset&&(!renderer.getRenderTarget()?.samples||camera.position.distanceToSquared(root.position)>=25)||
      scene.overrideMaterial||m!==this.material||last===renderer.info.render.frame)return
   last=renderer.info.render.frame
   depth.stencilWrite=m.stencilWrite
   depth.stencilFunc=m.stencilFunc
   depth.stencilRef=m.stencilRef
   for(const item of renderer.renderLists.get(scene,0).opaque){
    const {object,material,geometry}=item
    if(!parts.has(object)||!object.layers.test(camera.layers)||!rigid(object,geometry,material))continue
    object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,object.matrixWorld)
    renderer.renderBufferDirect(camera,scene,geometry,depth,object,item.group)
   }
  }
 })
}
