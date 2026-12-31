import {builderLabel} from './builder-berths.mjs'
import {bindGestures} from './gestures.mjs'
import {chartFrame,relief,atlasPlaces} from './atlas-terrain.mjs'
import {surveyed,surveyCorner,surveyLimit} from './lola.mjs'
import {terrainNodes,changedNodes,SCALE} from './terrain.mjs'
import {clamp} from './physics.mjs'
import {vehicle,capacity} from './rover.mjs'
import {groundObservation} from './atlas-route.mjs'
import {routeKnownAt} from './traverse.mjs'
import {position} from './line-physics.mjs'
import {location} from './apron.mjs'
import {podOnGround} from './town-space.mjs'
import {standing} from './yards.mjs'
import {sweepOnMap} from './heavy-clearance.mjs'
import {heavyAreas} from './heavy-seat.mjs'
import {sweepOf,fixed} from './heavy-spec.mjs'
import {machineName} from './heavy-names.mjs'
import {groundOverlay} from './mapping-chart.mjs'

const pi=Math.PI,ink='#071520',cyan='#7ff9e6',yellow='#ffd282',white='#eef6fc'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const cutColor='#2b1820',fillColor='#ffb47e'
const changes=new WeakMap()
export function mappedSoil(w){
 const t=w.terrain
 if(!t?.dz||t.estimated)return []
 let layer=changes.get(t.dz)
 if(!layer||layer.rev!==t.rev){
  const points=[]
  for(const [x,y,dz] of terrainNodes(w))if(dz)points.push({x,y,dz})
  layer={points,rev:t.rev}
  changes.set(t.dz,layer)
 }
 return layer.points
}
// A developed base has tens of thousands of disturbed 10 cm nodes. Join
// neighbours of one sign along each row, so that the map draws a strip
// instead of every node. The covered area is the union of the same squares.
// While a rover digs, only the rows it touched are joined again.
const strata=new WeakMap()
function joinRow(row,j){
 const strips=[]
 let last
 for(const i of [...row.keys()].sort((a,b)=>a-b)){
  const cut=row.get(i)
  if(last&&last.cut===cut&&i===last.i+1)last.end=(last.i=i)/SCALE
  else strips.push(last={i,x:i/SCALE,end:i/SCALE,y:j/SCALE,cut})
 }
 return strips
}
export function soilStrips(w){
 const t=w.terrain,start=performance.now()
 if(!t?.dz||t.estimated)return []
 let layer=strata.get(t.dz)
 if(layer?.rev===t.rev)return layer.strips
 const known=layer&&changedNodes(t,layer.rev)
 // Without a record of the edits, survey a large field a few times a second.
 if(layer&&!known&&start-layer.at<20*layer.cost)return layer.strips
 if(!known)layer={rows:new Map(),joined:new Map()}
 const touched=new Set()
 for(const [x,y,dz] of terrainNodes(known?{terrain:{dz:known}}:w)){
  const i=Math.round(x*SCALE),j=Math.round(y*SCALE)
  let row=layer.rows.get(j)
  if(!row)layer.rows.set(j,row=new Map())
  if(dz){
   if(row.get(i)===dz<0)continue
   row.set(i,dz<0)
  }else if(!row.delete(i))continue
  touched.add(j)
 }
 for(const j of touched)layer.joined.set(j,joinRow(layer.rows.get(j),j))
 if(touched.size||!layer.strips)layer.strips=[...layer.joined.values()].flat()
 layer.rev=t.rev
 if(!known){layer.at=performance.now();layer.cost=layer.at-start}
 strata.set(t.dz,layer)
 return layer.strips
}
const number=n=>Math.abs(n)>=1000?(n/1000).toFixed(2)+' km':n.toFixed(1)+' m'
const colors={ice:'#91eaff',sun:yellow,hopper:yellow,power:yellow,goal:yellow,rover:cyan,site:'#f8bc85',pin:'#ffc35f',excavator:yellow}
const lineColors={road:'#eeddad',rope:'#c8d2d9',pipe:'#6cc8ff',grid:yellow,rail:cyan}
// Icons share the same shapes and colour as their legend entries.
const shapes={
 excavator:'M-4 -3H4V3H-4ZM-5 -7H5V-5H-5ZM-5 5H5V7H-5Z M-2 1L0 -1L2 1',
 rover:'M0 -8L6 6L0 3L-6 6Z',ice:'M0 -8L6 -1L5 4L0 7L-5 4L-6 -1Z M-4 0H4M0 -5V4',
 pad:'M-6 -3L-3 -6H3L6 -3V3L3 6H-3L-6 3Z M-3 0H3M0 -3V3',
 base:'M-7 5V-2L0 -7L7 -2V5Z M-2 5V0H2V5',
 hopper:'M-7 -5H7L2 1V6H-2V1Z',site:'M-6 1L0 -5L6 1L0 6Z',
 power:'M1 -7L-5 1H0L-1 7L5 -1H0Z',battery:'M-6 -4H5V4H-6Z M7 -2V2M-3 0H1M-1 -2V2',
 builder:'M-6 5H3M-3 4L-5 -2L2 -6L6 -2L3 1',sieve:'M-6 -4H6L4 3H-4Z M-3 6H-2M1 6H2',
 kiln:'M0 -7Q9 2 4 5Q0 8 -4 5Q-8 2 -4 -3L-2 1Z',
 sun:'M-3 0A3 3 0 1 1 3 0A3 3 0 1 1 -3 0 M-7 0H-5M7 0H5M0 -7V-5M0 7V5M4 4L5 5M-4 -4L-5 -5M-4 4L-5 5M4 -4L5 -5',
 goal:'M-6 0H6M0 -6V6',pin:'M-4 7V-7L6 -4L-4 0',machine:'M-5 -5H5V5H-5Z'
}
const glyphs={}
const kind=id=>id.startsWith('builder')?'builder':id==='furnace'?'kiln':['generator','reactor'].includes(id)?'power':
 id==='lander'?'base':shapes[id]?id:'machine'
