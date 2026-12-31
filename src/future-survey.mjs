import {Sphere,Vector3} from 'three'
import {seenUtc} from './future-date.mjs'
import {withTerrain} from './worker-source.mjs'

// Embed a single copy, even when the browser runs the rock survey
// separately from the horizon and lighting grids.
export function tourWorker(options){
 const url=URL.createObjectURL(new Blob([withTerrain(__SURVEY_WORKER__)],{type:'text/javascript'}))
 try{return new Worker(url,options)}finally{URL.revokeObjectURL(url)}
}

// One request at a time. A jump or a change of direction can leave a
// late reply, which must never reset the live survey to its old origin.
export function tourSurvey(cinematicSun){
 if(typeof __SURVEY_WORKER__==='undefined'||typeof Worker==='undefined')return
 const channel={ready:false,close:failed,poll,prepareRooms,takeBeds,recycle(grid){spare=grid}}
 let worker,busy=false,result,receive,spare,beds
 // Generated only once. If the card is interrupted by immediate
 // entry, the main thread can finish synchronously. Discard late work.
 function takeBeds(){
  const strip=beds
  beds=null
  return strip
 }
 function failed(){
  worker?.terminate()
  worker=null
  channel.ready=false
 }
 const restore=([x,y,z,r])=>new Sphere(new Vector3(x,y,z),r)
 try{
  worker=tourWorker()
  worker.onerror=worker.onmessageerror=failed
  worker.onmessage=({data})=>{
   if(data.ready){channel.ready=true;return}
   if(data.beds){
    if(beds!==null)beds=data.beds
    return
   }
   if(data.rooms){
    receive(data.rooms)
    receive=null
    return
   }
   busy=false
   data.bounds=restore(data.bounds)
   data.horizon.bounds=restore(data.horizon.bounds)
   result=data
  }
  const sun=cinematicSun&&{x:cinematicSun.x,y:cinematicSun.y,z:cinematicSun.z}
  worker.postMessage({beds:true,utc:seenUtc(),sun})
 }catch{failed()}
 function prepareRooms(rooms,done){
  receive=done
  worker?.postMessage({rooms})
 }
 function poll(x,y){
  if(!worker)return null
  if(result?.x===x&&result.y===y){
   const grid=result
   result=null
   return grid
  }
  if(!busy){
   result=null
   busy=true
   // Only the retired arrays of the near mesh travel back. A survey
   // awaiting handoff, a cancelled prediction and the live horizon
   // can all still be read by the renderer.
   worker.postMessage({x,y,spare,cinematic:!!cinematicSun},spare?Object.values(spare).map(a=>a.buffer):[])
   spare=null
  }
  return null
 }
 return channel
}
