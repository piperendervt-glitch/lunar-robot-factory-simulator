import {MAP,PILLAR} from './mapping-spec.mjs'
import {cellAt,coverage,reach,tileCells} from './mapping-record.mjs'
import {carPoses} from './worm.mjs'
import {laidRoute} from './line-chart.mjs'

const ink='#071625',sea='#12283a',ice='#7ff9e6',gold='#ffd282',white='#f3fbff',red='#ff786d'
const day=86400,turn=2*Math.PI,N=MAP.size
export const watchRadius=reach(PILLAR.height,PILLAR.detail)
export const freshness=age=>age<=day?1:age>=14*day?.45:1-.55*(age/day-1)/13
export const slopeColor=d=>d<=8?null:d<=12?'#e8c15a':d<=17.5?'#f08a3c':'#e2504a'
export const slipColor=s=>s<=.4?'#0aafa3':s<=.6?'#ffd445':'#ed3836'

// Fit the plane through this reading to its measured neighbours. At the
// edge of a scan a missing sample must not look like zero elevation.
function relief(w,x,y,z){
 let xx=0,xy=0,yy=0,xz=0,yz=0
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  if(!i&&!j)continue
  const q=cellAt(w,x+i,y+j)
  if(!q)continue
  xx+=i*i
  xy+=i*j
  yy+=j*j
  xz+=i*(q.z-z)
  yz+=j*(q.z-z)
 }
 const det=xx*yy-xy*xy
 const dx=det?(yy*xz-xy*yz)/det:xz/(xx+yy||1)
 const dy=det?(xx*yz-xy*xz)/det:yz/(xx+yy||1)
 return {dx,dy,degrees:xx+yy?Math.atan(Math.hypot(dx,dy))*360/turn:null}
}
export function mapSlope(w,x,y){
 const c=cellAt(w,x,y)
 return c?relief(w,Math.round(x),Math.round(y),c.z).degrees:null
}

// Each acquisition minute gets a tiny mask below the colour image. The
// clock can fade individual cells without invalidating any survey tile.
const unit=6,side=N*unit
function paint(w,key,x,y){
 const cells=tileCells(w,key),masks=new Map()
 const mask=k=>({u:k%unit*N,v:side+Math.floor(k/unit)*N})
 for(const c of cells)if(c&&!masks.has(c.t))masks.set(c.t,{t:c.t,...mask(masks.size),n:0})
 const first=Math.min(...masks.keys()),last=Math.max(...masks.keys())
 const all=mask(masks.size),ramp=mask(masks.size+1)
 const tile=document.createElement('canvas')
 tile.width=side
 tile.height=side+N*Math.ceil((masks.size+2)/unit)
 const g=tile.getContext('2d')
 let count=0
 const sum=[0,0,0]
 for(let k=0;k<cells.length;k++){
  const c=cells[k]
  if(!c)continue
  const i=k%N,j=Math.floor(k/N),u=i*unit,v=j*unit
  const {dx,dy,degrees}=relief(w,x+i,y+j,c.z)
  // Keep the four brightness bands distinct even in monochrome.
  const light=Math.round(Math.max(-10,Math.min(10,70*(dx-dy))))
  const rgb=parseInt((slopeColor(degrees)||'#ccdae1').slice(1),16)
  const a=(rgb>>16)+light,d=(rgb>>8&255)+light,e=(rgb&255)+light
  sum[0]+=a
  sum[1]+=d
  sum[2]+=e
  count++
  g.fillStyle='rgb('+a+','+d+','+e+')'
  g.fillRect(u,v,unit,unit)
  if(c.rock>=.09){
   g.fillStyle=ink
   g.beginPath()
   g.arc(u+unit/2,v+unit/2,Math.min(2.9,1+2*c.rock),0,turn)
   g.fill()
  }
  if(c.slip!=null){
   g.fillStyle=slipColor(c.slip)
   g.fillRect(u,v,unit,unit)
  }
  const m=masks.get(c.t)
  m.n++
  g.fillStyle=sea
  g.fillRect(m.u+i,m.v+j,1,1)
  g.fillRect(all.u+i,all.v+j,1,1)
  if(c.t<last){
   g.globalAlpha=(last-c.t)/(last-first)
   g.fillRect(ramp.u+i,ramp.v+j,1,1)
   g.globalAlpha=1
  }
 }
 const avg=count?'rgb('+sum.map(q=>Math.round(q/count)).join(',')+')':sea
 return {tile,masks,first,last,all,ramp,avg,count,str:w.mapping.tiles[key],base:w.mapping.origins?.[key]}
}

