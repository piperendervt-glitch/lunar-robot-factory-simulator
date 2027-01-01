import * as T from 'three'
import {residentView} from './resident-view.mjs'
import {pack} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'
import {tins,staged,boom,sheave,belt,hook} from './town-hardware.mjs'
import {erectionView,panelMember,benchPreview} from './erection-view.mjs'
import {drawHabitat,ports,foot} from './habitat-hardware.mjs'
import {below,shaft,outerFace,openTrench,cutFaces,rise,shaftFrame,cutter} from './underground-view.mjs'
import {weldAngle,weldHead,weldCart} from './rigid-view.mjs'
import {glow} from './metal-view.mjs'
import {machineLevel} from './cinematic-machines.mjs'
import {buildingLevel,dustFoot} from './building-finish.mjs'

const key=p=>[p.kind,p.x,p.y,p.z,p.rot,p.material,p.level,p.sand,p.broken,p.hole,p.bottom,p.window,p.feet,p.outer,p.approach,
 p.shell,p.method,p.depth,p.surface,p.support,p.use,p.proof>0,p.proven,p.entryFace,p.installing,p.panels,p.stages].join(',')
// drawMember only needs these geometry inputs. Retain numeric snapshots
// across worker replies, without rebuilding a string per member and frame.
const member=p=>({kind:p.kind,x:p.x,y:p.y,z:p.z,rot:p.rot,material:p.material,level:p.level,sand:p.sand,
 broken:p.broken,hole:p.hole,bottom:p.bottom,feet:p.feet?.slice(),approach:p.approach,habitat:p.habitat,stages:p.stages,panels:p.panels})
const sameMember=(a,b)=>a.kind===b.kind&&a.x===b.x&&a.y===b.y&&a.z===b.z&&a.rot===b.rot&&a.material===b.material&&
 a.level===b.level&&a.sand===b.sand&&a.broken===b.broken&&a.hole===b.hole&&a.bottom===b.bottom&&
 a.approach===b.approach&&a.habitat===b.habitat&&a.stages===b.stages&&a.panels===b.panels&&
 (a.feet===b.feet||a.feet&&b.feet&&a.feet.length===b.feet.length&&a.feet.every((h,i)=>h===b.feet[i]))
const good=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)
const airlock=h=>['pod','tunnel','lock'].includes(h.kind)
const clear=o=>{
 for(const m of o.children)m.geometry.dispose()
 o.clear()
}
const mesh=(group,g,paint,cast=true)=>{
 const o=new T.Mesh(g,paint)
 o.receiveShadow=true
 o.castShadow=cast
 group.add(o)
 return o
}
const group=scene=>{
 const o=new T.Group()
 scene.add(o)
 return o
}
const insert=(scene,metal,glass,near,fn)=>{
 const build=make=>near?withDetail(()=>pack(make)):pack(make)
 mesh(scene,build(()=>fn(false)),metal)
 const panes=build(()=>fn(true))
 if(panes.attributes.position.count)mesh(scene,panes,glass,false)
 else panes.dispose()
}
const newPaint=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})

// Sort the work-in-progress mesh once by the lowest vertex of each
// triangle. Show the base first, then walls, then roof and upper fittings.
function bottomUp(g){
 const v=g.attributes.position
 const order=Array.from({length:v.count/3},(_,i)=>3*i)
 const lo=i=>Math.min(v.getZ(i),v.getZ(i+1),v.getZ(i+2))
 order.sort((i,j)=>lo(i)-lo(j))
 g.setIndex(order.flatMap(i=>[i,i+1,i+2]))
}

function drill(site,metal){
 const frame=mesh(site,pack(shaftFrame),metal),bit=mesh(frame,pack(cutter),metal)
 const line=mesh(frame,new T.CylinderGeometry(.026,.026,1,8),new T.MeshStandardMaterial({color:0x6c7e88}))
 line.rotation.x=Math.PI/2
 return {frame,pose(cut,job){
  frame.visible=true
  frame.position.set(cut.x,cut.y,cut.top)
  bit.position.z=cut.bottom-cut.top
  bit.rotation.z=job.excavated*.027
  line.scale.y=.981-bit.position.z-.397
  line.position.z=.981-line.scale.y/2
 }}
}

