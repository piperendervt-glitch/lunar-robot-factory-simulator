// Canvas-only instrument view. Symbols denote actual inventory and work.
// The layer offsets in Build separate stacked floors, never ground targets.
import {builderLabel} from './builder-berths.mjs'
import {pose,cell,dock} from './sim.mjs'
import {breaks} from './construction.mjs'
import {builderPoint,envelope,sockets,metalSockets,chartFocus} from './selection.mjs'
import {METAL} from './metallurgy.mjs'
import {EARTH,MOON,clamp,SUPPLY} from './physics.mjs'
import {ground} from './terrain.mjs'
import {rates} from './power.mjs'
import {vehicle} from './rover.mjs'
import {mastStowed} from './chassis.mjs'
import {landedGuest,tileCentre,SERVICE} from './services.mjs'
import {catalogue,skyMatrix} from './stars.mjs'
import {winterBays,towerPose} from './winter-rig.mjs'
import {inkFor,laidRoute,routeAt} from './line-chart.mjs'
import {driverPoint} from './driver-physics.mjs'
import {installed} from './driver-chart.mjs'
import {dangerRadius} from './driver.mjs'
import {bore} from './driver-profile.mjs'
import {podRadius,podOnGround} from './town-space.mjs'
import {yardPose} from './yards.mjs'
import {heavySize,heavyAreas} from './heavy-seat.mjs'
import {sweepRadius} from './heavy.mjs'
import {sweepOf,fixed} from './heavy-spec.mjs'
import {palletSize} from './pallet-space.mjs'

const {sin,cos,PI}=Math
const ice='#8ff2ee',gold='#ffbf63',white='#ecf6ff',ink='#101d2a',edge='#879eaa'

export function mapProjection(origin,az,pixels,cx,cy){
 const a=cos(az),b=sin(az)
 return {
  project({x,y}){
   const dx=x-origin.x,dy=y-origin.y
   return [cx+pixels*(dx*a+dy*b),cy+pixels*(dx*b-dy*a),true]
  },
  point(sx,sy){
   const dx=(sx-cx)/pixels,dy=(sy-cy)/pixels
   return {x:origin.x+a*dx+b*dy,y:origin.y+b*dx-a*dy}
  }
 }
}

// In the flat view a storey is drawn at the frame's top. Invert its
// projected metre axes, including base tilt and the layer offset.
export function mapDeckPoint(post,x,y,z){
 const [ox,oy]=post(0,0,z),[ex,ey]=post(1,0,z),[nx,ny]=post(0,1,z)
 const a=ex-ox,b=nx-ox,c=ey-oy,d=ny-oy,det=a*d-b*c
 if(!det)return null
 return {x:((x-ox)*d-(y-oy)*b)/det,y:((y-oy)*a-(x-ox)*c)/det}
}

// Keep a little margin on the relief image so driving and dragging do not
// require a fresh height-field sample on every frame.
function reliefLayer(){
 const tile=document.createElement('canvas'),n=128
 tile.width=tile.height=n
 const g=tile.getContext('2d'),image=g.createImageData(n,n)
 let origin,span,revision,seed
 return (ctx,w,centre,extent)=>{
  if(!origin||revision!==w.terrain.rev||seed!==w.seed||span<extent||span>extent*2||
    Math.hypot(origin.x-centre.x,origin.y-centre.y)>(span-extent)/2){
   origin={x:centre.x,y:centre.y}
   span=extent*1.4;revision=w.terrain.rev;seed=w.seed
   const z0=ground(origin.x,origin.y,w)
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=origin.x+span*((i+.5)/n-.5),y=origin.y+span*((j+.5)/n-.5)
    const z=ground(x,y,w)-z0,t=clamp(52+z*Math.min(55,1450/span),22,94),p=4*(i+n*j)
    image.data[p]=t-6;image.data[p+1]=t+1;image.data[p+2]=t+7;image.data[p+3]=255
   }
   g.putImageData(image,0,0)
  }
  ctx.drawImage(tile,origin.x-span/2,origin.y-span/2,span,span)
 }
}

function focus(w,u){
 const p=chartFocus(w,u)
 if(p)return p
 if(u.follow&&w.rovers[u.rover||0])return w.rovers[u.rover||0]
 return {x:-2.5,y:-2}
}

