// Equirectangular chart in degrees. A single displayed longitude interval
// is centred on the pan position, so a crossing of 180° stays continuous.
import {clamp} from './physics.mjs'
import {WORLD,rocks,nearby,radius,deposit,skyAt} from './ryugu-world.mjs'
import {STEP} from './ryugu-shape.mjs'

const rad=Math.PI/180, {cos,sin,abs}=Math
export const wrap=a=>a-360*Math.floor((a+180)/360)
export function chart(view,w,h){
 const scale=view.zoom*Math.min((w-36)/360,Math.max(90,h-224)/180)
 const project=p=>({x:w/2+scale*wrap(p.lon-view.lon),y:h/2+scale*(view.lat-p.lat)})
 const point=(x,y)=>({lon:wrap(view.lon+(x-w/2)/scale),lat:view.lat-(y-h/2)/scale})
 const left=Math.max(14,w/2-scale*180),right=w-left
 const top=Math.max(w<480?138:84,h/2+scale*(view.lat-90))
 const bottom=Math.min(h-(w<480&&h>480?184:112),h/2+scale*(view.lat+90))
 return {project,point,w,h,scale,left,right,top,bottom}
}
export function moveChart(view,w,h,dx,dy){
 const {scale}=chart(view,w,h)
 view.lon=wrap(view.lon-dx/scale)
 view.lat=clamp(view.lat+dy/scale,-90,90)
}
export function zoomChart(view,w,h,x,y,f){
 const p=chart(view,w,h).point(x,y)
 view.zoom=clamp(view.zoom*f,1,500)
 const xy=chart(view,w,h).project(p)
 moveChart(view,w,h,x-xy.x,y-xy.y)
}

const mint='#70f1d3',ice='#c6ddea',amber='#ffcc78',pink='#f8a78b'
export function label(q,x,y,msg,color=ice,centre=false){
 q.save()
 q.font='600 12px system-ui'
 const w=q.measureText(msg).width+16
 if(centre)x-=w/2
 q.fillStyle='#09141df0'
 q.beginPath();q.roundRect(x,y,w,23,5);q.fill()
 q.fillStyle=color;q.textAlign='left';q.fillText(msg,x+8,y+16)
 q.restore()
}
function dot(q,x,y,r,color,fill=false){
 q.beginPath();q.arc(x,y,r,0,2*Math.PI)
 if(fill){q.fillStyle=color;q.fill()}
 else{
  q.lineWidth=3;q.strokeStyle='#071319bb';q.stroke()
  q.lineWidth=1.5;q.strokeStyle=color;q.stroke()
 }
}

// Fixed cartographic light from the upper left, independent of sunlight.
// Sample the slope at each cell centre, including both polar caps.
let relief
function hillshade(q,b){
 if(!relief){
  relief=document.createElement('canvas')
  const width=relief.width=360/STEP,height=relief.height=180/STEP
  const c=relief.getContext('2d'),image=c.createImageData(width,height)
  for(let y=0;y<height;y++){
   const lat=90-y*STEP,k=cos((lat-STEP/2)*rad)
   let nw=radius(lat,-180),sw=radius(lat-STEP,-180)
   for(let x=0;x<width;x++){
    const lon=(x+1)*STEP-180,ne=radius(lat,lon),se=radius(lat-STEP,lon)
    const d=(ne+se+nw+sw)*.5*rad*STEP
    const east=(ne+se-nw-sw)/(d*k),north=(ne+nw-se-sw)/d
    const grey=128+125*(east-north)/Math.hypot(1,east,north)
    const i=(y*width+x)*4
    image.data[i]=image.data[i+1]=image.data[i+2]=grey
    image.data[i+3]=255
    nw=ne;sw=se
   }
  }
  c.putImageData(image,0,0)
 }
 const {x,y}=b.project({lat:90,lon:-180}),width=360*b.scale
 q.save()
 q.globalCompositeOperation='overlay'
 for(const u of [x-width,x])q.drawImage(relief,u,y,width,width/2)
 q.restore()
}

