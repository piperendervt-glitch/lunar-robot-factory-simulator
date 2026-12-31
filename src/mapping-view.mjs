import * as T from 'three'
import {pack} from './assemblies.mjs'
import {group,cyl,facets,withDetail} from './mesh.mjs'
import {deckGround,onDeck} from './building-space.mjs'
import {tag} from './selection.mjs'
import {mappingPose} from './mapping-pose.mjs'
import * as worm from './worm-shapes.mjs'
import * as tower from './pillar-shapes.mjs'
import {bays,tenderPose} from './tender-pose.mjs'
import * as service from './tender-shapes.mjs'
import {feedShapes,feedView} from './feed-view.mjs'

const {sin,cos,PI,hypot}=Math
const move=(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z)
const yaw=a=>new T.Matrix4().makeRotationZ(a)
const pitch=a=>new T.Matrix4().makeRotationY(a)
const flip=new T.Matrix4().makeRotationX(PI)
const axes=(p,x,y,z)=>new T.Matrix4().set(
 x[0],y[0],z[0],p[0],x[1],y[1],z[1],p[1],x[2],y[2],z[2],p[2],0,0,0,1)
const scale=(m,x,y,z)=>m.scale(new T.Vector3(x,y,z))
function along(a,b,width=1){
 const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
 const s=new T.Vector3(width,width,v.length())
 const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),v.normalize())
 return new T.Matrix4().compose(new T.Vector3(...a),q,s)
}

const builders={
 ...feedShapes,
 head:l=>chassis(l,true),car:l=>chassis(l,false),
 openHead:l=>chassis(l,true,false),openCar:l=>chassis(l,false,false),
 headPlate:l=>worm.plate(l,true),carPlate:l=>worm.plate(l,false),
 wheel:worm.wheel,spike:worm.spike,arm:worm.arm,strut:worm.strut,
 fold:worm.ridge,cone:worm.cone,lid:worm.lid,
 lamp:()=>cyl(0,0,0,1,1,'b86e08',12),
 ink:()=>facets([[[-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0]]],'1c1e20'),
 base:tower.base,mast:tower.mast,leg:tower.leg,brace:tower.brace,
 big:l=>worm.wheel(l,true),fork:tower.fork,lens:tower.lens,
 tube:tower.tube,panel:tower.panel,aerial:tower.aerial,
 frame:service.frame,steer:service.steer,lock:service.lock,cover:service.cover,
 optics:service.optics,link:service.link,pivot:service.pivot,hand:service.hand,grip:service.grip,
 fault:()=>facets([[[-.032,-.024,0],[.032,-.024,0],[.032,.024,0],[-.032,.024,0]]],'b42b0f'),
 shaft:()=>cyl(0,0,.5,1,1,'bdc4c8',4),
 print:()=>{
  const strip=(x,u,c)=>facets([[[x,-.5,0],[u,-.5,0],[u,.5,0],[x,.5,0]]],c)
  for(let i=0;i<4;i++){
   strip(i/4,i/4+.206,'5c5a56')
   strip(i/4+.206,i/4+.25,'2f3438')
  }
 }
}

function chassis(l,head,closed=true){
 worm.body(l,head,closed)
 group([-.185,0,.175],0,()=>worm.socket(l))
 if(!head)group([.125,0,.175],0,()=>worm.root(l))
}

function shape(key,l){
 const g=withDetail(()=>pack(()=>builders[key](l)))
 const {position:p,color:c,finish:f,surf:s,dust}=g.attributes
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i)
  if(key==='lamp'){
   s.setZ(i,1)
   c.setXYZ(i,1,1,1)
  }
  if(key==='fold'){
   const shade=.78+.22*Math.max(0,(hypot(z,p.getY(i))-.031)/.0065)
   c.setXYZ(i,c.getX(i)*shade*1.08,c.getY(i)*shade,c.getZ(i)*shade*.86)
   dust.setX(i,Math.max(0,-z-.012)*12)
  }
  if(key==='wheel'||key==='big'){
   const r=hypot(z,p.getX(i))/(key==='big'?.20:.13)
   dust.setX(i,r>.975?.07:r>.92?.36:.09)
  }
  if(f.getX(i)===10&&!l){
   const weave=.987+.025*sin(741*p.getX(i)+498*p.getY(i))*sin(977*z)
   c.setXYZ(i,c.getX(i)*weave,c.getY(i)*weave,c.getZ(i)*weave)
  }
 }
 return g
}

