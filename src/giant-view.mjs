// Moving parts of the crane, the leg carrier and the paver, and the decks,
// nets and fired strips they leave behind. Shapes come from the machines of
// the tour. Here every joint gets its own matrix, measured from the world.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,stock,loft} from './mesh.mjs'
import {both,beam,cable,wheel,screw,steel,rim,alloy,dark,foil,safety,white,edge,tau,packageCase} from './heavy-geometry.mjs'
import * as tour from './future-machines.mjs'
import * as rig from './rig-parts.mjs'
import * as lift from './crane-shapes.mjs'
import * as legs from './carrier-shapes.mjs'
import * as pave from './paver-shapes.mjs'
import {CRANE,CARRIER,PAVER,CRUISER} from './heavy-spec.mjs'
import {roverSpec} from './future-machine-spec.mjs'
import {cabin,chassis,screen} from './future-rover.mjs'
import {HEAD,printing} from './shelter.mjs'
import {carrierFeet} from './heavy-seat.mjs'
import {BOX} from './crane-work.mjs'
import {deck as deckSize,palletSize} from './pallet-space.mjs'
import {freightBatch} from './supply.mjs'
import {SOIL,MOON,clamp} from './physics.mjs'

const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4(),up=V(0,0,1),one=V(1,1,1)
const shift=(m,...a)=>m.clone().multiply(M().makeTranslation(...a))
const yaw=a=>M().makeRotationZ(a),pitch=a=>M().makeRotationY(a),roll=a=>M().makeRotationX(a)
// A unit-length part stretched between two points of the world.
function span(a,b,k=1){
 const d=b.clone().sub(a),L=d.length()
 return M().compose(a,new T.Quaternion().setFromUnitVectors(up,d.divideScalar(L||1)),V(k,k,L))
}
const at=(m,...p)=>V(...p).applyMatrix4(m)
// A part of fixed length pointing from one joint to the other.
const link=(p,q,side)=>{
 const z=q.clone().sub(p).normalize(),x=side.clone().addScaledVector(z,-side.dot(z)).normalize()
 return M().makeBasis(x,z.clone().cross(x),z).setPosition(p)
}

