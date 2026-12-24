// A plan is a draft, including its two independent cameras. Picking a
// section quotes an order. Only the order button can dispatch the crew.
import {surfaceControls,planeView,rotatePlane} from './ryugu-controls.mjs'
import {clamp} from './physics.mjs'
import {ground} from './terrain.mjs'
import {dock} from './realism.mjs'
import {surveyed} from './lola.mjs'
import {standing} from './yards.mjs'

const ice='#6befe0',gold='#ffd071',white='#f0f7fd',danger='#ff7b69',cut='#f8a45a',fill='#a1a1fa'
const fmt=(v,n=1)=>Number.isFinite(v)?v.toFixed(n):'—'
const metric=v=>v>=1000?fmt(v/1000,2)+' km':fmt(v,0)+' m'
const tint=(r,seg)=>seg?.broken||r?.stress>1?danger:r?.stress>=.8?gold:r?ice:white
const action=(key,title,on)=>'<button data-map="'+key+'" class="'+(on?'sel':'')+'">'+title+'</button>'
export function surveyPlots(w,draft,{D}){
 const pick=draft.tool||(draft.points.length?'az':'head')
 return '<div class="flex wrap">'+(!w.driver?
  action('head',D('Pick start','始点を選ぶ'),pick==='head')+action('az',D('Pick direction','方位を選ぶ'),pick==='az'):'')+
  action('near',D('Dock','ドック付近'))+action('far',D('Full route','全区間'))+
  action('reset',D('Reset profile','断面全体'))+'</div>'+
  '<canvas id="railMap" aria-label="'+D('Select track alignment','始点と方位の選択')+'"></canvas>'+
  '<output id="railReadout"></output>'+
  '<canvas id="railProfile" aria-label="'+D('Select a 100 m section','断面図で区間を選択')+'"></canvas>'+
  '<div class="railLegend">'+[[ice,D('Under 80%','負荷 80% 未満')],[gold,D('80–100%','80～100%')],[danger,D('Over limit / broken','限界超過・破損')],
   [cut,D('Cut','切土')],[fill,D('Fill','盛土')],[white,D('Pier','支柱')]].map(([c,v])=>'<span style="color:'+c+'">━ '+v+'</span>').join('')+'</div>'+
  '<small>'+D('Drag to pan, wheel to zoom, middle drag or Alt + drag to rotate. Left-click to select. Right-click a section to plan work. Esc closes the map.',
   '左ドラッグで移動、ホイールで拡大、中か Alt＋左ドラッグで回転。左クリックで選択、区間を右クリックして作業を計画。Esc で閉じます。')+'</small>'
}

