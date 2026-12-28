// Keep one image being presented and at most two following it. Check
// fences without blocking the CPU. Drawing outside a busy display
// callback lets the browser present the previous canvas first.
export function tourDisplay(gl){
 const queue=[]
 let timer=null,elapsed=0,paint=null
 function retire(){
  while(queue.length){
   if(gl.clientWaitSync(queue[0],0,0)===gl.TIMEOUT_EXPIRED)break
   gl.deleteSync(queue.shift())
  }
 }
 function present(){
  timer=null
  retire()
  if(queue.length>=3){
   timer=setTimeout(present,1)
   return
  }
  const step=elapsed,draw=paint
  elapsed=0;paint=null
  if(!draw(step))return
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(fence)queue.push(fence)
 }
 function submit(dt,draw){
  // The simulation has already advanced. Deliver the sum of the display
  // intervals with its latest pose, never a series of stale poses.
  elapsed+=dt
  paint=draw
  if(timer!==null)return
  retire()
  if(queue.length)timer=setTimeout(present,0)
  else present()
 }
 function clear(){
  if(timer!==null)clearTimeout(timer)
  timer=null;paint=null;elapsed=0
  while(queue.length)gl.deleteSync(queue.shift())
 }
 return {submit,clear}
}
