// Measure the WebGL command stream inside a visible XR callback. Only one
// sample can be outstanding. Never wait for it, even when saving or leaving.
export function xrGpu(renderer,rayTracing){
 let gl,ext,query,active=false,pending,status='unsupported'
 function discard(){
  try{
   if(active)gl.endQuery(ext.TIME_ELAPSED_EXT)
  }catch{status='error'}
  try{
   if(query)gl.deleteQuery(query)
  }catch{status='error'}
  active=false
  query=pending=null
 }
 function fail(){status='error';discard()}
 function begin(){
  if(status!=='active')return
  try{
   // The ray tracer uses the same query target to steer quality.
   if(rayTracing?.()){status='rayTracing';discard();return}
   if(gl.isContextLost()){status='lost';discard();return}
   if(gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){status='busy';discard();return}
   if(pending){
    if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))return
    if(!gl.getParameter(ext.GPU_DISJOINT_EXT)){
     const ns=gl.getQueryParameter(query,gl.QUERY_RESULT)
     if(Number.isFinite(ns)&&ns>=0){
      const ms=ns/1e6
      pending.n++
      pending.total+=ms
      pending.max=Math.max(pending.max,ms)
     }
    }
    pending=null
   }
   query??=gl.createQuery()
   if(!query){fail();return}
   gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
   active=true
  }catch{fail()}
 }
 function end(bucket){
  if(!active)return
  try{
   gl.endQuery(ext.TIME_ELAPSED_EXT)
   active=false
   pending=bucket
  }catch{fail()}
 }
 try{
  if(rayTracing?.())status='rayTracing'
  else{
   gl=renderer?.getContext?.()
   ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2')
   if(ext)status='active'
  }
 }catch{fail()}
 return {begin,end,discard,get status(){return status}}
}