// ---- crane -------------------------------------------------------------
const {arm:jib,pin}=CRANE
const strand=(r,k=dark,n=6)=>()=>C(0,0,.5,r,1,k,n)
// Angle at which the jib tip, or failing that the box, reaches the ground.
export function craneFall(w,t){
 const dir=t.fallA-t.a-t.slew,q=Math.acos(clamp(t.reach/jib)),forward=Math.cos(dir)>.2
 const top=pin+jib*Math.sin(q),out=Math.max(1,(t.reach*Math.max(.3,Math.cos(dir)))-CRANE.track)
 const end=forward?Math.min(1.35,Math.atan2(top,out)):1.12
 return Math.min(end,.06+.5*MOON.g/9*(w.t-t.fallAt)**2)
}
function toppled(frame,t,angle,half){
 const d=t.fallA-t.a,edgeAt=half(d),p=V(Math.cos(d)*edgeAt,Math.sin(d)*edgeAt,0)
 const turn=M().makeRotationAxis(V(-Math.sin(d),Math.cos(d),0),angle)
 return frame.clone().multiply(M().makeTranslation(p.x,p.y,0)).multiply(turn).multiply(M().makeTranslation(-p.x,-p.y,0))
}
const rimOf=(a,b)=>d=>Math.min(a/Math.max(1e-6,Math.abs(Math.cos(d))),b/Math.max(1e-6,Math.abs(Math.sin(d))))
// Full tread on the wheels within arm's reach of the camera only.
function tyre({piece,l,metal,cam,optics},m,hub,shape=rig.wheel){
 // At normal zoom a 2 m drum is still over 120 pixels across at 25 m.
 const reach=optics?12.5*m.D/optics:7.5
 const far=l===2&&cam.distanceTo(V().setFromMatrixPosition(hub))>reach
 if(far)piece('wheelFar',hub,()=>stock(m.D/2.2,m.b/.8,()=>shape(1)),metal,m.n)
 else piece('wheel',hub,()=>stock(m.D/2.2,m.b/.8,()=>shape(l,l===2)),metal,m.n)
}
function running(api,m,contacts,frame,shape){
 const {t,p}=api
 const from=.2,step=.2/contacts.length
 for(const [i,{u,b}] of contacts.entries()){
  if(p<from+i*step)continue
  const hub=shift(frame,u,b*m.track,m.D/2).multiply(pitch(t.wheelAngle||0)).multiply(roll(-b*Math.PI/2))
  tyre(api,m,hub,shape)
 }
}
function crane(api,w,t,p,pose){
 const {piece,l,metal,soil}=api,m=CRANE,{contacts}=pose
 let {frame}=pose
 if(t.fallen)frame=toppled(frame,t,craneFall(w,t),rimOf(m.axle,m.track))
 // The lower works rest on four stands until the last wheel is on.
 piece('chassis',frame,()=>lift.lower(l,p<.4),metal,1,p<.4?0:1)
 running(api,m,contacts,frame)
 if(p<.5)return
 const slew=t.slew||0,top=frame.clone().multiply(yaw(slew))
 const stage=p<.66?0:p<.8?1:2
 piece('upper',top,()=>lift.upper(l,stage),metal,1,stage)
 if(p<.8)return
 if(t.ballast>0&&l){
  const h=2.71+t.ballast/(SOIL.rho*12.5)
  piece('ballast',shift(top,BOX.u,0,h),()=>api.grit(2.5,4.98),soil)
 }
 const reach=t.reach??m.minReach,q=Math.acos(clamp(reach/jib)),boom=shift(top,0,0,pin).multiply(pitch(-q))
 piece('eyes',shift(top,...m.cab),()=>rig.head(l))
 if(p<.9)return
 piece('jib',boom,()=>lift.boom(l))
 const tip=at(boom,jib,0,0),thick=l?1:1.9
 // Stays of fixed length hold the tip. The tackle between their floating
 // sheaves and the mast takes up the rest, so luffing only moves rope.
 {
  const across=V(0,1,0).transformDirection(top),P=at(boom,jib,0,.191),Q=at(top,lift.crown[0],0,lift.crown[1])
  const dir=Q.clone().sub(P).normalize(),F=P.clone().addScaledVector(dir,lift.stay),normal=across.clone().cross(dir)
  const off=(p,y,z=0)=>p.clone().addScaledVector(across,y).addScaledVector(normal,z)
  for(const s of both)piece('pendant',link(off(P,.386*s),off(F,.4*s),across),()=>lift.stays(l),metal,2)
  piece('bridle',link(F,Q,normal),()=>lift.bridle(l))
  for(const y of lift.luffAt)for(const k of both)piece('luff',span(off(F,y,.17*k),off(Q,y,.24*k),thick),strand(.011),metal,8)
 }
 if(!t.ready)return
 piece('hoistRope',span(at(top,lift.hoistAt[0],0,lift.hoistAt[1]+.25),at(boom,jib-1.05,0,.71),thick),strand(.013),metal)
 // Four falls over two sheaves, the block, and the load in line with the swinging rope.
 const ground=api.road(t.x,t.y),c=Math.cos(t.a+slew),s=Math.sin(t.a+slew),[su=0,sv=0]=t.swing||[]
 const drop=t.fallen?Math.max(0,tip.z-1.2-ground):null
 const hook=t.fallen?V(tip.x,tip.y,tip.z-Math.min(drop,1.5)):V(tip.x+c*su-s*sv,tip.y+s*su+c*sv,ground+(t.hook??12))
 const line=tip.clone().sub(hook).normalize(),side=V(-s,c,0)
 const block=M().makeBasis(side.clone().cross(line).normalize(),side,line).setPosition(hook)
 const fore=V(c,s,0)
 for(const k of both)for(const j of both)piece('fall',span(at(block,.17*k,.16*j,.12),tip.clone().addScaledVector(side,.16*j).addScaledVector(fore,.3*k),thick),strand(.013),metal,4)
 piece('block',block,()=>lift.block(l))
 if(t.head&&!t.fallen)printHead(api,w,t,block)
 if(t.hang){
  const load=w.pallets?.find(a=>a.id===t.hang.id)
  if(load){
   const [a,b,h]=palletSize(load),f=M().makeRotationZ(load.a).setPosition(load.x,load.y,api.road(load.x,load.y)+load.z-api.level(load.x,load.y))
   const eye=at(block,0,0,-.62)
   for(const i of both)for(const j of both)
    piece('sling',span(at(f,i*a*.43,j*b*.43,load.kind==='deck'?h:h*.93),eye,thick),strand(.021,'8a8d86'),metal,4)
  }
 }
}