// On the linear part of the fade curve, two masks suffice for every age.
// Only tiles straddling a bend need the separate minute masks.
function fade(g,p,t,u,v,a,b){
 function wash(m,alpha){
  g.globalAlpha=alpha
  g.drawImage(p.tile,m.u,m.v,N,N,u,v,a,b)
 }
 const old=t-p.first,recent=t-p.last
 if(recent>=14*day||old===recent)wash(p.all,1-freshness(recent))
 else if(recent>=day&&old<=14*day){
  const f=freshness(recent)
  wash(p.all,1-f)
  wash(p.ramp,1-freshness(old)/f)
 }else for(const m of p.masks.values())if(t-m.t>day)wash(m,1-freshness(t-m.t))
 g.globalAlpha=1
}

// Worker snapshots have new identities but share unchanged encoded images.
const pictures=new Map()
function measured(g,F,w){
 const {tiles,origins}=w.mapping
 const {scale:z,width,height,pixel,angle}=F
 const [cx,cy]=pixel({x:0,y:0}),ratio=g.getTransform?.()?.a||1
 const edge=(a,offset)=>angle?a:(Math.round((offset+a*z)*ratio)/ratio-offset)/z
 g.save()
 g.translate(cx,cy)
 g.rotate(angle)
 g.scale(z,-z)
 g.imageSmoothingEnabled=false
 for(const key in tiles){
  const [x,y]=key.split(',').map(a=>Number(a)*N)
  const [i,j]=pixel({x:x+(N-1)/2,y:y+(N-1)/2}),r=N*z*.71
  if(i< -r||j< -r||i>width+r||j>height+r)continue
  let p=pictures.get(key)
  if(!p||p.str!==tiles[key]||p.base!==origins?.[key]){
   p=paint(w,key,x,y)
   if(pictures.size>=1024)pictures.delete(pictures.keys().next().value)
   pictures.set(key,p)
  }
  if(!p.count)continue
  const u=x-.5,v=y-.5
  if(z<.5){
   let strength=0
   for(const m of p.masks.values())strength+=m.n*freshness(w.t-m.t)
   g.fillStyle=p.avg
   g.globalAlpha=strength/(N*N)
   g.fillRect(u,v,N,N)
   g.globalAlpha=1
   continue
  }
  // Shared pixel edges prevent the unknown hatch from showing at seams.
  const left=edge(u,cx),bottom=edge(v,-cy)
  const a=edge(u+N,cx)-left,b=edge(v+N,-cy)-bottom
  g.drawImage(p.tile,0,0,side,side,left,bottom,a,b)
  if(w.t-p.first>day)fade(g,p,w.t,left,bottom,a,b)
 }
 g.restore()
}

function hatch(g,F,areas,all){
 const {width:W,height:H,scale:z,angle,pixel}=F
 if(!all&&!areas.length)return
 g.save()
 if(!all){
  g.beginPath()
  g.save()
  g.translate(...pixel({x:0,y:0}))
  g.rotate(angle)
  g.scale(z,-z)
  for(const a of areas)g.rect(a.x0,a.y0,a.x1-a.x0,a.y1-a.y0)
  g.restore()
  g.clip()
 }
 g.fillStyle=sea
 g.fillRect(0,0,W,H)
 g.lineWidth=1
 if(all){
  // Anchor the faint metric grid to the base so a pan remains visible even
  // before the first reading. The diagonal key stays in screen space.
  const step=10**Math.floor(Math.log10(50/z))
  const pitch=step*[1,2,5,10].find(n=>n*step*z>=50)*z
  const [x,y]=pixel({x:0,y:0})
  g.strokeStyle='#8ec5e526'
  g.beginPath()
  for(let u=x%pitch;u<W;u+=pitch){
   g.moveTo(u,0)
   g.lineTo(u,H)
  }
  for(let v=y%pitch;v<H;v+=pitch){
   g.moveTo(0,v)
   g.lineTo(W,v)
  }
  g.stroke()
 }
 g.strokeStyle='#8ec5e52c'
 g.beginPath()
 for(let i=-H;i<W;i+=10*Math.SQRT2){
  g.moveTo(i,H)
  g.lineTo(i+H,0)
 }
 g.stroke()
 g.restore()
}

