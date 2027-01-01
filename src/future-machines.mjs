// The shop jigs and the field machines use the same wheels, pin centres
// and load paths. Assembly progress adds parts, never stretches them.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,stock,tilt,place,lathe,mix} from './mesh.mjs'
import {both,cable,wheel,steel,alloy,dark,seal,foil,safety,white,edge,tau} from './heavy-geometry.mjs'
import {CRANE,CARRIER,PAVER} from './heavy-spec.mjs'
import * as rig from './rig-parts.mjs'
import * as lift from './crane-shapes.mjs'
import * as legs from './carrier-shapes.mjs'
import * as pave from './paver-shapes.mjs'
import {hose} from './forge.mjs'
import {craneSpec,carrierSpec,paverSpec,headSpec,roverAt} from './future-machine-spec.mjs'
import {yardZero} from './future-ride.mjs'
import {MOON,clamp} from './physics.mjs'
import {rolling} from './heavy.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {cabin,glazing} from './future-rover.mjs'
import {shiftFinish,plantFinish} from './future-machine-finish.mjs'
import {solarBox} from './future-batches.mjs'
import {shareStock} from './future-skin.mjs'

const {sin,cos,sqrt,hypot,atan2}=Math
const paint=[white,'d4d6d6','e0dfdb'],half=tau/4
export function wheels(m,l){
 for(const [x,y,z] of m.wheels)tilt([x,y,z],-Math.sign(y)*half,()=>{
  stock(m.D/2.2,m.b/.8,()=>wheel(l,l===2))
 })
}