function batches(scene,metal){
 const list=new Map()
 const black=new T.Color(.027,.027,.027),white=new T.Color(1,1,1)
 const green=new T.Color(.025,.95,.19),amber=new T.Color(1,.4,.045)
 function put(key,l,m,id,alternate=false){
  const name=key+l
  let o=list.get(name)
  if(!o||o.count===o.instanceMatrix.count){
   const count=o?.count||0
   const g=o?.geometry||shape(key,l)
   const next=new T.InstancedMesh(g,metal,count?count*2:key==='print'?512:key==='fold'?256:32)
   next.name='mapping-'+name
   next.castShadow=key!=='print'
   next.receiveShadow=true
   next.instanceMatrix.setUsage(T.DynamicDrawUsage)
   next.userData.instances=o?.userData.instances||[]
   if(o){
    next.instanceMatrix.array.set(o.instanceMatrix.array)
    if(o.instanceColor){
     next.setColorAt(0,white)
     next.instanceColor.array.set(o.instanceColor.array)
    }
    scene.remove(o)
    o.dispose()
   }
   o=next
   o.count=count
   list.set(name,o)
   scene.add(o)
  }
  if(key==='lens')o.setColorAt(o.count,alternate?black:white)
  if(key==='lamp')o.setColorAt(o.count,alternate?amber:green)
  if(id!==undefined&&(!o.count||!o.userData.selection))tag(o,'mapping',id)
  o.userData.instances[o.count]=id
  o.setMatrixAt(o.count++,m)
 }
 function begin(){
  for(const o of list.values())o.count=0
 }
 function end(){
  for(const o of list.values()){
   o.userData.instances.length=o.count
   o.visible=o.count>0
   if(!o.visible)continue
   o.instanceMatrix.clearUpdateRanges()
   o.instanceMatrix.addUpdateRange(0,o.count*16)
   o.instanceMatrix.needsUpdate=true
   if(o.instanceColor)o.instanceColor.needsUpdate=true
   o.boundingSphere=null
  }
 }
 return {begin,put,end}
}

// Preserve the downward dirty strip while bending each fold to the
// centreline. The short returns hide the joints on the outside of a bend.
function tube(put,q,l){
 const path=q.hose,n=l===2?5:22
 function frame(a,x,y,z,d){
  const r=Math.sqrt(x*x+y*y)||1
  return new T.Matrix4().set(x/d,-y/r,-x*z/r,a[0],y/d,x/r,-y*z/r,a[1],z/d,0,r,a[2],0,0,0,1)
 }
 let a=path[0]
 for(let i=1;i<=n;i++){
  const b=path[Math.round(22*i/n)]
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  const d=Math.sqrt(x*x+y*y+z*z)||1
  put('fold',l,frame(a,x/d,y/d,z/d,.55/(n*d)),q.owner)
  a=b
 }
 put('cone',l?1:0,frame(a,...q.cone,1),q.owner)
}

function car(put,q,l){
 const {owner:id,p,X,Y,Z,head}=q
 const m=axes(p,X,Y,Z)
 if(q.hatch&&l<2){
  put(head?'openHead':'openCar',l,m,id)
  const x=head?.0985:-.086
  const hinge=m.clone().multiply(move(x,0,.26)).multiply(pitch(q.hatch*(head?1:-1)))
  put(head?'headPlate':'carPlate',l,hinge.multiply(move(-x,0,-.26)),id)
  if(q.fault)put('fault',0,hinge.clone().multiply(move(head?.021:-.055,0,.271)),id)
 }else put(head?'head':'car',l,m,id)
 if(q.lit&&l<2)put('lamp',0,scale(m.clone().multiply(move(-.087,-.075,.2725)),.0045,.0045,.009),id)
 if(!head){
  if(l<2)for(const [x,y,z,w,h] of worm.bars(q.number??Number(String(q.id).split('.').at(-1))))
   put('ink',0,scale(m.clone().multiply(move(x,y,z)),w,h,1),id)
  tube(put,q,l)
 }
 const cover=m.clone().multiply(move(-.187,0,.255)).multiply(pitch(q.open*PI)).multiply(move(.002,0,-.08))
 put('lid',l?1:0,cover,id)
 for(const p of q.spikes)put('spike',l?1:0,axes(p,X,Y,Z),id)
 for(const w of q.wheels){
  const wheel=axes(w.p,X,Y,Z).multiply(yaw(w.steer)).multiply(pitch(q.roll))
  if(w.side<0)wheel.multiply(flip)
  put('wheel',l,wheel,id)
  if(l===2)put('shaft',0,along(w.pin,w.p,.012),id)
  else if(head)put('strut',0,along(w.pin,w.p),id)
  else{
   const arm=axes(w.pin,X,Y,Z).multiply(pitch(-w.swing))
   if(w.side<0)arm.multiply(flip)
   put('arm',0,arm,id)
  }
 }
}

