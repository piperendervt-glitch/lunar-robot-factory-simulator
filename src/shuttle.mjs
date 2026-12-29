import * as T from 'three'
import {visibility} from './shuttle-visibility.mjs'
import {builder} from './cargo-lander-geometry.mjs'
import {crewFinish,registerCrew} from './shuttle-finish.mjs'
import {service} from './shuttle-service.mjs'
import {cabin} from './shuttle-cabin.mjs'
import {roof,fittings} from './shuttle-roof.mjs'
import {legs,mainEngine} from './shuttle-gear.mjs'

export {TANKS} from './shuttle-service.mjs'
export {CREW_LABELS as LABELS} from './cargo-lander-finish.mjs'

const caches=new WeakMap()
// Restrict chord error on the small circular stock. A 20 mm fastener
// needs six sides, but not the machining subdivisions of a bell or tank.
function stock(fine){
 const b=builder(fine,true)
 if(fine){
  const {rod,pipe}=b
  const count=(r,n)=>Math.min(n,r<=.04?6:r<.08?8:r<.15?12:r<.28?16:n)
  b.rod=(a,c,r,m,n=10,end=r,cap)=>rod(a,c,r,m,count(Math.max(r,end),n),end,cap)
  b.pipe=(path,r,m,n=8)=>pipe(path,r,m,count(r,n))
 }
 return b
}
// Put triangles entirely below the cabin floor and inside its circular
// perimeter at the end of the index. That cylinder is convex, so all
// three vertices being inside is sufficient. The remaining sectors can
// be clipped with the actual eye frustum, in a single indexed draw.
// No second geometry, index upload or change to the solar shadow passes.
function sectors(g){
 const p=g.attributes.position,indices=g.index.array,v=new T.Vector3()
 const slices=Array.from({length:16},()=>({box:new T.Box3(),indices:[]}))
 const below=[],step=slices.length/(2*Math.PI)
 for(let i=0;i<indices.length;i+=3){
  let x=0,y=0,under=true
  for(let j=i;j<i+3;j++){
   v.fromBufferAttribute(p,indices[j])
   x+=v.x;y+=v.y
   if(v.z>5.34||v.x*v.x+v.y*v.y>4.59**2)under=false
  }
  if(under){below.push(indices[i],indices[i+1],indices[i+2]);continue}
  const k=Math.floor((Math.atan2(y,x)+Math.PI)*step)%slices.length
  const q=slices[k]
  for(let j=i;j<i+3;j++){
   q.indices.push(indices[j])
   q.box.expandByPoint(v.fromBufferAttribute(p,indices[j]))
  }
 }
 let start=0
 for(const q of slices){
  q.first=start
  indices.set(q.indices,start)
  start+=q.indices.length
  q.end=start
  delete q.indices
 }
 indices.set(below,start)
 return slices
}
function cabinView(lower,upper,slices){
 const clip=new T.Matrix4(),view=new T.Frustum(),eye=new T.Vector3()
 let active=false
 lower.onBeforeRender=(_renderer,_scene,camera)=>{
  if(!upper.userData.unseen||lower.userData.unseen||camera.isArrayCamera)return
  eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(clip.copy(lower.matrixWorld).invert())
  if(eye.z<5.35||eye.x*eye.x+eye.y*eye.y>4.59**2)return
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(lower.matrixWorld)
  view.setFromProjectionMatrix(clip)
  let first=Infinity,end=0
  for(const q of slices)if(q.first!==q.end&&view.intersectsBox(q.box)){
   first=Math.min(first,q.first)
   end=q.end
  }
  lower.geometry.setDrawRange(end?first:0,end?end-first:0)
  active=true
 }
 lower.onAfterRender=()=>{
  if(active)lower.geometry.setDrawRange(0,Infinity)
  active=false
 }
}

function build(fine){
 const lower=stock(fine),upper=stock(fine),glass=stock(fine)
 lower.lamps=[]
 legs(lower)
 mainEngine(lower)
 service(lower)
 fittings(lower)
 cabin(upper,glass)
 roof(upper,lower.lamps)
 const surfaces=[lower,upper,glass].map((b,i)=>{
  const geometry=b.geometry(),coat=geometry.attributes.coat
  const sky=atob(visibility[+fine][i])
  // Preserve the stock hull tag (> .5) in the integral part. A new cut
  // can be generated off-line without loading any browser resources.
  if(sky.length===coat.count){
   for(let j=0;j<coat.count;j++)coat.setW(j,1+sky.charCodeAt(j)/255)
  }else if(typeof document!=='undefined')throw Error('Rebuild the S04 visibility atlas')
  return geometry
 })
 return {slices:sectors(surfaces[0]),lower:surfaces[0],upper:surfaces[1],glass:surfaces[2],lamps:lower.lamps,
  triangles:lower.triangles+upper.triangles+glass.triangles}
}

// Local metres, +Z upward, +X through the passenger hatch. Split by
// complete assemblies. The passenger room replaces the jacket, pressure
// door and roof, leaving even the tops of the outboard jets intact.
export function shuttle(kit,fine=false){
 if(!caches.has(kit))caches.set(kit,[])
 const parts=caches.get(kit)[+fine]??=build(fine),root=new T.Group()
 root.name='shuttle'
 for(const k of ['lower','upper','glass']){
  const mesh=new T.Mesh(parts[k],crewFinish(kit))
  mesh.name=k
  mesh.castShadow=mesh.receiveShadow=true
  mesh.onBeforeShadow=()=>mesh.geometry.setDrawRange(0,Infinity)
  mesh.onAfterShadow=()=>{if(mesh.userData.unseen)mesh.geometry.setDrawRange(0,0)}
  root.add(mesh)
 }
 cabinView(root.children[0],root.children[1],parts.slices)
 registerCrew(root,fine)
 root.userData={lamps:parts.lamps,triangles:parts.triangles}
 return root
}