// Rigid parts in a fixed pose. Both shop and field use the shapes of the
// driven machines, with the same pins and joint lengths.
const unit=(a,b)=>{const d=b.map((v,i)=>v-a[i]),n=hypot(...d);return d.map(v=>v/n)}
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
// Local z runs from a to b and local x stays as close to the pin as it can.
function link(a,b,pin,fn){
 const z=unit(a,b),d=pin.reduce((s,v,i)=>s+v*z[i],0),x=unit([0,0,0],pin.map((v,i)=>v-d*z[i]))
 place(a,x,cross(z,x),z,fn)
}
const heavyWheels=(m,l)=>{
 for(const [x,y,z] of m.wheels)tilt([x,y,z],-Math.sign(y)*half,()=>stock(m.D/2.2,m.b/.8,()=>rig.wheel(l)))
}
// The six legs bolt to two independent three-wheel side frames.
export function carrier(progress=1,l=1,m=carrierSpec){
 const top=m.height,hip=m.track-m.spread
 heavyWheels(m,l)
 for(const [x,y,z] of m.wheels){
  if(progress<.2)break
  const s=Math.sign(y),A=[x,hip*s,top-.79],F=[x,y-.53*s,z],across=[1,0,0]
  // The knee lies where the two fixed limbs meet, outboard of the hip.
  const {thigh,shank}=CARRIER,d=hypot(A[1]-F[1],A[2]-F[2]),[,v,w]=unit(A,F)
  const c=Math.min(1,(thigh**2+d*d-shank**2)/(2*thigh*d)),h=thigh*sqrt(1-c*c)*(.35*v-s*w<0?-1:1)
  const K=[x,A[1]+thigh*c*v-h*w,A[2]+thigh*c*w+h*v]
  group(F,s<0?Math.PI:0,()=>legs.foot(l))
  link(F,K,across,()=>legs.shank(l));link(K,A,across,()=>legs.thigh(l))
  const upright=([a,b,c],fn)=>group([a,b,c],0,fn)
  upright(F,()=>legs.barrel(.24,l));upright(K,()=>legs.barrel(.305,l))
  if(progress<.38)continue
  upright(A,()=>legs.barrel(.351,l))
  const a=[x-.348,1.34*s,top-.84],b=mix(K,A,.41);b[0]-=.348
  link(a,b,across,()=>rig.sleeve(l,1.9,1.15));link(b,a,across,()=>rig.plunger(l,1.86,1.15))
  if(!l)continue
  for(const q of [a,b])R(q,[x,q[1],q[2]],.075,rig.turned,l===2?14:8)
  upright(K,()=>legs.gear(.27,l));upright(F,()=>legs.gear(.2,l))
 }
 if(progress<.32)return
 for(const a of [0,Math.PI])group([0,0,top],a,()=>legs.side(l,progress>=.95))
 if(progress<.5)return
 group([0,0,top],0,()=>legs.deckPlate(l))
 if(progress>=.95)group([CARRIER.cab[0],CARRIER.cab[1],top+CARRIER.cab[2]-8],0,()=>rig.head(l))
}
export function crane(progress=1,l=1,m=craneSpec,reach=m.arm*cos(m.parkAngle)){
 lift.lower(l,progress<.35)
 if(progress>=.35)heavyWheels(m,l)
 if(progress<.5)return
 const slew=m.target?atan2(m.target.y-m.y,m.target.x-m.x)-m.yaw:0
 group([0,0,0],slew,()=>{
  lift.upper(l,progress<.66?0:progress<.8?1:2)
  if(progress<.8)return
  group(CRANE.cab,0,()=>rig.head(l))
  if(m.ballast)B(-m.counter,0,2.708+m.ballast/37500,2.496,4.9,m.ballast/18750,'514f4d')
  const c=reach/m.arm,s=sqrt(1-c*c),tip=[reach,0,m.pin+s*m.arm],r=l?.013:.05
  place([0,0,m.pin],[c,0,s],[0,1,0],[-s,0,c],()=>{
   lift.boom(l)
   if(m.target?.onArm!=null&&l)hose([[.4,.62,.1],[2.4,.7,.35],...Array.from({length:8},(_,i)=>[4+2.7*i,.7,.4]),[24.4,.4,.2],[25,.06,0]],.035,foil,7,2)
  })
  // Fixed stays, then the tackle that luffs the boom.
  const P=[tip[0]-.191*s,0,tip[2]+.191*c],Q=[lift.crown[0],0,lift.crown[1]],dir=unit(P,Q)
  const F=P.map((v,i)=>v+dir[i]*lift.stay),up=cross([0,1,0],dir)
  const off=(p,y,z=0)=>[p[0]+up[0]*z,y,p[2]+up[2]*z]
  for(const t of both)link(off(P,.386*t),off(F,.4*t),[0,1,0],()=>lift.stays(l))
  link(F,Q,up,()=>lift.bridle(l))
  for(const y of lift.luffAt)for(const t of both)R(off(F,y,.17*t),off(Q,y,.24*t),r,dark,6)
  R([lift.hoistAt[0],0,lift.hoistAt[1]+.25],[(m.arm-1.05)*c-.71*s,0,m.pin+(m.arm-1.05)*s+.71*c],r,dark,6)
  if(m.target)return
  // The idle block hangs just under the head.
  const z=tip[2]-1.9
  for(const a of both)for(const b of both)R([reach+.17*a,.16*b,z+.12],[reach+.3*a,.16*b,tip[2]],r,dark,6)
  group([reach,0,z],0,()=>lift.block(l))
 })
}
// A parked head sits on four short skids. Its seven generator cassettes
// surround a screened applicator. The crane picks it up by three lugs.
export function sinterHead(l=1,m=headSpec){
 const top=m.height
 B(0,0,.347,1.629,1.465,.491,seal,l?.117:0)
 B(0,0,.674,1.731,1.557,.237,edge,l?.078:0)
 for(const s of both){
  B(0,.684*s,.081,1.742,.186,.162,steel)
  for(const t of both)B(.744*t,.695*s,.352,.116,.159,.581,alloy)
 }
 C(0,0,.991,.714,.544,dark,l?14:7)
 if(l)for(let j=0;j<7;j++)group([0,0,0],tau*j/7,()=>{
  B(.573,0,1.063,.333,.426,.557,paint[j%3],.032)
  for(let i=0;i<4;i++)B(.747,0,.896+i*.089,.043,.318,.039,edge)
  if(l===2)cable([[.668,0,1.333],[.707,0,1.387],[.415,0,1.394],[.311,0,1.265]],.025)
 })
 C(0,0,1.339,.499,.142,steel,l?16:8)
 C(0,0,1.459,.234,.196,dark,l?12:6)
 for(let i=0;i<3;i++)group([0,0,0],tau*i/3,()=>{
  B(.548,0,top-.169,.152,.133,.338,alloy,.035)
  if(l)R([.548,-.081,top-.046],[.548,.081,top-.046],.046,safety,8)
 })
}
// Blade, distributor, compaction roller and the shielded firing shoe are
// encountered in that order by each metre of a strip.
export function paver(l=1,m=paverSpec){
 pave.body(l);heavyWheels(m,l)
 group(PAVER.cab,0,()=>rig.head(l))
 group(pave.spool,0,()=>pave.reel(l))
 // Both tools are raised clear of the ground for the road.
 const front=[4.39,0,.616],rear=[-4.614,0,.46]
 group(front,0,()=>pave.blade(l));group(rear,0,()=>pave.shoe(l))
 for(const s of both)for(const t of both){
  const a=[t*2.133,(t>0?1.273:.933)*s,1.693],b=t>0?[front[0]-.27,s*1.3,front[2]]:[rear[0]+.9,s*1.3,rear[2]+.42]
  link(a,b,[0,1,0],()=>pave.liftArm(hypot(...b.map((v,i)=>v-a[i])),l))
  const top=[a[0],a[1],a[2]+.503],end=mix(a,b,.754)
  link(top,end,[0,1,0],()=>rig.sleeve(l,1.3,.95));link(end,top,[0,1,0],()=>rig.plunger(l,1.24,.95))
 }
 if(l)for(let j=-3;j<=3;j++)pave.guide(j,l,([x,y,z])=>[x+rear[0],y,z+rear[2]],p=>p)
}