function pillar(put,q,l){
 const {owner:id,x,y,z,a,eye}=q
 const cap=move(x,y,z+eye-3).multiply(yaw(a))
 const root=move(x,y,z).multiply(yaw(a)),stock=l?2:0
 put('base',stock,root,id)
 put('mast',stock,cap,id)
 for(const [r,h,d] of q.tubes)
  put('tube',stock,scale(move(x,y,z+h).multiply(yaw(a)),r/.12,r/.12,d),id)
 for(let i=0;i<3;i++){
  const face=root.clone().multiply(yaw((1+i*2)*PI/3))
  for(const [j,[r,v,h,b]] of q.panels.entries()){
   put('panel',stock,face.clone().multiply(move(r-.136,v,h-1.02)),id)
   // Hang the outer frame above the lower rim throughout its travel.
   const top=q.tubes.length===1?1.61:h+.474
   if(l===2)continue
   for(const s of [-1,1]){
    const y=s*.024
    put('shaft',0,face.clone().multiply(along([b-.006,y,top],[r-.003,v+y,top],.009)),id)
    if(q.tubes.length===1)
     put('shaft',0,face.clone().multiply(along([r-.003,v+y,top],[r-.003,v+y,h+.48],.009)),id)
   }
  }
 }
 if(l<2){
  put('lens',0,move(x,y,z+eye).multiply(yaw(a+q.scan)).multiply(pitch(q.dip)),id,q.dark)
  put('aerial',0,cap.clone().multiply(move(.086,0,3.11)).multiply(pitch(q.aerial)).multiply(move(-.086,0,-3.11)),id)
 }else{
  const mast=cap.clone().multiply(move(.086,0,3.11)).multiply(pitch(q.aerial))
  put('shaft',0,scale(mast,.005,.005,.35),id)
 }
 if(q.flash)put('lamp',0,scale(cap.clone().multiply(move(0,0,3.139)),.024,.024,.034),id,true)
 for(const w of q.wheels){
  const axle=move(...w.p).multiply(yaw(w.steer))
  if(w.tilt)axle.multiply(new T.Matrix4().makeRotationX(w.tilt))
  put('fork',l?1:0,axle,id)
  put('big',l,axle.multiply(pitch(q.roll)),id)
  if(l===2){
   put('shaft',0,along(w.pin,w.end,.027),id)
   put('shaft',0,along(w.root,w.brace,.012),id)
  }else{
   put('leg',0,along(w.pin,w.end),id)
   put('brace',0,along(w.root,w.brace),id)
  }
 }
}

function tender(put,q,l){
 const {owner:id,p,X,Y,Z,arm:[base,elbow,wrist,tip]}=q
 const m=axes(p,X,Y,Z),k=l?2:0
 put('frame',l,m,id)
 put('optics',k,m.clone().multiply(move(.62,-.36,1.2)).multiply(yaw(q.pan)).multiply(pitch(q.tilt)),id)
 if(l<2){
  const tilt=new T.Matrix4().makeRotationX(q.empty?1.78:0)
  put('cover',0,m.clone().multiply(move(.6,.28,.69)).multiply(tilt),id)
  for(const [i,[x,y,z]] of bays.entries())
   put('lock',1,m.clone().multiply(move(x+.075,y,z+.055)).multiply(pitch((q.locks[i]-1)*1.7)),id)
  if(q.lit)put('lamp',0,scale(m.clone().multiply(move(.71,-.36,.485)),.012,.012,.027),id,q.jump)
 }
 for(const w of q.wheels){
  const a=axes(w.p,X,Y,Z).multiply(yaw(w.steer))
  if(w.tilt)a.multiply(new T.Matrix4().makeRotationX(w.tilt))
  if(w.side<0)a.multiply(new T.Matrix4().makeRotationZ(PI))
  put('steer',k,a,id)
  put('big',l,a.multiply(pitch(w.side*w.roll)),id)
 }
 const alongArm=along(elbow,wrist,.86)
 put('link',k,along(base,elbow),id)
 put('link',k,alongArm,id)
 const turn=yaw(Math.atan2(tip[1]-base[1],tip[0]-base[0]))
 for(const v of [base,elbow])put('pivot',k,move(...v).multiply(turn),id)
 put('hand',k,scale(along(wrist,tip),1,1,12.5),id)
 if(q.jump){
  let a=localPoint(m,-.052,.55,.32)
  for(let i=1;i<=12;i++){
   const u=i/12,f=Math.max(0,2*u-1)
   const c=localPoint(m,-.052+.892*Math.min(2*u,1),.55,.32+.12*u)
   const next=c.map((v,j)=>v+(tip[j]-v)*f)
   next[2]-=.072*sin(2*PI*u)**2
   put('shaft',0,along(a,next,.006),id)
   a=next
  }
 }
}
function localPoint(m,x,y,z){return new T.Vector3(x,y,z).applyMatrix4(m).toArray()}

