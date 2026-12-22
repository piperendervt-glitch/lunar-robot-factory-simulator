import * as T from 'three'
import {specimenPaint} from './surface.mjs'
import {hardwareFinish} from './finish.mjs'
import {photoFinish,finishMode} from './photo-finish.mjs'
import {pack} from './assemblies.mjs'
import {drawModel,modelKeys,modelAliases} from './icon-models.mjs'
import {drawMaterial,materialKeys,materialGroup,materialAliases} from './icon-materials.mjs'
import {enableIcons} from './icons.mjs'

const models=new Set(modelKeys),materials=new Set(materialKeys)
export function iconObject(key,design,paint){
 if(models.has(key))return drawModel(key,design,paint)
 if(materials.has(key))return materialGroup(key,paint)??new T.Mesh(pack(()=>drawMaterial(key,design)),paint)
 throw Error('Missing object view '+key)
}

// One off-screen target on the world's context. Submit the readback before
// restoring the target, but never hold renderer state across an await.
function studio(renderer,heap){
 const size=384
 const target=new T.WebGLRenderTarget(size,size)
 target.texture.colorSpace=T.SRGBColorSpace
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size)
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10)
 const light=new T.DirectionalLight(0xfff1d9,1.85),fill=new T.DirectionalLight(0xb6d8ff,1.05)
 light.position.set(-2,-4,6);fill.position.set(4,.5,2)
 scene.add(light,fill,new T.AmbientLight(0xe4edff,.22))
 // Neutral diffuse surroundings for polished hardware. The environment
 // lights the material but never appears in the transparent background.
 const booth=new T.Scene(),wall=new T.Mesh(new T.SphereGeometry(5,32,16),new T.ShaderMaterial({
  side:T.BackSide,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;void main(){vec3 n=normalize(d);gl_FragColor=vec4(vec3(.52+.24*n.z+.34*smoothstep(.68,.9,abs(n.x))),1.);}'
 }))
 booth.add(wall)
 const pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(booth,.02).texture
 pm.dispose();wall.geometry.dispose();wall.material.dispose()
 const paint=specimenPaint()
 let ceramic
 const eye=new T.Vector3(3,-5,3).normalize()
 camera.up.set(0,0,1);camera.position.copy(eye);camera.lookAt(0,0,0)
 const frame=new T.Group()
 return async(key,design,graphics)=>{
  // The eight sintered samples use the same surface as installed blocks.
  const sample=graphics?.photoFinish&&(modelAliases[key]||key).startsWith('shape:')
   ?(ceramic??=hardwareFinish().stone(specimenPaint())):paint
  photoFinish(sample,graphics,'paint')
  const model=key==='metal:raw'?heap():iconObject(key,design,sample)
  // Bound the vertices in camera space. A world-axis box wastes most of
  // the image area on diagonal trusses, reels and thin plates.
  frame.quaternion.copy(camera.quaternion).invert()
  frame.add(model)
  frame.updateMatrixWorld(true)
  const bounds=new T.Box3(),point=new T.Vector3()
  frame.traverseVisible(o=>{
   if(o.isInstancedMesh){
    o.computeBoundingBox()
    bounds.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld))
   }else if(o.geometry){
    const pos=o.geometry.attributes.position
    for(let i=0;i<pos.count;i++)bounds.expandByPoint(point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld))
   }
  })
  const centre=bounds.getCenter(new T.Vector3()).applyQuaternion(camera.quaternion)
  const extent=bounds.getSize(new T.Vector3()),half=.54*Math.max(extent.x,extent.y)
  if(!half||!Number.isFinite(half))throw Error('Invalid mesh '+key)
  camera.left=camera.bottom=-half;camera.right=camera.top=half
  camera.far=4*(half+extent.z)
  camera.position.copy(centre).addScaledVector(eye,camera.far/2)
  camera.updateProjectionMatrix()
  const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),xr=renderer.xr.enabled
  const rgba=new Uint8Array(size*size*4)
  let read
  try{
   scene.add(model)
   renderer.xr.enabled=false
   renderer.setRenderTarget(target);renderer.setClearAlpha(0)
   renderer.clear()
   renderer.render(scene,camera)
   read=renderer.readRenderTargetPixelsAsync(target,0,0,size,size,rgba)
   // A synchronous exposure measurement may run before this fence resolves.
   // r180 rebinds its own buffer when retrieving the result.
   const gl=renderer.getContext()
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  }finally{
   scene.remove(model)
   renderer.setRenderTarget(previous);renderer.setClearAlpha(alpha);renderer.xr.enabled=xr
   const disposed=new Set()
   model.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    if(o.material!==sample)o.material?.dispose?.()
    if(o.geometry&&!disposed.has(o.geometry)){o.geometry.dispose();disposed.add(o.geometry)}
   })
  }
  await read
  for(let y=0;y<size;y++)img.data.set(rgba.subarray(4*size*y,4*size*(y+1)),4*size*(size-y-1))
  ctx.putImageData(img,0,0)
  return new Promise(resolve=>canvas.toBlob(resolve))
 }
}

