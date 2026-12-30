import {BufferAttribute,DynamicDrawUsage} from 'three'

// A 50 m diameter survey intersects at most six 10 m cells on each
// axis. Keep an inactive slot for each cell during the VR visit. Only
// the buffer capacity is reserved, the survey still owns every vertex.
export function reserveStones(tiles,make,slots){
 const free=[]
 function reserve(g){
  const count=g.attributes.position?.count||0
  // Counting even buried facets at full size across the surveyed
  // ground and shuttle path gives at most 46,140 vertices in a tile.
  // Retain normal growth for exploration beyond the survey.
  const capacity=Math.max(count,49152)
  if(count)g.dispose()
  for(const name of ['position','normal','color','bed']){
   const Type=name==='bed'?Int16Array:Float32Array
   const a=new BufferAttribute(new Type(3*capacity),3,name==='bed').setUsage(DynamicDrawUsage)
   if(count)a.array.set(g.attributes[name].array.subarray(0,3*count))
   a.count=count
   g.setAttribute(name,a)
  }
  g.setDrawRange(0,count)
 }
 for(const t of tiles.values())reserve(t.mesh.geometry)
 for(let i=tiles.size;i<slots;i++){
  const mesh=make()
  reserve(mesh.geometry)
  free.push(mesh)
 }
 return free
}

// A monitor visit may reuse the same scene. Release the dormant slots
// and leave active tiles with only the vertices in their actual draw.
export function releaseStones(tiles,free){
 for(const mesh of free){
  mesh.removeFromParent()
  mesh.geometry.dispose()
 }
 for(const {mesh} of tiles.values()){
  const g=mesh.geometry
  g.dispose()
  for(const a of Object.values(g.attributes)){
   a.array=a.array.slice(0,mesh.visible?3*a.count:0)
   a.count=a.array.length/3
   a.clearUpdateRanges()
  }
  g.setDrawRange(0,Infinity)
 }
}

// A new terrain survey often moves a few stones across the size cutoff.
// Keep the tile and its four vertex buffers together. Three requires an
// unchanged array byte length for bufferSubData. Only the active prefix
// is a mesh, for both the colour pass and all depth passes.
export function streamStones(g,arrays,reserved=false){
 const size=arrays.position.length
 const p=g.attributes.position,capacity=p?.array.length||0
 // A peak tile already takes tens of MiB. Reuse its capacity as the
 // camera passes, then drop it when three quarters would sit idle.
 const reuse=size<=capacity&&(reserved||size>capacity/4)
 const version=(p?.version||0)+1
 if(!reuse&&p)g.dispose()
 for(const [name,source] of Object.entries(arrays)){
  let a=g.attributes[name]
  if(!reuse){
   // On growth bind exactly the subarray handed over by the worker.
   // Geometric growth doubles some transfers on the busiest frames.
   a=new BufferAttribute(source,3,name==='bed').setUsage(DynamicDrawUsage)
   a.version=version
   g.setAttribute(name,a)
  }else{
   if(size===capacity)a.array=source
   else a.array.set(source)
   // An off-camera tile can be updated again before Three uploads it.
   a.clearUpdateRanges()
   a.addUpdateRange(0,size)
   a.needsUpdate=true
  }
  a.count=size/3
 }
 g.setDrawRange(0,size/3)
}
