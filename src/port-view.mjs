// Metres, +Z up. The mobile hook takes the actual case displayed on the
// landing deck. Only completed installations are drawn at their surveyed
// positions, independent of the active pad in the editor.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,along,lathe,mix,withDetail} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {tag} from './selection.mjs'
import {routeAt} from './line-chart.mjs'
import {rampJob} from './port-ramp.mjs'
import {clamp,SUPPLY} from './physics.mjs'

const sides=[-1,1],frame='586574',alu='bdc4c8',steel='c3c5c1',black='17202c',
 white='f2f0e6',orange='de511b',ochre='e8aa42',blue='377c94'
const fixed=(parent,paint,fn)=>{
 const o=new T.Mesh(withDetail(()=>pack(fn)),paint)
 o.receiveShadow=o.castShadow=true
 parent.add(o)
 return o
}
function remove(o){
 o.removeFromParent()
 o.traverse(a=>a.geometry?.dispose())
}
// Use the collector's recorded payout, including every detour. The
// pressure hose and the low-power guidance circuit are separate runs.
function cable(path,to,road,radius,color){
 if(!path?.length)return
 const p=path.concat(to)
 for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i]
  const from=[a.x,a.y,road(a.x,a.y)+radius]
  const end=[b.x,b.y,road(b.x,b.y)+radius]
  if(Math.hypot(a.x-b.x,a.y-b.y)<1e-4)continue
  R(from,end,radius,color,6)
 }
}
function coldHead(p,road){
 cable(p.path,p,road,.026,'d9d7cf')
 group([p.x,p.y,road(p.x,p.y)],0,()=>{
  B(0,0,.061,.93,.651,.153,frame,.058)
  C(-.16,0,.294,.218,.356,alu,16,.022)
  C(-.16,0,.428,.225,.064,blue,16)
  for(let i=0;i<8;i++)B(.114+.039*i,0,.336,.024,.503,.409,steel,.012)
  R([-.139,0,.457],[.197,0,.457],.031,orange)
 })
}

function beacons(p,road,headOnly=false){
 const lens=p.lit?'74faff':'112333'
 if(!headOnly)for(const i of sides)for(const j of sides){
  const x=p.x+i*1.95,y=p.y+j*1.95
  group([x,y,road(x,y)],0,()=>{
   C(0,0,.016,.148,.066,frame,8)
   C(0,0,.086,.049,.105,orange,10)
   C(0,0,.142,.096,.038,white,12)
   C(0,0,.201,.079,.092,lens,12,.01)
   C(0,0,.246,.088,.025,frame,12)
   C(0,0,.263,.048,.01,lens,12)
  })
 }
 const x=p.x+2.4,y=p.y
 cable(p.guide.path,{x,y},road,.008,'989491')
 group([x,y,road(x,y)],0,()=>{
  B(0,0,.058,.426,.434,.146,frame,.066)
  B(0,0,.29,.315,.334,.319,white,.03,.015)
  B(0,0,.378,.319,.339,.066,blue,.026)
  C(0,0,.781,.045,.702,steel)
  for(const d of sides)R([0,.181*d,.054],[0,0,.722],.013,frame)
  C(0,0,1.13,.154,.058,orange)
  C(0,0,1.31,.107,.302,white,16,.023)
  C(0,0,1.467,.114,.051,lens)
  C(0,0,1.54,.094,.092,frame,16,.014)
  for(const d of sides)R([0,0,1.13],[.257*d,0,1.343],.014,steel)
 })
}

// Shields follow the centre and heading of the actual pile. Seat the
// buttresses on the exposed slope, never on the nominal pad plane.
function revetment(p,road){
 const mound=p.berm
 if(!mound?.length)return
 const a=mound[0],b=mound.at(-1),x=(a.x+b.x)/2,y=(a.y+b.y)/2
 const yaw=Math.atan2(y-p.y,x-p.x),u=Math.cos(yaw),v=Math.sin(yaw)
 const z=(s,t)=>road(x+s*u-t*v,y+s*v+t*u)
 const top=z(0,0)+.11
 group([x,y,0],yaw,()=>{
  for(let i=-2;i<=2;i++){
   const t=i*.4,h=Math.max(.15,top-z(-.51,t))
   B(-.51,t,top-h/2-.03,.089,.398,h+.06,'ad9988',.013)
   B(-.51,t,top,.125,.397,.052,alu,.009)
   B(-.57,t,top-.05,.026,.266,.031,ochre)
   R([-.571,t,top-.102],[-.815,t,z(-.815,t)],.032,frame,8)
  }
 })
}