export function installIcons(root,renderer,heap){
 enableIcons(!!renderer)
 if(!renderer)return
 const cache=new Map(),waiting=new Map(),pending=new Set()
 let draw,scheduled=false,bytes=0,graphics
 const schedule=()=>{
  if(!scheduled&&pending.size&&waiting.size-pending.size<4){
   scheduled=true
   requestAnimationFrame(pump)
  }
 }
 function pump(){
  scheduled=false
  const start=performance.now()
  for(const id of pending){
   if(waiting.size-pending.size>=4)break
   pending.delete(id)
   const {key,design,nodes,settings}=waiting.get(id)
   if(![...nodes].some(el=>el.isConnected)){waiting.delete(id);continue}
   draw??=studio(renderer,heap)
   draw(key,design,settings).then(blob=>{
    const url=URL.createObjectURL(blob)
    cache.set(id,url);bytes+=blob.size
    if(finishMode(settings)===finishMode(graphics))for(const node of nodes)if(node.isConnected)node.src=url
   }).catch(error=>{
    for(const node of nodes)node.remove()
    console.error(error)
   }).finally(()=>{waiting.delete(id);schedule()})
   if(performance.now()-start>5)break
  }
  schedule()
 }
 function register(node){
  const {icon,design}=node.dataset,key=modelAliases[icon]||materialAliases[icon]||icon
  const mode=finishMode(graphics),id=key+'|'+(design||'')+(mode?'|'+mode:'')
  if(cache.has(id)){node.src=cache.get(id);return}
  for(let closed=node.closest('details:not([open])');closed;closed=closed.parentElement?.closest('details:not([open])')){
   if(!closed.querySelector(':scope > summary')?.contains(node))return
  }
  if(!waiting.has(id)){
   waiting.set(id,{key,design:design&&JSON.parse(design),nodes:new Set(),settings:graphics})
   pending.add(id)
  }
  waiting.get(id).nodes.add(node)
  schedule()
 }
 const selector='img[data-icon]:not([src])'
 function scan(node){
  if(node.nodeType!==1)return
  if(node.matches(selector))register(node)
  else if(node.childElementCount)node.querySelectorAll(selector).forEach(register)
 }
 new MutationObserver(records=>{
  for(const change of records)for(const node of change.addedNodes)scan(node)
 }).observe(root,{childList:true,subtree:true})
 root.addEventListener('toggle',e=>scan(e.target),true)
 return {cache,waiting,get bytes(){return bytes},sample:__QA__?async nodes=>{
  // Benchmark a cache miss separately from frames behind the modal.
  const start=performance.now()
  for(let i=0;i<nodes.length;i+=4)await Promise.all(nodes.slice(i,i+4).map(node=>{
   const {icon,design}=node.dataset
   return draw(modelAliases[icon]||materialAliases[icon]||icon,design&&JSON.parse(design),graphics)
  }))
  return performance.now()-start
 }:null,quality(g){
  if(finishMode(g)===finishMode(graphics))return
  graphics=g
  for(const node of root.querySelectorAll('img[data-icon]')){
   node.removeAttribute('src')
   register(node)
  }
 }}
}