// The direction under the Sun is a point. The night is the opposite
// hemisphere. Trace the visible interval row by row at the plotted scale.
function daylight(q,b,sun){
 const {project,top,bottom,scale}=b
 if(top>=bottom)return
 const {x}=project(sun),left=[],right=[]
 for(let y=top;y<=bottom+1;y++){
  const lat=b.point(x,Math.min(y,bottom)).lat
  const half=Math.acos(clamp(-Math.tan(lat*rad)*Math.tan(sun.lat*rad),-1,1))/rad*scale
  left.push([x-half,y]);right.push([x+half,y])
 }
 const path=left.concat(right.slice().reverse())
 q.beginPath()
 for(const d of [-360*scale,0,360*scale]){
  q.moveTo(path[0][0]+d,top)
  for(const [u,v] of path)q.lineTo(u+d,v)
  q.closePath()
 }
 q.fillStyle='#615c51';q.fill()
 hillshade(q,b)
 // A row in continuous daylight or darkness has no terminator. The
 // longitude seam of the enclosing polygon must not become a sun line.
 q.beginPath()
 for(const d of [-360*scale,0,360*scale])for(const edge of [left,right]){
  let joined=false
  for(const [u,y] of edge){
   const span=abs(u-x)
   if(span<.001||span>=180*scale-.001){joined=false;continue}
   if(joined)q.lineTo(u+d,y)
   else q.moveTo(u+d,y)
   joined=true
  }
 }
 q.lineWidth=1.4;q.strokeStyle='#efc874';q.stroke()
}

function grid(q,b){
 const {scale,top,bottom,left,right,project,point}=b
 const step=[.05,.1,.25,.5,1,2,5,10,15,30,45,90].find(a=>a*scale>65)||90
 q.font='11px Consolas, monospace';q.textAlign='left';q.fillStyle='#d9e3ed'
 q.shadowColor='#02070e';q.shadowBlur=3
 const lon0=point(left,top).lon
 for(let k=Math.ceil(lon0/step);k*step<=lon0+(right-left)/scale;k++){
  const x=left+(k*step-lon0)*scale
  q.fillText(+wrap(k*step).toFixed(2)+'°',x+5,bottom-8)
  q.beginPath();q.moveTo(x,top);q.lineTo(x,bottom)
  q.strokeStyle='#bed9ef35';q.lineWidth=1;q.stroke()
 }
 for(let k=Math.ceil(point(left,bottom).lat/step);k*step<=point(left,top).lat;k++){
  const {y}=project({lat:k*step,lon:0})
  if(y<bottom-18&&y>top+14)q.fillText(+(k*step).toFixed(2)+'°',left+5,y-4)
  q.beginPath();q.moveTo(left,y);q.lineTo(right,y)
  q.strokeStyle=k?'#bed9ef35':'#d6eff6aa';q.lineWidth=1;q.stroke()
 }
 q.shadowBlur=0
}

function blocks(q,b,sun){
 const {scale,left,right,top,bottom,project}=b
 const angle=scale*180/Math.PI
 // Below a pixel, retain the population of large rocks as point symbols.
 // In close-up, query the same spatial index as the grapple.
 const center=b.point((left+right)/2,(top+bottom)/2)
 const reach=rad*WORLD.max*Math.hypot(right-left,bottom-top)/(2*scale)
 const list=reach<200?nearby(center,reach):rocks()
 const sx=sin(sun.lon*rad),cx=cos(sun.lon*rad),sz=sin(sun.lat*rad),cz=cos(sun.lat*rad)
 const marks=[]
 for(const a of list){
  if(a.diameter<5&&scale<4)break
  const {x,y}=project(a)
  const ry=angle*a.diameter/(2*a.r)
  if(y+ry<top||y-ry>bottom)continue
  const rx=ry/Math.max(.004,cos(a.lat*rad))
  if(x+rx<left||x-rx>right)continue
  const day=sz*sin(a.lat*rad)+cz*cos(a.lat*rad)*(sx*sin(a.lon*rad)+cx*cos(a.lon*rad))>0
  const u=Math.max(rx,.9),v=Math.max(ry,.9)
  q.fillStyle=day?'#aa9f8d':'#4c6780'
  if(u<1.4)q.fillRect(x-u,y-v,2*u,2*v)
  else{
   q.beginPath();q.ellipse(x,y,u,v,0,0,2*Math.PI);q.fill()
   if(v>2){
    q.lineWidth=1;q.strokeStyle=day?'#383637':'#07121e';q.stroke()
    q.beginPath();q.ellipse(x,y,u*.72,v*.72,0,0,2*Math.PI)
    q.strokeStyle=day?'#ffffff56':'#c8e2ff42';q.stroke()
   }
  }
  marks.push({a,x,y,u,v})
 }
 return marks
}