// ---- sintering head under the hook ---------------------------------------
const drop=HEAD.gear-.02
function tools(l){
 tour.sinterHead(l)
 // Three stays stop it from turning. A yoke gathers them at the hook.
 for(let j=0;j<3;j++)group([0,0,0],tau*j/3,()=>{
  R([.548,0,1.5],[.12,0,drop-.2],.03,dark,6)
  if(l)R([.548,0,1.48],[.53,0,1.72],.05,alloy,8)
 })
 R([0,0,drop-.3],[0,0,drop-.1],.15,steel,l?16:8)
 if(!l)return
 // Shoes that slide on the course below, the camera and the soil hopper.
 for(const s of both)for(const u of both)B(.62*u,.42*s,.0,.3,.2,.05,steel,.03)
 loft([[[-.3,-.98,1.05],[.3,-.98,1.05],[.3,-.72,1.05],[-.3,-.72,1.05]],[[-.45,-1.3,1.62],[.45,-1.3,1.62],[.45,-.72,1.62],[-.45,-.72,1.62]]],white)
 cable([[0,-.8,1.05],[0,-.82,.6],[0,-.7,.35]],.07,edge)
 B(.86,.2,.98,.16,.2,.14,white,.02);R([.93,.2,.98],[.96,.2,.98],.05,'112333',14)
 cable([[0,.3,1.5],[-.35,.5,1.75],[-.3,.4,2.1],[-.05,.1,drop]],.036,foil)
}
function printHead(api,w,t,block){
 const {piece,l,lamps}=api,f=shift(block,0,0,-drop)
 piece('head',f,()=>tools(l))
 const e=printing(t)&&w.heavy.find(a=>a.id===t.print.shelter),part=e&&e.stretches[t.print.at].part
 if(part==='tile')piece('tileHeld',f,()=>C(0,0,-.13,SHELL_TILE,.15,'aeacaa',6),api.fused(),1)
 // Only the freshest hand's breadth of the bead still glows.
 if(part==='print'&&t.kw>5){api.lamp(1,.2,.03,.012);piece('melt',f,()=>B(0,0,-.045,1.5,.3,.05,'f2f0e6',.04),lamps)}
 if(t.lead&&l){
  const z=api.road,{x,y,via}=t.lead,tail=V(t.x-3.4*Math.cos(t.a+t.slew),t.y-3.4*Math.sin(t.a+t.slew),0)
  if(Math.hypot(x-via.x,y-via.y)>.5)api.wire('lead',V(x,y,z(x,y)+.03),V(via.x,via.y,z(via.x,via.y)+.03),[t.id,x,y].join())
  api.wire('leadEnd',V(via.x,via.y,z(via.x,via.y)+.03),V(t.x-3.9*Math.cos(t.a),t.y-3.9*Math.sin(t.a),z(tail.x,tail.y)+1.2),[t.id,x,y,t.x,t.y].join())
 }
}
const SHELL_TILE=1.5/Math.sqrt(3)

