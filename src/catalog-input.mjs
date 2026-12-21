// Attach once to the persistent HUD, including menus that refresh in place.
export function catalogInput(root){
 const tip=document.createElement('aside')
 tip.id='productDetail';tip.hidden=true;tip.setAttribute('role','tooltip')
 root.append(tip)
 let timer,active,held,down
 const card=el=>el?.closest?.('.product,.metal-recipes article')
 function hide(){
  clearTimeout(timer)
  active?.removeAttribute('aria-describedby')
  active=null;tip.hidden=true
 }
 function show(item){
  hide()
  const template=item?.querySelector(':scope > template')
  if(!template||!item.isConnected)return
  active=item;item.setAttribute('aria-describedby',tip.id)
  tip.replaceChildren(template.content.cloneNode(true))
  tip.hidden=false
  const r=item.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight
  const right=r.right+10,left=r.left-w-10,space=right+w<innerWidth||left>=0
  tip.style.left=(space?(right+w<innerWidth?right:left):(innerWidth-w)/2)+'px'
  const top=space?r.top:r.top+r.height/2<innerHeight/2?innerHeight-h-8:8
  tip.style.top=Math.max(6,Math.min(top,innerHeight-h-6))+'px'
 }
 root.addEventListener('pointerover',e=>{
  const item=card(e.target)
  if(!item||e.pointerType==='touch'||item===card(e.relatedTarget))return
  hide();timer=setTimeout(()=>show(item),250)
 })
 root.addEventListener('pointerout',e=>{
  if(e.pointerType!=='touch'&&card(e.target)!==card(e.relatedTarget))hide()
 })
 root.addEventListener('focusin',e=>{
  if(e.target.matches(':focus-visible'))show(card(e.target))
 })
 root.addEventListener('focusout',e=>{
  // Chrome gives the touched button focus after pointerup, before click.
  if(!held||card(e.relatedTarget)!==held)hide()
 })
 root.addEventListener('scroll',e=>{if(!active?.contains(document.activeElement))hide()},true)
 root.addEventListener('pointerdown',e=>{
  hide();held=null
  const item=card(e.target)
  if(!item||e.pointerType!=='touch')return
  down=e
  timer=setTimeout(()=>{held=item;show(item)},520)
 })
 root.addEventListener('pointermove',e=>{
  if(down&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>10){hide();down=null}
 })
 root.addEventListener('pointerup',()=>{if(down)clearTimeout(timer);down=null})
 root.addEventListener('pointercancel',()=>{down=null;hide()})
 root.addEventListener('contextmenu',e=>{if(card(e.target)&&(down||held))e.preventDefault()})
 root.addEventListener('click',e=>{
  if(held&&held===card(e.target)){e.preventDefault();e.stopImmediatePropagation();held=null}
  else hide()
 },true)
 return hide
}

// Horizontal arrows follow reading order. Vertical arrows preserve the
// column even when larger type or a narrow viewport changes the grid.
export function catalogArrows(e,modal){
 const current=e.target,key=e.code
 if(!key.startsWith('Arrow')&&key!=='Enter')return false
 if(current.id==='catalogQuery'&&['ArrowLeft','ArrowRight'].includes(key))return false
 if(key==='Enter'&&current.matches('button,summary')&&modal.contains(current))return false
 const container=current.id==='catalogQuery'?modal.querySelector('#catalogResults'):current.closest('.categories,.catalogTools,.kitCards')||modal.querySelector('#catalogResults')
 const nodes=[...container.querySelectorAll(container.id==='catalogResults'?'.pickProduct,.kitCards button:not(:disabled)':'button:not(:disabled)')]
 if(!nodes.length)return false
 const index=nodes.indexOf(current)
 let next=nodes[0]
 if(index>=0){
  const dir=key==='ArrowLeft'||key==='ArrowUp'?-1:1
  if(key==='ArrowLeft'||key==='ArrowRight')next=nodes[(index+dir+nodes.length)%nodes.length]
  else{
   // The last row, imported equipment and controls may have different
   // column counts. Pick the closest centre in the adjacent visible row.
   const here=current.getBoundingClientRect(),x=here.left+here.width/2
   let step=Infinity,distance=Infinity
   next=current
   for(const b of nodes){
    const r=b.getBoundingClientRect(),dy=dir*(r.top-here.top),dx=Math.abs(r.left+r.width/2-x)
    if(dy>2&&(dy<step-2||Math.abs(dy-step)<=2&&dx<distance)){
     next=b;step=dy;distance=dx
    }
   }
   if(next===current&&dir>0&&container.classList.contains('categories'))next=modal.querySelector('.pickProduct')||current
  }
 }
 e.preventDefault()
 if(key==='Enter')next.click()
 else{
  next.scrollIntoView({block:'nearest'})
  next.focus({preventScroll:true})
 }
 return true
}