export function atlas(q,b,ry){
 const {w,h,top,bottom,left,right,project,point}=b,{ja,t}=ry
 const {sun,earth}=skyAt(t)
 q.save()
 q.fillStyle='#071019';q.fillRect(0,0,q.canvas.width,q.canvas.height)
 q.beginPath();q.rect(left,top,right-left,bottom-top);q.clip()
 q.fillStyle='#182c40';q.fillRect(left,top,right-left,bottom-top)
 daylight(q,b,sun)
 const marks=blocks(q,b,sun)
 grid(q,b)
 for(const [p,msg,color] of [[earth,ja?'地球':'Earth','#83ccff'],[sun,ja?'太陽':'Sun',amber]]){
  const {x,y}=project(p)
  dot(q,x,y,6,color,true);dot(q,x,y,9,color)
  label(q,clamp(x,left+35,right-35),clamp(y+(p===earth?-37:14),top,bottom-24),msg,color,true)
 }
 q.restore()
 const middle=point(w/2,h/2)
 const length=radius(middle.lat,middle.lon)*rad*cos(middle.lat*rad)*60/b.scale
 q.fillStyle='#8ca9c1';q.font='12px system-ui'
 q.fillText(ja?'北 ↑　 東 →':'N ↑   E →',18,top-9)
 if(w>660){
  q.textAlign='center'
  const hint=ry.mission.phase==='surface'&&ry.selected?
   (ja?'ダブルクリックで拡大　・　右クリックで作業を追加':'Double-click to focus  ·  Right-click to add a task'):
   (ja?'ダブルクリックで拡大':'Double-click to focus')
  q.fillText(hint,w/2,top-9)
 }
 q.textAlign='right'
 q.fillText((ja?'中央の横幅 ':'Width at centre ')+ (length*(right-left)/60).toFixed(1)+' m',right,top-9)
 q.textAlign='left'
 return (x,y)=>{
  if(x<left||x>right||y<top||y>bottom)return null
  const p=point(x,y)
  let best=Infinity,rock=null
  for(const {a,x:cx,y:cy,u,v} of marks){
   const d=Math.hypot((x-cx)/Math.max(3,u),(y-cy)/Math.max(3,v))
   if(d<best&&d<=1){rock=a;best=d}
  }
  return rock?{kind:'rock',...rock}:{kind:'ground',...p}
 }
}

