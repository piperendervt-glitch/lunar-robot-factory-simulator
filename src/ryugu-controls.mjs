// The lunar controller also owns this canvas. Only intercept events while
// an expedition scene is actually drawn and the player has no dialog open.
export function surfaceControls(canvas){
 let scene=null,hover=null,hold,click,previous
 const pointers=new Map()
 const active=()=>scene&&document.getElementById('modal')?.hidden
 const on=(event,fn,target=canvas)=>target.addEventListener(event,e=>{
  if(!active())return
  fn(e)
 },{capture:true,passive:false})
 const consume=e=>{e.preventDefault();e.stopImmediatePropagation()}
 function clearClick(){
  previous=null
  clearTimeout(click)
 }
 function clearGesture(){
  clearClick()
  clearTimeout(hold)
  pointers.clear()
  hover=null
 }
 const hit=(x,y)=>{
  const pick=scene.hit(x,y)
  return pick?{...pick,x,y}:null
 }
 function choose(p,right,shift){
  const obj=hit(p.x,p.y)
  if(!obj)return
  if(!right&&previous&&Math.hypot(p.x-previous.x,p.y-previous.y)<9){
   clearClick()
   scene.focus(obj);hover=null
   return
  }
  clearClick()
  const send=()=>scene?.pick?.({...obj,right,shift})
  if(right||shift){send();return}
  previous=p
  click=setTimeout(()=>{previous=null;if(active())send()},235)
 }
 on('pointerdown',e=>{
  if(![0,1,2].includes(e.button))return
  consume(e)
  const x=e.clientX,y=e.clientY,p={x,y,sx:x,sy:y,button:e.button}
  hover=null
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,p)
  clearTimeout(hold)
  if(e.button!==0||pointers.size>1)clearClick()
  if(pointers.size>1){
   for(const touch of pointers.values())touch.moved=true
  }else if(e.pointerType==='touch')hold=setTimeout(()=>{
   if(p.moved||!active())return
   p.moved=true
   choose(p,true,e.shiftKey)
  },530)
 })
 on('pointermove',e=>{
  consume(e)
  const x=e.clientX,y=e.clientY,p=pointers.get(e.pointerId)
  if(!p){
   hover=hit(x,y)
   canvas.style.cursor=hover?.kind==='robot'?'pointer':hover?'crosshair':'grab'
   return
  }
  if(!p.moved&&Math.hypot(x-p.sx,y-p.sy)<=5)return
  p.moved=true;clearTimeout(hold);clearClick()
  if(pointers.size===2){
   const other=Array.from(pointers.values()).find(t=>t!==p)
   const a=p.x-other.x,b=p.y-other.y,c=x-other.x,d=y-other.y
   const length=Math.hypot(a,b),next=Math.hypot(c,d)
   if(length>3&&next>3){
    scene.zoom(next/length,(x+other.x)/2,(y+other.y)/2)
    scene.rotate(Math.atan2(a*d-b*c,a*c+b*d)/.007,(y-p.y)*.5)
   }
  }else if(p.button===1)scene.rotate(x-p.x,y-p.y)
  else if(p.button===0)scene.pan(x-p.x,y-p.y)
  p.x=x;p.y=y
 })
 on('pointerleave',()=>{hover=null})
 const cancel=e=>{pointers.delete(e.pointerId);clearTimeout(hold)}
 // Release a gesture even if a dialog interrupted pointer capture.
 canvas.addEventListener('pointercancel',cancel)
 canvas.addEventListener('lostpointercapture',cancel)
 window.addEventListener('blur',clearGesture)
 on('pointerup',e=>{
  consume(e)
  const p=pointers.get(e.pointerId)
  cancel(e)
  if(!p||p.moved||p.button===1)return
  choose(p,p.button===2,e.shiftKey)
 })
 on('wheel',e=>{
  consume(e)
  hover=null;clearClick()
  scene.zoom(Math.exp(-e.deltaY*.0016),e.clientX,e.clientY)
 })
 on('keydown',e=>{
  if(e.code==='Escape'){
   // Esc during the double-click interval cancels the pending menu.
   // Otherwise the game closes the menu or deselects as usual.
   if(previous||pointers.size)consume(e)
   clearGesture()
   return
  }
  if(e.altKey||e.ctrlKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return
  const dx=(e.code==='ArrowLeft')-(e.code==='ArrowRight')
  const dy=(e.code==='ArrowUp')-(e.code==='ArrowDown')
  if(!dx&&!dy)return
  consume(e)
  scene.rotate(dx*17,dy*17)
  hover=null;clearClick()
 },window)
 return {
  get hover(){return hover},
  set(next){
   if(next?.view!==scene?.view){
    clearGesture()
    canvas.style.cursor='';canvas.title=''
   }
   scene=next
   return hover
  }
 }
}