// ---- crew rover ------------------------------------------------------------
// Rear: the shut hatch with its wheel, tail lamps, camera and steps.
function stern(l){
 const x=-2.925,z=roverSpec.port
 for(let i=0;i<8;i++){const a=tau*(i+.5)/8;beam([x,.2*Math.cos(a),z+.2*Math.sin(a)],[x,.88*Math.cos(a),z+.88*Math.sin(a)],.05,.07,edge)}
 R([x-.05,0,z],[x+.02,0,z],.24,dark,l===2?28:12);R([x-.09,0,z],[x-.04,0,z],.09,steel,14)
 for(let i=0;i<3;i++){const a=tau*i/3+.3;R([x-.08,0,z],[x-.08,.2*Math.cos(a),z+.2*Math.sin(a)],.014,safety,8)}
 for(let i=0;i<20;i++){const a=tau*i/20,b=tau*(i+1)/20;R([x-.08,.2*Math.cos(a),z+.2*Math.sin(a)],[x-.08,.2*Math.cos(b),z+.2*Math.sin(b)],.016,safety,7)}
 const X=-2.84
 for(const s of both){
  B(X-.05,s*1.42,3.72,.12,.34,.2,dark,.03);R([X-.13,s*1.36,3.72],[X-.1,s*1.36,3.72],.06,'f2f0e6',14);R([X-.13,s*1.5,3.72],[X-.1,s*1.5,3.72],.045,safety,12)
  // Finned covers of the two pumps, grab rails and a lashing eye.
  B(X-.05,s*1.45,1.86,.13,.42,.4,white,.04);for(let j=-2;j<=2;j++)B(X-.13,s*1.45+j*.07,1.86,.05,.02,.32,edge)
  cable([[X,s*1.3,2.2],[X-.12,s*1.3,2.24],[X-.12,s*1.3,2.94],[X,s*1.3,2.98]],.02,safety)
  for(let j=0;j<6;j++)R([X-.02,s*(1.18+.09*j),4.02-.09*j],[X+.01,s*(1.18+.09*j),4.02-.09*j],.018,rim,6)
 }
 B(X-.06,0,3.95,.16,.24,.16,white,.03);R([X-.16,0,3.95],[X-.13,0,3.95],.05,'112333',14)
}
function cruiser(api,w,t,p,pose){
 const {piece,l,metal}=api,{frame,contacts}=pose,m=CRUISER
 running(api,m,contacts,frame,wheel)
 if(p<.45){piece('chassis',frame,()=>chassis(l,roverSpec));return}
 piece('cabin',frame,()=>{cabin(l,roverSpec,0);if(l)stern(l)})
 if(p<.9)return
 piece('screen',frame,screen,api.screens())
 if(l&&t.ready&&!t.fault&&t.v){
  api.lamp(1,.96,.89,.35)
  piece('lamps',frame,()=>{for(const s of both)for(const k of both)R([3.121,.949*s+k*.126,2.129],[3.125,.949*s+k*.126,2.129],.09,'f2f0e6',16)},api.lamps)
 }
}

