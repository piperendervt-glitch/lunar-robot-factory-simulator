// The survey chart has its own camera. A pan, zoom or direction trial
// cannot change the 3D view, the Sun or an order in the station queue.
import {raster} from './atlas.mjs'
import {chartFrame} from './atlas-terrain.mjs'
import {bindGestures} from './gestures.mjs'
import {clamp} from './physics.mjs'
import {ground} from './terrain.mjs'
import {PARK,parkFractions} from './park.mjs'
import {panelSections} from './park-space.mjs'
import {standing} from './yards.mjs'

const rad=Math.PI/180,ink='#061622',aqua='#83fff1',gold='#ffcd73',red='#ff8869'
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const rounded=p=>({x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10})

// Sample actual ground along the middle of the projected panel. Width on
// the chart is 12 m. The chart is a footprint, not an illumination input.
function shadow(g,w,t,F,az,el){
 const a=Math.sin(az),b=Math.cos(az),z=F.scale
 const x=t.x+20*(t.tiltX||0)+1.2*a,y=t.y+20*(t.tiltY||0)+1.2*b
 const limit=Math.hypot(F.width,F.height)/z/2+PARK.width
 const centre=(x-F.x)*a+(y-F.y)*b
 if(Math.abs((x-F.x)*b-(y-F.y)*a)>limit||centre+limit<0)return
 const pitch=Math.tan(el),step=clamp(1.3/z,.6,25)
 const start=Math.max(0,centre-limit),end=centre+limit
 g.save();g.translate(...F.pixel({x,y}));g.rotate(az)
 g.fillStyle='#080925a6'
 for(const [mid,r,low,high] of panelSections(t)){
  let begin
  for(let d=start;d<=end+step;d+=step){
   const h=ground(x+mid*b-d*a,y-mid*a-d*b,w)-t.baseZ+d*pitch
   if(h>=low&&h<=high&&d<=end)begin??=d
   else if(begin!=null){
    g.fillRect((mid-r)*z,begin*z,2*r*z,(d-begin)*z)
    begin=null
   }
  }
 }
 g.restore()
}

