import {BufferAttribute,DynamicDrawUsage} from 'three'

// A new terrain survey often moves a few stones across the size cutoff.
// Keep the tile and its four vertex buffers together. Three requires an
// unchanged array byte length for bufferSubData. Only the active prefix
// is a mesh, for both the colour pass and all depth passes.
export function streamStones(g,arrays){
 const size=arrays.position.length
 const p=g.attributes.position,capacity=p?.array.length||0
 // A peak tile already takes tens of MiB. Reuse its capacity as the
 // camera passes, then drop it when three quarters would sit idle.
 const reuse=size<=capacity&&size>capacity/4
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