// ---- six-legged carrier --------------------------------------------------
const hip=CARRIER.hip,{thigh,shank}=CARRIER
function carrier(api,w,t,p,pose){
 const {piece,l,metal,road,support}=api,m=CARRIER
 // It is built around its own deck, which stands on its legs. The six legs
 // lift both once their drives have power.
 const h=t.ready?t.height:deckSize.rest+(m.cruise-deckSize.rest)*clamp((p-.95)/.05)
 let frame=pose.frame
 const body=M().makeRotationZ(t.a||0).setPosition(t.x,t.y,pose.z)
 // Level body: only what the legs cannot take up leans the frame.
 const lean=t.leanNow||0
 if(lean)body.multiply(M().makeRotationAxis(V(-pose.dy,pose.dx,0).normalize(),-Math.atan(lean)))
 if(t.fallen)frame=toppled(body,t,Math.min(1.2,.5*MOON.g/6*(w.t-t.fallAt)**2),rimOf(m.axle,m.track))
 else frame=body
 const top=shift(frame,0,0,h)
 if(!t.ready){piece('deck',top,()=>legs.deckPlate(l));if(p<.95)piece('deckLegs',top,deckLegs(l))}
 if(p>=.15)for(const s of both){
  const half=s>0?top:top.clone().multiply(M().makeRotationZ(Math.PI))
  piece('upper',half,()=>legs.side(l,p>=.95),metal,2,p<.95?0:1)
 }
 if(p>=.95)piece('eyes',shift(top,m.cab[0],m.cab[1],m.cab[2]-8),()=>rig.head(l))
 const across=V(1,0,0).transformDirection(frame)
 for(const [i,f] of carrierFeet(t).entries()){
  if(p<.3+.08*i)continue
  const c=Math.cos(t.a||0),sn=Math.sin(t.a||0),X=t.x+c*f.u-sn*f.v,Y=t.y+sn*f.u+c*f.v
  const H=support(X,Y,road(X,Y))-(t.sink||0)+f.lift
  const hub=t.fallen?at(frame,f.u,f.v,m.D/2):V(X,Y,H+m.D/2)
  const wheelM=M().makeRotationZ(t.a||0).setPosition(hub).multiply(pitch(t.walking?0:t.wheelAngle||0)).multiply(roll(-f.s*Math.PI/2))
  tyre(api,m,wheelM)
  const ankle=hub.clone().add(V(0,-.53*f.s,0).transformDirection(frame).multiplyScalar(.53))
  const A=at(frame,f.x,hip*f.s,h-.79),reach=ankle.clone().sub(A),d=clamp(reach.length()/(thigh+shank),.13,1)*(thigh+shank)
  const dir=reach.normalize(),cos=clamp((thigh*thigh+d*d-shank*shank)/(2*thigh*d),-1,1)
  // The knee always folds outboard and up, away from the deck.
  const out=V(0,f.s,.35).transformDirection(frame),n=out.addScaledVector(dir,-out.dot(dir)).normalize()
  const K=A.clone().addScaledVector(dir,thigh*cos).addScaledVector(n,thigh*Math.sqrt(1-cos*cos))
  const shin=link(ankle,K,across),leg=link(K,A,across)
  piece('ankle',M().makeRotationZ((t.a||0)+(f.s<0?Math.PI:0)).setPosition(ankle),()=>legs.foot(l),metal,6)
  piece('shank',shin,()=>legs.shank(l),metal,6);piece('thigh',leg,()=>legs.thigh(l),metal,6)
  const pinAt=(P,name,r)=>piece(name,link(P,P.clone().add(V(0,0,1).transformDirection(frame)),across),()=>legs.barrel(r,l),metal,6)
  pinAt(ankle,'pinA',.24);pinAt(K,'pinK',.305)
  pinAt(A,'pinH',.351)
  if(p<.78)continue
  // A screw carries the hip moment. Knee and ankle turn on geared drives.
  const o=across.clone().multiplyScalar(-.348),a=at(top,f.x,1.34*f.s,-.84),b=A.clone().lerp(K,.59)
  const P=a.clone().add(o),Q=b.clone().add(o)
  piece('motor',link(P,Q,across),()=>rig.sleeve(l,1.9,1.15),metal,6)
  piece('screw',link(Q,P,across),()=>rig.plunger(l,1.86,1.15),metal,6)
  if(l){
   for(const [x,y] of [[a,P],[b,Q]])piece('lug',span(x,y),()=>C(0,0,.5,.075,1,rig.turned,l===2?14:8),metal,12)
   for(const [k,q,r] of [['K',K,.27],['A',ankle,.2]])
    piece('drive'+k,link(q,q.clone().add(V(0,0,1).transformDirection(frame)),across),()=>legs.gear(r,l),metal,6)
  }
 }
}

// ---- paver ---------------------------------------------------------------
function paver(api,w,t,p,pose){
 const {piece,l,metal}=api,m=PAVER,{frame,contacts}=pose
 running(api,m,contacts,frame)
 piece('chassis',frame,()=>p<.45?pave.chassis(l,p<.4):pave.body(l),metal,1,p<.4?0:p<.45?1:2)
 if(p<.6)return
 const out=t.lead?Math.hypot(t.lead.x-t.lead.via.x,t.lead.y-t.lead.via.y)+Math.hypot(t.x-t.lead.via.x,t.y-t.lead.via.y):0
 piece('reel',shift(frame,...pave.spool).multiply(pitch((t.lead?.back??out)/.9)),()=>pave.reel(l))
 if(p<.8)return
 const low=(t.blade??.4),fire=(t.shoe??.4)
 const B0=shift(frame,4.39,0,.16+low+.29),S0=shift(frame,-4.614,0,.06+fire+.32)
 piece('eyes',shift(frame,...m.cab),()=>rig.head(l))
 piece('blade',B0,()=>pave.blade(l))
 if(p>=.92)piece('shoe',S0,()=>pave.shoe(l))
 // Lift arms and their screws follow both tools.
 for(const s of both)for(const front of [true,false]){
  if(!front&&p<.92)continue
  const a=at(frame,(front?1:-1)*2.133,front?1.273*s:.933*s,1.693),b=front?at(B0,-.27,s*1.3,0):at(S0,.9,s*1.3,.42)
  piece('liftArm',span(a,b),()=>pave.liftArm(1,l),metal,4)
  const top=a.clone().add(V(0,0,.503)),end=a.clone().lerp(b,.754),across=V(0,1,0).transformDirection(frame)
  piece('motor',link(top,end,across),()=>rig.sleeve(l,1.3,.95),metal,4)
  piece('screw',link(end,top,across),()=>rig.plunger(l,1.24,.95),metal,4)
 }
 if(l&&p>=.92)piece('hose',M(),()=>{
  for(let k=-3;k<=3;k++)pave.guide(k,l,p=>at(S0,...p).toArray(),p=>at(frame,...p).toArray())
 },metal,1,[fire.toFixed(3),t.x.toFixed(2),t.y.toFixed(2),t.a.toFixed(3)].join())
 if(t.lead&&l){
  const {x,y,via}=t.lead,z=api.road,k=[t.id,x,y,via.x,via.y].join()
  api.wire('lead',V(x,y,z(x,y)+.03),V(via.x,via.y,z(via.x,via.y)+.03),k)
  const tail=at(frame,-2.55,1.66,2.5)
  api.wire('leadEnd',V(via.x,via.y,z(via.x,via.y)+.03),V(Math.round(2*tail.x)/2,Math.round(2*tail.y)/2,tail.z),k)
 }
}
export const giants={crane,carrier,paver,cruiser}

