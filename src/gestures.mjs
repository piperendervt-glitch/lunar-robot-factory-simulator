// Distances in CSS pixels. All callbacks receive viewport coordinates.
export function couple(a,b,c,d){
 const x=b.x-a.x,y=b.y-a.y,u=d.x-c.x,v=d.y-c.y
 return {zoom:Math.hypot(x,y)/(Math.hypot(u,v)||1),turn:Math.atan2(x*v-y*u,x*u+y*v),
  tilt:(c.y+d.y-a.y-b.y)/2}
}
export function anchorDelta(origin,anchor,factor){
 return {x:(anchor.x-origin.x)*(1-factor),y:(anchor.y-origin.y)*(1-factor)}
}
// Forward ray to the horizontal plane through the camera target.
export function groundRange(height,dz){
 return dz<-.02&&height>0?-height/dz:null
}
export const rectangle=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)})
export const inside=(r,x,y)=>x>=r.x&&x<=r.x+r.width&&y>=r.y&&y<=r.y+r.height
export function bindGestures(canvas,{enabled,begin,tap,orbit,pan,zoom,box,finish,hover,leave}){
 const points=new Map()
 let timer,drag=false,multiple=false
 const at=e=>({x:e.clientX,y:e.clientY})
 const clear=()=>{clearTimeout(timer);box?.(null)}
 canvas.style.touchAction='none'
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('pointerdown',e=>{
  if(!enabled())return
  e.preventDefault()
  canvas.setPointerCapture(e.pointerId)
  const p={...at(e),start:at(e),button:e.button,alt:e.altKey,shift:e.shiftKey,touch:e.pointerType==='touch'}
  if(!points.size){
   drag=multiple=false
   begin?.(p)
   if(p.touch)timer=setTimeout(()=>{
    if(!drag&&!multiple&&points.size===1&&enabled()){
     multiple=true
     tap({...p,button:2})
    }
   },550)
  }else{multiple=true;clear()}
  points.set(e.pointerId,p)
 })
 canvas.addEventListener('pointermove',e=>{
  const p=points.get(e.pointerId)
  if(!p){if(enabled()&&!e.buttons)hover?.(at(e));return}
  if(!enabled())return
  const n=at(e)
  if(points.size===2){
   const other=[...points.values()].find(q=>q!==p)
   const change=couple(p,other,n,other)
   if(change.zoom)zoom(change.zoom,{x:(n.x+other.x)/2,y:(n.y+other.y)/2})
   orbit(change.turn,change.tilt)
  }else if(!multiple&&(drag||Math.hypot(n.x-p.start.x,n.y-p.start.y)>5)){
   if(!drag){clearTimeout(timer);leave?.()}
   drag=true
   if(p.button===1||p.alt)orbit((n.x-p.x)*.007,n.y-p.y)
   else if(p.button===0&&p.shift&&box)box(rectangle(p.start,n))
   else if(p.button===0)pan(p,n)
  }else return
  Object.assign(p,n)
 })
 const up=e=>{
  const p=points.get(e.pointerId)
  if(!p)return
  points.delete(e.pointerId)
  clear()
  if(e.type==='pointerup'&&!multiple&&enabled()){
   if(!drag&&p.button!==1&&!p.alt)tap({...p,...at(e)})
   else if(drag&&p.shift&&!p.alt&&!p.button&&box)box(rectangle(p.start,at(e)),true)
  }
  if(!points.size)finish?.()
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,up)
 canvas.addEventListener('pointerleave',()=>{if(!points.size)leave?.()})
 canvas.addEventListener('wheel',e=>{
  if(!enabled())return
  e.preventDefault();e.stopPropagation()
  zoom(Math.exp(e.deltaY*.001),at(e))
 },{passive:false})
}