function welding(site,metal){
 const frame=group(site)
 const head=mesh(frame,pack(weldHead),metal),cart=mesh(frame,pack(weldCart),metal)
 const pool=mesh(frame,new T.SphereGeometry(.017,14,8),new T.MeshStandardMaterial(),false)
 pool.scale.y=1.7
 return {frame,pose(h,job){
  const angle=weldAngle(job.q),turn=(h.rot||0)*Math.PI/2
  frame.visible=true
  frame.position.set(h.x,h.y,h.z)
  head.visible=h.kind==='pod'
  cart.visible=!head.visible
  if(head.visible){
   frame.rotation.set(0,0,angle)
   pool.position.set(.856,-.017,2.569)
  }else if(shaft(h)){
   frame.rotation.set(-Math.PI/2,0,(h.entryFace??h.rot??0)*Math.PI/2,'ZXY')
   frame.position.z+=.465+job.q*(rise(h)+1.331)
   frame.translateX(.324);frame.translateZ(-.153)
   pool.position.set(0,.019,.92)
  }else{
   frame.position.z+=1.1
   frame.rotation.set(angle,0,turn,'ZXY')
   pool.position.set(0,.021,.924)
  }
  pool.visible=job.siteKW>0
  if(pool.visible)glow(pool.material,2150,.38*Math.min(1,job.siteKW/3))
 }}
}

function hoist(scene,metal){
 const frame=group(scene),jib=mesh(frame,pack(boom),metal)
 const trolley=mesh(jib,pack(sheave),metal)
 const rope=mesh(trolley,pack(belt),metal),claw=mesh(trolley,pack(hook),metal)
 return {frame,pose(p,order,bay,cargo){
  frame.position.set(p.x,p.y,p.z)
  let angle=Math.PI*p.rot/2,r=3.72,drop=1.07
  if(cargo){
   angle=Math.atan2(cargo.y-p.y,cargo.x-p.x)
   r=Math.hypot(cargo.y-p.y,cargo.x-p.x)
   drop=11.66+p.z-cargo.z-.88
  }else if(order?.phase==='assemble'&&bay?.pieces?.some(a=>a.crane===p.id)){
   const dx=bay.x-p.x,dy=bay.y-p.y
   const a=Math.atan2(dy,dx)-angle,t=order.q
   const swivel=Math.min(1,6*t,6*(1-t))
   angle+=swivel*Math.atan2(Math.sin(a),Math.cos(a))
   r+=swivel*(Math.min(3.91,Math.hypot(dx,dy))-r)
   const work=Math.max(0,Math.min(1,(t-1/6)*1.5))
   drop+=Math.sin(work*Math.PI)*(1-work)*8
  }
  frame.rotation.z=angle
  trolley.position.set(r,0,11.66)
  rope.scale.z=drop
  claw.position.z=-drop
 }}
}

