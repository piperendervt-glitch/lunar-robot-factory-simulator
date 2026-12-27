import * as T from 'three'

// Each moving surface writes the residual motion after camera reprojection.
// Use the scene depth so that a train behind a window bar cannot drag it.
// Reuse the actual geometry, including the currently posed walking suits.
const vertexShader=`
 #include <common>
 #include <skinning_pars_vertex>
 uniform mat4 then,stationary;
 varying vec4 fixedPoint,movingPoint;
 void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 p=vec4(transformed,1.);
  fixedPoint=stationary*p;
  movingPoint=then*p;
  gl_Position=projectionMatrix*modelViewMatrix*p;
 }`
const fragmentShader=`
 uniform sampler2D surface;
 varying vec4 fixedPoint,movingPoint;
 void main(){
  float z=texelFetch(surface,ivec2(gl_FragCoord.xy),0).r;
  if(abs(z-gl_FragCoord.z)>max(2./16777216.,.004*(1.-z)))discard;
  if(min(fixedPoint.w,movingPoint.w)<=0.)discard;
  // UV and depth in the previous view, relative to camera motion alone.
  vec3 delta=.5*(movingPoint.xyz/movingPoint.w-fixedPoint.xyz/fixedPoint.w);
  gl_FragColor=vec4(delta,1.);
 }`

export function tourMotion(renderer){
 const scene=new T.Scene(),states=new WeakMap()
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const surface={value:null},then={value:new T.Matrix4()},stationary={value:new T.Matrix4()}
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{surface,then,stationary}})
 const oldClip=new T.Matrix4(),matrix=new T.Matrix4(),project=new T.Matrix4(),frustum=new T.Frustum()
 let sequence=0
 function submit(o){
  if(!o.isMesh||!o.material?.depthWrite||!o.material.visible||!o.geometry.drawRange.count)return
  if(o.frustumCulled&&!frustum.intersectsObject(o))return
  let entries=states.get(o)
  if(!entries)states.set(o,entries=[])
  const count=o.isInstancedMesh?o.count:1
  for(let i=0;i<count;i++){
   if(o.isInstancedMesh){
    o.getMatrixAt(i,matrix)
    matrix.premultiply(o.matrixWorld)
   }else matrix.copy(o.matrixWorld)
   let entry=entries[i]
   if(!entry)entry=entries[i]={pose:new T.Matrix4(),before:new T.Matrix4()}
   if(entry.last===sequence-1&&entry.source===o.geometry&&
     (!matrix.equals(entry.pose)||o.isSkinnedMesh)){
    if(!entry.mesh){
     const proxy=entry.mesh=o.isSkinnedMesh?new T.SkinnedMesh(o.geometry,material):new T.Mesh(o.geometry,material)
     proxy.matrixAutoUpdate=false
     proxy.frustumCulled=false
     proxy.onBeforeRender=()=>{
      then.value.multiplyMatrices(oldClip,entry.before)
      stationary.value.multiplyMatrices(oldClip,proxy.matrixWorld)
      material.uniformsNeedUpdate=true
     }
    }
    const proxy=entry.mesh
    if(o.isSkinnedMesh){
     proxy.skeleton=o.skeleton
     proxy.bindMatrix.copy(o.bindMatrix)
     proxy.bindMode=o.bindMode
     proxy.bindMatrixInverse.copy(o.bindMatrixInverse)
    }
    proxy.geometry=o.geometry
    proxy.matrix.copy(matrix)
    proxy.matrixWorldNeedsUpdate=true
    entry.before.copy(entry.pose)
    scene.add(proxy)
   }
   entry.source=o.geometry
   entry.last=sequence
   entry.pose.copy(matrix)
  }
 }
 return (roots,camera,source,previous,shift)=>{
  sequence++
  project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(project)
  for(const root of roots)root.traverseVisible(submit)
  try{
   if(!previous||!scene.children.length)return null
   oldClip.copy(previous)
   target.setSize(source.width,source.height)
   surface.value=source.depthTexture
   renderer.setRenderTarget(target)
   const e=camera.projectionMatrix.elements,x=e[8],y=e[9]
   e[8]+=2*shift[0]/source.width;e[9]+=2*shift[1]/source.height
   try{renderer.render(scene,camera)}
   finally{e[8]=x;e[9]=y}
   return target.texture
  }finally{scene.clear()}
 }
}