export const machineSymbol=id=>'<svg aria-hidden="true" viewBox="-9 -9 18 18"><path d="'+shapes[kind(id)]+'" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>'

// The machine positions here are the ones used by the world inspector.
// Never map a moving robot to its storage bay or a hopper to the drive target.
export function atlasSymbols(w,objects,D){
 const symbols=atlasPlaces(w,D).filter(p=>p.icon!=='extent'&&p.icon!=='base')
 const add=(p,icon,name,obj,angle)=>symbols.push({x:p.x,y:p.y,icon,name,obj,angle})
 const supply=location(w)
 add(supply,'pad',D('Supply landing zone','補給便の着陸場'),{kind:'ground',x:supply.x,y:supply.y})
 for(const [i,l] of w.landers.entries())add(l,'base',D('Supply lander ','補給船 ')+(i+1),{kind:'lander',id:i})
 for(const p of w.ryuguLog?.landings||[])if(podOnGround(p))
  add(p,'machine',D('Sealed pod · flight ','密閉容器 · 帰還便 ')+p.id,{kind:'samplePod',id:p.id})
 for(const t of w.winter?.towers||[])add(t,'power',D('Solar tower ','太陽電池塔 ')+t.id,{kind:'tower',id:t.id})
 for(const t of w.park?.units||[])add(t,'power',D('Solar park ','太陽光発電所 ')+t.id+
  (t.fallen?D(' · Fallen',' · 倒壊'):t.ready?'':D(' · Under construction',' · 工事中')),{kind:'park',id:t.id})
 for(const t of w.heavy||[])if(t.ready||t.installedKg){
  const shop=fixed(t)
  const note=shop||!t.ready?'':' · '+D('Turning radius ','旋回半径 ')+sweepOf(t).toFixed(2)+' m'
  add(t,shop?'machine':'excavator',machineName(t,D)+note,
   {kind:'heavy',id:t.id},t.a||0)
 }
 for(const s of w.sites)if(s.m>0)add(s,'site',D('Survey point ','調査地点 ')+s.id+' · '+s.m.toFixed(1)+' kg',{kind:'site',id:s.id})
 for(const l of w.lines||[])for(const cart of l.carts||[]){
  const p=position(l,cart.s)
  add(p,'machine',D('Carrier ','運搬台車 ')+l.id,{kind:'line',id:l.id})
 }
 for(const obj of objects){
  if(/^rover\d+$/.test(obj.id)||obj.id==='reactor'&&w.fission)continue
  add(obj,kind(String(obj.id)),obj.name+(obj.state?' · '+obj.state:''),{kind:'equipment',id:obj.id})
 }
 if(!symbols.some(s=>s.obj?.id==='lander'))add({x:-4,y:0},'base',D('Lander','着陸船'),{kind:'base'})
 for(const [id,r] of w.rovers.entries()){
  const m=vehicle(r)
  const battery=r.kwh==null?'':' · '+D('Battery ','電池 ')+Math.round(100*r.kwh/capacity(r))+'%'
  add(r,'rover',D('Mining rover ','採掘ローバー ')+String(id+1).padStart(2,'0')+
   ' · '+r.load.toFixed(1)+' / '+m.cap+' kg'+battery,{kind:'rover',id},r.a)
 }
 return symbols
}

