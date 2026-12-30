import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Build separate road and landing-area stock during the headset upload.
// Keep the unshadowed hall face, timetable housing, vestibule cabinets
// and luminous rims independent. The original meshes cast every shadow.
export function signRows(root,plate,metal,markers,panels){
 const regions=new Map(),rows=[]
 root.updateWorldMatrix(true,true)
 function add(region,mesh){
  const {material:m,geometry:g}=mesh
  if((m!==plate&&m!==metal)||!mesh.receiveShadow)return
  const attrs=Object.entries(g.attributes).map(([k,a])=>[k,a.itemSize,a.normalized,a.array.constructor.name])
  const key=[region,m.id,!!g.index,attrs.sort()].join(':')
  if(!regions.has(key))regions.set(key,[])
  regions.get(key).push(mesh)
 }
 for(const group of root.children)if(group.isGroup){
  const region=group.name.startsWith('pad')?'apron':'road'
  for(const mesh of group.children)add(region,mesh)
 }
 if(markers)add('road',markers)
 add('road',panels)
 for(const parts of regions.values()){
  if(parts.length<2)continue
  const material=parts[0].material,hardware=material===metal
  // Adjacent cabinets in the same direction occupy contiguous ranges.
  // At a bend the entire far end can remain outside the draw range.
  parts.sort((a,b)=>a.parent.position.x-b.parent.position.x)
  const centre=parts.at(parts.length>>1).parent.position.clone()
  const transform=new T.Matrix4().makeTranslation(-centre.x,-centre.y,-centre.z)
  const bounds=new T.Box3(),pieces=[],members=[],letters=[]
  let vertex=0,index=0
  for(const o of parts){
   const start=index
   for(let slot=0;slot<(o.isInstancedMesh?o.count:1);slot++){
    const local=new T.Matrix4().multiplyMatrices(transform,o.matrixWorld)
    if(o.isInstancedMesh){
     const original=new T.Matrix4()
     o.getMatrixAt(slot,original)
     local.multiply(original)
    }
    const g=o.geometry.clone()
    if(!g.boundingBox)g.computeBoundingBox()
    bounds.union(g.boundingBox.clone().applyMatrix4(local))
    const n=g.attributes.position.count
    if(hardware){
     // Metal uses position and normal as local finish coordinates.
     // Supply Three's existing mat4 attribute from the geometry with
     // divisor zero, keeping that original frame for each vertex.
     const data=new Float32Array(n*16)
     for(let i=0;i<n;i++)local.toArray(data,16*i)
     g.setAttribute('instanceMatrix',new T.BufferAttribute(data,16))
    }else{
     g.applyMatrix4(local)
     for(const key of ['uv','label']){
      const from=o.geometry.attributes[key]
      letters.push({key,from,offset:vertex*from.itemSize,version:from.version})
     }
    }
    pieces.push(g)
    vertex+=n
    index+=g.index?.count??n
   }
   members.push({o,start,end:index})
  }
  const g=mergeGeometries(pieces)
  g.boundingBox=bounds.expandByScalar(.001)
  g.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  const row=hardware?new T.InstancedMesh(g,material,1):new T.Mesh(g,material)
  // Preload the single identity that WebGLObjects uploads for every
  // InstancedMesh. The shader still reads the per-vertex instanceMatrix.
  if(hardware)g.setAttribute('rowIdentity',row.instanceMatrix)
  row.position.copy(centre)
  row.receiveShadow=true
  row.visible=false
  row.userData.signVisible=(volume,visible)=>{
   let first=index,last=0
   for(const m of members)if(volume.intersectsObject(m.o)&&visible(m.o)){
    first=Math.min(first,m.start)
    last=m.end
   }
   if(last>first)g.setDrawRange(first,last-first)
   return last>first
  }
  for(const o of parts)o.userData.signInRow=()=>row.visible
  root.add(row)
  row.updateWorldMatrix(true,false)
  row.matrixAutoUpdate=row.matrixWorldAutoUpdate=false
  rows.push({row,parts,letters})
 }
 return camera=>{
  for(const {row,parts,letters} of rows){
   row.visible=!!camera&&root.visible&&parts.every(o=>o.visible&&o.parent.visible&&
    (o.parent===root||camera.position.distanceToSquared(o.parent.position)>32**2))
   if(row.visible)for(const a of letters)if(a.version!==a.from.version){
    const to=row.geometry.attributes[a.key]
    to.array.set(a.from.array,a.offset)
    to.needsUpdate=true
    a.version=a.from.version
   }
  }
 }
}