export function mapView(canvas){
 const g=canvas.getContext('2d',{alpha:false}),relief=reliefLayer()
 const info={render:{calls:0,triangles:0}}
 let stars,projection,targets=[],W,H
 function circle(x,y,r,fill,stroke){
  g.beginPath();g.arc(x,y,r,0,2*PI)
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.strokeStyle=stroke;g.stroke()}
 }
 function box(x,y,width,height,fill,stroke){
  if(fill){g.fillStyle=fill;g.fillRect(x-width/2,y-height/2,width,height)}
  if(stroke){g.strokeStyle=stroke;g.strokeRect(x-width/2,y-height/2,width,height)}
 }
 function line(points,color){
  if(!points?.length)return
  g.strokeStyle=color;g.beginPath()
  for(const p of points)g.lineTo(p.x,p.y)
  g.stroke()
 }
 function text(x,y,label,color=white){
  g.fillStyle=color;g.textAlign='center';g.textBaseline='middle'
  g.font='bold 12px monospace';g.fillText(label,x,y)
 }
 function flight(f){
  const x=W/2,y=H*.45,scale=Math.min(W,H)*.32
  if(f.theta==null){
   // Vertical profile of the landing. Keep the touchdown level fixed.
   const level=y+.6*scale,h=level-f.altitude*scale/8
   box(x,level+4,2*scale,8,edge)
   box(x,h-.15*scale,scale,.23*scale,white,ice)
   for(const sign of [-1,1])box(x+sign*.35*scale,h-.04*scale,.05*scale,.08*scale,gold)
   return
  }
  const earth=f.body==='earth',radius=earth?EARTH.radius:MOON.radius
  const r=scale*radius/(radius+Math.max(0,f.altitude))
  const a=f.theta,dx=x+scale*cos(a),dy=y-scale*sin(a)
  circle(x,y,r,earth?'#1d5587':'#656668',earth?ice:white)
  g.setLineDash([4,5]);circle(x,y,scale,null,edge);g.setLineDash([])
  line([{x,y},{x:dx,y:dy}],edge)
  text(x,y,earth?'EARTH':'MOON')
  g.save();g.translate(dx,dy);g.rotate(-f.axis)
  box(0,0,23,9,white,ink)
  if(f.engine)box(-17,0,9,4,gold)
  g.restore()
 }
 function starChart(w,u){
  // A direction chart, not a photometric image. Retain the real camera
  // supply check even when the renderer cannot model adaptation.
  if(u.observe==='rover'||u.observe==='mast'){
   const bus=rates(w)
   u.offline=u.observe==='rover'?!bus.camera:!!w.tip||w.opticsDamage>=1||
    !bus.loads.some(l=>l.id==='science'&&l.fraction===1)
   if(u.offline)return
  }
  stars??=catalogue().sort((a,b)=>a.mag-b.mag).slice(0,u.graphics?.stars??1000)
  const a=u.az,b=u.alt,f=H/(2*Math.tan((u.fov||52)*PI/360)),m=skyMatrix(w.t)
  function plot(x,y,z,r,color){
   if(z<0)return
   const north=y*cos(a)-x*sin(a),depth=north*cos(b)-z*sin(b)
   if(depth<=0)return
   const X=W/2+f*(x*cos(a)+y*sin(a))/depth,Y=H/2-f*(north*sin(b)+z*cos(b))/depth
   if(X>=-r&&Y>=-r&&X<=W+r&&Y<=H+r)circle(X,Y,r,color)
  }
  for(const {dir:[x,y,z],mag} of stars){
   plot(m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z,Math.max(.7,1.7-mag/4),white)
  }
  plot(...w.sun.earthDir,9,'#7dbbec')
  plot(w.sun.x,w.sun.y,w.sun.z,6,gold)
  const horizon=clamp(H/2-f*Math.tan(b),0,H)
  box(W/2,(horizon+H)/2,W,H-horizon,'#343b42')
  if(!u.clean)circle(W/2,H/2,7,null,edge)
 }
 function draw(w,u){
  W=innerWidth;H=innerHeight
  const scale=(u.renderScale||100)/100,width=Math.round(W*scale),height=Math.round(H*scale)
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  g.setTransform(width/W,0,0,height/H,0,0)
  projection=null;targets=[];u.offline=false;u.snap=false
  box(W/2,H/2,W,H,'#050d17')
  if(u.remote&&!u.remote.external){
   const r=u.remote,s=r.obs,p=r.prediction
   const hidden=()=>[0,0,false]
   if(s){
    const scale=Math.min(H,W)/(r.external?(r.dist||14):7)
    const {project}=mapProjection(s,r.external?r.az||0:(s.a||0)-PI/2,scale,W/2,H*.6)
    const forecast=r.external||r.mode==='B'||r.mode==='C'
    for(const [x,y] of (forecast?r.points:null)||s.points||[]){
     const [a,b]=project({x,y});box(a,b,3,3,edge)
    }
    for(const o of r.objects||s.objects||[]){
     const [x,y]=project(o);circle(x,y,7,o.type==='site'?gold:edge);text(x,y+17,o.type)
    }
    function symbol(a,col){
     const [x,y]=project(a)
     circle(x,y,8,ink,col)
     const [b,c]=project({x:a.x+Math.cos(a.a||0),y:a.y+Math.sin(a.a||0)})
     line([{x,y},{x:b,y:c}],col)
    }
    if(r.mode==='C')for(const a of p?.samples||[])symbol(a,gold)
    symbol(s,white)
    if(forecast&&p?.state)symbol(p.state,ice)
   }
   return {project:hidden,post:hidden,ground:hidden,r:hidden()}
  }
  const report=u.remote?.external&&u.remote.report
  if(u.remote&&!report){
   const hidden=()=>[0,0,false]
   return {project:hidden,post:hidden,ground:hidden,r:hidden()}
  }
  if(report)w=report
  if(u.intro<9)return flight(u.flight)
  if(!report&&u.observe!=='heavy'&&(u.observe||u.alt<0)){
   starChart(w,u)
   const hidden=()=>[0,0,false]
   return {project:hidden,post:hidden,ground:hidden,r:hidden()}
  }
  const centre={...focus(w,u)},build=u.mode==='build',narrow=W<=700&&W<H
  // Share the unpanned target with the cursor-anchored zoom controller.
  u.subject={x:centre.x,y:centre.y,z:centre.z??0}
  if(u.pan){centre.x+=u.pan.x;centre.y+=u.pan.y}
  const x0=W/2,y0=H*.52
  const pixels=Math.min(W,H)/u.dist,a=u.az
  const {project}=projection=mapProjection({...centre},a,pixels,x0,y0)
  const dot=(kind,id,p,radius)=>targets.push({kind,id,p:project(p),radius:pixels*radius})
  const rect=(kind,id,p,width,height,angle=a)=>targets.push({kind,id,p:project(p),a:angle,
   dx:width*pixels/2,dy:height*pixels/2})
  function cable(points,id,color,kind='cable'){
   if(!(points?.length>1))return
   line(points,color)
   const path=new Path2D()
   for(const p of points){const [x,y]=project(p);path.lineTo(x,y)}
   targets.push({kind,id,path})
  }
  const deck=pose(w),post=(x,y,z)=>{
   const p=project(deck.point(x,y,z))
   if(build)p[1]-=pixels*(z-(centre.z||0))*cos(u.alt)
   return p
  }
  const yardPost=y=>{
   const at=yardPose(y)
   return (x,Y,z)=>{
    const p=project(at.point(x,Y,z))
    if(build)p[1]-=pixels*(y.z+z-(centre.z||0))*cos(u.alt)
    return p
   }
  }
  const extent=2*Math.hypot(Math.max(W-x0,x0),Math.max(H-y0,y0))/pixels
  const grid=[.5,1,2,5,10,20,50].find(n=>pixels*n>=44)||50
  g.save()
  g.translate(x0,y0);g.scale(pixels,-pixels);g.rotate(-a);g.translate(-centre.x,-centre.y)
  g.lineWidth=1.4/pixels
  if(report){
   // Unknown terrain stays hatched, even when the player pans away
   // from the camera. Only received point samples decorate the grid.
   g.beginPath()
   for(let j=-extent;j<extent;j+=14/pixels){
    g.moveTo(centre.x+j-extent,centre.y-extent)
    g.lineTo(centre.x+j+extent,centre.y+extent)
   }
   g.strokeStyle='#152432';g.stroke()
   for(const frame of u.remote.frames||[])for(const [x,y] of frame.points||[])
    box(x,y,3/pixels,3/pixels,edge)
  }else relief(g,w,centre,extent)
  const x=Math.floor(centre.x/grid)*grid,y=Math.floor(centre.y/grid)*grid
  g.beginPath()
  for(let d=-Math.ceil(extent/grid);d<=Math.ceil(extent/grid);d++){
   g.moveTo(x+grid*d,y-extent);g.lineTo(x+grid*d,y+extent)
   g.moveTo(x-extent,y+grid*d);g.lineTo(x+extent,y+grid*d)
  }
  g.strokeStyle='#cce4f01b';g.stroke()
  function planSymbol(p,ghost=false){
   const col=ghost?u.buildPreview.err?'#ff846d':ice:p.broken?'#cf6654':p.sand?gold:white
   g.save()
   g.translate(p.x,p.y)
   g.rotate((p.rot||0)*PI/2)
   if(ghost)g.setLineDash([.12,.06])
   if(p.kind==='pod')circle(0,0,.96,ghost?null:'#285566',col)
   else if(p.kind==='tunnel'||p.kind==='lock')box(0,0,2,1.54,ghost?null:'#344853',col)
   else if(p.kind==='post')box(-1,-1,.16,.16,col)
   else if(p.kind==='door')for(const s of [-.9,.9])box(s,-1,.2,.06,col)
   else if(['brace','wall','beam'].includes(p.kind))box(0,-1,2,.074,col)
   else box(0,0,2,2,ghost?null:p.sand?'#614e39':'#464749',col)
   g.restore()
  }
  function frameSymbol(x,y){
   g.save();g.setLineDash([.12,.06])
   box(x,y,.96,.96,null,u.buildPreview.err?'#ff846d':ice)
   g.restore()
  }
  for(const p of w.buildings||[])planSymbol(p)
  for(const h of w.habitats||[])if(!h.home)planSymbol(h)
  if(!u.clean&&u.buildPreview){
   const q=u.buildPreview
   if(q.yard?.cells)for(const c of q.yard.cells)frameSymbol(q.yard.x+c.x,q.yard.y+c.y)
   else for(const p of q.pieces||(q.plan?[q.plan]:[]))planSymbol(p,true)
  }
  if(w.rovers.length)for(const s of w.sites){
   if(s.m<=0)continue
   const color=s.ice?ice:gold
   circle(s.x,s.y,.8,color+'22',color)
   circle(s.x,s.y,.09,color)
   dot('site',s.id,s,.95)
  }
  for(const p of [w.port,...w.aprons||[]])for(let i=0;i<p.tiles;i++){
   const t=tileCentre(p,i)
   box(t.x,t.y,SERVICE.tile,SERVICE.tile,p.damage?'#845346':'#696f74',edge)
   rect('port',p===w.port?'port':'supply',t,SERVICE.tile,SERVICE.tile)
  }
  for(const p of [w.port,...w.aprons||[]])if(p.guide){
   for(const dx of [-1.95,1.95])for(const dy of [-1.95,1.95])
    circle(p.x+dx,p.y+dy,Math.max(.105,2/pixels),p.lit?ice:edge)
   circle(p.x+2.4,p.y,.165,ink,p.lit?ice:edge)
  }
  const bridge=w.port.bridge
  if(bridge?.open){
   const h=w.habitats.find(p=>p.id===bridge.lock)
   const path=h?[w.port,bridge.a,bridge.b,h]:[w.port,bridge.a,bridge.b]
   g.save()
   g.lineWidth=1.4;line(path,white)
   g.lineWidth=1.12;line(path,'#357082')
   g.restore()
  }
  const d=w.driver,n=installed(d)
  if(n){
   const end=driverPoint(w,d,n)
   g.save()
   const size=bore(d)
   g.lineWidth=Math.max(4/pixels,1.4*size)
   cable([d,end],'driver',gold,'driver')
   g.lineWidth=Math.max(1.5/pixels,.6*size)
   line([d,end],ink)
   if(d.job){
    const p=driverPoint(w,d,d.job.s)
    circle(p.x,p.y,Math.max(.44,4/pixels),white)
   }
   const q=(d.shot||d.last)?.prediction
   if(q&&!u.clean){
    g.lineWidth=1.5/pixels
    g.setLineDash([8/pixels,6/pixels])
    line([d,driverPoint(w,d,Math.max(n,extent))],gold)
    g.setLineDash([])
    for(const [p,col] of [[q.nominal,gold],[q.failure,'#ff7366']])if(p?.impact){
     circle(p.x,p.y,Math.max(6/pixels,dangerRadius(q,p===q.nominal)),col+'33',col)
    }
   }
   g.restore()
  }
  for(const [i,s] of [...w.landers,landedGuest(w)].entries())if(s){
   const k=SUPPLY[s.tier].scale
   const guest=i===w.landers.length
   const kind=guest?'port':'lander',id=guest?'port':i
   box(s.x,s.y+1.6*k,.8*k,2.3*k,edge,white)
   rect(kind,id,{x:s.x,y:s.y+1.6*k},.8*k,2.3*k)
   circle(s.x,s.y,1.55*k,ink,white)
   circle(s.x,s.y,.95*k,edge)
   dot(kind,id,s,1.55*k)
  }
  for(const p of w.ryuguLog?.landings||[])if(podOnGround(p)){
   circle(p.x,p.y,podRadius,ink,gold)
   circle(p.x,p.y,podRadius/2,ice)
   dot('samplePod',p.id,p,podRadius)
  }
  for(const order of [w.order,w.port.extra])if(order){
   const radius=SUPPLY[order.tier].foot
   circle(order.x,order.y,radius,null,gold)
   if(order===w.order)dot('lander',w.landers.length,order,radius)
   else dot('port','supply',order,radius)
  }
  cable(w.port.line,'port',ice)
  for(const route of w.lines||[]){
   const points=laidRoute(route),colour=inkFor(route)
   if(points.length<2)continue
   g.save()
   g.lineJoin='round'
   const width=Math.max(route.kind==='road'?1.6:route.kind==='rail'?.84:.1,2.8/pixels)
   g.lineWidth=width+2/pixels
   line(points,ink)
   g.lineWidth=width
   cable(points,route.id,colour,'line')
   if(route.kind==='rail'||route.kind==='road'){
    g.lineWidth=width*.5
    if(route.kind==='road')g.setLineDash([.35,.25])
    line(points,route.kind==='road'?'#81786f':ink)
    g.setLineDash([])
   }
   g.lineWidth=1.6/pixels
   for(const p of [points[0],points.at(-1)])circle(p.x,p.y,4/pixels,ink,colour)
   for(const car of route.carts||[]){
    const p=routeAt(points,car.s),length=Math.max(.92,12/pixels)
    g.save();g.translate(p.x,p.y);g.rotate(p.az)
    box(0,0,length,length*.63,car.load?colour:ink,white)
    circle(car.dir*length*.46,0,.135*length,white,ink)
    g.restore()
   }
   if(route.fault){
    const p=routeAt(points,route.faultAt??route.built/2)
    circle(p.x,p.y,6/pixels,colour,ink)
    for(const sign of [-1,1])line([{x:p.x-3/pixels,y:p.y-sign*3/pixels},{x:p.x+3/pixels,y:p.y+sign*3/pixels}],ink)
   }
   g.restore()
  }
  for(const t of w.winter?.towers||[]){
   cable(t.line,t.id,gold,'tower')
   if(!towerPose(t).placed)continue
   circle(t.x,t.y,.92,ink,gold)
   if(t.ready){
    g.save();g.translate(t.x,t.y);g.rotate(-w.sun.az)
    box(0,0,3,.42,'#225276',ice)
    g.restore()
   }
   dot('tower',t.id,t,Math.max(1.1,5/pixels))
  }
  for(const t of w.park?.units||[]){
   cable(t.line,t.id,gold,'park')
   const color=t.fallen?'#ef8169':t.ready?gold:ice
   if(t.fallen)line([t,{x:t.x+t.reach*t.fallX,y:t.y+t.reach*t.fallY}],color)
   if(t.foundation||t.ready||t.installedKg||t.fallen){
    for(const p of t.feet||[]){line([t,p],color);box(p.x,p.y,1.5,1.5,ink,color)}
   }else circle(t.x,t.y,5,null,color)
   if(!t.fallen&&(t.ready||t.panels)){
    g.save();g.translate(t.x,t.y);g.rotate(-w.sun.az)
    box(0,1.2,12,Math.max(.2,2/pixels),'#225276',color)
    g.restore()
   }
   dot('park',t.id,t,Math.max(5,5/pixels))
  }
  const f=w.fission
  if(f?.modules){
   cable(f.line,'fission',gold)
   for(let i=0;i<f.wings;i++){
    const x=f.x+(i?1:-1)*1.38
    box(x,f.y,2,.25,edge,white)
    rect('fission','fission',{x,y:f.y},2,.25)
   }
   circle(f.x,f.y,.55,ink,white);circle(f.x,f.y,.27,f.running?ice:edge)
   dot('fission','fission',f,.55)
   if(f.ready){
    const reel={x:f.x+.36,y:f.y+.67}
    circle(reel.x,reel.y,.19,ink,gold)
    dot('cable','fission',reel,.19)
   }
  }
  for(const d of w.debris){
   box(d.x,d.y,.8,.8,'#754f46',gold)
   rect('debris',d.id,d,.8,.8)
  }
  const grade=u.grade||w.rovers[0]?.grade
  if(grade&&!u.clean)box(grade.x,grade.y,grade.width,grade.height,'#79ffee18',ice)
  const hull=deck.point(-4.4,0,1)
  box(hull.x,hull.y,8,3,ink,edge)
  rect('base','base',hull,8,3)
  box(hull.x,hull.y,7.75,1.85,'#8d989f',white)
  if(w.equipment.furnace){
   const p=deck.point(-2.7,0,1.376)
   box(p.x,p.y,1.25,1.65,'#364756',gold)
   rect('equipment','furnace',p,1.25,1.65)
  }
  if(w.equipment.sieve){
   const p=deck.point(-2.7,-1.54,1.08)
   box(p.x,p.y,.8,.63,'#275d65',ice)
   rect('equipment','sieve',p,.8,.63)
  }
  if(w.equipment.rails){
   const p=deck.point(-1.326,0,1.02)
   box(p.x,p.y,1.648,2.476,'#364756',white)
   rect('equipment','rails',p,1.648,2.476)
  }
  for(const [key,x] of Object.entries(sockets)){
   if(!w.equipment[key])continue
   const p=deck.point(x,-1.43,1.295)
   box(p.x,p.y,key==='parcel'?.18:.58,.38,key==='rack'?ice:edge,white)
   rect('equipment',key,p,key==='parcel'?.18:.58,.38)
  }
  for(const [key,[x,width]] of Object.entries(metalSockets)){
   if(!w.equipment[key])continue
   const p=deck.point(x,-1.94,2.09)
   box(p.x,p.y,width,.71,ink,key==='mre'?gold:edge)
   if(key==='mre')circle(p.x-.174,p.y,.19,w.metal?.T===METAL.hot?gold:edge)
   else box(p.x,p.y,width-.19,.48,key==='ebm'?ice:edge)
   rect('equipment',key,p,width,.71)
  }
  for(const {id,x,y,z,index=0} of winterBays)if(w.equipment[id]>index&&z<1){
   const p=deck.point(x,y+Math.sign(y)*.29,z)
   box(p.x,p.y,.78,.22,id==='rfc'?ice:id==='gasTank'?'#377c94':gold,white)
   rect('equipment',id,p,.78,.22)
  }
  for(const [key,id,x,y,z] of [['science','science',-1,-2.1,1.633],['mast','radio',-.43,-2.7,1.75],['cable','port',-1.83,-2.46,.8]]){
   if(!w.equipment[key])continue
   const p=deck.point(x,y,z)
   circle(p.x,p.y,.19,ink,key==='cable'?gold:ice)
   dot(key==='cable'?'cable':'equipment',id,p,.19)
  }
  for(const [i,x] of [-1.93,-4.43,-7.55].entries()){
   if(i?w.equipment.solar<i:w.equipment.reactor&&!w.realism?.remote)continue
   const p=deck.point(x,i?1.32:.86,i?1.91:1.13)
   box(p.x,p.y,i?1.7:1,.83,'#225276',ice)
   rect('equipment','solar'+i,p,i?1.7:1,.83)
  }
  circle(dock.x,dock.y,.47,'#275d65',ice)
  // A received report lists the paving next to its terrain survey.
  for(const e of (report?report.slabs:w.terrain?.slabs)||[]){
   g.save();g.translate(e.x,e.y);g.rotate(e.a)
   const hue=e.stage==='done'?'#6d675f':'#5a4a3c'
   if(e.shape==='circle')circle(0,0,e.width/2,hue,null)
   else box(0,0,e.length,e.width,hue,null)
   g.restore()
  }
  for(const p of w.pallets||[]){
   const [a,b]=palletSize(p)
   g.save();g.translate(p.x,p.y);g.rotate(p.a||0);box(0,0,a,b,'#3b4650',gold);g.restore()
  }
  for(const t of w.heavy||[]){
   if(t.ring){
    circle(t.x,t.y,t.ring,null,t.lit?gold:ice)
    continue
   }
   if(t.boxes){
    for(const e of heavyAreas(t)){
     g.save();g.translate(e.x,e.y);box(0,0,e.width,e.depth,t.ready?ink:null,t.ready?white:ice);g.restore()
     rect('heavy',t.id,e,e.width,e.depth,a)
    }
    continue
   }
   const {width,depth}=heavySize(t),hue=t.ready?white:ice
   g.save();g.translate(t.x,t.y);g.rotate(t.a||0)
   box(0,0,width,depth,t.ready?ink:null,hue)
   if(t.ready&&t.kind==='excavator'){
    if(!u.clean){g.setLineDash([.4,.25]);circle(0,0,sweepRadius,null,gold);g.setLineDash([])}
    for(const side of [-1,1])box(4.1*side,0,1.8,3.5,t.load?gold:edge,white)
    line([{x:0,y:0},{x:3,y:0}],ice)
   }else if(t.ready&&!fixed(t)){
    if(!u.clean){g.setLineDash([.4,.25]);circle(0,0,sweepOf(t),null,gold);g.setLineDash([])}
    line([{x:0,y:0},t.kind==='crane'?{x:t.reach*Math.cos(t.slew),y:t.reach*Math.sin(t.slew)}:{x:3,y:0}],ice)
   }
   g.restore()
   rect('heavy',t.id,t,width,depth,a-(t.a||0))
  }
  for(const [i,r] of w.rovers.entries()){
   if(r.goal&&!u.clean&&(!report||r.path)){
    g.setLineDash([.2,.1]);line([r,...r.path||[],r.goal],ice);g.setLineDash([])
   }
   g.save();g.translate(r.x,r.y);g.rotate(r.a)
   const m=vehicle(r),pv='#225276'
   for(const side of [-1,1])for(const dx of [-.418,0,.418])box(dx,side*.457,m.D,m.b,ink,edge)
   box(0,0,1.05,.72,r.stalled?gold:white,ink)
   box(-.22,0,.56,.56,ink)
   if(r.load)box(-.22,0,.54,.54*clamp(r.load/m.cap),gold)
   if(m.width)box(.67,-.11,.18,m.width,'#289392')
   if(m.mount==='side'){
    if(m.panels!==2)box(-.58,0,.06,.96,pv,ice)
    if(m.panels>=2)for(const s of [-1,1])box(0,s*.558,.96,.06,pv,ice)
   }else if(m.panels){
    g.translate(.342,0)
    const tracking=m.mount==='track'&&!mastStowed(r)
    if(tracking)g.rotate(Math.atan2(w.sun.y,w.sun.x)-r.a)
    box(0,0,tracking?.06:m.area/.96,.96,pv,ice)
   }
   g.restore()
   rect('rover',i,r,.836+m.D,m.mount==='side'?1.17:.914+m.b,a-r.a)
  }
  if(report&&u.remote.prediction?.state?.kind==='rover'){
   const p=u.remote.prediction.state
   circle(p.x,p.y,.57,null,ice)
  }
  g.restore()
  // Plan view with a small vertical offset for each level in Build.
  const cells=[...w.cells].sort((a,b)=>a.z-b.z)
  const tops=(w.yards||[]).map(y=>({y,cells:[...y.cells].sort((a,b)=>a.z-b.z),post:yardPost(y)}))
  const site=u.preview?.yard!=null&&tops.find(t=>t.y.id===u.preview.yard)
  for(const j of [...w.jobs,...w.railPlans||[]])if(j.dest&&!j.salvage&&!j.retreat&&!j.fixed){
   const {x,y,z}=j.dest,[a,b]=post(x,y,z)
   g.save();g.setLineDash([5,3]);box(a,b,pixels,pixels,'#7cd9ff55','#7cd9ff');g.restore()
  }
  const drawn=[...cells.map(c=>[c,post]),...tops.flatMap(t=>t.cells.map(c=>[c,t.post])),[build&&u.preview?.dest,site?.post||post]]
  for(const [c,post] of drawn){
   if(!c)continue
   const ghost=c===u.preview?.dest,selected=c.id===u.sel&&build
   const b=ghost?envelope(c):c
   const [x,y]=post(b.x,b.y,c.z)
   const color=ghost?(breaks(u.preview)?'#ff725f':['gap','side'].includes(u.preview.rail)?'#ffb155':u.preview.err||u.preview.issue?'#ff725f':'#5eff9a'):selected?ice:white
   const width=(ghost?b.width:.92)*pixels,height=(ghost?b.depth:.92)*pixels
   g.save();g.translate(x,y);g.rotate(a)
   g.lineWidth=selected?3:1.5
   if(ghost)g.setLineDash([5,3])
   box(0,0,width,height,ghost?color+'44':c.k?'#41617b':ink,color)
   g.restore()
   if(pixels>25)text(x,y,ghost?'+':c.k?c.k.slice(0,pixels>54?7:3):'#'+c.id,color)
   if(!ghost||!u.preview.err)targets.push({kind:'cell',id:c.id,place:ghost,p:[x,y],dx:width/2,dy:height/2,a})
  }
  for(let i=0;i<w.equipment.builder;i++){
   if(w.lost.includes(i)||w.rovers.some(r=>r.lineBuilder===i))continue
   const p=builderPoint(w,i)
   const [x,y]=post(p.x,p.y,p.z)
   const label=builderLabel(i),radius=Math.max(9,label.length*4+2)
   circle(x,y,radius,ink,w.jobs.some(j=>j.who===i&&j.stuck)?gold:ice)
   text(x,y,label)
   targets.push({kind:'builder',id:i,p:[x,y],radius})
  }
  for(const [i,r] of w.rovers.entries())if(!u.clean){
   const [x,y]=project(r)
   text(x,y+.7*pixels+10,String(i+1).padStart(2,'0')+(r.lineBuilder==null?'':' + '+builderLabel(r.lineBuilder)),i?ice:white)
  }
  if(!u.clean&&u.linePreview){
   const {points,waypoints=u.linePreview.corners||[],err}=u.linePreview,color=err?'#ff927e':ice
   const screen=p=>{const [x,y]=project(p);return {x,y}}
   const path=(points?.length?points:waypoints).map(screen)
   g.save()
   g.lineWidth=5;line(path,ink)
   g.lineWidth=2.7;g.setLineDash([9,5]);line(path,color);g.setLineDash([])
   waypoints.forEach((p,i)=>{
    const {x,y}=screen(p)
    circle(x,y,11,ink,color);text(x,y,String(i+1))
   })
   g.restore()
  }
  if(!u.clean){
   const x=x0+Math.min(x0*.48,185),y=y0+H*.20
   box(x,y,grid*pixels,2,white)
   text(x,y+12,grid+' m')
   circle(x,y-32,22,ink,edge)
   line([{x,y:y-32},{x:x-10*sin(a),y:y-32-10*cos(a)}],ice)
   text(x-15*sin(a),y-32-15*cos(a),'N',ice)
  }
  const buildRay=(x,y,yard)=>{
   const y0=yard==null?null:w.yards?.find(a=>a.id===yard)
   return yard!=null&&!y0?null:z=>mapDeckPoint(y0?yardPost(y0):post,x,y,z+(u.k?0:u.h/2))
  }
  return {project,post,buildRay,ground:(x,y)=>project({x,y}),r:w.rovers.length?project(w.rovers[0]):[0,0,false]}
 }
 function pick(x,y,build,groundOnly=false){
  if(!projection)return null
  if(!groundOnly){
   const near=targets.filter(t=>{
    if(build?t.kind!=='cell':t.place)return false
    if(t.path){
     g.save();g.resetTransform();g.lineWidth=8
     const on=g.isPointInStroke(t.path,x,y)
     g.restore()
     return on
    }
    const dx=t.p[0]-x,dy=t.p[1]-y
    if(t.radius)return Math.hypot(dx,dy)<=t.radius
    return Math.abs(dx*cos(t.a)+dy*sin(t.a))<=t.dx&&Math.abs(dy*cos(t.a)-dx*sin(t.a))<=t.dy
   })
   const hit=near.reverse().find(t=>!t.place)||near[0]
   if(hit)return hit.place?{place:true}:build?{id:hit.id}:{kind:hit.kind,id:hit.id,...projection.point(x,y)}
  }
  return projection.point(x,y)
 }
 return {fallback:true,draw,pick,info}
}