export function raster(){
 let patch,work,preview
 return function update(w,frame,large){
  const {x,y,scale,width,height}=frame,diameter=Math.hypot(width,height)/scale
  const n=large?550:192,span=diameter*1.32,sun=Math.floor(w.t/120)
  const stale=a=>!a||a.span!==span||a.n!==n||Math.max(Math.abs(a.x-x),Math.abs(a.y-y))>(a.span-diameter)/2
  // Cuts are drawn live over the shaded tile, so the tile itself follows a
  // digging rover every other second instead of being traced all the time.
  const now=performance.now(),recut=patch&&patch.rev!==w.terrain.rev&&(work||now-patch.at>2000)
  const rough=!!w.terrain.rough
  if(stale(patch)||recut||patch.sun!==sun||patch.estimated!==w.terrain.estimated||patch.rough!==rough){
   // Complete the in-flight tile even when successive cuts change the
   // ground. Dirty nodes are drawn live over it until the next tile.
   if(!work||work.span!==span||work.n!==n||distance(work,frame)>span/2||work.rough!==rough){
    if(!patch||patch.span!==span||distance(patch,frame)>span/4){
     // A low resolution surface is visible during the first draw. Use
     // the base illumination until the local horizon traces complete.
     const coarse=document.createElement('canvas'),m=large?108:56
     coarse.width=coarse.height=m
     const c=coarse.getContext('2d'),img=c.createImageData(m,m)
     preview={tile:coarse,x,y,n:m,span}
     for(const _ of relief(w,preview,img.data,true)){}
     c.putImageData(img,0,0)
    }
    const tile=document.createElement('canvas')
    tile.width=tile.height=n
    const ctx=tile.getContext('2d'),image=ctx.createImageData(n,n)
    work={tile,x,y,n,span,rev:w.terrain.rev,sun,estimated:w.terrain.estimated,rough}
    work.render=relief(w,work,image.data)
    work.finish=()=>ctx.putImageData(image,0,0)
   }
   const until=performance.now()+(large?9:4)
   do{
    if(work.render.next().done){
     work.finish()
     patch=work;patch.at=performance.now();work=preview=null
     break
    }
   }while(performance.now()<until)
  }else work=preview=null
  return {patch:preview||patch,painting:!!work}
 }
}
function paint(g,f,w,patch,objects,D,index,mark,large,selection,hot){
 const {width:W,height:H,scale:z,angle}=f,px=f.pixel,r=w.rovers[index]
 const hits=[]
 const stroke=(points,color,width=1,dash=[])=>{
  g.beginPath();g.setLineDash(dash);g.strokeStyle=color;g.lineWidth=width
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();g.setLineDash([])
 }
 const label=(s,x,y,color=white,align='left')=>{
  g.textAlign=align;g.lineWidth=3;g.strokeStyle=ink;g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y)
 }
 function icon(type,x,y,a=0,selected=false){
  g.save();g.translate(x,y);g.rotate(a)
  const color=selected?cyan:colors[type]||white
  g.beginPath();g.arc(0,0,large?10:8.5,0,2*pi);g.fillStyle=ink;g.fill()
  if(selected||type==='goal'){g.strokeStyle=color;g.lineWidth=2;g.stroke()}
  const glyph=glyphs[type]??=new Path2D(shapes[type]||shapes.machine)
  g.strokeStyle=g.fillStyle=color;g.lineWidth=1.65
  if(['rover','power','hopper'].includes(type))g.fill(glyph)
  g.stroke(glyph);g.restore()
 }
 g.fillStyle='#102234';g.fillRect(0,0,W,H)
 g.lineJoin=g.lineCap='round'
 g.font='bold '+(large?13:11)+'px "Yu Gothic UI",sans-serif'
 if(patch){
  const side=patch.span*z
  g.save();g.translate(...px(patch));g.rotate(angle)
  g.drawImage(patch.tile,-side/2,-side/2,side,side);g.restore()
 }
 const vehicles=atlasSymbols(w,objects,D),drawn=[],survey=[]
 if(large&&w.mapping)groundOverlay(g,f,w,{D,avoid:vehicles,drawn,hits:survey})
 const edge=surveyLimit
 stroke([[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([a,b])=>px(surveyCorner(edge*a,edge*b))),'#85bad0',1.5,[8,4])
 // Draw metric footprints in world coordinates.
 g.save();g.translate(...px({x:0,y:0}));g.rotate(angle);g.scale(z,-z)
 function box(x,y,width,height,color){
  g.fillStyle=color;g.strokeStyle='#132835';g.lineWidth=1/z
  g.fillRect(x,y,width,height);g.strokeRect(x,y,width,height)
 }
 if(z>.15){
  box(-8.35,-1.5,8.35,3,'#86a9b9')
  box(-1.8,-3.05,1.6,1.55,'#618294')
  for(const c of standing(w))box(c.x-.5,c.y-.5,1,1,c.k?'#9ebdcd':'#b1cbd3')
  for(const c of [...(w.buildings||[]),...(w.habitats||[]).filter(h=>!h.home)])box(c.x-1,c.y-1,2,2,c.broken?'#ac7164':'#b1cbd3')
  for(const p of [w.port,...(w.aprons||[])])if(p.tiles)box(p.x-2,p.y-2,4,4,'#567583')
 }
 g.restore()
 if(z>.25){
  const s=Math.max(1.5,z/SCALE)
  const visible=[]
  for(const p of soilStrips(w)){
   const [u,v]=px({x:(p.x+p.end)/2,y:p.y}),r=s+(p.end-p.x)*z/2
   if(u< -r||u>W+r||v< -r||v>H+r)continue
   visible.push(p)
  }
  // A one-pixel keyline keeps the outline legible on both sun and
  // shade. Fill the actual grid points last so the rim never erases a cut.
  g.save();g.translate(...px({x:0,y:0}));g.rotate(angle);g.scale(z,-z)
  for(const border of [true,false])for(const {x,end,y,cut} of visible){
   const h=(s/2+(border?1:.5))/z
   g.fillStyle=border?'#b8cbd6':cut?cutColor:fillColor
   g.fillRect(x-h,y-h,end-x+2*h,2*h)
  }
  g.restore()
 }
 for(const l of w.lines||[]){
  if(!l.points?.length)continue
  const points=l.corners||l.points
  if(!l.ready)stroke(points.map(px),'#d5e8ee88',1,[5,5])
  const old=points.filter(p=>p.s<=l.built)
  if(l.built>0&&!l.ready)old.push(position(l,l.built))
  stroke((l.ready?points:old).map(px),lineColors[l.kind],Math.max(2,l.kind==='road'?z*1.6:2))
 }
 for(const p of [w.fission,...(w.winter?.towers||[]),...(w.park?.units||[])])if(p?.line?.length)stroke(p.line.map(px),yellow,1.4)
 if(z>.5)for(const t of w.heavy||[])if(t.ready||t.installedKg){
  if(t.ring){
   g.strokeStyle=white;g.lineWidth=1;g.beginPath();g.arc(...px(t),t.ring*z,0,Math.PI*2);g.stroke()
   continue
  }
  for(const e of heavyAreas(t)){
   const {width,depth}=e
   g.save();g.translate(...px(e));g.rotate(angle-(t.a||0))
   g.fillStyle='#071520aa';g.fillRect(-width*z/2,-depth*z/2,width*z,depth*z)
   g.strokeStyle=white;g.lineWidth=1;g.strokeRect(-width*z/2,-depth*z/2,width*z,depth*z)
   g.restore()
  }
  if(t.ready&&t.kind==='excavator')sweepOnMap(g,f,t)
 }
 if(r?.goal){
  const pts=[r,...(r.path||[]),r.goal].map(px)
  stroke(pts,ink,4);stroke(pts,yellow,2.4,[6,3])
 }
 const labels=[]
 for(const j of [...w.jobs,...(w.railPlans||[])])if(j.dest&&!j.fixed&&!j.retreat&&!j.salvage){
  const [x,y]=px(j.dest),d=Math.max(5,z)
  g.save();g.translate(x,y);g.rotate(angle);g.fillStyle='#6dceff55';g.strokeStyle='#7cd9ff'
  g.setLineDash([4,2]);g.fillRect(-d/2,-d/2,d,d);g.strokeRect(-d/2,-d/2,d,d);g.restore()
  if(large){
   const name=D('Planned ','予定 ')+builderLabel(j.who)
   labels.push({x:x+d/2,y,name,width:g.measureText(name).width,color:cyan})
  }
 }
 // There can be several levels at one footprint, notably the screen
 // immediately below the hopper. Keep a pick target for every level.
 const priority=s=>s.icon==='rover'?s.obj.id===index?0:1:s.icon==='hopper'?2:
  s.icon==='power'||s.icon==='sun'||s.icon==='ice'?3:s.icon==='base'?4:5
 vehicles.sort((a,b)=>priority(a)-priority(b))
 function point(s){
  let [x,y]=px(s)
  const edge=s.icon==='goal'||s.icon==='pin'
  if(edge){
   const k=Math.min(1,(W/2-14)/Math.abs(x-W/2),(H/2-14)/Math.abs(y-H/2))
   x=W/2+(x-W/2)*k;y=H/2+(y-H/2)*k
  }
  if(x< -8||y< -8||x>W+8||y>H+8)return
  const match=o=>o&&o.kind===s.obj?.kind&&o.id===s.obj.id
  const selected=s.obj?.kind==='rover'?selection.rovers.includes(s.obj.id):match(selection.object)
  if(match(hot)){g.strokeStyle=white;g.beginPath();g.arc(x,y,13,0,2*pi);g.stroke()}
  const major=selected||edge||s.icon==='hopper'||s.icon==='ice'||s.icon==='sun'||s.icon==='power'||s.obj?.kind==='heavy'
  const hidden=!selected&&!edge&&s.icon!=='rover'&&hits.some(h=>!h.hidden&&Math.hypot(h.x-x,h.y-y)<(large?21:13))
  hits.push({x,y,s,hidden})
  if(hidden)return
  icon(s.icon,x,y,s.angle==null?0:pi/2+angle-s.angle,selected)
  if(s.name&&(selected||large&&(major||z>20&&s.obj?.kind==='equipment'))){
   const name=(selected&&z<1&&distance(s,{x:-3,y:-1})*z<12?D('Base · ','基地 ・ '):'')+s.name.split(' · ')[0]
   labels.push({x,y,name,width:g.measureText(name).width,color:colors[s.icon]})
  }
 }
 for(const s of vehicles){
  if(mark&&s.name===mark.name&&mark.x===s.x&&mark.y===s.y)continue
  point(s)
 }
 if(r?.goal)point({...r.goal,icon:'goal',name:D('Destination','目的地')})
 if(mark)point({...mark,name:mark.name||mark.label,icon:'pin'})
 // Lay out names only after every glyph has its true survey position.
 for(const {x,y,name,width,color} of labels){
  for(const [u,v] of [[x+14,y],[x-14-width,y],[x-width/2,y-22],[x-width/2,y+22]]){
   if(u<6||u+width>W-6||v<11||v>H-11)continue
   if(hits.some(h=>!h.hidden&&Math.abs(h.y-v)<20&&h.x>u-13&&h.x<u+width+13))continue
   if(drawn.some(a=>Math.abs(a.v-v)<20&&a.u<u+width+8&&u<a.u+a.width+8))continue
   drawn.push({u,v,width})
   label(name,u,v+4,color)
   break
  }
 }
 const north=[Math.sin(angle),-Math.cos(angle)]
 const ax=W-25,ay=26
 stroke([[ax,ay],[ax+north[0]*12,ay+north[1]*12]],ink,4)
 stroke([[ax,ay],[ax+north[0]*12,ay+north[1]*12]],white,2)
 label('N',ax+north[0]*17,ay+north[1]*17+4,white,'center')
 const step=10**Math.floor(Math.log10(W/(4*z)))
 const metres=[5,2,1].find(v=>v*step*z<=W/4)*step
 const ticks=[[11,H-13],[11,H-9],[11+metres*z,H-9],[11+metres*z,H-13]]
 stroke(ticks,ink,4);stroke(ticks,white,2)
 label(metres>=1000?metres/1000+' km':metres+' m',10,H-17)
 return hits.concat(survey)
}