const sink=m=>m.wheels?rolling(m.mass+(m.load||0)+(m.ballast||0),0,0,m).z:0
// A small-angle pendulum hangs below a fixed 25 m lattice boom. Integrate
// phase over the paid-out length analytically to first order in payout/L.
// This has no accumulated frame error when cutting to another take.
const sling=1.67
export function hoist(m,t){
 const {x,y,z}=m.target
 const reach=hypot(x-m.x,y-m.y)
 if(reach>m.arm)throw new RangeError('crane reach')
 const tip=m.z-sink(m)+m.pin+sqrt(m.arm**2-reach**2)
 const drop=tip-z
 if(drop<sling)throw new RangeError('hoist clearance')
 if(m.target.onArm!=null)return {reach,tip,drop,x,y,z}
 const w=tau/44,payout=.82,run=drop+payout*sin(w*t)
 const phase=sqrt(MOON.g/drop)*(t-payout*(1-cos(w*t))/(2*w*drop))
 const theta=.018*sin(phase),d=run*sin(theta)
 return {reach,tip,drop:run,x:x+d*(m.y-y)/reach,y:y+d*(x-m.x)/reach,z:tip-run*cos(theta)}
}

function tile({tile:width,tileDepth:h}){
 const r=width/sqrt(3)
 lathe([[0,0],[0,r-.019],[.018,r],[h-.025,r],[h-.01,r-.015],[h+.05,0]],'918879',6)
 // Three edge grabs. A short upper sling meets the closed hook.
 for(let i=0;i<3;i++)group([0,0,0],tau*(i+.5)/3,()=>{
  const a=width/2
  B(a-.104,0,-.022,.302,.156,.047,edge)
  B(a+.021,0,h-.069,.061,.146,.247,alloy)
  B(a-.041,0,h+.029,.19,.139,.064,safety)
  R([a-.066,0,h+.046],[0,0,sling-.62],.024,dark,8)
 })
 C(0,0,sling-.62,.079,.081,steel,10)
 group([0,0,sling],0,()=>lift.block(1))
}