const point=p=>Array.isArray(p)?{x:p[0],y:p[1]}:p
// Move only the number, never the proposed position or its reach. Keep
// the same layout when a larger selection ring appears.
function postMarks(F,posts){
 const sites=posts.map(p=>F.pixel(p)),marks=[]
 const {width:W,height:H}=F
 for(const [i,site] of sites.entries()){
  const [u,v]=site
  if(u<0||u>W||v<0||v>H)continue
  const open=(x,y)=>x>=15&&x<=W-15&&y>=15&&y<=H-15&&(x<W-90||y>90)&&(x>W*.3||y<H-45)&&
   !marks.some(m=>Math.hypot(x-m.x,y-m.y)<30)&&
   !sites.some(s=>s!==site&&Math.hypot(x-s[0],y-s[1])<16)
  let x=u,y=v
  if(!open(u,v)){
   search:for(let r=21;r<=96;r+=12)for(let k=0;k<12;k++){
    const a=u+r*Math.cos(k*turn/12),b=v+r*Math.sin(k*turn/12)
    if(!open(a,b))continue
    x=a
    y=b
    break search
   }
  }
  marks.push({i,x,y,u,v})
 }
 return marks
}
export function postAt(F,posts,p){
 const [x,y]=F.pixel(p)
 const mark=postMarks(F,posts).find(m=>Math.hypot(x-m.x,y-m.y)<=14)
 if(mark)return posts[mark.i]
 let near,distance=4/F.scale
 for(const q of posts){
  const d=Math.hypot(p.x-q.x,p.y-q.y)
  if(d<distance){
   near=q
   distance=d
  }
 }
 return near
}

