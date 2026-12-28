// Use the same survey, north indicator, shadow layer, scale and gestures as
// the solar park. Geometry drawn here is a draft. It never stamps the ground.
import {parkMap} from './park-map.mjs'
import {heavySize,heavyAreas} from './heavy-seat.mjs'
import {sweepOnMap} from './heavy-clearance.mjs'
import {CRANE,fixed,cabled} from './heavy-spec.mjs'
import {lineOf} from './heavy-build.mjs'
import {palletSize} from './pallet-space.mjs'
import {NUCLEAR} from './nuclear.mjs'

const ice='#83fff1',amber='#ffcd73',red='#ff907a'
const located=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
const near=(p,t)=>Math.hypot(p.x-t.x,p.y-t.y)
export function heavyMap(canvas,view,{D,cursor,task,pick}){
 let world,plan,units=[],active,scale,room
 const map=parkMap(canvas,view,{D,cursor,task,
  pick(p,park){
   const hit=units.find(t=>{
    if(t.ring)return Math.abs(near(p,t)-t.ring)<3
    if(t.boxes)return heavyAreas(t).some(e=>Math.abs(p.x-e.x)<=e.width/2&&Math.abs(p.y-e.y)<=e.depth/2)
    const x=p.x-t.x,y=p.y-t.y,c=Math.cos(t.a||0),s=Math.sin(t.a||0)
    const {width,depth}=heavySize(t)
    return Math.abs(x*c+y*s)<=width/2&&Math.abs(y*c-x*s)<=depth/2
   })||units.filter(t=>!t.ring&&near(p,t)<6/scale).sort((a,b)=>near(a,p)-near(b,p))[0]
   pick(p,hit,park)
  },
  overlay(g,F,{label,line}){
   const z=scale=F.scale
   g.save()
   function area(p,hue,caption,angle=0){
    if(!located(p))return
    const [x,y]=F.pixel(p),w=p.width*z,h=(p.height??p.depth)*z
    if(!Number.isFinite(w+h)||w<=0||h<=0)return
    g.save();g.translate(x,y);g.rotate(-angle)
    g.strokeStyle=hue;g.lineWidth=1.8;g.fillStyle=hue+'36';g.beginPath()
    if(p.shape==='circle')g.arc(0,0,w/2,0,Math.PI*2)
    else g.rect(-w/2,-h/2,w,h)
    g.fill();g.stroke()
    if(p.shape==='ramp')line([[0,h/3],[0,-h/3],[-w/7,-h/6],[0,-h/3],[w/7,-h/6]],hue,2)
    else if(p.kind)line([[0,0],[w/2,0]],hue,2)
    else{g.fillStyle=hue;g.fillRect(-2,-2,4,4)}
    g.restore()
    label(caption,x,y-(p.shape==='circle'?w:h)/2-5,hue,'center')
   }
   for(const e of world?.terrain?.slabs||[]){
    // Fired ground, or only the outline while the blade still levels it.
    area({...e,width:e.shape==='circle'?e.width:e.length,height:e.width},e.stage==='done'?'#8d8478':'#d89b62',e.stage==='done'?'':D('Paving','舗装中'),e.a)
   }
   for(const p of world?.pallets||[])if(p.on==null){
    const [a,b]=palletSize(p)
    area({x:p.x,y:p.y,width:a,height:b},'#ffe2a6',D(p.kind==='deck'?'Deck ':'Net ',p.kind==='deck'?'荷台 ':'網 ')+p.id,p.a||0)
   }
   if(active?.kind==='crane'&&located(active)&&plan?.work!=='build'){
    const [x,y]=F.pixel(active)
    g.strokeStyle=ice;g.lineWidth=1.2;g.setLineDash([6,4])
    for(const r of [CRANE.minReach,CRANE.maxReach]){g.beginPath();g.arc(x,y,r*z,0,Math.PI*2);g.stroke()}
    g.setLineDash([])
   }
   // The sector the shield covers, the cable and the box at its end.
   for(const t of [...units,plan?.work==='build'?plan:null])if(t&&cabled(t)&&located(t)&&t.box){
    const [x,y]=F.pixel(t),hue=t===plan?ice:t.core==='on'?amber:'#a8bcc8',[a,b]=lineOf(t)
    if(t.kind==='nuclear'){g.beginPath();g.moveTo(x,y);g.arc(x,y,1000*z,-t.a-NUCLEAR.fan,-t.a+NUCLEAR.fan);g.closePath()
    g.fillStyle='#83fff114';g.fill();g.strokeStyle='#83fff166';g.lineWidth=1;g.stroke()}
    line([F.pixel(a),F.pixel(b)],hue,1.4)
    area({...b,width:3,height:1.8},hue,'',t.a||0)
   }
   const d=plan?.dump
   if(located(plan)&&located(d))line([F.pixel(plan),F.pixel(d)],amber,1.5,[5,4])
   if(located(plan)){
    if(plan.work==='build'&&plan.boxes)for(const [i,e] of heavyAreas(plan).entries())area(e,ice,i?'':D('Site','組み立て'))
    else if(plan.work==='build')area({...plan,...heavySize(plan),...(plan.ring?{shape:'circle'}:{})},ice,D('Site','組み立て'))
    else if(plan.work==='pave')area({...plan,width:plan.shape==='circle'?plan.width:plan.length,height:plan.width},ice,D('Pave','舗装'),plan.a)
    else if(plan.work==='go'||plan.work==='lift'||plan.work==='carry'){
     const [x,y]=F.pixel(plan)
     if(active)line([F.pixel(active),[x,y]],ice,1.5,[5,4])
     line([[x-5,y],[x+5,y]],ice,2);line([[x,y-5],[x,y+5]],ice,2)
    }else area(plan,ice,D('Dig','掘る'))
   }
   if(d?.shape)area(d,amber,D('Unload','降ろす'))
   for(const t of units){
    const hue=t.fault?red:t.id===active?.id?'#ffffff':'#a8bcc8'
    if(t.ring){
     g.beginPath();g.arc(...F.pixel(t),t.ring*z,0,Math.PI*2);g.strokeStyle=hue;g.lineWidth=1.8;g.stroke()
     continue
    }
    if(t.pad&&t.kind==='depot'){
     const [a,b]=lineOf(t);line([F.pixel(a),F.pixel(b)],hue,1.6)
    }
    if(t.boxes)for(const [i,e] of heavyAreas(t).entries())area(e,hue,i?'':'#'+t.id)
    else area({...t,...heavySize(t)},hue,'#'+t.id,t.a||0)
   }
   const site=plan?.work==='build'?plan:active
   if(site&&!fixed(site)&&located(site)){
    sweepOnMap(g,F,site,room)
    for(const rover of new Set([room?.left?.rover,room?.right?.rover]))if(rover){
     g.beginPath();g.arc(...F.pixel(rover),Math.max(3,z*.6),0,Math.PI*2)
     g.fillStyle=red;g.fill();g.strokeStyle='#061622';g.lineWidth=1.5;g.stroke()
    }
   }
   g.restore()
  }
 })
 return {zoom:map.zoom,dispose:map.dispose,update(w,draft,t,space){
  world=w;units=w.heavy||[];active=t;plan=draft;room=space
  if(plan?.dump?.park||plan?.dump?.shop!=null||plan?.dump?.crane!=null||plan?.dump?.shelter!=null||plan?.dump?.pile!=null){
   const target=plan.dump.park?w.park?.units.find(p=>p.id===plan.dump.park):units.find(p=>p.id===(plan.dump.shop??plan.dump.crane??plan.dump.shelter??plan.dump.pile))
   if(target)plan={...plan,dump:{x:target.x,y:target.y}}
  }
  map.update(w,[],draft?.dump?.park)
 }}
}