function binder(m,l){
 const q=hoist(m,0),head=m.target
 // Three fixed stays arrest rotation of the active tool. Its fourth
 // line brings power down from the insulated lead along the upper chord.
 sinterHead(l,head)
 const bottom=head.height-.04
 for(let j=0;j<3;j++)group([0,0,0],tau*j/3,()=>{
  R([.548,0,bottom],[.133,0,q.drop],.045,dark,6)
  if(l)R([.548,0,bottom],[.533,0,bottom+.36],.075,alloy,8)
 })
 R([0,0,q.drop-.142],[0,0,q.drop+.142],.217,steel,l?14:8)
 cable([[0,0,bottom],[-.712,-.36,bottom+.38],[-.898,-.48,q.drop*.56],[-.231,-.07,q.drop]],.048,foil)
}

function dress(geometry,m,l){
 const {dust,finish,position:p,surf,color}=geometry.attributes
 if(!m.arm){
  for(let i=0;i<p.count;i++)if(p.getZ(i)<0&&m.track&&Math.abs(Math.abs(p.getY(i))-m.track)<.47)p.setZ(i,0)
  const plant=m.swath||m.spread?plantFinish:shiftFinish
  plant(geometry,'body',m,l)
  return
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const down=clamp(1-z*.57)
  const nearTyre=m.track&&Math.abs(Math.abs(y)-m.track)<.47
  if(z<0&&nearTyre)p.setZ(i,0)
  // Far truss members cover more pixels than the individual rods. Keep
  // their mean return down, and roughen highlights below pixel scale.
  if(!l&&m.arm&&z>5.4){
   surf.setXY(i,.12,.89)
   color.setXYZ(i,color.getX(i)*.35,color.getY(i)*.35,color.getZ(i)*.35)
  }
  const dirt=.02+(.33+.054*sin(15*x+19*y))*down
  dust.setX(i,dirt)
  finish.setY(i,Math.round(24+down*(nearTyre?143:59)))
 }
 weatherVertices(geometry,'heavy',null)
}
// A batch per profile and distance band. No per-frame geometry or
// material rebuild. Far machines omit grilles, thin ties and bolt heads.
function visitLevels(root,levels,model){
 const previous=root.userData.visitGeometry
 root.userData.visitGeometry=function*(){
  if(previous)yield* (previous()??[])
  for(const l of [0,1])if(!levels[l]){
   model(l).visible=false
   yield
  }
 }
}
function batch(root,kit,name,sites,draw,offset=0){
 const poses=sites.map(m=>new T.Matrix4().makeRotationZ(m.yaw).setPosition(m.x,m.y,m.z-sink(m)))
 const levels=[],band=new Int8Array(sites.length).fill(-1)
 const hidden=new Uint8Array(sites.length),visible=[0,0,0],box=new T.Box3()
 let lens
 function model(l){
  if(!levels[l]){
   const piece=kit.mesh(()=>draw(l,sites[0]),l===2)
   dress(piece.geometry,sites[0],l)
   if(l<2)shareStock(piece.geometry)
   const a=levels[l]=new T.InstancedMesh(piece.geometry,piece.material,sites.length)
   if(sites.length>1){
    solarBox(a)
    piece.geometry.computeBoundingBox()
    // Keep every machine in both solar projections. Only the screen
    // camera can draw the shorter prefix of this instance buffer.
    let total
    a.onBeforeRender=(r,s,c)=>{total=a.count;if(lens&&c===lens)a.count=visible[l]}
    a.onAfterRender=()=>{a.count=total}
   }
   a.castShadow=a.receiveShadow=true
   a.count=0;a.name=name
   root.add(a)
  }
  return levels[l]
 }
 visitLevels(root,levels,model)
 let first=0,last=sites.length
 function select(camera,volume,changed=false){
  lens=camera
  for(let i=first;i<last;i++){
   const l=band[i]
   if(l<0)return
   const outside=camera&&sites.length>1?
    +!volume.intersectsBox(box.copy(model(l).geometry.boundingBox).applyMatrix4(poses[i]).expandByScalar(.1)):0
   if(hidden[i]!==outside){hidden[i]=outside;changed=true}
  }
  if(!changed)return
  for(const a of levels)if(a)a.count=0
  visible.fill(0)
  for(let pass=0;pass<2;pass++)for(let i=first;i<last;i++)if(hidden[i]===pass){
   const o=model(band[i])
   o.setMatrixAt(o.count++,poses[i])
   if(!pass)visible[band[i]]=o.count
  }
  for(const a of levels)if(a){
   a.visible=!!a.count
   a.instanceMatrix.needsUpdate=true
   a.boundingBox=null
   if(a.visible)a.computeBoundingSphere()
  }
 }
 if(sites.length>1)root.userData.eyeCuts.push(select)
 return (eye,g,start=0,lod=1,camera,volume)=>{
  const stop=kit.construction?Math.max(0,Math.min(sites.length,Math.floor(kit.construction[name.slice(0,-1)])-offset)):sites.length
  let changed=start!==first||stop!==last
  last=stop
  first=start
  const scale=(g.density===3?1.3:g.density===2?1:.61)/lod
  for(let i=start;i<sites.length;i++){
   const m=sites[i],d=hypot(eye.x-m.x,eye.y-m.y,eye.z-m.z)
   // The six large glass cabins straddle the approach to the stop.
   // Keep their hubs and window returns on the same cut as the
   // departing vehicle when transferring it out of this batch.
   const l=d<32*scale&&g.density>1?2:d<139*scale||g.density>1&&name==='rovers'?1:0
   if(l!==band[i]){band[i]=l;changed=true}
  }
  // Keep yesterday's ordering between eyes. All casters remain in the
  // buffer. An unchanged XR view needs no new instance data.
  if(!camera&&!changed){lens=null;return}
  select(camera,volume,changed)
 }
}
function roverFleet(root,kit,plan){
 const sites=plan.rovers,m=sites[0],depth=sink(m)
 const windows=glazing(kit,sites,sink)
 const docked=batch(root,kit,'rovers',sites,(l,m)=>{
  wheels(m,l)
  cabin(l,m,depth)
 })
 const levels=[],pose=new T.Matrix4().makeRotationZ(m.yaw)
 const unit=new T.Group()
 unit.name='departingRover'
 unit.rotation.z=m.yaw
 root.add(windows,unit)
 function rollingCabin(l){
  if(levels[l])return levels[l]
  const body=kit.mesh(()=>cabin(l,m,depth),l===2)
  dress(body.geometry,m,l)
  // All six driven hubs share one tread and turn through s / radius.
  const tyre=kit.mesh(()=>stock(m.D/2.2,m.b/.8,()=>wheel(l,l===2)),l===2)
  shiftFinish(tyre.geometry,'wheel',m,l)
  for(const [x,y,z] of m.wheels){
   const spin=tyre.clone()
   spin.rotation.order='YXZ'
   spin.rotation.x=-Math.sign(y)*half
   spin.position.set(x,y,z)
   body.add(spin)
  }
  unit.add(body)
  return levels[l]=body
 }
 visitLevels(unit,levels,rollingCabin)
 return (eye,frame,g,lod=1,camera,volume)=>{
  const p=roverAt(plan,(frame.elapsed??yardZero)-yardZero)
  unit.visible=p.s>0&&(!kit.construction||kit.construction.rover>=1)
  windows.count=kit.construction?Math.floor(kit.construction.rover):sites.length
  docked(eye,g,+unit.visible,lod,camera,volume)
  if(unit.position.y!==p.y){
   unit.position.set(p.x,p.y,p.z-depth)
   windows.setMatrixAt(0,pose.setPosition(unit.position))
   windows.instanceMatrix.needsUpdate=true
   windows.computeBoundingSphere()
  }
  if(!unit.visible)return
  const scale=(g.density===3?1.3:g.density===2?1:.61)/lod
  const d=hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z)
  const body=rollingCabin(d<32*scale&&g.density>1?2:g.density>1||d<139*scale?1:0)
  for(const model of levels)if(model)model.visible=model===body
  for(const hub of body.children)hub.rotation.y=2*p.s/m.D
 }
}
export function machines(plan,kit){
 const root=new T.Group(),update=[]
 const cuts=root.userData.eyeCuts=[]
 root.name='machines'
 const bank=(name,p,draw,offset)=>{if(p.length)update.push(batch(root,kit,name,p,draw,offset))}
 bank('cranes',plan.cranes.filter(p=>!p.target),(l,m)=>crane(1,l,m))
 bank('carriers',plan.carriers,(l,m)=>carrier(1,l,m))
 bank('pavers',plan.pavers,paver)
 bank('heads',plan.heads.filter(q=>q.onArm==null),sinterHead)
 const rovers=plan.rovers.length?roverFleet(root,kit,plan):null
 const hoists=[]
 // Parked machines fill their shared batch first. Each separately
 // articulated tool then consumes exactly one more completed unit.
 let craneIndex=plan.cranes.filter(q=>!q.target).length,headIndex=plan.heads.filter(q=>q.onArm==null).length
 for(const m of plan.cranes)if(m.target){
  const {reach,tip}=hoist(m,0),target=m.target
  const index=craneIndex++
  bank('cranes',[m],l=>crane(1,l,m,reach),index)
  if(target.onArm!=null){
   bank('heads',[target],l=>binder(m,l),headIndex++)
   continue
  }
  const lift=kit.mesh(()=>tile(plan.homes.find(q=>q.building)),false)
  const falls=kit.mesh(()=>{
   for(const s of both)for(const t of both)C(t*.17,s*.16,-.5,.02,1,steel,6)
  },false)
  falls.position.set(target.x,target.y,tip)
  lift.name='suspendedTile';falls.name='hoistLines'
  root.add(lift,falls)
  const down=new T.Vector3(0,0,-1),v=new T.Vector3()
  hoists.push(t=>{
   lift.visible=falls.visible=!kit.construction||kit.construction.crane>=index+1
   const q=hoist(m,t)
   lift.position.set(q.x,q.y,q.z)
   v.copy(lift.position).sub(falls.position).normalize()
   falls.quaternion.setFromUnitVectors(down,v)
   falls.scale.z=q.drop-sling
   lift.quaternion.copy(falls.quaternion)
  })
 }
 const matrix=new T.Matrix4(),volume=new T.Frustum()
 function selectEye(camera){
  // Called before Three uploads this eye's instance buffers. The
  // monitor camera has neither the tracked pose nor the asymmetric
  // projection and cannot safely discard anything for a headset.
  volume.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const cut of cuts)cut(camera,volume)
 }
 return {root,selectEye,update(eye,frame,g,lod=1,camera){
  if(camera){
   camera.updateMatrixWorld()
   // Allow for subpixel changes in the film projection.
   matrix.copy(camera.projectionMatrix)
   matrix.elements[0]*=.98;matrix.elements[5]*=.98
   volume.setFromProjectionMatrix(matrix.multiply(camera.matrixWorldInverse))
  }
  for(const apply of update)apply(eye,g,0,lod,camera,volume)
  rovers?.(eye,frame,g,lod,camera,volume)
  for(const apply of hoists)apply(frame.time)
 }}
}