function tube(a,b){
 along(a,b,d=>{
  const n=Math.max(2,Math.ceil(d/.219)),k=d/n
  for(let i=0;i<n;i++){
   const s=i*k
   lathe([[s,.657],[s+k*.15,.692],[s+k*.5,.705],[s+k*.85,.692],[s+k,.657]],white,24)
   lathe([[s,.644],[s,.675],[s+.017,.675],[s+.017,.644]],frame,24)
   if(i%4===0)lathe([[s+.035,.689],[s+.096,.711]],blue,24)
  }
  for(const h of [0,d]){
   lathe([[h-.067,.606],[h-.067,.722],[h-.018,.73],[h+.067,.723],[h+.067,.606]],alu,24)
   lathe([[h-.023,.734],[h+.023,.734]],orange,24)
  }
  for(const i of sides){
   R([.708*i,0,0],[.708*i,0,d],.023,ochre)
   R([.522*i,-.505,0],[.522*i,-.505,d],.019,alu)
  }
  B(0,-.552,d/2,.731,.056,d,frame)
 })
}
function walkway(w,b,road,shipLevel){
 const room=w.habitats.find(h=>h.id===b.lock)
 if(!room||room.broken)return
 const from=[(b.b.x+room.x)/2,(b.b.y+room.y)/2,room.z+1.1]
 const fraction=b.open?(b.extension??1):0
 const end=[b.b.x,b.b.y,room.z+1.1]
 if(fraction<=0){
  // Nested collars remain on the airlock when there is no ship.
  tube(from,mix(from,end,.18))
  return
 }
 const ship=w.port.guest
 if(!ship)return
 const door=[ship.x,ship.y+.734,shipLevel(ship,1,road)+1.35]
 tube(from,mix(from,end,Math.min(1,.18+4.1*fraction)))
 if(fraction<=.2)return
 const toe=mix(end,[b.a.x,b.a.y,road(b.a.x,b.a.y)+1.1],(fraction-.2)/.8)
 tube(door,mix(door,[b.a.x,b.a.y,road(b.a.x,b.a.y)+1.1],fraction))
 tube(toe,end)
 // The mobile collars settle on deployed shoes at the ramp and at
 // intermediate supports. A rounded flexible elbow takes up the turn.
 const n=Math.ceil(Math.hypot(toe[0]-end[0],toe[1]-end[1])/2.5)
 for(let i=0;i<=n;i++){
  const [x,y,z]=mix(toe,end,i/n),h=road(x,y)
  if(!i||i===n)group([x,y,z],0,()=>{
   lathe([[-.68,.3],[-.52,.574],[-.28,.707],[.28,.707],[.52,.574],[.68,.3],[.68,0]],white,20)
   C(0,0,.689,.267,.036,blue,16)
  })
  C(x,y,h,.213,.068,frame,12)
  R([x,y,h],[x,y,z-.551],.075,alu)
  C(x,y,z-.629,.237,.106,frame,12)
 }
}

// Reuse the service reel and its insulated line. The two dry-break
// couplings connect the hose to the pod valves while the plug is fitted.
function manifold(unit,road,shipLevel,pumping){
 const {x,y}=unit,z=shipLevel(unit,1,road)
 group([x,y,z],0,()=>{
  B(0,.668,.691,.668,.242,.196,frame,.031)
  for(const d of sides){
   const tint=d<0?blue:orange
   const x=d*.187
   R([0,.973,.583],[x,.78,.682],.039,alu)
   R([x,.847,.682],[x,.597,.682],.061,tint)
   R([x,.811,.682],[x,.765,.682],.076,steel)
   R([x,.614,.687],[d*.787,.591,.865],.039,alu)
   R([d*.787,.591,.865],[d*1.013,.264,.906],.032,alu)
   R([d*.677,.6,.838],[d*.775,.588,.866],.061,tint)
   C(x,.672,.836,.046,.148,steel,10)
   C(x,.672,.906,.062,.035,pumping?'4de3af':black,10)
   B(x,.67,.811,.224,.05,.043,tint,.009)
  }
 })
}

export function terminalSample(kind){
 const p={x:0,y:0,guide:{}},flat=()=>0
 if(kind==='earthCold')coldHead(p,flat)
 else if(kind==='earthHydro')manifold(p,flat,flat,false)
 else if(kind==='earthCollar')tube([0,0,0],[2,0,0])
 else if(kind==='wall')revetment({...p,berm:[{x:0,y:1}]},(x,y)=>Math.max(0,y*.8))
 else beacons(p,flat,kind==='earthBeacon')
}