function plot(canvas,height,state){
 const width=550,c=canvas.getContext('2d')
 canvas.width=width*2;canvas.height=height*2
 c.scale(2,2)
 c.font='600 13px system-ui';c.lineJoin='round'
 let plane=planeView(state)
 function pos(x,y){
  const [a,b]=plane.forward((x-state.x)*state.k,(state.y-y)*state.k)
  return [width/2+a,height/2+b]
 }
 function point(x,y){
  const [a,b]=plane.inverse(x-width/2,y-height/2)
  return [state.x+a/state.k,state.y-b/state.k]
 }
 function line(coords,col,size=1,solid=false){
  c.beginPath()
  for(const p of coords)c.lineTo(...p)
  if(solid){c.fillStyle=col;c.fill()}
  else{c.strokeStyle=col;c.lineWidth=size;c.stroke()}
 }
 function dot([x,y],r,col,hollow=false){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI)
  if(hollow){c.lineWidth=2;c.strokeStyle=col;c.stroke()}
  else{c.fillStyle=col;c.fill()}
 }
 function text(x,y,label,col=white,align='left'){
  c.textAlign=align;c.strokeStyle='#08111a';c.lineWidth=3
  c.strokeText(label,x,y)
  c.fillStyle=col;c.fillText(label,x,y)
 }
 function interact(draw,read,select){
  const pixels=(x,y)=>{
   const b=canvas.getBoundingClientRect()
   return [(x-b.left)*width/b.width,(y-b.top)*height/b.height]
  }
  const at=(x,y)=>point(...pixels(x,y))
  surfaceControls(canvas,{
   pan(x,y){
    const b=canvas.getBoundingClientRect(),[a,t]=plane.inverse(x*width/b.width,y*height/b.height)
    state.x-=a/state.k;state.y+=t/state.k
    draw()
   },
   zoom(f,x,y){
    const [a,b]=at(x,y)
    state.k=clamp(state.k*f,.003,400)
    const [u,v]=at(x,y)
    state.x+=a-u;state.y+=b-v
    draw()
   },
   rotate(x,y){rotatePlane(state,x,y);plane=planeView(state);draw()},
   move(x,y){read(...at(x,y))},
   select(x,y,right){select(...at(x,y),right)}
  })
  draw()
 }
 return {width,height,c,pos,point,text,line,dot,interact}
}
const near=()=>({x:dock.x,y:-12,k:4})
export function bindSurvey(root,w,draft,plan,{D},refresh,work){
 const {line,survey,structure}=plan
 const readout=root.querySelector('#railReadout')
 const pts=survey.points
 const segments=line.sections
 const color=i=>tint(structure?.rows?.[i],segments[i])
 const current=draft.selected??0
 const end=pts.at(-1)||line
 const far=()=>({x:(line.x+end.x)/2,y:(line.y+end.y)/2,
  k:Math.min(460/Math.max(100,Math.abs(line.x-end.x)),190/Math.max(25,Math.abs(line.y-end.y)))})
 for(const button of root.querySelectorAll('[data-map]'))button.onclick=()=>{
  const key=button.dataset.map
  if(key==='near'||key==='far')draft.map=key==='near'?near():far()
  else if(key==='reset')delete draft.profile
  else draft.tool=key
  refresh()
 }
 function inspect(at){
  const ratio=structure?.rows?.[at/100]?.stress
  if(!Number.isFinite(ratio))return ''
  return at+'–'+(at+100)+' m　'+D('Load ','負荷 ')+fmt(100*ratio)+'%'
 }
 function pick(at,right){
  if(at<0||at>=survey.length)return
  draft.selected=at
  if(right)work(at)
  refresh()
 }
 const tool=draft.tool||(draft.points.length?'az':'head')
 readout.textContent=inspect(current)
 const dir=line.az*Math.PI/180
 const map=draft.map??=(w.driver?far():near())
 const {width:W,height:H,c,pos,point,line:stroke,text,dot,interact}=plot(root.querySelector('#railMap'),238,map)
 function along(x,y){
  const d=(x-line.x)*Math.sin(dir)+(y-line.y)*Math.cos(dir)
  if(d<0||!pts.length)return -1
  const p=pts.findLast(a=>Math.hypot(a.x-line.x,a.y-line.y)<=d)
  return Math.floor((p?.s||0)/100)*100
 }
 function draw(){
  c.fillStyle='#08131e';c.fillRect(0,0,W,H)
  if(!w.terrain.estimated){
   // Use the same measured terrain and local changes as the survey.
   const step=4
   for(let i=0;i<W;i+=step)for(let j=0;j<H;j+=step){
    const [x,y]=point(i,j)
    if(!surveyed(x,y))continue
    const d=step/map.k,z=ground(x,y,w),a=ground(x-d,y+d,w)
    const shade=Math.round(clamp(22+60*(z-a)/d+z/85,8,48))
    c.fillStyle='hsl(205 29% '+shade+'%)'
    c.fillRect(i,j,step,step)
   }
  }
  if(map.k>.3){
   dot(pos(dock.x,dock.y),30*map.k,'#92d5d457',true)
   for(const item of w.lines)stroke(item.points.map(p=>pos(p.x,p.y)),'#bac6cc99',1.5)
   for(const p of [...standing(w),...w.landers,...w.habitats,...w.buildings,...w.rovers,w.order,...w.aprons||[]]){
    if(p&&Number.isFinite(p.x+p.y))dot(pos(p.x,p.y),Math.max(2,map.k*(p.tier?1.8:.65)),p.tier?'#dcad79':'#bfd0dc')
   }
   const [a,b]=pos(dock.x,dock.y)
   dot([a,b],4,white)
   text(a+7,b<19?b+16:b-6,D('Dock','ドック'))
  }
  const head=pos(line.x,line.y)
  // The conveyor to be dug in, or the one in the ground.
  if(map.k>.3)stroke([dock,...line.bends||[],line].map(p=>pos(p.x,p.y)),'#92d5d4cc',2)
  c.setLineDash([7,5])
  stroke([head,pos(line.x+40000*Math.sin(dir),line.y+40000*Math.cos(dir))],gold,1.5)
  c.setLineDash([])
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],k=Math.floor(a.s/100)
   const p=[pos(a.x,a.y),pos(b.x,b.y)]
   if(b.shoulder||a.shoulder)stroke(p,fill+'55',map.k*(2+a.shoulder+b.shoulder))
   if(k*100===current)stroke(p,'#ffffff66',8)
   stroke(p,color(k),a.s<(w.driver?.length||0)?5:3)
  }
  dot(head,6,white,true);dot(head,3,gold)
  text(head[0]+8,head[1]+(head[1]>H-20?-8:15),'('+line.x+', '+line.y+')',gold)
  text(12,20,fmt(line.az,2)+'°   ·   '+metric(survey.length))
  const [nx,ny]=planeView(map).forward(0,-21)
  text(W-28,18,D('N','北'),white,'center')
  stroke([[W-28,44],[W-28+nx,44+ny]],white,2)
  dot([W-28+nx,44+ny],3,white)
  const scale=10**Math.floor(Math.log10(120/map.k)),bar=scale*map.k
  stroke([[14,H-20],[14,H-14],[14+bar,H-14],[14+bar,H-20]],white,2)
  text(20+bar,H-10,scale<1?fmt(scale,1)+' m':metric(scale))
  text(W-12,H-12,w.terrain.estimated?D('Unsurveyed','未観測'):w.driver?D('Select section','区間を選択'):
   tool==='head'?D('Pick start','始点を選択'):D('Pick direction','方位を選択'),gold,'right')
 }
 interact(draw,(x,y)=>{
  readout.textContent='X '+fmt(x)+'　Y '+fmt(y)+' m　'+(w.terrain.estimated||!surveyed(x,y)?'':D('Height ','標高差 ')+fmt(ground(x,y,w))+' m')
 },(x,y,right)=>{
  if(right||w.driver){pick(along(x,y),right);return}
  if(tool==='head'){
   draft.points=[{x:Math.round(x),y:Math.round(y)}]
   draft.tool='az'
  }else draft.points=[{x:line.x,y:line.y},{x,y}]
  refresh()
 })
 const canvas=root.querySelector('#railProfile')
 if(pts.length<2||w.terrain.estimated){
  canvas.hidden=true
  return
 }
 const hi=Math.max(...pts.map(p=>Math.max(p.z,p.ground))),lo=Math.min(...pts.map(p=>Math.min(p.z,p.ground)))
 // Profile axes explicitly exaggerate relief. Store the camera in chart
 // units, so changing a draft never recentres a zoomed or panned view.
 const span=pts.at(-1).s
 const sx=472/span,sy=108/Math.max(1,hi-lo),z0=(hi+lo)/2
 const profile=draft.profile??={x:0,y:0,k:1}
 const g=plot(canvas,180,profile)
 const position=(s,z)=>g.pos((s-span/2)*sx,(z-z0)*sy)
 const section=x=>Math.floor((x/sx+span/2)/100)*100
 const label=(x,y,col,v)=>{const [a,b]=position(x,y);g.text(a,b,v,col,'center')}
 g.interact(()=>{
  g.c.clearRect(0,0,g.width,g.height)
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],k=Math.floor(a.s/100)
   const ground=[position(a.s,a.ground),position(b.s,b.ground)]
   const rail=[position(a.s,a.z),position(b.s,b.z)]
   const h=(a.z+b.z-a.ground-b.ground)/2-1
   g.line([...ground,position(b.s,lo-12/sy),position(a.s,lo-12/sy)],'#2c4054',1,true)
   if(h<0||h<=(segments[k]?.fillHeight??line.fillHeight??1)){
    g.line([...ground,position(b.s,b.z-1),position(a.s,a.z-1)],h<0?cut:fill,1,true)
   }else if(b.s%10===0)g.line([ground[1],rail[1]],'#c4d1d9a0',1.4)
   g.line(ground,'#abc1d4',1.4)
   if(current===k*100)g.line(rail,'#ffffff77',8)
   g.line(rail,color(k),3)
  }
  for(let i=0;i<=4;i++){
   const s=span*i/4
   g.line([position(s,lo-15/sy),position(s,hi+6/sy)],'#f1fcff36')
   label(s,lo-28/sy,white,metric(s))
  }
  g.text(12,18,D('Profile · vertical scale ×','断面図・縦倍率 ×')+fmt(sy/sx,2),white)
  g.text(g.width-12,18,fmt(lo)+' – '+fmt(hi)+' m',ice,'right')
 },x=>{readout.textContent=inspect(section(x))},(x,y,right)=>pick(section(x),right))
}
