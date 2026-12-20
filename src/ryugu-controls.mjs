import {bindGestures} from './gestures.mjs'

// The lunar controller also owns this canvas. Only intercept events while
// an expedition scene is actually drawn and the player has no dialog open.
export function surfaceControls(canvas,plot=null){
 let scene=plot,hover=null,click,previous,mouse,dragging=false,interrupted=false
 const active=()=>plot?canvas.isConnected:scene&&document.getElementById('modal')?.hidden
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
  interrupted=dragging
  mouse=hover=null
 }
 const hit=(x,y)=>{
  const pick=scene.hit(x,y)
  return pick?{...pick,x,y}:null
 }
 function choose(p,right,shift){
  if(plot){plot.select(p.x,p.y,right);return}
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
 bindGestures(canvas,{
  enabled:()=>!interrupted&&active(),
  begin(p){
   if(plot)canvas.focus({preventScroll:true})
   mouse=hover=null
   dragging=true
   if(p.button!==0||p.alt)clearClick()
  },
  orbit(turn,tilt){
   clearClick()
   canvas.style.cursor='grabbing'
   scene.rotate(turn/.007,tilt)
  },
  pan(p,n){
   clearClick()
   canvas.style.cursor='grabbing'
   scene.pan(n.x-p.x,n.y-p.y)
  },
  zoom(f,p){
   hover=null;clearClick()
   scene.zoom(1/f,p.x,p.y)
  },
  hover({x,y}){
   if(plot){plot.move(x,y);return}
   mouse={x,y}
   hover=hit(x,y)
   canvas.style.cursor=hover?.kind==='robot'?'pointer':hover?'crosshair':'grab'
  },
  tap(p){
   if(Math.hypot(p.x-p.start.x,p.y-p.start.y)<=5)choose(p,p.button===2,p.shift)
  },
  finish(){
   dragging=interrupted=false
   canvas.style.cursor=''
  },
  leave(){mouse=hover=null}
 })
 if(!plot)window.addEventListener('blur',clearGesture)
 on('keydown',e=>{
  if(e.code==='Escape'){
   // Esc during the double-click interval cancels the pending menu.
   // Otherwise the game closes the menu or deselects as usual.
   if(previous||dragging)consume(e)
   clearGesture()
   return
  }
  if(e.ctrlKey||e.metaKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return
  const arrow=e.code.startsWith('Arrow')
  if(e.altKey&&!arrow)return
  const dx=Number(e.code==='ArrowLeft'||e.code==='KeyA')-Number(e.code==='ArrowRight'||e.code==='KeyD')
  const dy=Number(e.code==='ArrowUp'||e.code==='KeyW')-Number(e.code==='ArrowDown'||e.code==='KeyS')
  if(!dx&&!dy)return
  consume(e)
  // The selected spacecraft has no live drive. Keep its existing arrow
  // look-around shortcut. Deselecting returns arrows to camera movement.
  if(e.altKey)scene.rotate(-dx*.09/.007,dy*10)
  else if(arrow&&scene.selected)scene.rotate(dx*17,dy*17)
  else scene.pan(dx*17,dy*17)
  hover=null;clearClick()
 },plot?canvas:window)
 return {
  get hover(){return hover},
  step(dt,enabled){
   if(!mouse||!active()||!enabled||dragging||!document.hasFocus())return
   const dx=(mouse.x<14)-(mouse.x>innerWidth-14),dy=(mouse.y<14)-(mouse.y>innerHeight-14)
   if(dx||dy){
    const step=400*Math.min(.1,dt)
    scene.pan(dx*step,dy*step)
    hover=null
   }
  },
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

// Planar inspectors keep their own coordinate units. With no tilt the
// projection is exactly the original map. Labels stay in screen space.
export function planeView(view){
 const a=view.angle||0,c=Math.cos(a),s=Math.sin(a),k=Math.cos(view.tilt||0)
 return {
  forward:(x,y)=>[c*x-s*y,(s*x+c*y)*k],
  inverse:(x,y)=>[c*x+s*y/k,-s*x+c*y/k]
 }
}
export function rotatePlane(view,dx,dy){
 view.angle=(view.angle||0)+dx*.007
 view.tilt=Math.min(1,Math.max(0,(view.tilt||0)+dy*.006))
}