export function createAtlas(el,{D,tap,box,onOpen,estimate,hoverHint,selection,closeMenu,park}){
 let open=false,w,index,mark,objects,frame,hits=[],edge,hot,language,dynamic,hasSoil,dirty=true,last=0,traced=0,painting=false,queued=false
 let hover,revision=0
 let mini={x:-2,y:-3,angle:0,span:16,follow:true},big={x:0,y:0,angle:0,span:1440}
 const state=()=>open?big:mini
 const renderTile=raster()
 el.classList.add('fieldAtlas')
 el.innerHTML='<div class="atlasBar"></div><div class="atlasPlot"><canvas></canvas><output hidden></output><div class="mapPicks" hidden></div></div>'+
  '<div class="atlasPlaces"></div><div class="atlasKey"></div>'
 const [bar,plot,places,key]=el.children,[canvas,tip,picks]=plot.children
 const g=canvas.getContext('2d')
 function redraw(){
  if(!w||queued)return
  queued=true
  requestAnimationFrame(()=>{
   queued=false
   if(dirty||painting)draw(w,index,mark,objects)
  })
 }
 function button(action,text,title=text){
  return '<button type="button" data-atlas="'+action+'" title="'+title+'" aria-label="'+title+'">'+text+'</button>'
 }
 function controls(){
  if(!w)return
  const name=D('Map','地図'),active=state().follow
  bar.innerHTML=button('map',open?D('Close','閉じる')+' ×':name+' M')+
   button('follow',active?D('Follow','追従'):D('North','北固定'),D('Toggle rover follow / north up','ローバー追従と北固定を切り替え'))+
   button('out',open?D('Zoom out','縮小'):'−',D('Zoom out','縮小'))+button('in',open?D('Zoom in','拡大'):'＋',D('Zoom in','拡大'))
  canvas.setAttribute('aria-label',open?D('Regional map','広域地図'):D('Local map','周辺地図'))
  if(!open)return
  hasSoil=soilStrips(w).length>0
  places.innerHTML=atlasPlaces(w,D).map(({name},i)=>button(i,name)).join('')+
   (park?button('park',D('Solar park','太陽光発電所')):'')+
   (hasSoil?button('soil',D('Zoom to disturbed ground','掘った跡・盛り土を拡大'),D('Zoom to the nearest cut or fill','近くの掘った跡・盛り土を拡大')):'')
  key.innerHTML='<div>'+D('Left · select or move menu　Right · dig / unload　Shift · queue　Drag · pan','左で選択・移動メニュー　右で掘る・降ろす　Shift で予約　ドラッグで移動')+'</div>'+
   '<div>'+[['#b9a98a','Sun','日なた'],['#385374','Shade','日陰'],['#1e80aa','Permanent shadow','永久影'],['#bc7960','Steep slope','急斜面'],[cutColor,'Cut','掘った跡'],[fillColor,'Fill','盛り土'],[yellow,'Route','経路']].map(([c,e,j])=>'<span><b style="background:'+c+'"></b>'+D(e,j)+'</span>').join('')+'</div>'
 }
 function toggle(value=!open){
  clearTimeout(hover)
  open=!!value
  el.classList.toggle('wide',open)
  closeMenu();edge=hot=null;tip.hidden=picks.hidden=true;dirty=true
  if(open)onOpen?.()
  if(open&&w&&mark?.id?.startsWith('area')){
   big={x:mark.x,y:mark.y,span:mark.span,angle:0}
  }else if(open&&w&&w.rovers[index]&&distance(big,w.rovers[index])>big.span/2){
   const {x,y}=w.rovers[index];Object.assign(big,{x,y})
  }
  controls();redraw()
 }
 function focus(p,span=40){
  clearTimeout(hover);tip.hidden=true
  if(!open)toggle(true)
  big={x:p.x,y:p.y,span,angle:0};picks.hidden=true
  dirty=true;controls();redraw()
 }
 function zoom(factor,mouse){
  clearTimeout(hover);tip.hidden=true
  const v=state(),span=clamp(v.span*factor,4,35000)
  if(mouse){
   if(v.follow){v.follow=false;controls()}
   v.x=mouse.x+(v.x-mouse.x)*span/v.span
   v.y=mouse.y+(v.y-mouse.y)*span/v.span
  }
  v.span=span;picks.hidden=true;dirty=true;redraw()
 }
 el.addEventListener('click',e=>{
  const cmd=e.target.closest('[data-atlas]')?.dataset.atlas
  if(cmd==null)return
  e.stopPropagation()
  if(cmd==='map')toggle()
  else if(cmd==='park')park({...big})
  else if(cmd==='follow'){const v=state();v.follow=!v.follow;v.angle=0;controls();dirty=true;redraw()}
  else if(cmd==='in'||cmd==='out')zoom(cmd==='in'?.5:2)
  else if(cmd==='soil'){
   const r=w.rovers[index]||state()
   let nearest
   for(const p of mappedSoil(w))if(!nearest||distance(p,r)<distance(nearest,r))nearest=p
   if(nearest)focus(nearest,10)
  }
  else{
   const p=atlasPlaces(w,D)[+cmd]
   if(p)focus(p,p.span)
  }
 })
 const at=e=>{
  const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
  let hit,best=12
  for(const p of hits){
   const d=Math.hypot(x-p.x,y-p.y)
   if(!p.hidden&&d<=best){best=d;hit=p.s}
  }
  return {x,y,p:frame.metres(x,y),hit}
 }
 function rotate(turn){
  const v=state()
  v.angle-=turn;v.follow=false;dirty=true;redraw()
 }
 function panKeys(dt,x,y){
  if(!frame)return
  const p=frame.metres(frame.width/2+x*dt*frame.span*frame.scale*.55,frame.height/2-y*dt*frame.span*frame.scale*.55)
  Object.assign(state(),p,{follow:false});dirty=true;redraw()
 }
 const hitAt=({x,y})=>at({clientX:x,clientY:y})
 function hoverAt(pos){
   const bounds=canvas.getBoundingClientRect()
   edge={x:pos.x-bounds.left,y:pos.y-bounds.top,width:bounds.width,height:bounds.height}
   clearTimeout(hover)
   const serial=++revision
   const {x,y,p,hit}=hitAt(pos)
   hot=hit?.obj;canvas.style.cursor=hit?'pointer':'crosshair'
   if(!open&&!hit){tip.hidden=true;return}
   if(!picks.hidden)return
   if(hit)Object.assign(p,{x:hit.x,y:hit.y})
   const measured=surveyed(p.x,p.y)&&!w.terrain.estimated&&routeKnownAt(w,p.x,p.y)
   let info=(hit?.name||D('Ground','地面'))+' · '+hoverHint(hit?.obj||p)+(open?'\nX '+number(p.x)+'　Y '+number(p.y):'')
   if(open&&measured){
    const {z,ice,light,shadow,grade,kelvin,dz}=groundObservation(w,p)
    info+='\n'+D('Height ','標高差 ')+number(z)+'　'+D('Slope ','勾配 ')+Math.round(grade*100)+'%　'+Math.round(kelvin)+' K'
    info+='\n'+(shadow?D('Permanent shadow','永久影'):D('Direct sun ','直射日光 ')+Math.round(light*100)+'%')
    if(ice)info+='　'+D('Ice (model) ','氷（仮定）')+(ice*100).toFixed(1)+'%'
    if(dz){
     const cm=Math.abs(dz)*100
     info+='\n'+(dz<0?D('Ground lowered ','地面の下がり '):D('Ground raised ','地面の盛り上がり '))+
      (cm<.1?D('under 0.1 cm','0.1 cm 未満'):cm.toFixed(1)+' cm')
    }
   }else if(open&&!surveyed(p.x,p.y))info+='\n'+D('Outside survey','測量範囲外')
   else if(open&&w.terrain.rough)info+='\n'+D('Not surveyed yet.','まだ測っていません。')
   const show=text=>{
    tip.hidden=false;tip.textContent=text
    tip.style.left=clamp(x+12,4,frame.width-tip.offsetWidth-4)+'px'
    tip.style.top=(y+tip.offsetHeight+18<frame.height?y+14:Math.max(2,y-tip.offsetHeight-8))+'px'
   }
   show(info.trim())
   // Wait for the pointer to settle before tracing a route across the DEM.
   if(open&&estimate&&!hit?.obj&&surveyed(p.x,p.y)&&w.rovers[index])hover=setTimeout(()=>{
    if(!tip.hidden&&!el.hidden)estimate(p,note=>{
     if(revision===serial&&!tip.hidden&&!el.hidden)show(info.trim()+'\n'+note)
    })
   },260)
 }
 function clickMap(e){
  const {hit,p,x,y}=hitAt(e)
  const apply=s=>{
   picks.hidden=true
   const pt=s?{x:s.x,y:s.y,...s.obj}:p
   tap(pt,e,true)
  }
  if(hit?.obj&&!e.shift&&e.button!==2){
   const group=hits.filter(a=>a.s.obj&&(a.s===hit||a.hidden&&Math.hypot(x-a.x,y-a.y)<(open?21:13)))
   if(group.length>1){
    tip.hidden=true;picks.replaceChildren()
    for(const a of group){
     const b=document.createElement('button')
     b.type='button';b.textContent=a.s.name.split(' · ')[0]
     b.addEventListener('click',()=>apply(a.s));picks.append(b)
    }
    picks.hidden=false
    picks.style.left=clamp(x+10,3,frame.width-picks.offsetWidth-3)+'px'
    picks.style.top=clamp(y-10,3,frame.height-picks.offsetHeight-3)+'px'
    return
   }
  }
  apply(hit)
 }
 bindGestures(canvas,{enabled:()=>!!frame,
  begin:()=>{clearTimeout(hover);closeMenu();tip.hidden=picks.hidden=true},
  orbit:rotate,zoom:(factor,p)=>zoom(factor,hitAt(p).p),box:(rect,done)=>box(rect,done,r=>{
   const [x,y]=frame.pixel(r),b=canvas.getBoundingClientRect()
   return [x+b.left,y+b.top]
  }),
  pan:(a,b)=>{
   const v=state(),p=hitAt(a).p,q=hitAt(b).p
   v.x+=p.x-q.x;v.y+=p.y-q.y
   if(v.follow){v.follow=false;controls()}
   dirty=true;redraw()
  },tap:clickMap,hover:hoverAt,leave:()=>{clearTimeout(hover);tip.hidden=true;edge=hot=null}
 })
 function draw(world,i=0,pin=null,items=[]){
  w=world;index=i;mark=pin;objects=items
  if(el.hidden||!w?.terrain)return
  const now=performance.now(),lang=D('en','ja')
  if(lang!==language||dynamic!==!!w.fission||open&&hasSoil!==(soilStrips(w).length>0)){
   language=lang;dynamic=!!w.fission;controls();dirty=true
  }
  if(!dirty&&now-last<70){
   // Keep tracing the tile, once per display frame, without a repaint.
   if(painting&&now-traced>5){
    painting=renderTile(w,frame,open).painting
    traced=performance.now()
    if(painting)redraw()
    else dirty=true
   }
   return
  }
  const width=plot.clientWidth,height=plot.clientHeight
  if(!width||!height)return
  const ratio=Math.min(devicePixelRatio||1,2)
  if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
   canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
  }
  const v=state(),r=w.rovers[i]
  if(v.follow&&r){v.x=r.x;v.y=r.y;v.angle=r.a-pi/2}
  frame=chartFrame(v,width,height)
  const {patch,painting:active}=renderTile(w,frame,open)
  painting=active;traced=performance.now()
  g.setTransform(ratio,0,0,ratio,0,0)
  hits=paint(g,frame,w,patch,items,D,index,mark,open,selection(),hot)
  last=now;dirty=false
  if(painting)redraw()
 }
 return {draw,toggle,focus,rotate,panKeys,get edge(){return edge},get open(){return open}}
}