export function parkMap(canvas,view,{D,pick,task,cursor,overlay}){
 const tile=raster(),g=canvas.getContext('2d')
 let frame,w,proposal=[],sel,trial,queued,preview,layer,layerKey
 const render=()=>{
  if(queued)return
  queued=requestAnimationFrame(()=>{queued=null;if(canvas.isConnected&&w)draw()})
 }
 function draw(){
  const W=canvas.clientWidth,H=canvas.clientHeight
  if(!W||!H)return
  const ratio=Math.min(2,devicePixelRatio||1)
  if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){
   canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio)
  }
  const F=frame=chartFrame(view,W,H),px=F.pixel,z=F.scale
  const {patch,painting}=tile(w,F,true)
  if(painting)render()
  g.setTransform(ratio,0,0,ratio,0,0)
  g.fillStyle=ink;g.fillRect(0,0,W,H)
  if(patch){
   const [x,y]=px(patch),size=patch.span*z
   g.drawImage(patch.tile,x-size/2,y-size/2,size,size)
  }
  const az=trial==null?w.sun.az:trial*rad,el=trial==null?w.sun.el:1.5*rad
  const installed=w.park?.units||[],all=[...proposal,...installed.filter(t=>!t.fallen&&(t.ready||t.panels))]
  const key=[W,H,F.x,F.y,z,Math.round(az*1e4),Math.round(el*1e5),w.terrain.rev,all.map(t=>[t.x,t.y,t.panels,t.baseZ])].join()
  if(!layer||layerKey!==key){
   layerKey=key;layer??=document.createElement('canvas')
   layer.width=canvas.width;layer.height=canvas.height
   const ctx=layer.getContext('2d');ctx.scale(ratio,ratio)
   for(const t of all)shadow(ctx,w,t,F,az,el)
  }
  g.drawImage(layer,0,0,W,H)
  const lit=parkFractions(all,az,el)
  const line=(pts,color,width=1,dash=[])=>{
   g.beginPath();g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash)
   for(const p of pts)g.lineTo(...p)
   g.stroke();g.setLineDash([])
  }
  const label=(s,x,y,color='#fff',align='left')=>{
   g.textAlign=align;g.lineWidth=3;g.strokeStyle=ink;g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y)
  }
  g.font='bold 12px "Yu Gothic UI",sans-serif';g.lineJoin='round'
  for(const l of w.lines||[])if(l.points?.length)line(l.points.map(px),l.kind==='grid'?gold:'#f3f3f388',1.4)
  for(const t of [w.fission,...w.winter.towers,...installed])if(t?.line?.length)line(t.line.map(px),gold)
  for(const p of [...standing(w),...w.landers,...w.buildings,...w.habitats,...w.rovers,...w.winter.towers,w.port,w.fission])if(p){
   const [x,y]=px(p),h=Math.max(2,z)
   g.fillStyle='#d4dfe5';g.fillRect(x-h,y-h,2*h,2*h)
  }
  const [X,Y]=px({x:-4,y:0})
  g.fillStyle=ink;g.fillRect(X-4*z,Y-1.5*z,8*z,3*z);label(D('Base','基地'),X,Y-6,'#fff','center')
  for(const t of [...installed,...proposal]){
   const [x,y]=px(t),r=Math.max(4,6*z)
   if(x<-r||y<-r||x>W+r||y>H+r)continue
   const i=proposal.indexOf(t),planned=i!==-1,selected=sel===t.id&&!planned
   const color=t.err||t.fallen?red:planned?aqua:gold
   if(t.fallen)line([[x,y],px({x:t.x+t.reach*t.fallX,y:t.y+t.reach*t.fallY})],red,Math.max(2,z))
   g.save();g.translate(x,y)
   g.strokeStyle=selected?'#fff':color;g.lineWidth=selected?3:1.6;g.fillStyle=ink
   g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fill();g.stroke()
   if(t.ready||t.panels||planned){
    g.rotate(az)
    const h=Math.max(2.4,z),v=-1.2*z-h/2
    g.fillStyle='#bd8ac9';g.fillRect(-r,v,2*r,h)
    g.fillStyle=color;g.fillRect(-r,v,2*r*(lit[all.indexOf(t)]||0),h)
   }
   g.restore()
   if(i===0||selected||t.err||z>1)label(planned?String(i+1):t.id,x,y-r-4,color,'center')
  }
  if(preview&&proposal.length){
   const [x,y]=px(preview)
   line([px(proposal[0]),[x,y]],aqua,2,[5,4])
   const angle=(Math.atan2(preview.x-proposal[0].x,preview.y-proposal[0].y)/rad+360)%360
   label(angle.toFixed(1)+'°',x+6,y-10,aqua)
  }
  overlay?.(g,F,{label,line})
  // The normal and shadow are opposite. North always stays at the top.
  const sx=W-42,sy=43
  g.beginPath();g.arc(sx,sy,36,0,Math.PI*2);g.fillStyle='#071725aa';g.fill()
  label('N',sx,sy-21,'#fff','center')
  const nose=[sx+18*Math.sin(az),sy-18*Math.cos(az)]
  line([[sx,sy],nose],gold,2)
  g.beginPath();g.arc(...nose,4,0,Math.PI*2);g.fillStyle=gold;g.fill()
  label((((az/rad)%360+360)%360).toFixed(1)+'°',sx,sy+31,gold,'center')
  const unit=10**Math.floor(Math.log10(W/(4*z))),metres=unit*[5,2,1].find(v=>v*unit*z<=W/4)
  const scale=[[12,H-14],[12,H-10],[12+metres*z,H-10],[12+metres*z,H-14]]
  line(scale,ink,4);line(scale,'#fff',2);label(metres+' m',12,H-19)
 }
 const position=p=>{
  const bounds=canvas.getBoundingClientRect()
  return frame.metres(p.x-bounds.left,p.y-bounds.top)
 }
 function zoom(factor,mouse){
  const p=mouse&&position(mouse),span=clamp(view.span*factor,10,35000)
  if(p){view.x=p.x+(view.x-p.x)*span/view.span;view.y=p.y+(view.y-p.y)*span/view.span}
  view.span=span;render()
 }
 bindGestures(canvas,{
  enabled:()=>!!frame,orbit(){},zoom,
  pan(a,b){
   const p=position(a),q=position(b)
   view.x+=p.x-q.x;view.y+=p.y-q.y;render()
  },
  tap(e){
   const p=rounded(position(e))
   const hits=(w.park?.units||[]).filter(t=>length(p,t)<Math.max(5,6/frame.scale))
   const hit=hits.sort((a,b)=>length(p,a)-length(p,b))[0]
   if(e.button===2)return task(hit?{...p,kind:'park',id:hit.id}:p,e)
   preview=null;pick(p,hit)
  },
  hover(p){const point=rounded(position(p));preview=cursor(point)?point:null;if(preview)render()},
  leave(){preview=null;render()}
 })
 const observer=new ResizeObserver(render);observer.observe(canvas)
 return {zoom,update(world,units,selected,az){
  w=world;proposal=units;sel=selected;trial=az;preview=null;render()
 },dispose(){observer.disconnect();cancelAnimationFrame(queued)}}
}
