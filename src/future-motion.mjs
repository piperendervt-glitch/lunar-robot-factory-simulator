import * as T from 'three'

// The visible seated garments have split seams for normals, paint
// and dust. The motion pass uses just position and the four joint /
// weight pairs. Index identical inputs without touching the eye mesh.
const cuts=new WeakMap()
export function indexRiderMotion(g){
 if(cuts.has(g))return cuts.get(g)
 const {position,skinWeight,skinIndex}=g.attributes
 const packed=a=>a.itemSize===4&&a.array instanceof Uint8Array&&a.array.byteOffset%4===0
 if(g.index||!packed(skinIndex)||!packed(skinWeight))return g
 const word=a=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.count)
 const p=position.array,bone=word(skinIndex),weights=word(skinWeight)
 const keys=new Uint32Array(65536),indices=new Uint32Array(position.count)
 for(let i=0;i<position.count;i++){
  const j=i*3,x=p[j],y=p[j+1],z=p[j+2]
  const hash=((x*32768|0)^Math.imul(8191,y*32768|0)^Math.imul(421,z*32768|0))&65535
  const k=keys[hash]-1
  // A collision may leave a duplicate but cannot merge two seams.
  if(k>=0&&x===p[k*3]&&y===p[k*3+1]&&z===p[k*3+2]&&bone[i]===bone[k]&&weights[i]===weights[k])
   indices[i]=k
  else{indices[i]=i;keys[hash]=i+1}
 }
 const cut=new T.BufferGeometry().setIndex(new T.BufferAttribute(indices,1))
 for(const name of ['position','skinIndex','skinWeight'])cut.setAttribute(name,g.attributes[name])
 cut.drawRange=g.drawRange
 cuts.set(g,cut)
 return cut
}

// Reproject the same material point on both poses, including its cloth
// weights. Keep the old palette in mesh space: the walkers have attached
// bones in world metres, the seated crew detached bones in suit metres.
// The tour rigs have 24 links, plus five finger joints for the driver.
const joints=32
function remember(mesh,entry,scratch){
 const {bones,boneInverses}=mesh.skeleton
 if(bones.length>joints)throw new RangeError('Tour motion palette exceeded')
 const out=entry.previous??new Float32Array(16*joints)
 entry.previous=entry.current
 entry.current=out
 for(let i=0;i<bones.length;i++){
  scratch.multiplyMatrices(mesh.bindMatrixInverse,bones[i].matrixWorld)
   .multiply(boneInverses[i]).multiply(mesh.bindMatrix).toArray(out,16*i)
 }
}

const vertexShader=`
 #include <common>
 #include <skinning_pars_vertex>
 #ifdef USE_SKINNING
  uniform mat4 prior[${joints}];
 #endif
 uniform mat4 then,stationary;
 varying vec4 fixedPoint,movingPoint;
 void main(){
  vec4 p=vec4(position,1.);
  #ifdef USE_SKINNING
   // Most vertices follow just one rigid link. Avoid the extra
   // texture fetches for bones with zero influence on either frame.
   vec4 base=bindMatrix*p;
   vec4 current=vec4(0.),old=vec4(0.);
   for(int i=0;i<4;i++){
    if(skinWeight[i]>0.){
     current+=getBoneMatrix(skinIndex[i])*base*skinWeight[i];
     old+=prior[int(skinIndex[i])]*p*skinWeight[i];
    }
   }
   p.xyz=(bindMatrixInverse*current).xyz;
   movingPoint=then*vec4(old.xyz,1.);
  #else
   movingPoint=then*p;
  #endif
  fixedPoint=stationary*p;
  gl_Position=projectionMatrix*modelViewMatrix*p;
 }`
const fragmentShader=`
 uniform sampler2D surface;
 uniform bool walking;
 varying vec4 fixedPoint,movingPoint;
 void main(){
  float z=texelFetch(surface,ivec2(gl_FragCoord.xy),0).r;
  if(abs(z-gl_FragCoord.z)>max(2./16777216.,.004*(1.-z)))discard;
  if(min(fixedPoint.w,movingPoint.w)<=0.)discard;
  // UV and depth in the previous view, relative to camera motion alone.
  vec3 delta=.5*(movingPoint.xyz/movingPoint.w-fixedPoint.xyz/fixedPoint.w);
  gl_FragColor=vec4(delta,walking?.5:0.);
 }`

export function tourMotion(renderer){
 const scene=new T.Scene(),states=new WeakMap()
 // Three clears solid scene backgrounds to opaque black. Tag a
 // moving surface even when a planted heel has zero velocity.
 scene.background=new T.Color(0)
 const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const surface={value:null},then={value:new T.Matrix4()},stationary={value:new T.Matrix4()}
 const prior={value:null},walking={value:false},scratch=new T.Matrix4()
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{surface,then,stationary,prior,walking}})
 const oldClip=new T.Matrix4(),matrix=new T.Matrix4(),project=new T.Matrix4(),frustum=new T.Frustum()
 let sequence=0,cinematic=false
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
   if(o.isSkinnedMesh)remember(o,entry,scratch)
   if(entry.last===sequence-1&&entry.source===o.geometry&&
     (!matrix.equals(entry.pose)||o.isSkinnedMesh)){
    if(!entry.mesh){
     const proxy=entry.mesh=o.isSkinnedMesh?new T.SkinnedMesh(o.geometry,material):new T.Mesh(o.geometry,material)
     proxy.matrixAutoUpdate=false
     proxy.frustumCulled=false
     proxy.onBeforeRender=()=>{
      then.value.multiplyMatrices(oldClip,entry.before)
      stationary.value.multiplyMatrices(oldClip,proxy.matrixWorld)
      if(o.isSkinnedMesh)prior.value=entry.previous
      // The case follows the walker's root, but has its own pose.
      // The car already receives a separate vehicle exposure.
      walking.value=o.bindMode===T.AttachedBindMode||o.parent?.bindMode===T.AttachedBindMode
      material.uniformsNeedUpdate=true
     }
    }
    const proxy=entry.mesh
    if(o.isSkinnedMesh){
     // Even with frustum culling off, Three needs a centre for sorting.
     // The motion draw shares the suit's pose and local coordinates.
     // Reuse its bounds rather than skinning every vertex on first sight.
     if(cinematic&&o.boundingSphere)proxy.boundingSphere=o.boundingSphere
     proxy.skeleton=o.skeleton
     proxy.bindMatrix.copy(o.bindMatrix)
     proxy.bindMode=o.bindMode
     proxy.bindMatrixInverse.copy(o.bindMatrixInverse)
    }
    proxy.geometry=o.isSkinnedMesh?cuts.get(o.geometry)??o.geometry:o.geometry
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
  cinematic=!!camera.userData.cinematic
  sequence++
  project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(project)
  for(const root of roots)root.traverseVisible(submit)
  for(const root of camera.userData.controls??[])root.traverseVisible(submit)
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