export function groundOverlay(g,F,w,{D,area,posts=[],selected,choice,unit,simple=false,unknown=false,avoid=[],drawn=[],hits}){
 const {width:W,height:H,scale:z,pixel,angle}=F
 const {areas=[],worms=[],pillars=[],tenders=[],left=[],news=[]}=w.mapping||{}
 if(!unknown&&!w.mapping)return
 g.save()
 hatch(g,F,areas,unknown)
 if(w.mapping?.tiles)measured(g,F,w)
 g.lineCap=g.lineJoin='round'
 g.font='bold 12px "Yu Gothic UI",sans-serif'
 g.textAlign='center'
 g.textBaseline='middle'
 function line(points,color,width=1,dash=[]){
  g.strokeStyle=color
  g.lineWidth=width
  g.setLineDash(dash)
  g.beginPath()
  for(const p of points)g.lineTo(...p)
  g.stroke()
  g.setLineDash([])
 }
 function circle(x,y,r,fill,stroke,width=1){
  g.beginPath()
  g.arc(x,y,r,0,turn)
  if(fill){
   g.fillStyle=fill
   g.fill()
  }
  if(stroke){
   g.lineWidth=width
   g.strokeStyle=stroke
   g.stroke()
  }
 }
 const labels=[],occupied=avoid.map(pixel)
 function name(text,x,y,color){
  labels.push({text,x,y,color})
 }
 if(unknown){
  const [x,y]=pixel({x:-4,y:0})
  g.fillStyle=white
  g.fillRect(x-5,y-3,10,7)
  occupied.push([x,y])
  name(D('Base','基地'),x,y,white)
 }
 const preview=area&&typeof area==='object'&&area.id==null
 let draft
 for(const f of w.mapping?.feeds||[]){
  const color=f.open?red:f.net?'#fbd455':'#9fadb6'
  if(!f.ready)line(f.points.map(p=>pixel(p)),color,1,[3,5])
  const built=laidRoute(f).map(p=>pixel(p))
  if(built.length){
   line(built,ink,4)
   line(built,color,2,f.method==='buried'?[3,3]:[])
  }
  for(const p of f.posts)circle(...pixel(p),4,p.down?red:color,ink)
  if(f.rig.phase!=='park')circle(...pixel(f.rig),5,white,ink)
  if(f.open)name(D('Open wire','断線'),...pixel(f.fault),red)
 }
 for(const [k,a] of (preview?[...areas,area]:areas).entries()){
  if(a.strip){
   if(!a.t||!w.mapping?.feeds?.length)line(a.strip.map(p=>pixel(p)),ice,2,[6,4])
   for(const l of a.lanes)line([pixel(point(l.a)),pixel(point(l.b))],l.done?white:ice,1,[4,3])
   continue
  }
  const {x0,y0,x1,y1}=a,active=a===area||a.id===area?.id||a.id===area
  const corners=[[x0,y1],[x1,y1],[x1,y0],[x0,y0],[x0,y1]].map(p=>pixel(point(p)))
  const color=active&&preview&&(x1-x0<20||x1-x0>200||y1-y0<20||y1-y0>200)?red:active?ice:white
  line(corners,ink,3,[6,5])
  line(corners,color,1.5,[6,5])
  if(preview&&active){
   for(const p of corners.slice(0,4))circle(...p,3.5,color,ink)
   draft=corners
  }
  if(active&&!simple)for(const l of a.lanes||[]){
   const pts=[pixel(point(l.a)),pixel(point(l.b))]
   line(pts,l.done?'#17324438':'#173244ac',1.8)
   line(pts,l.done?'#ffffff50':'#c0fff7de',.8)
  }
  const [x,y]=corners[0]
  const text=a===area&&preview?(x1-x0)+' × '+(y1-y0)+' m':
   D('Area ','範囲 ')+(k+1)+'　'+Math.round((a.t==null?coverage(w,a):a.known)*100)+' %'
  name(text,x,y,color)
 }
 const groups=[]
 function mark(p,i,type,color,kind){
  const [x,y]=pixel(p)
  occupied.push([x,y])
  if(unit===p.id)circle(x,y,14,null,white,2)
  if(hits&&x>=0&&y>=0&&x<W&&y<H)hits.push({x,y,s:{x:p.x,y:p.y,name:type+(i+1),obj:{kind:'mapping',id:kind+':'+p.id}}})
  const fault=p.why||p.fault||p.cars?.some(c=>c.fault)
  if(fault){
   circle(x+8,y-8,7,'#b12d29',white)
   g.fillStyle=white
   g.fillText('!',x+8,y-8)
  }
  const group=groups.find(q=>q.type===type&&Math.hypot(x-q.x,y-q.y)<24)
  if(group){
   group.ids.push(i+1)
   group.x=Math.max(x,group.x)
  }
  else groups.push({x,y,type,color,ids:[i+1]})
 }
 for(const [i,t] of worms.entries()){
  const poses=carPoses(t).map(pixel)
  occupied.push(...poses)
  const r=Math.max(.9,Math.min(5,z*.28))
  line(poses,ink,Math.min(2,r))
  for(const [x,y] of poses.slice(1))circle(x,y,r,ice,ink)
  g.save()
  g.translate(...poses[0])
  g.rotate(angle-t.a)
  if(t.phase==='idle'&&z<6)g.scale(.7,.7)
  line([[8,0],[-5,-5],[-3,0],[-5,5],[8,0]],ink,3)
  g.fillStyle=ice
  g.fill()
  g.restore()
  mark(t,i,D('Train ','ミミズ '),ice,'worm')
 }
 for(const [i,p] of pillars.entries()){
  const [x,y]=pixel(p),color=p.sleep?'#8091a3':gold
  if(p.mast>=1){
   const radius=reach(p.size??PILLAR.height,PILLAR.detail)*z
   circle(x,y,radius,null,ink+'99',2.5)
   circle(x,y,radius,null,color)
  }
  if(p.phase==='post'||p.phase==='home'){
   const dest=p.phase==='post'?p.post:p.home
   if(dest)line([[x,y],...(p.path||[]).map(a=>pixel(point(a))),pixel(dest)],gold,1.5,[2,4])
  }
  g.save()
  g.translate(x,y)
  if(p.phase==='idle'&&z<6)g.scale(.66,.66)
  const shape=[[-4,6],[-2,-2],[-4,-2],[-4,-6],[0,-9],[4,-6],[4,-2],[2,-2],[4,6],[-4,6]]
  line(shape,ink,3)
  g.fillStyle=color
  g.fill()
  line([[-2,-3],[2,-3]],ink,1.5)
  if(!p.sleep&&p.mast>=1)for(const s of [-1,1])line([[6*s,-5],[10*s,-5]],gold,1.5)
  g.restore()
  mark(p,i,D('Tower ','塔 '),color,'pillar')
 }
 for(const [i,p] of tenders.entries()){
  const [x,y]=pixel(p),color='#cdadff'
  if(p.path?.length)line([[x,y],...p.path.map(a=>pixel(point(a)))],color,1.6,[3,3])
  const r=z<6?5:7
  circle(x,y,r,ink,color,1.5)
  line([[x-r*.6,y],[x+r*.6,y]],color,2)
  line([[x,y-r*.6],[x,y+r*.6]],color,2)
  mark(p,i,D('Service ','整備 '),color,'tender')
 }
 for(const [i,p] of left.entries()){
  const [x,y]=pixel(p)
  circle(x,y,4,red,ink)
  mark(p,i,D('Detached car ','外した車 '),red,'left')
 }
 if(w.terrain?.rough||w.realism?.rough){
  const shown=new Set()
  for(let i=(w.history?.length||0)-1;i>=0&&shown.size<6;i--){
   const e=w.history[i]
   if(w.t-e.t>day)break
   if(e.type!=='stalled'||e.detail!=='rock'||shown.has(e.id)||!Number.isFinite(e.x+e.y))continue
   shown.add(e.id)
   const [x,y]=pixel(e)
   circle(x,y,8,ink,red,2)
   line([[x-3,y-3],[x+3,y+3]],red,2)
   line([[x-3,y+3],[x+3,y-3]],red,2)
   name(D('Stopped at rock','岩で停止'),x,y,red)
  }
 }
 for(const q of groups)name(q.type+q.ids.join('·'),q.x,q.y,q.color)
 for(const n of news)if(w.t-n.t<=day){
  for(const p of n.cells||[n]){
   const [x,y]=pixel(point(p)),s=Math.max(5,z)
   g.save()
   g.translate(x,y)
   g.rotate(angle)
   g.lineWidth=2
   g.strokeStyle='#9b2444'
   g.strokeRect(-s/2,-s/2,s,s)
   g.restore()
  }
  name(D(n.n===1?'1 changed square':n.n+' changed squares','変化 '+n.n+' マス'),...pixel(n),'#ffa7b8')
 }
 const chosen=typeof selected==='number'?posts[selected]:selected
 const active=chosen?posts.findIndex(p=>p.x===chosen.x&&p.y===chosen.y):-1
 if(chosen){
  const [x,y]=pixel(chosen)
  if(!choice?.rack)circle(x,y,z*reach(choice?.size??PILLAR.height,PILLAR.detail),'#ffd28220',gold,2)
  if(active<0){
   occupied.push([x,y])
   circle(x,y,6,gold,ink,2)
  }
 }
 for(const {i,x,y,u,v} of postMarks(F,posts)){
  const on=i===active
  occupied.push([x,y])
  if(x!==u||y!==v){
   occupied.push([u,v])
   line([[x,y],[u,v]],ink,3)
   line([[x,y],[u,v]],on?gold:white)
   circle(u,v,3,on?gold:white,ink)
  }
  circle(x,y,on?13:10,on?gold:ink,on?ink:white,2)
  g.fillStyle=on?ink:white
  g.fillText(String(i+1),x,y)
 }
 // Leave the compass, scale, other vehicles and higher-priority names clear.
 for(const {text,x,y,color} of labels){
  if(x< -8||x>W+8||y< -8||y>H+8)continue
  const width=g.measureText(text).width+10
  const right=x+15,left=x-15-width,mid=x-width/2
  for(const [u,v] of [[right,y],[left,y],[mid,y-23],[mid,y+23],
   [right,y-23],[right,y+23],[left,y+23],[left,y-23],
   [left,y-46],[left,y+46],[right,y+46],[right,y-46],[mid,y+46],[mid,y-46]]){
   if(u<3||u+width>W-3||v<12||v>H-12||v<88&&u+width>W-83||v>H-42&&u<W*.28)continue
   if(draft&&u<draft[1][0]+5&&u+width>draft[0][0]-5&&v>draft[0][1]-13&&v<draft[2][1]+13)continue
   if(occupied.some(([a,b])=>a>u-14&&a<u+width+14&&Math.abs(v-b)<20))continue
   if(drawn.some(a=>a.u<u+width+6&&a.u+a.width+6>u&&Math.abs(a.v-v)<21))continue
   drawn.push({u,v,width})
   g.fillStyle='#071625e0'
   g.fillRect(u,v-9,width,18)
   g.fillStyle=color
   g.fillText(text,u+width/2,v)
   break
  }
 }
 g.restore()
}