// path is the itinerary. Only trail behind the current position has
// actually been traversed. Align the bars with absolute distance so
// they stay still while the leading edge advances.
function marks(put,t,h,cam){
 let {x,y,metres}=t
 const line=t.trail
 if(!line||!(metres>0)||hypot(x-cam.x,y-cam.y)>43)return
 for(let j=line.length-1;j>=0&&metres>0;j--){
  const [u,v]=line[j],d=hypot(x-u,y-v)
  if(d<1e-6)continue
  const c=(x-u)/d,s=(y-v)/d,end=Math.max(0,metres-d)
  for(const side of [-1,1]){
   for(const width of [.25,.18]){
    const lag=width===.25?0:.8
    const a=x-side*width*s,b=y+side*width*c
    let r=Math.min(metres,t.metres-lag),z=h(a+(r-metres)*c,b+(r-metres)*s)
    while(r>end){
     const e=Math.max(end,Math.floor((r-1e-8)/.136)*.136)
     const X=a+(e-metres)*c,Y=b+(e-metres)*s,Z=h(X,Y)
     put('print',0,new T.Matrix4().set((r-e)*c,-s*.08,0,X,(r-e)*s,c*.08,0,Y,z-Z,0,1,Z+.001,0,0,0,1))
     z=Z
     r=e
    }
   }
   if(t.leg?.walk)for(let r=Math.ceil(end/.15)*.15;r<metres;r+=.15){
    const X=x+(r-metres)*c-side*.10*s,Y=y+(r-metres)*s+side*.10*c
    put('print',0,scale(move(X,Y,h(X,Y)+.0015),.008,.008,1))
   }
  }
  x=u
  y=v
  metres-=d
 }
}

export function mappingView({scene,metal,support,origin,drawn}){
 let pool,feeds
 return (w,cam,density,optics=0)=>{
  if(!w?.mapping){
   if(pool){pool.begin();pool.end()}
   return
  }
  // Keep a raised deck at its surveyed level, even inside the fine grid.
  const h=(x,y)=>w.terrain?.rough&&drawn&&!onDeck(x,y,w)?drawn(x,y):support(x,y,deckGround(x,y,w))
  const {cars,pillars}=mappingPose(w,h),all=cars.concat(pillars)
  if(w.mapping.tenders?.length){
   for(const q of tenderPose(w,h,all))all.push(q,...q.load)
   for(let i=all.length-1;i>=0;i--)if(all[i].picked)all.splice(i,1)
  }
  for(const q of all)q.d=(q.x-cam.x)**2+(q.y-cam.y)**2+(q.z-cam.z)**2
  all.sort((a,b)=>a.d-b.d)
  pool??=batches(scene,metal)
  pool.begin()
  // Unlike the large machines, cut zero is the finest. Keep the
  // nearest chain and its service car together at inspection range.
  // Draw slots remain pooled even when the distance ordering changes.
  const film=optics&&density>=2,near=film?(16/optics)**2:8**2
  const far=film?49**2/optics:35**2,limit=film?24:12
  for(let i=0;i<all.length;i++){
   const p=all[i],level=p.d>far?2:p.d>near||i>=limit?1:0
   if(p.arm)tender(pool.put,p,level)
   else if(p.spikes){
    car(pool.put,p,level)
    if(level<2&&p.owner.startsWith('tender:')){
     const m=axes(p.p,p.X,p.Y,p.Z)
     pool.put('grip',0,m,p.owner)
     if(p.fault&&!p.hatch)pool.put('fault',0,m.multiply(move(p.head?.021:-.055,0,.271)),p.owner)
    }
   }
   else pillar(pool.put,p,level)
  }
  if(density!==0)for(const t of w.mapping.worms||[])marks(pool.put,t,h,cam)
  if(w.mapping.feeds?.length)feeds??=feedView()
  if(feeds)feeds(w,h,pool.put,along,origin?.value)
  pool.end()
 }
}
