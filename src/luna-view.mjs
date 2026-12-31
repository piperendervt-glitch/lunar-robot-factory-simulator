import * as T from 'three'
import {bindGestures,anchorDelta} from './gestures.mjs'

const tau=2*Math.PI
const phase=['#735034','#d38a3d','#ffe9a3']
const intensity=['#102627','#478e81','#e5f9c8']
const unit=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const v=(...p)=>new T.Vector3(...p)
function ramp(colors){
 const [a,b,c]=colors.map(s=>new T.Color(s))
 return x=>x<.5?a.clone().lerp(b,2*x):b.clone().lerp(c,2*x-1)
}
const amber=ramp(phase),green=ramp(intensity)
const power=(f,i)=>f.re[i]**2+f.im[i]**2
// Each intensity map uses its own peak and a fourth-root scale to show weak fields.
function cellColors(f,off){
 if(f.phase)return Array.from(f.phase,a=>off?new T.Color('#454a42'):amber(a/tau))
 const peak=Math.max(1e-20,...f.re.map((_,i)=>power(f,i)))
 return Array.from(f.re,(_,i)=>green((power(f,i)/peak)**.25))
}

// Longitudinal cuts through column 10 or row 10. Each sample starts from the
// outgoing field, never from another sample. Only the display stretches x.
function cuts(Sim,field,x,d,frequency,spread){
 // The first diagnostic plane must be at least one 2.5 mm pitch away.
 const n=Math.min(32,Math.ceil((d-2.5)*frequency/60)+1)
 const distances=[0,...Array.from({length:n},(_,k)=>n===1?d:2.5+(d-2.5)*k/(n-1))]
 const slices=distances.map(z=>z?Sim.slice(field,z,frequency):field)
 return [false,true].map(flat=>{
  const points=[],indices=[],values=[],angles=[]
  for(const [k,f] of slices.entries()){
   for(let j=0;j<20;j++){
    const i=flat?180+j:20*j+9,p=k*20+j,s=(9.5-j)*2.5
    points.push(x+spread*distances[k],flat?1.25:s,flat?s:1.25)
    if(j<19&&k<n)indices.push(p,p+1,p+20,p+1,p+20,p+21)
    values.push(power(f,i))
    angles.push((Math.atan2(f.im[i],f.re[i])+tau)%tau/tau)
   }
  }
  const g=new T.BufferGeometry(),peak=Math.max(1e-20,...values)
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const colors=map=>new T.Float32BufferAttribute(values.flatMap((x,i)=>map(x,i).toArray()),3)
  return {g,flat,distances,angles,values,strength:colors(x=>green((x/peak)**.25)),phase:colors((_,i)=>amber(angles[i]))}
 })
}