export function spaceportView(scene,paint,shipLevel){
 const rigs=new Map(),hooks=new Map()
 let manifoldMesh,bridge,cooler,prior='',link='',chill=''
 function draw(w,road){
  hooks.clear()
  const next=new Set()
  for(const p of w?[w.port,...w.aprons||[]]:[]){
   if(!p.guide&&!p.wall)continue
   const id=p.x+','+p.y
   next.add(id)
   const k=[p.guide?.id,p.guide?.path?.length,p.lit,p.wall,p.berm?.length,w.terrain.rev].join()
   const a=rigs.get(id)
   if(a?.key!==k){
    if(a)remove(a.root)
    const root=tag(new T.Group(),'port',p===w.port?'port':'supply')
    scene.add(root)
    if(p.guide)fixed(root,paint,()=>beacons(p,road))
    if(p.wall)fixed(root,paint,()=>revetment(p,road))
    rigs.set(id,{root,key:k})
   }
  }
  for(const [id,a] of rigs)if(!next.has(id)){
   remove(a.root)
   rigs.delete(id)
  }
  const cold=w?.port?.cold
  const stateCold=cold?[cold.x,cold.y,cold.path?.length,w.terrain.rev].join():''
  if(stateCold!==chill){
   if(cooler)remove(cooler)
   cooler=stateCold&&tag(fixed(scene,paint,()=>coldHead(cold,road)),'port')
   chill=stateCold
  }
  const u=w?.port?.receiver==='own'&&w.port.own
  const state=u?.hydro?[u.x,u.y,w.port.pumping,w.terrain.rev].join():''
  if(state!==prior){
   if(manifoldMesh)remove(manifoldMesh)
   manifoldMesh=state&&tag(fixed(scene,paint,()=>manifold(u,road,shipLevel,w.port.pumping)),'cable','port')
   prior=state
  }
  const b=w?.port?.bridge
  const key=b?[b.a.x,b.a.y,b.b.x,b.b.y,b.lock,b.open,b.extension,w.habitats.find(h=>h.id===b.lock)?.broken,w.terrain.rev].join():''
  if(link!==key){
   if(bridge)remove(bridge)
   bridge=key&&tag(fixed(scene,paint,()=>walkway(w,b,road,shipLevel)),'port')
   link=key
  }
 }
 function lift(w,ship,box,jib,line,road){
  const p=w.aprons?.find(p=>p.x===ship.x&&p.y===ship.y)
  if(!p?.crane||!w.buildings.some(b=>b.id===p.crane.id&&!b.broken))return
  const l=w.lines.find(l=>l.id===p.crane.line)
  const c=l?.carts.find(c=>c.phase==='load'&&!c.load)
  if(!c||!l.freight)return
  const job=rampJob(w,l)
  if(!job||job.ship!==ship)return
  const k=SUPPLY[ship.tier].scale,time=clamp((c.q||0)/job.seconds)
  const t=clamp(2*time-1)
  const rail=routeAt(l.points,Math.min(l.length-.283,c.s))
  const source=box.parent.localToWorld(box.position.clone())
  const y=ship.y+3.45*k,z0=road(ship.x,y)
  if(time<.5){
   const h=source.z+(2.53*k-box.position.z*k-.62)*clamp(time/.12)
   source.x+=(ship.x-source.x)*clamp((time-.12)/.23)
   source.y+=(y-source.y)*clamp((time-.12)/.23)
   source.z=h+(z0-h)*clamp((time-.35)/.15)
   const v=box.parent.worldToLocal(source)
   box.position.copy(v)
   line.visible=true
   line.position.set(v.x,v.y,jib.position.z)
   line.rotation.z=0;line.scale.z=jib.position.z-v.z-.54/k
   jib.rotation.z=-Math.atan2(v.x,v.y-jib.position.y)
   jib.scale.y=Math.hypot(v.x,v.y-jib.position.y)
   return
  }
  source.set(ship.x,y,z0)
  const rise=clamp(t/.25),reach=clamp((t-.25)/.48),drop=clamp((t-.73)/.27)
  const z=z0+3
  source.x+=reach*(rail.x-source.x)
  source.y+=reach*(rail.y-source.y)
  source.z+=rise*(z-source.z)+drop*(rail.z+.377-z)
  hooks.set(p.crane.id,source.clone())
  box.position.copy(box.parent.worldToLocal(source))
  box.rotation.z=rail.az*reach
 }
 return {draw,lift,hooks}
}
