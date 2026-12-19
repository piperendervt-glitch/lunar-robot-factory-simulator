// Canvas-only instrument view. Symbols denote actual inventory and work.
// The layer offsets in Build separate stacked floors, never ground targets.
import {pose,cell,dock,track,distances} from './sim.mjs'
import {EARTH,MOON,clamp,SUPPLY} from './physics.mjs'
import {ground} from './terrain.mjs'
import {rates} from './power.mjs'
import {landedGuest,tileCentre,SERVICE} from './services.mjs'
import {catalogue,skyMatrix} from './stars.mjs'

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

// Simplified sectional drawings for the existing parts picker.
function sections(){
 const paths={
  frame:'M18 14H102V86H18Z M28 24H92V76H28Z',
  block:'M18 14H102V86H18Z M43 30H77V70H43Z',
  column:'M18 14H102V26H76V74H102V86H18V74H44V26H18Z',
  lintel:'M12 14H108V40H94V51H79V40H41V51H26V40H12Z',
  arch:'M12 86V61A48 48 0 0 1 108 61V86H88V61A28 28 0 0 0 32 61V86Z',
  corbel:'M12 14H108V35H86V52H64V69H42V86H12Z',
  slab:'M12 67H108V86H12Z',
  buttress:'M16 14H36L104 74V86H16Z'
 }
 return Object.fromEntries(Object.entries(paths).map(([k,d])=>[k,'data:image/svg+xml,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="240" height="200">'+
  '<path d="'+d+'" fill="#b8aba1" fill-rule="evenodd" stroke="#f6e4cf" stroke-width="2"/></svg>')]))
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
    const z=ground(x,y,w)-z0,t=clamp(52+z*55,22,94),p=4*(i+n*j)
    image.data[p]=t-6;image.data[p+1]=t+1;image.data[p+2]=t+7;image.data[p+3]=255
   }
   g.putImageData(image,0,0)
  }
  ctx.drawImage(tile,origin.x-span/2,origin.y-span/2,span,span)
 }
}

function focus(w,u){
 if(u.grade)return u.grade
 if(u.outpost||u.impact)return u.outpost||u.impact
 if(u.mode==='build')return cell(w,u.sel)||{x:0,y:0}
 if(u.mode==='drive'&&w.rovers[0])return w.rovers[0]
 if(w.rovers[u.truck])return w.rovers[u.truck]
 if(u.supply!=null)return w.landers[u.supply]||w.order||w.port
 if(u.port)return (w.port.receiver==='own'&&w.port.own)||w.port
 if(u.rack)return {x:-3.87,y:-1.43}
 return {x:-2.5,y:-2}
}