// ---- decks and nets ----------------------------------------------------
const deckLegs=l=>()=>{
 for(const x of both)for(const s of both){
  C(x*3.45,.86*s,-1.3,.12,1.3,white,l===2?20:l?10:6);C(x*3.45,.86*s,-2.05,.085,.75,rig.turned,l===2?18:l?10:6)
  C(x*3.45,.86*s,-2.45,.33,.06,rig.coal,l===2?24:l?12:8)
  if(l){R([x*3.45,.86*s,-1.75],[x*2.4,.86*s,-.62],.045,rig.amber,l===2?10:6);C(x*3.45,.86*s,-.74,.2,.12,rig.amber,l===2?20:8);C(x*3.45,.86*s,-1.93,.15,.1,rig.red,l===2?20:8);C(x*3.45,.86*s,-2.36,.16,.12,rig.coal,l===2?18:8)}
 }
}
const netting=(l,h)=>()=>{
 // Webbing straps around the stack, gathered at four lifting rings.
 for(const s of both){
  for(const v of [-.72,0,.72]){B(v,s*1.04,h/2,.07,.02,h,'8a8d86');B(s*1.04,v,h/2,.02,.07,h,'8a8d86')}
  for(const t of both)C(s*.95,t*.95,h+.03,.06,.05,steel,l?12:6)
 }
 for(const v of [-.72,0,.72]){B(v,0,h+.01,.07,2.1,.02,'8a8d86');B(0,v,h+.01,2.1,.07,.02,'8a8d86')}
 B(0,0,.03,2.14,2.14,.06,alloy)
}
// 0, 1, -1, 2, -2 ... keeps a part load over the middle of the deck.
const middle=i=>i%2?(i+1)/2:-i/2
export function casesOf(p){
 const left={...p.items},list=[]
 while(list.length<96){
  const {items,mass}=freightBatch(left,300)
  if(!mass)break
  for(const [k,n] of Object.entries(items))left[k]-=n
  list.push(mass)
 }
 return list.length
}
export function drawPallet(api,w,p){
 const {piece,l,metal}=api,z=api.road(p.x,p.y)+(p.on!=null?p.z-api.level(p.x,p.y):0)
 const f=M().makeRotationZ(p.a||0).setPosition(p.x,p.y,z),n=casesOf(p)
 if(p.kind==='deck'){
  const top=shift(f,0,0,deckSize.rest)
  piece('deck',top,()=>legs.deckPlate(l))
  const folded=p.on!=null&&w.heavy?.some(t=>t.id===p.on&&t.kind==='carrier')
  if(!folded)piece('deckLegs',top,deckLegs(l))
  for(let i=0;i<n;i++)piece('crate',shift(top,middle(i%13)*.63,(middle(Math.floor(i/13)%6)+.5)*.66,Math.floor(i/78)*1.01),()=>packageCase(l),metal,96)
 }else{
  const layers=Math.ceil(n/9)||1
  piece('net',f,netting(l,.06+1.01*layers),metal,1,layers)
  for(let i=0;i<n;i++)piece('crate',shift(f,(i%3-1)*.66,(Math.floor(i/3)%3-1)*.66,Math.floor(i/9)*1.01+.06),()=>packageCase(l),metal,96)
 }
}