// Retain static geometry across worker snapshots. Only nearby chunks get
// fine detailing. A changing pressure vessel scales independently about
// its seat while the base remains planted.
export function townView(scene,metal=newPaint(),gain=1){
 const occupants=residentView(scene,metal)
 const erect=erectionView(scene,metal)
 const glass=new T.MeshStandardMaterial({color:0x73b3ca,transparent:true,opacity:.39,depthWrite:false,
  roughness:.16,side:T.DoubleSide})
 const ghost=new T.MeshBasicMaterial({transparent:true,opacity:.27,side:T.DoubleSide,depthWrite:false})
 const fringe=new T.LineBasicMaterial({transparent:true,opacity:.57,depthWrite:false})
 const ruler=new T.LineBasicMaterial({color:new T.Color(0x73d5de).multiplyScalar(.64*gain),transparent:true,opacity:.49,depthWrite:false})
 const plots=new Map(),cranes=new Map(),preview=group(scene),vault=group(scene),site=group(scene)
 let last='',boxes='',parcel,pit,welder,borer
 function plan(q,ground){
  const pieces=q?.step==='bench'&&q.bays?.length?[{...q.bays[0],kind:'rig'}]:q?.pieces||(q?.plan?[{...q.plan,z:q.z??q.plan.z,surface:q.surface??q.plan.surface}]:[])
  const list=pieces.filter(good)
  const k=list.map(key).join('|')
  const colour=q?.err?'#ff613f':q?.stress>1||q?.buckling>1?'#ffb74b':'#3cebdd'
  ghost.color.set(colour).multiplyScalar(gain)
  fringe.color.copy(ghost.color)
  if(k===last)return
  last=k
  clear(preview)
  if(!list.length)return
  const shape=pack(()=>{
   for(const p of list)if(p.kind==='rig')benchPreview(p)
   else if(airlock(p))drawHabitat({...p,inflate:1,rot:p.rot||0,face:p.entryFace??p.rot??0},[],false)
   else panelMember(p,false,false,true)
  })
  mesh(preview,shape,ghost,false)
  if(list.length<=80)preview.add(new T.LineSegments(new T.EdgesGeometry(shape,18),fringe))
  // Project a 1 m construction grid onto the surveyed terrain. The
  // station already draws its own reference plane from received data.
  if(ground){
   const {x,y}=list[0],lines=[]
   function mark(dx,dy){
    lines.push(new T.Vector3(x+dx,y+dy,ground(x+dx,y+dy)+.018))
   }
   for(let i=-5;i<=5;i++)for(let j=-5;j<5;j+=.25){
    mark(i,j);mark(i,j+.25)
    mark(j,i);mark(j+.25,i)
   }
   preview.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),ruler))
  }
 }
 return (w,q,eye={x:0,y:0,z:0},ground,firstPerson,hooks,graphics,debugPlot,optics=0)=>{
  occupants(w,eye,ground,firstPerson)
  plan(q,ground)
  const job=w?.lineWork?.town?w.lineWork:null,bay=job?.bays[0]
  const panels=buildingLevel(graphics,0)>0,span=panels?4:12,film=panels&&!!optics
  const level=(d,prior)=>film?machineLevel(d,optics,30,49,prior):buildingLevel(graphics,d,prior)
  erect(w,job,bay,eye,ground,level)
  if(pit)pit.visible=false
  if(welder)welder.frame.visible=false
  if(borer)borer.frame.visible=false
  if(!w?.buildings?.length&&!w?.habitats?.length&&!plots.size&&!boxes&&!job&&!parcel)return
  const seen=new Set()
  function plot(tag){
   let a=plots.get(tag)
   if(!a){
    a={root:group(scene)}
    plots.set(tag,a)
   }
   if(!seen.has(tag)){
    a.list=[]
    seen.add(tag)
   }
   return a
  }
  function queue(p){
   const x=Math.floor(p.x/span),y=Math.floor(p.y/span),a=plot(x*4096+y)
   a.list.push(p)
  }
  for(const p of w?.buildings||[]){
   queue(p)
   if(p.kind!=='crane'||p.broken)continue
   if(!cranes.has(p.id))cranes.set(p.id,hoist(scene,metal))
   cranes.get(p.id).pose(p,job,bay,hooks?.get(p.id))
  }
  for(const [id,a] of cranes)if(!w?.buildings?.some(p=>p.id===id&&!p.broken)){
   a.frame.traverse(o=>o.geometry?.dispose())
   a.frame.removeFromParent()
   cranes.delete(id)
  }
  // At unload, packages stay at the work site. Show only the members
  // whose assembly time has elapsed. Structural acceptance is at handover.
  if(parcel)parcel.visible=false
  const cut=openTrench(job),build=job?.plan
  if(cut){
   pit??=mesh(site,pack(cutFaces),metal)
   pit.visible=true
   pit.position.set(cut.x,cut.y,cut.bottom)
   pit.scale.z=cut.top-cut.bottom+.12
   if(['excavate','fillSkip','muck','resumeDig'].includes(job.phase)){
    borer??=drill(site,metal)
    borer.pose(cut,job)
   }
  }
  const assembling=bay&&build?.shell&&good(build)&&airlock(build)&&['assemble','weld','backfill','handover'].includes(job.phase)
  if(assembling&&job.phase==='weld'){
   welder??=welding(site,metal)
   welder.pose(build,job)
  }
  // One part is carried in the arm. Goods in crates wait on their frame.
  if(bay?.staged>0&&!bay.heavy&&!(bay.member&&bay.trips===1)&&!(build?.step==='proof'&&job.phase==='assemble')){
   const parts=bay.pieces||[]
   let remaining=bay.staged,seconds=job.phase==='assemble'?bay.seconds*job.q:0
   let z=cut?.bottom??bay.deck??ground?.(bay.x,bay.y)??(parts[0]?.bottom||0)
   if(assembling)remaining*=job.phase==='assemble'?1-job.q:0
   if(bay.progressive){
    // Installed members are drawn from the structural simulation. Keep
    // only the outstanding load in staging, outside the working envelope.
    let done=bay.partsDone||0
    for(const p of parts){
     const n=p.stages||p.panels||1
     remaining-=p.kg*Math.min(1,done/n)
     if(done<n)break
     done-=n
    }
   }else for(const p of parts){
    if(seconds<p.seconds)break
    seconds-=p.seconds;remaining-=p.kg
    queue(p)
    if(p.kind==='base'||p.kind==='floor'&&!p.level)z=p.z
   }
   if(remaining>1e-7&&!w.habitats?.some(h=>h.x===bay.x&&h.y===bay.y)&&
    !w.cells?.some(c=>Math.abs(c.x-bay.x)<1&&Math.abs(c.y-bay.y)<1)){
    parcel??=mesh(site,pack(staged),metal)
    parcel.visible=true
    if(bay.progressive||build?.kind==='rig'){
     const a=(bay.rot||0)*Math.PI/2
     const x=bay.x-1.72*Math.sin(a),y=bay.y+1.72*Math.cos(a)
     parcel.position.set(x,y,ground?.(x,y)??z)
    }else parcel.position.set(bay.x,bay.y,z)
    parcel.scale.setScalar(Math.max(.08,Math.min(1,Math.cbrt(remaining/340))))
    if(cut&&borer?.frame.visible){
     parcel.position.x+=.551;parcel.position.y+=.551
     parcel.scale.multiplyScalar(.68)
    }
   }
  }
  for(const id of seen){
   const a=plots.get(id),{list,root}=a,p=list[0]
   // Each plot may contain several courses and the first member can
   // be on the wrong side of the range boundary from the nearest face.
   let d=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-(eye.z??0))
   if(film)for(let i=1;i<list.length;i++){
    const b=list[i]
    d=Math.min(d,Math.hypot(b.x-eye.x,b.y-eye.y,b.z-(eye.z??0)))
   }
   const skin=level(d,a.skin)
   const near=skin<0?d<(a.near?29:25):skin===2
   // Cinematic close panels retain the formed surfaces and fasteners.
   // Skin alone does not distinguish a high-to-film switch at close range.
   const detailed=skin<0?near:film&&near||skin===0&&list.some(p=>p.kind==='wall')
   debugPlot?.(root,list,near,detailed,skin)
   if(a.skin!==skin||a.near!==near||a.detailed!==detailed||a.members?.length!==list.length||!list.every((p,i)=>sameMember(p,a.members[i]))){
    clear(root)
    insert(root,metal,glass,detailed,g=>{
     for(const p of list)panelMember(p,near,g,false,skin)
    })
    Object.assign(a,{near,skin,detailed,members:list.map(member)})
   }
   if(skin===2)dustFoot(root.children[0].geometry,w,p,p.z-.10)
  }
  // The rooms of a home are drawn with the home itself.
  const visible=(w?.habitats||[]).filter(h=>!h.home)
  const pending=assembling&&!visible.some(h=>h.x===build.x&&h.y===build.y)
  const frame=pending?{...build,rot:build.rot||0,id:'pending',doors:[],inflate:1,
   installing:['assemble','weld'].includes(job.phase)}:null
  for(const h of pending?[...visible,frame]:visible){
   const a=plot('h'+h.id),{root}=a,open=ports(h,w.habitats)
   const d=Math.hypot(h.x-eye.x,h.y-eye.y,h.z-(eye.z??0)),skin=level(d,a.skin)
   const near=skin<0?d<(a.near?30:25):skin===2
   debugPlot?.(root,h,near)
   const face=shaft(h)?outerFace(h,visible):h.rot
   const c=w.chipStore,tins=c?.x===h.x&&c.y===h.y?c.vault?.length:0
   const dial=h.shell==='iron'?Math.min(16,Math.round((h.pressure||0)/10)):0
   const k=[key(h),open.join(),h.inflate>0,face,tins,dial].join('/')
   // Service fittings are visible at arm's length. Only rebuild this
   // room when crossing the margin or changing the desktop profile.
   const interior=film&&near&&d*optics<(a.interior?6:5)
   if(k!==a.k||a.near!==near||a.skin!==skin||a.interior!==interior){
    clear(root)
    root.position.set(h.x,h.y,h.z)
    const part={...h,x:0,y:0,z:0,bottom:(h.bottom??h.z-.1)-h.z,feet:h.feet?.map(z=>z-h.z),face,tins,dial,skin,interior,
     surface:below(h)?h.surface-h.z:0}
    insert(root,metal,glass,near,g=>drawHabitat(part,open,near,g))
    if(h===frame)for(const node of root.children)bottomUp(node.geometry)
    a.pad=mesh(root,pack(()=>foot(part,near)),metal)
    Object.assign(a,{near,k,skin,interior})
   }
   if(skin===2&&!below(h)){
    dustFoot(root.children[0].geometry,w,h,-.1)
    dustFoot(a.pad.geometry,w,h,-.1)
   }
   if(h===frame){
    const f=job.phase==='assemble'?job.q:1
    for(const node of root.children){
     const g=node.geometry
     g.setDrawRange(0,node===a.pad?Infinity:3*Math.floor(g.attributes.position.count*f/3))
    }
   }
   root.scale.z=h.inflate>0?.267+.733*Math.min(1,h.inflate):1
   a.pad.scale.z=1/root.scale.z
  }
  for(const [tag,a] of plots)if(!seen.has(tag)){
   clear(a.root)
   a.root.removeFromParent()
   plots.delete(tag)
  }
  const c=w?.chipStore,n=c?.vault?.length
  const base=n&&w.buildings.find(p=>p.kind==='floor'&&!p.broken&&p.x===c.x&&p.y===c.y)
  const k=base?[base.x,base.y,base.z,n].join():''
  if(k!==boxes){
   clear(vault)
   boxes=k
   if(base)mesh(vault,pack(()=>tins(c.x,c.y,base.z,n)),metal)
  }
 }
}
