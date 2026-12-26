import assert from 'node:assert/strict'
import * as T from 'three'
import {parkView} from '../src/park-view.mjs'
import {terrainMesh,ringHeight} from '../src/ground-grid.mjs'
import {solarMaps} from '../src/shadows.mjs'
import {opaque,Parts,Placement} from '../src/ray-scene.mjs'
import {inspect} from '../src/selection.mjs'

const close=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' differs from '+b)
const V=(...xyz)=>new T.Vector3(...xyz)
const scene=new T.Scene(),metal=new T.MeshStandardMaterial({vertexColors:true})
const draw=parkView({scene,metal,looseSoil:new T.MeshStandardMaterial(),base:new T.Group()})
const sun=V(0,-1,Math.tan(Math.PI/120)).normalize()
const render=(units,d=500,beam=sun)=>{
 draw(units?{park:{units}}:{},V(-d,0,17),()=>0,beam,3,[],[])
 scene.updateMatrixWorld(true)
 return scene.children.filter(o=>o.visible&&o.isMesh)
}
const machine={id:'p1',x:0,y:0,baseZ:.12,ready:true,soil:9000,panels:40}
for(const cell of ['moon','earth'])for(const [d,limit] of [[10,60000],[75,10000],[400,1000]]){
 const meshes=render([{...machine,cell}],d)
 assert.ok(meshes.every(o=>opaque(o)&&o.castShadow&&o.receiveShadow&&o.isInstancedMesh))
 let total=0,top=0
 for(const o of meshes){
  total+=o.count*o.geometry.attributes.position.count/3
  o.computeBoundingBox();top=Math.max(top,o.boundingBox.max.z)
 }
 assert.ok(total<=limit,cell+' at '+d+' m, '+total+' triangles')
 close(top,34.12)
 const face=meshes.find(o=>o.name==='park-pv40'),p=face.geometry.attributes.position
 let area=0
 for(let i=0;i<p.count;i+=3){
  const point=j=>V().fromBufferAttribute(p,i+j)
  area+=new T.Triangle(point(0),point(1),point(2)).getArea()
 }
 close(area,240);close(face.boundingBox.min.z,10.12);close(face.boundingBox.max.z,30.12)
}
{
 const field=Array.from({length:60},(_,i)=>({...machine,id:'p'+(1+i),x:60*i,y:-710}))
 const meshes=render(field),face=meshes.find(o=>o.name==='park-pv40')
 assert.equal(face.count,60)
 assert.ok(meshes.length<10)
 const revision=face.instanceMatrix.version
 render(field);assert.equal(face.instanceMatrix.version,revision)
 const objects=new Placement(0,new Parts()).update(scene)
 assert.equal(objects.missing,0)
 assert.equal(objects.list.filter(s=>s.tree.size===80&&(s.flags&1)).length,60)
 // An actual ground ray hits the seventh face 711 m away. Picking returns
 // the instance's unit id, even though the mesh is shared by all sixty.
 const ray=new T.Raycaster(V(361,0,0),sun)
 assert.equal(inspect(ray,scene).id,'p7')
 render(field,500,V(1,0,0))
 assert.ok(face.instanceMatrix.version>revision)
 assert.equal(render(null).length,0)
}
{
 const light=new T.DirectionalLight(),world=new T.Scene()
 const maps=solarMaps(world,light)
 maps(sun,true,{distance:240,shadow:2},[{...machine,y:-1290}])
 assert.ok(light.shadow.camera.far>2580)
}
{
 // Interpolate on both triangles of each band against barycentric values
 // directly from the actual rendering indices, including all four sides.
 const {mesh,xy}=terrainMesh(),p=mesh.attributes.position
 for(let i=0;i<p.count;i++)p.setXYZ(i,xy[2*i],xy[2*i+1],Math.sin(i*3.72))
 let count=0
 for(let i=mesh.index.count-3;i>0;i-=231){
  const point=j=>V().fromBufferAttribute(p,mesh.index.getX(i+j))
  const a=point(0).multiplyScalar(.3).addScaledVector(point(1),.55).addScaledVector(point(2),.15)
  if(Math.max(Math.abs(a.x),Math.abs(a.y))<50)break
  close(ringHeight(p,null,a.x,a.y,Infinity),a.z)
  count++
 }
 assert.ok(count>1000)
}
console.log('PASS 67 · tracker aperture, LOD, instanced shadows and picks, distant ground support')
