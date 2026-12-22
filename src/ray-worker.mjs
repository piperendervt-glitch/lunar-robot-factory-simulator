import {makePart} from './ray-part.mjs'
// Trees for the ray tracer, built off the main thread.
self.onmessage=({data:{id,arrays}})=>{
 try{
  const part=makePart(arrays)
  self.postMessage({id,part},[part.nodes,part.triangles,part.parent,part.home].filter(Boolean).map(x=>x.buffer))
 }catch(e){self.postMessage({id,error:String(e?.message||e)})}
}