export function createView(host,Sim,t,onCell,graphics){
 function element(parent,tag,css,text=''){
  const el=document.createElement(tag)
  el.style.cssText=css
  el.textContent=text
  parent.append(el)
  return el
 }
 const label=(k,n,small=false)=>!k?t('送信','Send'):k===n+1?t('受信','Receive'):
  (small?'':t('位相板 ','Plate '))+k+(!sheets[k].off?'':' ×')
 const stage=element(host,'div','position:absolute;inset:0 0 39px;background:radial-gradient(ellipse at 50% 45%,#282f28,#111510 83%)')
 const canvas=element(stage,'canvas','cursor:grab;display:block;width:100%;height:100%')
 canvas.tabIndex=0
 canvas.setAttribute('aria-label',t('板と波の断面。Alt＋矢印で回転','Plates and wave section. Alt + arrows to rotate'))
 const bar=element(host,'div','display:flex;align-items:center;justify-content:center;gap:5px;font-size:12px;position:absolute;inset:auto 0 0;height:39px;background:#191d19;white-space:nowrap')
 function key(colors,start,end){
  const row=element(bar,'span','display:flex;gap:4px;align-items:center',start)
  element(row,'span','height:8px;width:clamp(25px,5vw,72px);background:linear-gradient(90deg,'+colors.join(',')+')')
  row.append(end)
  return row
 }
 const keyTitle=key(phase,t('板 0°','Plates 0°'),'360°')
 const waveKey=key(intensity,t('弱','Weak'),t('強','Strong'))
 const caption=element(bar,'span','border-left:1px solid #656c61;padding-left:7px;margin-left:3px',t('波の断面','Wave section'))
 const switches=[t('強さ','Intensity'),t('位相','Phase')].map((s,i)=>{
  const b=element(bar,'button','padding:4px 7px;min-height:29px;font-size:12px;line-height:1.2;white-space:nowrap',s)
  b.type='button'
  b.onclick=()=>{showPhase=!!i;draw()}
  return b
 })
 const note=element(stage,'span','position:absolute;z-index:1;pointer-events:none;background:#141914ed;border:1px solid #878d7d;padding:4px 8px;font-size:12px;width:max-content;max-width:100%')
 note.hidden=true
 let renderer,sheets=[],waves=[],showPhase=false,disposed=false
 try{
  const gl=canvas.getContext('webgl2',{antialias:graphics?.aa!==0,alpha:true})
  if(gl)renderer=new T.WebGLRenderer({canvas,context:gl,antialias:graphics?.aa!==0,alpha:true})
 }catch{renderer=null}
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,5000)
 const lamp=new T.DirectionalLight(0xfff5d7,1.85)
 lamp.position.set(5,7,2)
 scene.add(lamp,new T.HemisphereLight(0xfffef4,0xb6b6ad,1.95))
 const box=new T.BoxGeometry(),alloy=new T.MeshLambertMaterial()
 // Draw the diagnostic underlay first, leaving the cell faces visible for picking.
 const trace=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,depthWrite:false})
 const body=new T.Group()
 scene.add(body)
 let length=0,w=0,h=0,yaw,tilt,zoom,panX,panY
 const offset=13
 function camera(name){
  yaw=name==='front'?Math.PI/2:name==='top'?0:.46
  tilt=name==='top'?Math.PI/2:name==='front'?0:.25
  panX=panY=0
  zoom=1
  draw()
 }
 function draw(){
  if(!renderer||!sheets.length||!w||!h||disposed)return
  note.hidden=true
  const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt)
  const span=(length+6)*Math.abs(cy)+55*Math.abs(sy)
  const depth=(length+6)*Math.abs(sy)+55*Math.abs(cy)
  const scale=zoom*Math.min(w*.95/span,Math.max(1,h-2*offset)/(66*ct+depth*Math.abs(st)))
  cam.position.set(sy*ct,st,cy*ct).multiplyScalar(1800)
  cam.lookAt(0,0,0)
  cam.left=(-w/2-panX)/scale
  cam.right=(w/2-panX)/scale
  cam.top=(h/2+panY+offset)/scale
  cam.bottom=(-h/2+panY+offset)/scale
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  const seen=[]
  // Prefer the closest label if two planes line up in a head-on view.
  for(const {x,tag,k} of (sy>0?[...sheets].reverse():sheets)){
   const p=v(x,27,0).project(cam),left=(p.x+1)*w/2,top=(1-p.y)*h/2-27*Math.abs(cy*st)*scale-3
   tag.hidden=left<22||left>w-22||top<17||top>h||seen.some(a=>Math.abs(a-left)<(w<600?47:66))
   if(tag.hidden)continue
   seen.push(left)
   tag.textContent=label(k,sheets.length-2,w<600)
   tag.style.left=left+'px'
   tag.style.top=top+'px'
  }
  for(const cut of waves){
   cut.mesh.visible=cut.flat===(Math.abs(st)>Math.abs(cy*ct))
   if(cut.showPhase!==showPhase){
    cut.showPhase=showPhase
    const src=showPhase?cut.phase:cut.strength
    if(!cut.g.hasAttribute('color'))cut.g.setAttribute('color',src.clone())
    else{
     cut.g.attributes.color.array.set(src.array)
     cut.g.attributes.color.needsUpdate=true
    }
   }
  }
  switches.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===showPhase)))
  keyTitle.firstChild.nodeValue=showPhase?t('板・波 0°','Plates + waves 0°'):t('板 0°','Plates 0°')
  waveKey.hidden=w<540
  caption.textContent=w<440?t('波','Waves'):t('波の断面','Wave section')
  renderer.render(scene,cam)
 }
 function resize(){
  const width=stage.clientWidth,height=stage.clientHeight
  const dirty=w!==width||h!==height
  w=width;h=height
  if(renderer&&w&&h){
   if(dirty)renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio*(graphics?.scale??100)/100,2))
   draw()
  }
 }
 const observer=new ResizeObserver(resize)
 observer.observe(stage)
 function clear(){
  for(const {tag} of sheets)tag?.remove()
  for(const {g} of waves)g.dispose()
  for(const obj of body.children)obj.dispose?.()
  body.clear()
  sheets=[]
  waves=[]
 }
 function flat(){
  renderer?.dispose()
  renderer=null
  stage.replaceChildren()
  Object.assign(stage.style,{display:'flex',flexWrap:'wrap',overflow:'auto',gap:'9px',padding:'8px',
   alignItems:'center',justifyContent:'center',alignContent:'safe center',touchAction:'pan-y'})
  keyTitle.firstChild.nodeValue=t('板 0°','Plates 0°')
  caption.hidden=waveKey.hidden=true
  for(const b of switches)b.hidden=true
  if(!bar.querySelector('small'))element(bar,'small','margin-left:5px',t('WebGL が使えないため平面図','2D · WebGL unavailable'))
  for(const {k,colors} of sheets){
   const tile=element(stage,'div','position:relative;width:clamp(77px,min(18%,19vh),210px);aspect-ratio:1;text-align:center;font-size:12px;color:var(--p);margin-top:18px')
   element(tile,'span','position:absolute;inset:auto 0 100%',label(k,sheets.length-2))
   const image=element(tile,'canvas','position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y')
   image.width=image.height=200
   const ctx=image.getContext('2d')
   colors.forEach((color,i)=>{
    ctx.fillStyle=color.getStyle()
    ctx.fillRect(10*(i%20),10*(i/20|0),9,9)
   })
   if(k===sheets.length-1){
    ctx.lineWidth=3
    ctx.strokeStyle='#a9efc2';ctx.strokeRect(20,70,60,60)
    ctx.strokeStyle='#ff9778';ctx.strokeRect(120,70,60,60)
   }
   if(k&&k<sheets.length-1)image.onclick=e=>{
    const r=image.getBoundingClientRect(),at=f=>unit(Math.floor(20*f),0,19)
    onCell(k-1,20*at((e.clientY-r.top)/r.height)+at((e.clientX-r.left)/r.width))
   }
  }
 }
 canvas.addEventListener('webglcontextlost',()=>{if(!disposed)flat()})
 function update(result,options){
  clear()
  const spread=1.6,n=result.layers.length,fields=[result.input,...result.layers,result.out]
  const gaps=Array.from({length:n+1},(_,j)=>options.gaps?.[j]??options.gap??25)
  length=gaps.reduce((a,b)=>a+spread*b,0)
  let x=-length/2
  for(const [k,f] of fields.entries()){
   const enabled=options.enabled?.[k-1],off=enabled===false||enabled===0
   sheets.push({x,k,f,off,colors:cellColors(f,off)})
   x+=(gaps[k]??0)*spread
  }
  if(!renderer)return flat()
  const tmp=new T.Object3D()
  const frame=new T.InstancedMesh(box,alloy,16*sheets.length+16)
  body.add(frame)
  let count=0
  function block(x,y,z,a,b,c,color){
   tmp.position.set(x,y,z)
   tmp.scale.set(a,b,c)
   tmp.updateMatrix()
   frame.setMatrixAt(count,tmp.matrix)
   frame.setColorAt(count++,new T.Color(color))
  }
  for(const s of sheets){
   const {k,f,x,colors}=s
   const mesh=s.mesh=new T.InstancedMesh(box,alloy,400)
   mesh.userData.sheet=s
   body.add(mesh)
   colors.forEach((color,i)=>{
    const relief=f.phase?.[i]??0
    const thickness=.55+relief/tau*.94
    tmp.position.set(x+thickness/2,(9.5-(i/20|0))*2.5,(9.5-i%20)*2.5)
    tmp.scale.set(thickness,2.37,2.37)
    tmp.updateMatrix()
    mesh.setMatrixAt(i,tmp.matrix)
    mesh.setColorAt(i,color)
   })
   for(const sign of [-1,1]){
    const metal=f.phase?'#92846a':'#9fac9c'
    block(x,sign*26,0,2,2,54,metal)
    block(x,0,sign*26,2,50,2,metal)
    block(x,-28,sign*20,5,3,8,'#646958')
    for(const z of [-26,26])block(x+.98,sign*26,z,.45,1,1,'#31332e')
   }
   if(k===n+1)for(const sign of [-1,1]){
    const color=sign>0?'#a9efc2':'#ff9778'
    for(const edge of [-7.5,7.5]){
     block(x+.8,edge,12.5*sign,.45,.52,15.5,color)
     block(x+.8,0,12.5*sign+edge,.45,15,.52,color)
    }
   }
   s.tag=element(stage,'span','position:absolute;transform:translate(-50%,-100%);font-size:12px;line-height:16px;white-space:nowrap;pointer-events:none;color:'+(f.phase?'var(--gold)':'var(--ice)'))
   if(k<=n)for(const cut of cuts(Sim,f,x,gaps[k],options.frequency??60,spread)){
    cut.mesh=new T.Mesh(cut.g,trace)
    cut.mesh.renderOrder=-1
    body.add(cut.mesh)
    waves.push(cut)
   }
  }
  for(const z of [-20,20])block(0,-30,z,length+7,1.5,4,'#858a7a')
  frame.count=count
  resize()
 }
 const cast=new T.Raycaster()
 function probe(){
  const hit=cast.intersectObjects(waves.filter(c=>c.mesh.visible).map(c=>c.mesh),false)[0]
  if(!hit)return ''
  // Read the closest calculated sample, never an interpolated display color.
  const cut=waves.find(c=>c.mesh===hit.object),pos=cut.g.attributes.position
  const dist=i=>v().fromBufferAttribute(pos,i).distanceToSquared(hit.point)
  const {a,b,c}=hit.face,i=[a,b,c].sort((x,y)=>dist(x)-dist(y))[0]
  return t('波の断面','Wave section')+' · +'+cut.distances[i/20|0].toFixed(1)+' mm · '+
   t('相対強度 ','Relative intensity ')+cut.values[i].toPrecision(3)+' · '+t('位相 ','Phase ')+(cut.angles[i]*360).toFixed(1)+'°'
 }
 function pick(p,edit){
  const r=canvas.getBoundingClientRect(),x=p.x-r.left,y=p.y-r.top
  cast.setFromCamera({x:2*x/w-1,y:1-2*y/h},cam)
  const hit=cast.intersectObjects(sheets.map(s=>s.mesh),false)[0]
  note.hidden=true
  canvas.style.cursor='grab'
  if(hit){
   const {k,f}=hit.object.userData.sheet,i=hit.instanceId
   if(f.phase)canvas.style.cursor='pointer'
   if(edit){if(f.phase)onCell(k-1,i);return}
   note.textContent=label(k,sheets.length-2)+' · '+t('行 ','Row ')+((i/20|0)+1)+t(' 列 ', ', col ')+(i%20+1)+
    (f.phase?' · '+t('位相 ','Phase ')+(360*f.phase[i]/tau).toFixed(1)+'°':' · '+t('相対強度 ','Relative intensity ')+power(f,i).toPrecision(3))
  }else{
   if(edit)return
   note.textContent=probe()
   if(!note.textContent)return
  }
  note.hidden=false
  note.style.left=unit(x+10,0,w-note.offsetWidth)+'px'
  note.style.top=unit(y+10,0,h-note.offsetHeight)+'px'
 }
 function orbit(dx,dy){
  yaw-=dx
  tilt=unit(tilt+dy*.006,-Math.PI/2,Math.PI/2)
  draw()
 }
 bindGestures(canvas,{
  enabled:()=>!!renderer&&!disposed,
  begin:()=>canvas.focus({preventScroll:true}),
  tap:p=>{if(!p.button)pick(p,true)},
  hover:p=>pick(p,false),
  leave:()=>{note.hidden=true},
  pan:(p,q)=>{panX+=q.x-p.x;panY+=q.y-p.y;draw()},
  orbit,
  zoom:(factor,p)=>{
   const r=canvas.getBoundingClientRect(),next=unit(zoom/factor,.3,12)
   const d=anchorDelta({x:r.left+w/2+panX,y:r.top+h/2+panY+offset},p,next/zoom)
   panX+=d.x;panY+=d.y;zoom=next
   draw()
  }
 })
 canvas.onkeydown=e=>{
  if(!e.altKey||!e.code.startsWith('Arrow'))return
  e.preventDefault()
  e.stopPropagation()
  orbit(.09*((e.code==='ArrowRight')-(e.code==='ArrowLeft')),10*((e.code==='ArrowUp')-(e.code==='ArrowDown')))
 }
 camera('home')
 return {update,camera,get is3D(){return !!renderer},dispose(){
  disposed=true
  observer.disconnect()
  clear()
  box.dispose();alloy.dispose();trace.dispose()
  renderer?.dispose();renderer?.forceContextLoss()
  host.replaceChildren()
 }}
}