export const coord=p=>p.lat.toFixed(2)+'°, '+p.lon.toFixed(2)+'°'
export function surfaceMarks(q,ry,w,h,project,robot,split=Infinity,local=false){
 const {mission:{surface:s},ja,path,target,selected,sent}=ry
 q.save()
 q.beginPath();q.rect(0,0,w,h);q.clip()
 function track(path,observed){
  const color=observed?ice:amber
  q.beginPath()
  let prev=null
  for(const p of path){
   const xy=project(p,true)
   if(xy){
    if(!prev||abs(xy.x-prev.x)>split)q.moveTo(xy.x,xy.y)
    else q.lineTo(xy.x,xy.y)
   }
   prev=xy
  }
  q.strokeStyle='#071319';q.lineWidth=4;q.stroke()
  q.strokeStyle=color;q.lineWidth=2
  if(!observed)q.setLineDash([7,4])
  q.stroke();q.setLineDash([])
  const end=project(path.at(-1),true)
  if(end)dot(q,end.x,end.y,6,color,true)
 }
 for(const row of sent||[]){
  track(row.path,row.reported&&row.receivedPath)
  const aim=row.target&&project(row.target)
  if(aim)dot(q,aim.x,aim.y,10,amber)
 }
 if(path?.length)track(path,false)
 for(const p of s?.visits||[]){
  if(local&&abs(p.lat-s.lat)+abs(wrap(p.lon-s.lon))<.01)continue
  const xy=project(p)
  if(xy)dot(q,xy.x,xy.y,5,ice)
 }
 for(const p of Object.values(s?.pitPoints||{})){
  if(local&&abs(p.lat-s.lat)+abs(wrap(p.lon-s.lon))<.01)continue
  const xy=project(p)
  if(xy){
   const {x,y}=xy
   q.fillStyle=pink;q.fillRect(x-4,y-4,8,8)
   q.strokeStyle='#102131';q.lineWidth=1;q.strokeRect(x-4,y-4,8,8)
  }
 }
 const aim=target||sent?.at(-1)?.target
 if(aim){
  const xy=project(aim)
  if(xy){
   if(target)dot(q,xy.x,xy.y,10,amber)
   label(q,xy.x,xy.y+13,target?(ja?'行き先':'Target'):(ja?'送信した行き先':'Sent target'),amber,true)
  }
 }
 if(robot){
  const {x,y,r=11}=robot
  if(selected){
   dot(q,x,y,r,mint)
   label(q,x,y-r-29,ja?'機体　いまの推定':'Robot · estimated',mint,true)
  }else if(!local)label(q,x,y-36,ja?'機体':'Robot',mint,true)
  if(!local)dot(q,x,y,5,mint,true)
 }
 if(!local){
  const items=ja?[['● 機体',mint],['● 岩','#d6c7b0'],['○ 着地',ice],['■ 掘った跡',pink],['┄ 予測',amber],['▰ 夜','#89add8']]:
   [['● Robot',mint],['● Rock','#d6c7b0'],['○ Landing',ice],['■ Dug',pink],['┄ Forecast',amber],['▰ Night','#89add8']]
  if(sent?.some(row=>row.reported&&row.receivedPath))items.push([ja?'━ 報告':'━ Reported',ice])
  q.font='600 12px system-ui'
  let x=15,y=h-(w<480?180:106)
  for(const [msg,col] of items){
   const width=q.measureText(msg).width+18
   if(x+width>w){x=15;y+=25}
   label(q,x,y,msg,col);x+=width
  }
 }
 q.restore()
}

export function pointerLabel(q,ry,w,h,hover){
 if(!hover||hover.x>w)return
 const {x,y,kind}=hover,{ja,mission:{surface:s}}=ry
 const active=ry.mission.phase==='surface'
 const title=kind==='robot'?(active?(ja?'機体を見る':'Inspect robot'):(ja?'機体':'Robot')):kind==='rock'?
  (ja?'岩 ':'Rock ')+hover.id+' · '+hover.diameter.toFixed(1)+' m · '+(hover.mass/1e3).toFixed(1)+' t':
  coord(hover)+' · '+(ja?'がれき ':'Rubble ')+available(hover,s).toFixed(1)+' kg'
 const act=!active?'':kind==='robot'?(ja?'左クリックで機体を選択':'Left-click to select'):!ry.selected?
  (ja?'作業には機体を選択':'Select the robot to add work'):kind==='rock'?(ja?'右クリックで「つかむ」を追加':'Right-click to add grip'):(ja?'右クリックで「ここを掘る」を追加':'Right-click to add digging here')
 dot(q,x,y,8,kind==='robot'?mint:amber)
 const left=clamp(x+17,8,w-235),top=clamp(y+15,75,h-145)
 label(q,left,top,title,ice)
 if(act)label(q,left,top+24,act,amber)
}
function available(p,s){
 const {key,kg}=deposit(p)
 return Math.max(0,kg-(s?.pits?.[key]||0))
}
