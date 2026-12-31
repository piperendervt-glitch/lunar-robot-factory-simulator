import * as T from 'three'
import {blockTile} from './future-blocks.mjs'
import {futureGround,plan} from './future-plan.mjs'

// Collect surveyed stock, independently of the current camera's clipping,
// LOD and town-sector switches. Keep the live depth draws for receivers
// on machines, windows and people. Never reparent display objects.
export function sunStock(scene,models,terrain,works,tag,late=false){
 const stock=[],unique=new Set(),loose=[]
 function add(o,include=true,dz=0,live=false){
  if(!o?.isMesh||o.isSkinnedMesh||o.geometry.isInstancedBufferGeometry||o.customDepthMaterial&&!o.customDepthMaterial.userData.surveyed)return
  if(!live)tag(o)
  if(!late&&include&&!unique.has(o)&&(!o.isInstancedMesh||o.count)){
   unique.add(o)
   if(!dz)stock.push(o)
   else{
    // The display bends the distant field around the current eye.
    // A survey made during descent must still use the height that the
    // lander, its pad and the terminal share at touchdown.
    const matrixWorld=o.matrixWorld.clone()
    matrixWorld.elements[14]+=dz
    stock.push(Object.assign(Object.create(o),{matrixWorld}))
   }
  }
 }
 if(!late)scene.updateMatrixWorld(true)
 tag(terrain)
 for(const root of [models.terraces,models.signs,models.shells,...models.fleet.children.slice(1)]){
  root.traverse(o=>{
   if(!o.isMesh)return
   // The lining never casts. Individual plate runs remain available
   // even when the whole row has been replaced by an instance batch.
   const plate=root===models.shells&&o.parent!==root&&o.parent.children[1]===o
   const row=root===models.shells&&o.isInstancedMesh&&!o.name
   if(plate||o.castShadow)add(o,plate||(!row&&o.visible))
  })
 }
 // The two leaves have separate transforms and never join the survey.
 const lock=models.airlock
 add(lock.children[0])
 add(lock.children[1])
 add(lock.children.at(-1),false)
 for(const o of lock.children)if(o.material===terrain.material)add(o)
 const concourse=models.concourse
 for(const o of concourse.children){
  if(o.name==='tube'&&o.userData.solarStock||['columns','floodlights'].includes(o.name))add(o)
  else if(o.name==='serviceRun'||o.name==='sleeves')add(o,false)
 }
 if(!scene.userData.cinematic)add(scene.getObjectByName('lookoutRail'))
 add(models.domes.children[0])
 add(models.train.children[0])
 add(models.train.children[1],false)
 for(const o of models.equipment.children)if(['cranes','carriers','pavers','heads'].includes(o.name))add(o)
 for(const o of models.docks.children){
  if(o.name==='hallFittings'){
   for(const part of o.children)if(part.castShadow&&!['hallCrane','hallLoad'].includes(part.name))add(part)
  }else if(o.name==='vestibule'||o.name==='greenhouseEnd'){
   for(const part of o.children)if(part.castShadow)add(part)
  }else if(o.castShadow&&o.name!=='boarder')add(o,!o.isInstancedMesh)
 }
 // Distant diggers share a batch with moving units during the ride.
 // Take the parked rigs from the original parts, even while batched.
 for(const o of models.excavators.children){
  if(o.userData.parkedFrom)add(o,false)
  const id=/^heavy-(\d+)-/.exec(o.name)?.[1]
  if(id&&plan.excavators[id-1]?.moving===false)add(o,o.visible||!!o.userData.batched)
 }
 // One rover leaves its berth. Exclude it even on a date change
 // while it is temporarily sharing an instance buffer with the rest.
 for(const o of models.equipment.children)if(o.name==='rovers'&&o.isInstancedMesh){
  add(o,false)
  if(late||!o.count)continue
  const m=new T.Matrix4(),p=plan.rovers[0]
  const fixed=new T.InstancedMesh(o.geometry,o.material,o.count)
  fixed.count=0
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m)
   if(Math.hypot(m.elements[12]-p.x,m.elements[13]-p.y)>.1)fixed.setMatrixAt(fixed.count++,m)
  }
  fixed.matrixWorld.copy(o.matrixWorld)
  loose.push(fixed)
  if(fixed.count)stock.push(fixed)
 }
 const fixed=new Set()
 works.traverse(o=>{
  if(o.name==='distantStock')add(o,false)
  if(o.name==='workshop'){
   add(o.children[0])
   fixed.add(o.children[0].geometry)
  }
  if(['shed','spliceRack','trussLine','driveBench','blockYard','paverBay','wheelRack','deliveredPlates','inspectionTrays'].includes(o.name))add(o)
 })
 works.traverse(o=>{if(o.isInstancedMesh&&fixed.has(o.geometry))add(o,false)})
 const field=models.field
 for(const group of field.children){
  if(group.name==='depot'||group.name==='relay'){
   for(const part of group.children)if(part.name==='silhouette'||part.name==='assembly')add(part,part.name==='silhouette')
  }
  if(group.name==='towers'||group.name==='driver'){
   group.traverse(o=>{if(o.castShadow)add(o,o.visible&&o.parent.visible)})
  }
  if(group.name==='lander')group.traverse(o=>{
   // In the live depth map this large hull can hide the nearer
   // passenger bridge. Discarding that texel would erase both shadows.
   if(o.castShadow)add(o,o.visible&&o.parent.visible,plan.lander.z-group.position.z,true)
  })
  if(group.name==='pads')for(const [i,pad] of group.children.entries()){
   const dz=plan.pads[i].z-pad.position.z
   pad.traverse(o=>{
    if(['berm','berm-detail','stand','flood-frames'].includes(o.name))add(o,o.name!=='berm-detail',dz)
   })
  }
 }
 if(models.arrival?.visible)models.arrival.traverse(o=>{
  if(['tube','tube-first','tube-bend'].includes(o.name))add(o)
  if(['hall','sleeve-c'].includes(o.parent?.name))add(o,o.name==='low')
 })
 // Tiny clods are generated with each new tyre survey. Keep those in
 // the live pass, but include permanent boulders even behind the viewer.
 add(scene.getObjectByName('ridge-fractures'))
 const rocks=scene.getObjectByName('ejecta').children.slice(1)
 for(const o of rocks)add(o,false)
 return {stock,rocks,loose}
}

export function rockStock({rocks,stock,loose},sun){
 const pieces=rocks.map(()=>[])
 for(let i=65;i<78;i++)for(let j=-182;j<-140;j++){
  for(const p of blockTile(plan,sun,i,j))pieces[p.kind].push(p)
 }
 for(const [i,group] of pieces.entries()){
  if(!group.length)continue
  const g=rocks[i].geometry
  const mesh=new T.InstancedMesh(g,rocks[i].material,group.length)
  const matrix=new T.Matrix4()
  for(const [k,p] of group.entries()){
   const z=futureGround(p.x,p.y)
   const up=new T.Vector3(z-futureGround(p.x+.1,p.y),z-futureGround(p.x,p.y+.1),.1).normalize()
   const x=new T.Vector3(p.c,p.s,-(p.c*up.x+p.s*up.y)/up.z).normalize()
   matrix.makeBasis(x,new T.Vector3().crossVectors(up,x),up)
   matrix.scale(new T.Vector3(p.d,p.d*p.aspect,p.h/g.boundingBox.max.z))
   mesh.setMatrixAt(k,matrix.setPosition(p.x,p.y,z))
  }
  stock.push(mesh)
  loose.push(mesh)
 }
}