export function mapView(canvas){
 const g=canvas.getContext('2d',{alpha:false}),relief=reliefLayer()
 const info={render:{calls:0,triangles:0}}
 let pictures,stars,projection,targets=[],W,H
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
  if(u.remote){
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
  if(u.intro<9)return flight(u.flight)
  if(u.observe||u.alt<0){
   starChart(w,u)
   const hidden=()=>[0,0,false]
   return {project:hidden,post:hidden,ground:hidden,r:hidden()}
  }
  const centre=focus(w,u),build=u.mode==='build',narrow=W<=700&&W<H
  const x0=W/2-((build||u.grade)&&!narrow?Math.min(W*.16,140):0)
  const y0=H*((build||u.grade)&&narrow?.35:.52)
  const size=u.grade?Math.max(4,u.grade.width*1.7,u.grade.height*(narrow?4:2)):u.dist
  const pixels=Math.min(W,H)/size,a=u.grade?0:u.az
  const {project}=projection=mapProjection({...centre},a,pixels,x0,y0)
  const deck=pose(w),post=(x,y,z)=>{
   const p=project(deck.point(x,y,z))
   if(build)p[1]-=pixels*(z-(centre.z||0))*cos(u.alt)
   return p
  }
  const extent=2*Math.hypot(Math.max(W-x0,x0),Math.max(H-y0,y0))/pixels
  const grid=[.5,1,2,5,10,20,50].find(n=>pixels*n>=44)||50
  g.save()
  g.translate(x0,y0);g.scale(pixels,-pixels);g.rotate(-a);g.translate(-centre.x,-centre.y)
  g.lineWidth=1.4/pixels
  relief(g,w,centre,extent)
  const x=Math.floor(centre.x/grid)*grid,y=Math.floor(centre.y/grid)*grid
  g.beginPath()
  for(let d=-Math.ceil(extent/grid);d<=Math.ceil(extent/grid);d++){
   g.moveTo(x+grid*d,y-extent);g.lineTo(x+grid*d,y+extent)
   g.moveTo(x-extent,y+grid*d);g.lineTo(x+extent,y+grid*d)
  }
  g.strokeStyle='#cce4f01b';g.stroke()
  if(w.rovers.length)for(const s of w.sites){
   if(s.m<=0)continue
   const color=s.ice?ice:gold
   circle(s.x,s.y,.8,color+'22',color)
   circle(s.x,s.y,.09,color)
   targets.push({build:false,id:s.id,p:project(s),radius:.95*pixels})
  }
  for(const p of [w.port,...w.aprons||[]])for(let i=0;i<p.tiles;i++){
   const t=tileCentre(p,i)
   box(t.x,t.y,SERVICE.tile,SERVICE.tile,p.damage?'#845346':'#696f74',edge)
  }
  for(const s of [...w.landers,landedGuest(w)])if(s){
   const k=SUPPLY[s.tier].scale
   box(s.x,s.y+1.6*k,.8*k,2.3*k,edge,white)
   circle(s.x,s.y,1.55*k,ink,white)
   circle(s.x,s.y,.95*k,edge)
  }
  if(w.order)circle(w.order.x,w.order.y,1.6*SUPPLY[w.order.tier].scale,null,gold)
  line(w.port.line,ice)
  const f=w.fission
  if(f?.modules){
   line(f.line,gold)
   for(let i=0;i<f.wings;i++)box(f.x+(i?1:-1)*1.38,f.y,2,.25,edge,white)
   circle(f.x,f.y,.55,ink,white);circle(f.x,f.y,.27,f.running?ice:edge)
  }
  for(const d of w.debris)box(d.x,d.y,.8,.8,'#754f46',gold)
  const grade=u.grade||w.rovers[0]?.grade
  if(grade&&!u.clean)box(grade.x,grade.y,grade.width,grade.height,'#79ffee18',ice)
  const hull=deck.point(-4.4,0,1)
  box(hull.x,hull.y,8,3,ink,edge)
  box(hull.x,hull.y,7.75,1.85,'#8d989f',white)
  if(w.equipment.sieve)box(hull.x+1.7,hull.y,1.25,1.65,'#364756')
  for(const [key,x] of Object.entries({rack:-3.87,extractor:-4.66,tank:-5.45,methane:-6.19,parcel:-6.66})){
   if(!w.equipment[key])continue
   const p=deck.point(x,-1.43,1.295)
   box(p.x,p.y,key==='parcel'?.18:.58,.38,key==='rack'?ice:edge,white)
  }
  for(const [i,x] of [-1.93,-4.43,-7.55].entries()){
   if(i?w.equipment.solar<i:w.equipment.reactor&&!w.realism.remote)continue
   const p=deck.point(x,i?1.32:.86,i?1.91:1.13)
   box(p.x,p.y,i?1.7:1,.83,'#225276',ice)
  }
  circle(dock.x,dock.y,.47,'#275d65',ice)
  for(const r of w.rovers){
   if(r.goal&&!u.clean){
    g.setLineDash([.2,.1]);line([r,...r.path||[],r.goal],ice);g.setLineDash([])
   }
   g.save();g.translate(r.x,r.y);g.rotate(r.a)
   for(const side of [-1,1])for(const dx of [-.42,0,.42])box(dx,side*.44,.32,.145,ink,edge)
   box(0,0,1.15,.72,r.stalled?gold:white,ink)
   box(-.14,0,.64,.5,r.load?gold:ink)
   box(.48,0,.18,.68,'#289392')
   g.restore()
  }
  g.restore()
  // Plan view with a small vertical offset for each level in Build.
  const cells=[...w.cells].sort((a,b)=>a.z-b.z)
  for(const c of [...cells,build&&u.preview?.dest]){
   if(!c)continue
   const ghost=c===u.preview?.dest,selected=c.id===u.sel&&build
   const [x,y]=post(c.x,c.y,c.z)
   const color=ghost?(u.preview.err?'#ff8c71':gold):selected?ice:white
   const size=.92*pixels
   g.save();g.translate(x,y);g.rotate(a)
   g.lineWidth=selected?3:1.5
   if(ghost)g.setLineDash([5,3])
   box(0,0,size,size,ghost?color+'44':c.k?'#41617b':ink,color)
   g.restore()
   if(pixels>25)text(x,y,ghost?'+':c.k?c.k.slice(0,pixels>54?7:3):'#'+c.id,color)
   if(!ghost||!u.preview.err)targets.push({build:true,id:c.id,place:ghost,p:[x,y],radius:size/2,a})
  }
  const job=w.jobs[0]
  if(job?.p>=1){
   const route=track(w,job),at=distances(route)
   let i=1
   while(i<at.length-1&&job.s>at[i])i++
   const mix=clamp((job.s-at[i-1])/(at[i]-at[i-1]||1))
   const [x,y]=post(...route[i-1].map((v,j)=>v+(route[i][j]-v)*mix))
   circle(x,y,9,ink,job.stuck?gold:ice)
   text(x,y,job.who?'B':'A')
  }
  for(const [i,r] of w.rovers.entries())if(!u.clean){
   const [x,y]=project(r)
   text(x,y+.7*pixels+10,'0'+(i+1),i?ice:white)
  }
  if(!u.clean){
   const x=x0+Math.min(x0*.48,185),y=y0+H*.20
   box(x,y,grid*pixels,2,white)
   text(x,y+12,grid+' m')
   circle(x,y-32,22,ink,edge)
   line([{x,y:y-32},{x:x-10*sin(a),y:y-32-10*cos(a)}],ice)
   text(x-15*sin(a),y-32-15*cos(a),'N',ice)
  }
  return {project,post,ground:(x,y)=>project({x,y}),r:w.rovers.length?project(w.rovers[0]):[0,0,false]}
 }
 function pick(x,y,build,groundOnly=false){
  if(!projection)return null
  if(!groundOnly){
   const near=targets.filter(t=>{
    if(t.build!==build)return false
    const dx=t.p[0]-x,dy=t.p[1]-y
    if(!build)return Math.hypot(dx,dy)<=t.radius
    return Math.max(Math.abs(dx*cos(t.a)+dy*sin(t.a)),Math.abs(dy*cos(t.a)-dx*sin(t.a)))<=t.radius
   })
   const hit=near.reverse().find(t=>!t.place)||near[0]
   if(hit)return hit.place?{place:true}:{id:hit.id}
  }
  return projection.point(x,y)
 }
 return {fallback:true,draw,pick,info,thumbnails:()=>pictures??=sections()}
}
