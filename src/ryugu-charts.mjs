// These canvases are inspectors. Only the draft and camera can change here.
import {earthMoon,ryuguPosition,RYUGU_YEAR,DAY,transfer,propagate,AU} from './ryugu-orbit.mjs'
import {SUPPLY} from './physics.mjs'
import {atIntercept,podBudget,upperBudget,trim} from './ryugu-flight.mjs'
import {directLimit,launchLead} from './ryugu-direct.mjs'
import {ground} from './terrain.mjs'
import {returnClear,delivery} from './ryugu.mjs'
import {podOnGround} from './town-space.mjs'
import {inLandingField} from './supply.mjs'
import {surfaceControls,planeView,rotatePlane} from './ryugu-controls.mjs'
const teal='#6fe6d0',gold='#ffd478',white='#f1f6fb',blue='#6cbcff'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const plot=(canvas,width,height)=>{
 canvas.width=width*2;canvas.height=height*2
 const c=canvas.getContext('2d')
 c.scale(2,2);c.lineJoin='round'
 return c
}
function dot(c,x,y,r,col,ring=false){
 c.beginPath();c.arc(x,y,r,0,2*Math.PI)
 if(ring){c.lineWidth=1.7;c.strokeStyle=col;c.stroke()}
 else{c.fillStyle=col;c.fill()}
}
function text(c,x,y,s,col=white,align='left'){
 c.font='bold 12px system-ui';c.textAlign=align;c.fillStyle=col
 c.lineWidth=3;c.strokeStyle='#0a1925';c.strokeText(s,x,y);c.fillText(s,x,y)
}
function path(c,points,color,width=1.3){
 c.beginPath()
 for(const p of points)c.lineTo(...p)
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function interact(canvas,W,H,{move,select,drag,zoom,rotate,focus}){
 const point=(x,y,delta=false)=>{
  const b=canvas.getBoundingClientRect()
  return [(delta?x:x-b.left-1)*W/(b.width-2),(delta?y:y-b.top-1)*H/(b.height-2)]
 }
 canvas.tabIndex=0
 canvas.oncontextmenu=e=>e.preventDefault()
 surfaceControls(canvas,{
  select:(x,y,right)=>select(...point(x,y),right),
  move:(x,y)=>move?.(...point(x,y)),
  pan:(x,y)=>drag(...point(x,y,true)),
  zoom:(f,x,y)=>zoom(f,...point(x,y)),
  rotate:(dx,dy)=>rotate?.(dx,dy)
 })
 if(focus)canvas.ondblclick=e=>focus(...point(e.clientX,e.clientY))
}
const times=(count,f)=>Array.from({length:count+1},(_,i)=>f(i/count))
function orbit(root,d,leg,D,t){
 const canvas=root.querySelector('#ryOrbit'),slider=root.querySelector('#ryEpoch')
 const W=360,H=256,c=plot(canvas,W,H),output=root.querySelector('#ryEpochText')
 const state=d.scene??={x:0,y:0,scale:1}
 const trajectory=leg?times(144,k=>propagate(leg.r1,leg.v1,k*(leg.end-leg.start))):[]
 const loc=p=>{
  const [x,y]=planeView(state).forward(p[0]/AU,-p[1]/AU)
  return [W/2+state.x+state.scale*83*x,H/2+state.y+state.scale*83*y]
 }
 const bodies=[]
 const nearby=(x,y)=>bodies.find(p=>Math.hypot(p.x-x,p.y-y)<=10)
 let hover
 const start=Math.min(Math.floor(t/DAY),leg?leg.start/DAY:Infinity)
 slider.min=start;slider.max=Math.max(start+1,leg?leg.end/DAY:start+475)
 function draw(){
  c.clearRect(0,0,W,H)
  bodies.length=0
  const epoch=d.epoch??t,now=earthMoon(epoch)
  slider.value=epoch/DAY
  output.textContent=(epoch===t?D('Now','現在'):D('Preview','予測'))+' · '+D('Day ','')+Math.floor(epoch/DAY)+D('',' 日目')
  path(c,times(144,k=>loc([Math.cos(k*2*Math.PI)*AU,Math.sin(k*2*Math.PI)*AU])),'#3970a0')
  path(c,times(144,k=>loc(ryuguPosition(k*RYUGU_YEAR).r)),'#418a83')
  if(leg){
   path(c,trajectory.map(loc),gold,1.9)
   dot(c,...loc(leg.r1),5,gold,true);dot(c,...loc(leg.r2),5,gold,true)
   if(epoch>=leg.start&&epoch<=leg.end)dot(c,...loc(propagate(leg.r1,leg.v1,epoch-leg.start)),4,white)
  }
  function body(p,r,col,name,dy){
   const [x,y]=loc(p)
   bodies.push({x,y,name})
   dot(c,x,y,r,col)
   if(hover===name)dot(c,x,y,r+4,white,true)
   text(c,x+(x>230?-9:9),y+dy,name,col,x>230?'right':'left')
  }
  body([0,0],6,gold,D('Sun','太陽'),4)
  body(now.earth,4.8,blue,D('Earth','地球'),-6)
  body(ryuguPosition(epoch).r,4.5,teal,D('Ryugu','リュウグウ'),24)
  // A lunar orbit is less than half a pixel across on the main plot.
  dot(c,318,44,38,'#071521');dot(c,318,44,26,'#53708b',true)
  dot(c,318,44,6,blue);dot(c,318+26*now.pole[0],44-26*now.pole[1],3.7,white)
  text(c,318,94,D('Moon · detail','月の位置（拡大）'),white,'center')
 }
 slider.oninput=()=>{d.epoch=+slider.value*DAY;draw()}
 for(const b of root.querySelectorAll('[data-epoch]'))b.onclick=()=>{
  d.epoch=b.dataset.epoch==='now'?null:leg?.[b.dataset.epoch];draw()
 }
 interact(canvas,W,H,{
  drag(x,y){state.x+=x;state.y+=y;draw()},
  rotate(x,y){rotatePlane(state,x,y);draw()},
  zoom(f,x,y){
   const scale=clamp(state.scale*f,.3,16),step=1-scale/state.scale
   state.x+=(x-W/2-state.x)*step;state.y+=(y-H/2-state.y)*step
   state.scale=scale;draw()
  },
  move(x,y){
   const name=nearby(x,y)?.name
   if(name!==hover){hover=name;draw()}
   canvas.style.cursor=name?'pointer':'grab'
  },
  focus(x,y){
   const p=nearby(x,y)
   if(!p)return
   const scale=Math.min(16,state.scale*2)
   state.x=(W/2+state.x-p.x)*scale/state.scale
   state.y=(H/2+state.y-p.y)*scale/state.scale
   state.scale=scale;draw()
  },
  select(x,y,right){
   if(right){output.textContent=D('Left-click the flight path to preview a date.','飛行経路を左クリックすると、その日を確認できます。');return}
   if(leg&&!nearby(x,y)){
    const dist=p=>{const a=loc(p);return Math.hypot(x-a[0],y-a[1])}
    const k=trajectory.reduce((best,p,i)=>dist(p)<dist(trajectory[best])?i:best,0)
    if(dist(trajectory[k])<=10)d.epoch=leg.start+(leg.end-leg.start)*k/(trajectory.length-1)
   }
   draw()
  }
 })
 root.querySelector('[data-orbit-reset]').onclick=()=>{
  Object.assign(state,{x:0,y:0,scale:1,angle:0,tilt:0});draw()
 }
 draw()
}

export function chartRange(d,back,from){
 const key=back?'inboundPlot':'outboundPlot'
 return d[key]??={x:Math.max(0,Math.floor(from)-5),y:back?380:480,dx:180,dy:back?220:300}
}
export function centreChart(d,back,day,days){
 const range=d[back?'inboundPlot':'outboundPlot']
 if(!range)return
 if(day<range.x||day>range.x+range.dx)range.x=Math.max(0,day-range.dx/2)
 if(days>range.y||days<range.y-range.dy)range.y=clamp(days+range.dy/2,60+range.dy,730)
}
let fieldCache
function dates(root,w,d,back,q,first,list,D,dispatch){
 const canvas=root.querySelector('#ryDates'),out=root.querySelector('#ryCursor')
 const W=480,H=256,c=plot(canvas,W,H),x0=42,y0=10,B=418,A=211
 const state=chartRange(d,back,first)
 const direct=!back&&d.route==='earth',rail=!back&&d.route==='driver'
 const leg=(day,days)=>transfer(day*DAY,days,back,direct)
 const cost=a=>{
  if(direct)return directLimit(a,q.tier).limit
  if(back)return podBudget(q.sample,a.dv,q.kit)
  const injection=rail?Math.abs(atIntercept(a.moonExcess)-q.speed):a.capture
  const upper=upperBudget(q.mass,injection+trim+a.arrival,q.match)
  return upper.fuel+upper.positioning
 }
 const scale=back?Math.max(1,q.reserve):direct?Math.max(1,q.mass):1800
 const before=day=>day*DAY<first*DAY
 const pos=(day,days)=>[x0+(day-state.x)*B/state.dx,y0+(state.y-days)*A/state.dy]
 function bounded(){
  state.x=clamp(state.x,0,1e6-state.dx);state.y=clamp(state.y,60+state.dy,730)
 }
 function draw(){
  bounded()
  const key=JSON.stringify([state,back,d.route,q.tier,first,q.mass,q.sample,q.reserve,q.kit?.podDry,q.match,q.speed])
  c.clearRect(0,0,W,H)
  if(fieldCache?.key!==key){
   // Cache only graphic samples. Pointer selection always solves the exact day pair.
   const grid=document.createElement('canvas')
   grid.width=105;grid.height=67
   const g=grid.getContext('2d')
   for(let i=0;i<grid.width;i++)for(let j=0;j<grid.height;j++){
    const day=Math.round(state.x+state.dx*(i+.5)/grid.width),days=Math.round(state.y-state.dy*(j+.5)/grid.height)
    const a=before(day)?null:leg(day,days)
    const v=a&&cost(a)
    const z=direct?scale/v:v/scale
    const h=clamp(.42+.36*Math.log2(Math.max(.01,z)),0,1)
    g.fillStyle=!a?'#29323d':h<.42?'hsl('+(170+h*65)+' 65% '+(48-41*h)+'%)':
     'hsl('+(30-(h-.42)*23)+' 50% '+(48-52*(h-.42))+'%)'
    g.fillRect(i,j,1,1)
   }
   fieldCache={key,grid}
  }
  c.imageSmoothingEnabled=false;c.drawImage(fieldCache.grid,x0,y0,B,A)
  for(let i=0;i<=4;i++){
   const x=x0+B*i/4,y=y0+A*i/4
   path(c,[[x,y0],[x,y0+A]],'#e1f5ff30');path(c,[[x0,y],[x0+B,y]],'#e1f5ff30')
   text(c,x,y0+A+18,Math.round(state.x+state.dx*i/4),white,'center')
   text(c,x0-6,y+5,Math.round(state.y-state.dy*i/4),white,'right')
  }
  for(const a of list){
   const [x,y]=pos(a.start/DAY,a.days)
   if(x<x0||x>x0+B||y<y0||y>y0+A)continue
   dot(c,x,y,4,'#091b25');dot(c,x,y,4,white,true)
  }
  const [x,y]=pos(back?d.backDay:d.day,back?d.backDays:d.days)
  if((!back||d.backDay!=null)&&x>=x0&&x<=x0+B&&y>=y0&&y<=y0+A){
   dot(c,x,y,8,gold,true);dot(c,x,y,3,gold)
   text(c,x+(x>355?-12:12),y+(y<30?19:-9),(back?d.backDay:d.day)+' / '+(back?d.backDays:d.days),gold,x>355?'right':'left')
  }
 }
 function choose(x,y,click=false,right=false){
  if(x<x0||x>x0+B||y<y0||y>y0+A)return
  let day=Math.round(state.x+(x-x0)*state.dx/B),days=Math.round(state.y-(y-y0)*state.dy/A)
  for(const a of list){
   const [u,v]=pos(a.start/DAY,a.days)
   if(Math.hypot(x-u,y-v)<=5){day=a.start/DAY;days=a.days;break}
  }
  const a=leg(day,days)
  out.textContent=day+' / '+days+' · '+(before(day)?D('Too early to prepare','準備が間に合いません'):!a?D('No flight path','この日程で結べる経路がありません'):Math.round(cost(a)).toLocaleString('en-US')+' kg')
  if(click&&!right)dispatch('ryPick:'+day+','+days+','+Number(back))
 }
 interact(canvas,W,H,{
  move:(x,y)=>choose(x,y),select:(x,y,r)=>choose(x,y,true,r),
  drag(x,y){state.x-=x*state.dx/B;state.y+=y*state.dy/A;draw()},
  zoom(f,x,y){
   const dx=clamp(state.dx/f,20,1600),dy=clamp(state.dy/f,30,670)
   state.x+=(state.dx-dx)*(x-x0)/B;state.y-=(state.dy-dy)*(y-y0)/A
   Object.assign(state,{dx,dy});draw()
  }
 })
 root.querySelector('[data-fit]').onclick=()=>{
  Object.assign(state,{x:Math.max(0,Math.floor(first)-5),y:730,dx:1600,dy:670});draw()
 }
 draw()
}

function lunar(root,w,d,D,refresh){
 const canvas=root.querySelector('#rySite'),W=420,H=236,c=plot(canvas,W,H)
 const view=d.lunar??={x:-12,y:-25,k:4}
 const info=root.querySelector('#ryLocation')
 let plane=planeView(view)
 const pos=p=>{
  const [dx,dy]=plane.forward(p.x-view.x,view.y-p.y)
  return [W/2+dx*view.k,H/2+dy*view.k]
 }
 const world=(x,y)=>{
  const [dx,dy]=plane.inverse((x-W/2)/view.k,(y-H/2)/view.k)
  return {x:Math.round(view.x+dx),y:Math.round(view.y-dy)}
 }
 const pan=(x,y)=>{
  const [dx,dy]=plane.inverse(x,y)
  view.x=clamp(view.x-dx/view.k,-610,610);view.y=clamp(view.y+dy/view.k,-610,0)
 }
 const markers=[]
 let hover,pending
 function inspect(x,y){
  return markers.find(m=>Math.hypot(x-m.x,y-m.y)<=Math.max(5,m.r))
 }
 function draw(){
  c.clearRect(0,0,W,H)
  markers.length=0
  for(let x=0;x<W;x+=4)for(let y=0;y<H;y+=4){
   const p=world(x,y),z=ground(p.x,p.y,w)
   const shade=clamp(29+100*(z-ground(p.x-1,p.y+1,w)),14,56)
   c.fillStyle=!inLandingField(p)?'#17202b':'hsl(205 19% '+shade+'%)'
   c.fillRect(x,y,4,4)
  }
  for(const l of w.lines){
   path(c,l.points.map(pos),l.kind==='road'?'#bea787':'#f1c480',1.6)
  }
  const sets=[[w.cells,D('Structure','構造物')],[w.landers,D('Lander','着陸機')],[w.rovers,D('Rover','ローバー')],
   [w.buildings,D('Building','建物')],[w.habitats,D('Habitat','居住区')],[w.winter.towers,D('Tower','塔')],
   [w.park?.units||[],D('Solar park','太陽光発電所')],
   [w.ryuguLog?.landings?.filter(podOnGround)??[],D('Sample pod','密閉容器')],[[w.fission],D('Reactor','原子炉')],
   [[w.port],D('Spaceport','宇宙港')],[[w.order],D('Supply flight','補給便')]]
  for(const [items,name] of sets)for(const p of items){
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue
   const [x,y]=pos(p),r=Math.max(2,view.k*(p.tier?1.6:.65))
   markers.unshift({p,x,y,r,name})
   dot(c,x,y,r,p.tier?blue:'#d6dad4')
   if(p===hover)dot(c,x,y,r+3,gold,true)
  }
  const [bx,by]=pos({x:0,y:0})
  text(c,bx,by-6,D('Base','基地'),white,'center')
  const [x,y]=pos(d)
  const color=w.terrain.estimated?gold:returnClear(w,d)?teal:'#ff9574'
  dot(c,x,y,8,color,true);dot(c,x,y,3,color)
  text(c,x+10,y-9,d.x+', '+d.y+' m',color)
  const metres=view.k<1?100:10
  path(c,[[14,H-14],[14+view.k*metres,H-14]],white,2)
  text(c,14,H-21,metres+' m')
  const [nx,ny]=plane.forward(0,-15)
  text(c,W-24,18,D('N','北'),white,'center')
  path(c,[[W-24,39],[W-24+nx,39+ny]],white,2)
  dot(c,W-24+nx,39+ny,2.7,white)
 }
 interact(canvas,W,H,{
  drag(x,y){pan(x,y);draw()},
  rotate(x,y){rotatePlane(view,x,y);plane=planeView(view);draw()},
  zoom(f,x,y){
   const k=clamp(view.k*f,.3,10),step=1-k/view.k
   view.k=k;pan((x-W/2)*step,(y-H/2)*step);draw()
  },
  move(x,y){
   const p=world(x,y),m=inspect(x,y)
   info.textContent=(m?m.name+' · ':'')+p.x+', '+p.y+' m'
   canvas.style.cursor=m?'pointer':'crosshair'
   if(m?.p!==hover){hover=m?.p;draw()}
  },
  focus(x,y){
   const m=inspect(x,y)
   if(m){clearTimeout(pending);view.x=m.p.x;view.y=m.p.y;view.k=Math.min(10,view.k*2);draw()}
  },
  select(x,y,right){
   const p=world(x,y)
   if(right){info.textContent=D('Left-click to pick a landing point.','着地点を選ぶには左クリックします。');return}
   if(!inLandingField(p)){info.textContent=D('Outside the landing area','着陸範囲の外です');return}
   const choose=()=>{if(canvas.isConnected){Object.assign(d,p);refresh()}}
   clearTimeout(pending)
   if(inspect(x,y))pending=setTimeout(choose,235)
   else choose()
  }
 })
 root.querySelector('[data-site-reset]').onclick=()=>{
  Object.assign(view,{x:-12,y:-25,k:4,angle:0,tilt:0});plane=planeView(view);draw()
 }
 draw()
}
export function bindCharts(root,w,d,tab,ui,dispatch,refresh){
 if(!root.querySelector('#ryOrbit'))return
 const back=tab==='back',m=w.ryuguReport?.mission,active=m&&!['lost','home'].includes(m.phase)
 const direct=!back&&d.route==='earth'
 const arrival=active?m.out.end/DAY:d.day+d.days
 const day=back?d.backDay:d.day,days=back?d.backDays:d.days
 const leg=Number.isInteger(day)&&day>=0&&day<=1e6&&Number.isInteger(days)&&days>=60&&days<=730?
  transfer(day*DAY,days,back,direct):null
 orbit(root,d,leg,ui.D,w.t)
 const block=root.querySelector('#ryDates')
 const data=JSON.parse(block.dataset.budget)
 const first=back?Math.max(delivery(w.t,1,data.kit)/DAY,arrival):((w.t+(direct?launchLead:SUPPLY.small.flight))/DAY)
 const list=Array.from(root.querySelectorAll('.ryWindows button'),b=>{
  const [day,days]=b.dataset.key.slice(7).split(',').map(Number)
  return {start:day*DAY,days}
 })
 dates(root,w,d,back,data,first,list,ui.D,dispatch)
 if(root.querySelector('#rySite'))lunar(root,w,d,ui.D,refresh)
}
