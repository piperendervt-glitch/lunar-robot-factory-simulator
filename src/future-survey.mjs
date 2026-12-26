import {Sphere,Vector3} from 'three'
import {withTerrain} from './worker-source.mjs'

// One request at a time. A jump or a change of direction can leave a
// late reply, which must never reset the live survey to its old origin.
export function tourSurvey(){
 if(typeof __SURVEY_WORKER__==='undefined'||typeof Worker==='undefined')return
 const channel={ready:false,poll}
 let worker,busy=false,result
 function failed(){
  worker?.terminate()
  channel.ready=false
 }
 const restore=([x,y,z,r])=>new Sphere(new Vector3(x,y,z),r)
 try{
  const url=URL.createObjectURL(new Blob([withTerrain(__SURVEY_WORKER__)],{type:'text/javascript'}))
  try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
  worker.onerror=worker.onmessageerror=failed
  worker.onmessage=({data})=>{
   if(data.ready){channel.ready=true;return}
   busy=false
   data.bounds=restore(data.bounds)
   data.horizon.bounds=restore(data.horizon.bounds)
   result=data
  }
 }catch{failed()}
 function poll(x,y){
  if(result?.x===x&&result.y===y){
   const grid=result
   result=null
   return grid
  }
  if(!busy){
   result=null
   busy=true
   worker.postMessage({x,y})
  }
  return null
 }
 return channel
}
