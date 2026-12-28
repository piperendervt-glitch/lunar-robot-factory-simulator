// Moving parts of the crane, the leg carrier and the paver, and the decks,
// nets and fired strips they leave behind. Shapes come from the machines of
// the tour. Here every joint gets its own matrix, measured from the world.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,stock,tilt,loft} from './mesh.mjs'
import {both,beam,cable,wheel,screw,steel,rim,alloy,dark,seal,foil,safety,white,edge,tau,packageCase} from './heavy-geometry.mjs'
import * as tour from './future-machines.mjs'
import {CRANE,CARRIER,PAVER,CRUISER} from './heavy-spec.mjs'
import {roverSpec} from './future-machine-spec.mjs'
import {cabin,screen} from './future-rover.mjs'
import {HEAD,printing} from './shelter.mjs'
import {carrierFeet} from './heavy-seat.mjs'
import {jibTop,HOOK,BOX} from './crane-work.mjs'
import {deck as deckSize,palletSize} from './pallet-space.mjs'
import {freightBatch} from './supply.mjs'
import {SOIL,MOON,clamp} from './physics.mjs'

const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4(),up=V(0,0,1),one=V(1,1,1)
const shift=(m,...a)=>m.clone().multiply(M().makeTranslation(...a))
const yaw=a=>M().makeRotationZ(a),pitch=a=>M().makeRotationY(a),roll=a=>M().makeRotationX(a)
const paint=[white,'d4d6d6','e0dfdb']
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
const {arm:jib,pin}=CRANE,{mast,apex}=tour
function lattice(l){
 const n=l?14:6
 const p=(i,k)=>{
  const f=i/n,b=Math.min(1,i*.69,(n-i)*.69)
  return [f*jib,k===2?0:(1-k*2)*(.324+.268*b),k===2?1.06*b:0]
 }
 for(let j=0;j<=n;j++)for(let k=0;k<3;k++){
  const a=p(j,k),next=(k+1)%3
  if(j<n){
   R(a,p(j+1,k),l?.074:.138,j%7===0?safety:white,l===2?12:l?9:5)
   if(j%2)R(a,p(j+1,next),l?.046:.091,alloy,l===2?8:5)
   else R(p(j,next),p(j+1,k),l?.046:.091,alloy,l===2?8:5)
  }
  if(j&&j<n&&(l||j%2===0))R(a,p(j,next),.048,edge,6)
  if(l&&j%2===0)R(p(Math.max(0,j-.091),k),p(Math.min(n,j+.091),k),.095,j%4===0?edge:safety,8)
  // Bolted splice plates where two shipped sections meet.
  if(l===2&&j%4===0&&j&&j<n)for(let i=0;i<6;i++){
   const c=tau*i/6
   R([a[0]-.036,a[1]+.105*Math.cos(c),a[2]+.105*Math.sin(c)],[a[0]+.036,a[1]+.105*Math.cos(c),a[2]+.105*Math.sin(c)],.014,rim,6)
  }
 }
 if(l){
  // Loom to the hook camera and the two work lamps under the crown.
  cable(Array.from({length:n+1},(_,j)=>{const q=p(j,0);return [q[0],q[1]+.09,q[2]-.03]}),.024,foil)
  for(const s of both)R([jib-1.31,.31*s,-.12],[jib-1.31,.31*s,-.29],.1,dark,12)
 }
 for(const s of both){
  R([jib,.235*s,0],[jib,.503*s,0],.351,edge,l?24:8)
  R([jib,.28*s,0],[jib,.426*s,0],.362,dark,l?24:8)
  if(l){
   R([jib,.503*s,0],[jib,.553*s,0],.159,steel,12)
   beam([jib,.524*s,-.281],[jib,.524*s,.25],.079,.057,safety)
  }
 }
 R([jib,-.616,0],[jib,.616,0],.103,alloy,l?12:6)
}
const strand=(r,k=dark,n=6)=>()=>C(0,0,.5,r,1,k,n)
function backstays(l){
 for(const s of both)R([-1.44,.414*s,3.339],[apex,.418*s,mast+.284],l?.034:.059,dark,6)
}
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
function tyre({piece,l,metal,cam},m,hub){
 const far=l===2&&cam.distanceTo(V().setFromMatrixPosition(hub))>7.5
 if(far)piece('wheelFar',hub,()=>stock(m.D/2.2,m.b/.8,()=>wheel(1)),metal,m.n)
 else piece('wheel',hub,()=>stock(m.D/2.2,m.b/.8,()=>wheel(l,l===2)),metal,m.n)
}
function running(api,m,contacts,frame){
 const {t,p}=api
 const from=.2,step=.2/contacts.length
 for(const [i,{u,b}] of contacts.entries()){
  if(p<from+i*step)continue
  const hub=shift(frame,u,b*m.track,m.D/2).multiply(pitch(t.wheelAngle||0)).multiply(roll(-b*Math.PI/2))
  tyre(api,m,hub)
 }
}
function crane(api,w,t,p,pose){
 const {piece,l,metal,soil}=api,m=CRANE,{contacts}=pose
 let {frame}=pose
 if(t.fallen)frame=toppled(frame,t,craneFall(w,t),rimOf(m.axle,m.track))
 piece('chassis',frame,()=>tour.deck(m,l,p<.2?0:1,p>=.2))
 running(api,m,contacts,frame)
 if(p<.5)return
 const slew=t.slew||0,top=frame.clone().multiply(yaw(slew))
 piece('upper',top,()=>{tour.rigging(m,l);if(p>=.66)tour.support(l);if(p>=.8){tour.balance({...m,ballast:0},l);backstays(l)}},metal,1,p<.66?0:p<.8?1:2)
 if(p<.8)return
 if(t.ballast>0&&l){
  const h=2.71+t.ballast/(SOIL.rho*12.5)
  piece('ballast',shift(top,BOX.u,0,h),()=>api.grit(2.5,4.98),soil)
 }
 const reach=t.reach??m.minReach,q=Math.acos(clamp(reach/jib)),boom=shift(top,0,0,pin).multiply(pitch(-q))
 piece('eyes',shift(frame,...m.cab),()=>eyes(l))
 if(p>=.9)piece('jib',boom,()=>lattice(l))
 if(!t.ready)return
 const tip=at(boom,jib,0,0),thick=l?1:1.9
 for(const s of both){
  piece('pendant',span(at(top,apex,.418*s,mast+.284),at(boom,jib,.386*s,.191),thick),strand(.034,steel),metal,2)
 }
 piece('hoistRope',span(at(top,.795,0,3.426),at(boom,jib,0,.17),thick),strand(.026,edge),metal)
 // The two falls, the block, and the load in line with the swinging rope.
 const ground=api.road(t.x,t.y),c=Math.cos(t.a+slew),s=Math.sin(t.a+slew),[su=0,sv=0]=t.swing||[]
 const drop=t.fallen?Math.max(0,tip.z-1.2-ground):null
 const hook=t.fallen?V(tip.x,tip.y,tip.z-Math.min(drop,1.5)):V(tip.x+c*su-s*sv,tip.y+s*su+c*sv,ground+(t.hook??12))
 const line=tip.clone().sub(hook).normalize(),side=V(-s,c,0)
 const block=M().makeBasis(side.clone().cross(line).normalize(),side,line).setPosition(hook)
 for(const k of both)piece('fall',span(at(block,0,.17*k,.12),tip.clone().addScaledVector(side,.353*k),thick),strand(.022,dark),metal,2)
 piece('block',block,()=>tour.block(l))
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
 running(api,m,contacts,frame)
 if(p<.45){piece('chassis',frame,()=>tour.deck({...m,length:6,width:2.7},l,p<.2?0:1,p>=.2));return}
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
function bone(L,l,shin){
 return ()=>{
  B(0,0,L/2,.33,.31,L,white,l?.03:0)
  if(!l)return
  for(const t of both)B(t*.176,0,L/2,.042,.36,L-.05,edge)
  for(let j=1;j<6;j++)B(0,0,L*j/6,.398,.377,.06,j===1?safety:steel)
  if(l===2)for(let j=1;j<6;j++)for(const t of both)for(const k of both)
   R([t*.206,k*.11,L*j/6],[t*.225,k*.11,L*j/6],.017,rim,6)
  if(shin)B(0,0,.02,.21,.24,.3,steel)
  // Motor leads and a data line, clipped to the outer face.
  for(const y of [-.07,.02])cable([[.06+y,.19,.35],[.05+y,.215,L*.35],[.08+y,.215,L*.66],[.05+y,.19,L-.35]],.021,y<0?seal:foil)
  if(l===2)for(let j=1;j<9;j++)B(.04,.2,.35+(L-.7)*j/9,.19,.035,.03,rim)
  // Service plate at mid length, with its fasteners.
  B(-.02,-.165,L*.42,.23,.03,.62,white,.02)
  B(-.02,-.183,L*.42+.17,.13,.01,.1,edge)
 }
}
function joint(r,l){
 return ()=>tour.pin(0,0,0,r,l)
}
function sideFrame(l,p){
 // One half: the hip beam, three forks that reach under the deck, the
 // clamps, the lamps and the looms. +v is outboard.
 B(0,hip,-.569,8.71,.398,.784,alloy,l?.044:0)
 for(const x of CARRIER.axles){
  B(x,1.824,-.65,.53,1.455,.61,dark)
  if(!l)continue
  for(const t of both)beam([x+.85*t,2.46,-.31],[x,1.319,-.728],.133,.147,alloy)
  B(x,1.938,-.223,.719,1.228,.105,paint[Math.round(Math.abs(x))%3],.03)
 }
 B(0,2.516,-.069,8.783,.312,.138,safety)
 if(p<.95)return
 for(const t of both){
  B(4.36*t,2.46,-.505,.311,.59,.605,alloy,.05)
  R([4.47*t,2.464,-.466],[4.594*t,2.464,-.466],.111,'112333',l?14:6)
 }
 // Battery and drive cabinets hang from the beam of each half.
 for(const t of both){
  B(t*1.83,hip+.29,-.62,1.46,.2,.56,white,l?.05:0)
  if(l)for(let j=0;j<5;j++)B(t*1.83,hip+.4,-.83+.1*j,1.24,.03,.05,edge)
 }
 if(l===2)for(let j=0;j<18;j++)R([(j-8.5)*.48,hip+.2,-.27],[(j-8.5)*.48,hip+.226,-.27],.026,rim,6)
}
// Motor, reduction and brake of a turning joint, outside the pin.
function gearDrive(r,l){
 const x=1.5*r
 R([-x-.36,0,0],[-x,0,0],.72*r,alloy,l===2?20:12)
 R([-x-.41,0,0],[-x-.33,0,0],.8*r,edge,l===2?20:12)
 if(l===2)for(let i=0;i<9;i++){const a=tau*i/9;B(-x-.17,.73*r*Math.cos(a),.73*r*Math.sin(a),.29,.022,.022,steel)}
 R([-x-.45,0,0],[-x-.4,0,0],.3*r,rim,10)
}
// Two cameras and a lamp beside each. The lens faces +x from the origin.
function eyes(l){
 B(-.27,0,0,.4,.62,.24,white,l?.04:0)
 B(-.24,0,.135,.5,.7,.03,foil,l?.01:0)
 B(-.27,0,-.22,.13,.13,.24,steel)
 for(const s of both){
  R([-.09,.17*s,0],[-.02,.17*s,0],.098,edge,l?18:8)
  R([-.025,.17*s,0],[-.012,.17*s,0],.066,'112333',l?18:8)
  R([-.35,.42*s,-.02],[-.09,.42*s,-.02],.09,edge,l?16:8)
  R([-.1,.42*s,-.02],[-.075,.42*s,-.02],.072,'f2f0e6',l?16:8)
  B(-.24,.34*s,-.02,.07,.1,.06,steel)
 }
 if(l===2)cable([[-.47,.1,-.02],[-.6,.14,-.1],[-.55,.1,-.32]],.02)
}
const foot=(x,l)=>()=>{
 // Fork between the ankle pin and the hub, with the steering motor.
 R([0,0,0],[0,.53,0],.185,steel,l?14:6)
 if(l){B(0,.05,.3,.42,.31,.34,edge,.05);C(0,.05,.56,.13,.2,dark,14)}
}
function carrier(api,w,t,p,pose){
 const {piece,l,metal,road,support}=api,m=CARRIER
 const h=t.ready?t.height:m.cruise
 let frame=pose.frame
 const body=M().makeRotationZ(t.a||0).setPosition(t.x,t.y,pose.z)
 // Level body: only what the legs cannot take up leans the frame.
 const lean=t.leanNow||0
 if(lean)body.multiply(M().makeRotationAxis(V(-pose.dy,pose.dx,0).normalize(),-Math.atan(lean)))
 if(t.fallen)frame=toppled(body,t,Math.min(1.2,.5*MOON.g/6*(w.t-t.fallAt)**2),rimOf(m.axle,m.track))
 else frame=body
 const top=shift(frame,0,0,h)
 if(p>=.32)for(const s of both){
  const half=s>0?top:top.clone().multiply(M().makeRotationZ(Math.PI))
  piece('upper',half,()=>sideFrame(l,p),metal,2,p<.95?0:1)
 }
 if(p>=.95)piece('eyes',shift(top,m.cab[0],m.cab[1],m.cab[2]-8),()=>eyes(l))
 const across=V(1,0,0).transformDirection(frame)
 for(const f of carrierFeet(t)){
  const c=Math.cos(t.a||0),sn=Math.sin(t.a||0),X=t.x+c*f.u-sn*f.v,Y=t.y+sn*f.u+c*f.v
  const H=support(X,Y,road(X,Y))-(t.sink||0)+f.lift
  const hub=t.fallen?at(frame,f.u,f.v,m.D/2):V(X,Y,H+m.D/2)
  const wheelM=M().makeRotationZ(t.a||0).setPosition(hub).multiply(pitch(t.walking?0:t.wheelAngle||0)).multiply(roll(-f.s*Math.PI/2))
  tyre(api,m,wheelM)
  if(p<.2)continue
  const ankle=hub.clone().add(V(0,-.53*f.s,0).transformDirection(frame).multiplyScalar(.53))
  const A=at(frame,f.x,hip*f.s,h-.79),reach=ankle.clone().sub(A),d=clamp(reach.length()/(thigh+shank),.13,1)*(thigh+shank)
  const dir=reach.normalize(),cos=clamp((thigh*thigh+d*d-shank*shank)/(2*thigh*d),-1,1)
  // The knee always folds outboard and up, away from the deck.
  const out=V(0,f.s,.35).transformDirection(frame),n=out.addScaledVector(dir,-out.dot(dir)).normalize()
  const K=A.clone().addScaledVector(dir,thigh*cos).addScaledVector(n,thigh*Math.sqrt(1-cos*cos))
  const shin=link(ankle,K,across),leg=link(K,A,across)
  piece('ankle',M().makeRotationZ((t.a||0)+(f.s<0?Math.PI:0)).setPosition(ankle),foot(f.x,l),metal,6)
  piece('shank',shin,bone(shank,l,true),metal,6);piece('thigh',leg,bone(thigh,l),metal,6)
  const pinAt=(P,name,r)=>piece(name,link(P,P.clone().add(V(0,0,1).transformDirection(frame)),across),joint(r,l),metal,6)
  pinAt(ankle,'pinA',.24);pinAt(K,'pinK',.305)
  if(p<.38)continue
  pinAt(A,'pinH',.351)
  // A screw carries the hip moment. Knee and ankle turn on geared drives.
  const o=across.clone().multiplyScalar(-.348),a=at(top,f.x,1.34*f.s,-.84),b=A.clone().lerp(K,.59)
  const P=a.clone().add(o),Q=b.clone().add(o)
  piece('motor',link(P,Q,across),()=>l?stock(1,1.65,()=>screw(l,false)):C(0,0,.94,.105,1.88,alloy,6),metal,6)
  piece('screw',link(Q,P,across),()=>l?stock(1,1.65,()=>screw(l,true)):C(0,0,.94,.07,1.88,steel,5),metal,6)
  if(l){
   for(const [x,y] of [[a,P],[b,Q]])piece('lug',span(x,y),()=>C(0,0,.5,.087,1,dark,8),metal,12)
   for(const [k,q,r] of [['K',K,.27],['A',ankle,.2]])
    piece('drive'+k,link(q,q.clone().add(V(0,0,1).transformDirection(frame)),across),()=>gearDrive(r,l),metal,6)
  }
 }
}

// ---- paver ---------------------------------------------------------------
function paverBody(l){
 const m=PAVER,W=m.swath
 tour.deck(m,l,1,true)
 B(0,0,2.202,4.776,3.169,.914,edge,l?.096:0)
 for(const s of both){
  B(0,1.692*s,2.193,4.631,.244,.988,white,.051)
  if(l)for(let i=0;i<8;i++){
   const x=(i-3.5)*.571
   B(x,1.827*s,2.198,.536,.079,.934,paint[i%3],.042)
   for(let j=0;j<4;j++)B(x,1.87*s,2.109+.128*j,.422,.047,.068,edge)
   if(l===2)for(const t of both)R([x+t*.18,1.858*s,1.863],[x+t*.18,1.917*s,1.863],.019,steel,6)
  }
  for(const x of [-1.179,1.179])for(const t of both)beam([x+.548*t,1.581*s,2.649],[x,1.581*s,3.628],.142,.146,edge)
 }
 if(l){
  // Cooling fins and the bus bars of the seven sources, front face.
  for(let j=-6;j<=6;j++)B(2.42,j*.155,2.25,.07,.03,.62,j%2?steel:alloy)
  B(2.05,0,2.68,.55,1.9,.06,white,.02)
  for(const s of both){
   // Steps and a grab rail up to the reel for the service crew.
   for(const z of [1.05,1.42,1.79])R([2.72,1.42*s-.2,z],[2.72,1.42*s+.2,z],.022,safety,8)
   for(const t of both)R([2.72,1.42*s+.2*t,.95],[2.72,1.42*s+.2*t,2.55],.024,edge,8)
   for(const t of both)R([2.38,1.42*s+.2*t,2.5],[2.72,1.42*s+.2*t,2.55],.022,edge,8)
   cable([[.4,1.62*s,2.68],[.1,1.74*s,2.78],[-.3,1.74*s,2.74],[-.62,1.6*s,2.68]],.035,foil)
  }
 }
 if(l)for(const s of both)for(const t of both){
  R([t*2.42,1.32*s,2.35],[t*2.5,1.32*s,2.35],.123,rim,16)
  R([t*2.48,1.32*s,2.35],[t*2.51,1.32*s,2.35],.101,'e4e4db',16)
 }
}
const reel=l=>()=>{
 // Local axis is y. Layers of the 250 m lead between two spoked rims.
 R([0,-1.414,0],[0,1.414,0],.716,seal,l?28:12)
 if(l)for(let j=-9;j<=9;j++)R([0,j*.126-.037,0],[0,j*.126+.037,0],.731,'454e56',l===2?26:14)
 for(const s of both){
  R([0,1.26*s,0],[0,1.415*s,0],.893,alloy,l?28:12)
  R([0,1.413*s,0],[0,1.835*s,0],.221,dark,l?16:6)
  if(l)for(let j=0;j<8;j++){const a=tau*j/8;beam([0,1.439*s,0],[.832*Math.cos(a),1.439*s,.832*Math.sin(a)],.061,.045,edge)}
 }
}
const blade=l=>()=>{
 // Rolled mouldboard on six ribs, with a bolted cutting edge that wears.
 const W=PAVER.swath,n=l?7:3
 for(const s of both)R([-.27,s*1.3-.191,-.012],[-.27,s*1.3+.191,-.012],.15,steel,12)
 const arc=k=>{const q=-.78+1.45*k/n;return [.62-.66*Math.cos(q),.02+.66*Math.sin(q)]}
 for(let k=0;k<n;k++){
  const [a,b]=arc(k),[c,d]=arc(k+1)
  B((a+c)/2,0,(b+d)/2,.055+Math.abs(c-a),W,Math.abs(d-b)+.012,steel)
 }
 B(.13,0,-.44,.05,W,.13,rim)
 R([-.02,-W/2,.42],[-.02,W/2,.42],.05,edge,l?12:6)
 B(-.06,0,-.02,.1,W-.1,.17,edge)
 for(const s of both)B(.1,s*(W/2+.015),-.03,.36,.03,.92,white)
 if(l)for(let j=-3;j<=3;j++){
  B(-.08,j*.62,-.03,.14,.06,.8,alloy)
  if(l===2)for(const t of both)R([.15,j*.62+t*.15,-.42],[.17,j*.62+t*.15,-.42],.026,dark,6)
 }
 R([-.522,-W/2,-.135],[-.522,W/2,-.135],.329,alloy,l?28:8)
 if(l)for(const s of both)beam([-.522,s*(W/2+.04),-.135],[-.05,s*(W/2+.04),.02],.12,.07,edge)
}
const shoe=l=>()=>{
 const W=PAVER.swath
 R([.842,-W/2,.078],[.842,W/2,.078],.418,steel,l?28:8)
 B(0,0,0,1.013,W,.617,dark,l?.058:0)
 B(0,0,.326,.947,W-.035,.154,alloy)
 for(const s of both)B(.42,s*1.3,.42,1.2,.2,.18,steel)
 if(l)for(let j=-3;j<=3;j++){
  const y=j*W/7
  B(-.019,y,.037,.995,.526,.507,paint[(j+4)%3],.026)
  B(-.517,y,.057,.053,.478,.293,edge)
  B(-.019,y,.563,.763,.489,.34,white,.033)
  if(l===2)for(let i=0;i<5;i++)B(-.019,y,.75,.6-.05*i,.36,.03,edge)
 }
}
function paver(api,w,t,p,pose){
 const {piece,l,metal}=api,m=PAVER,{frame,contacts}=pose
 running(api,m,contacts,frame)
 piece('chassis',frame,()=>p<.45?tour.deck(m,l,p<.2?0:1,p>=.2):paverBody(l),metal,1,p<.2?0:p<.45?1:2)
 if(p<.6)return
 const out=t.lead?Math.hypot(t.lead.x-t.lead.via.x,t.lead.y-t.lead.via.y)+Math.hypot(t.x-t.lead.via.x,t.y-t.lead.via.y):0
 for(const x of [-1.179,1.179])piece('reel',shift(frame,x,0,3.628).multiply(pitch((x<0?1:-1)*(t.lead?.back??out)/.72)),reel(l),metal,2)
 if(p<.8)return
 const low=(t.blade??.4),fire=(t.shoe??.4)
 const B0=shift(frame,4.39,0,.16+low+.29),S0=shift(frame,-4.614,0,.06+fire+.32)
 piece('eyes',shift(frame,...m.cab),()=>eyes(l))
 piece('blade',B0,blade(l))
 if(p>=.92)piece('shoe',S0,shoe(l))
 // Lift arms and their screws follow both tools.
 for(const s of both)for(const front of [true,false]){
  if(!front&&p<.92)continue
  const a=at(frame,(front?1:-1)*2.133,front?1.273*s:.933*s,1.693),b=front?at(B0,-.27,s*1.3,0):at(S0,.9,s*1.3,.42)
  piece('liftArm',span(a,b),()=>B(0,0,.5,.253,.184,1,white),metal,4)
  const top=a.clone().add(V(0,0,.503)),end=a.clone().lerp(b,.754),across=V(0,1,0).transformDirection(frame)
  piece('motor',link(top,end,across),()=>stock(1,1.2,()=>screw(l,false)),metal,4)
  piece('screw',link(end,top,across),()=>stock(1,1.2,()=>screw(l,true)),metal,4)
 }
 if(l&&p>=.92)for(let j=-3;j<=3;j++){
  const y=j*4/7
  piece('hose',M(),()=>{
   for(let k=-3;k<=3;k++){
    const q=k*4/7
    const pts=[[-.03,q,.72],[.235,q,.914]].map(a=>at(S0,...a).toArray()),far=[[-3.619,q*.743,1.75],[-2.276,q*.73,1.95]].map(a=>at(frame,...a).toArray())
    cable([...pts,...far],.052,k%2?seal:foil)
   }
  },metal,1,[fire.toFixed(3),t.x.toFixed(2),t.y.toFixed(2),t.a.toFixed(3)].join())
  break
 }
 if(t.lead&&l){
  const {x,y,via}=t.lead,z=api.road,k=[t.id,x,y,via.x,via.y].join()
  api.wire('lead',V(x,y,z(x,y)+.03),V(via.x,via.y,z(via.x,via.y)+.03),k)
  const tail=at(frame,-2.2,1.7,2.6)
  api.wire('leadEnd',V(via.x,via.y,z(via.x,via.y)+.03),V(Math.round(2*tail.x)/2,Math.round(2*tail.y)/2,tail.z),k)
 }
}
export const giants={crane,carrier,paver,cruiser}

// ---- decks and nets ----------------------------------------------------
function deckPlate(l){
 // Top of the plates is the local origin.
 for(let j=-4;j<=4;j++)B(.991*j,0,-.432,.158,4.6,.375,steel)
 for(const s of both)B(0,.86*s,-.47,8.5,.2,.44,alloy)
 B(0,0,-.238,8.62,4.6,.131,dark)
 if(l)for(let j=-5;j<=5;j++){
  const x=j*.768
  B(x,0,-.132,.754,4.55,.114,paint[(j+6)%3],.026)
  for(const s of both){
   B(x,s*2.036,-.05,.427,.246,.096,edge,.013)
   if(l===2)for(const u of both)C(x+u*.165,s*2.036,-.012,.032,.024,rim,6)
  }
 }
 for(const s of both)B(0,2.29*s,-.12,8.62,.08,.2,safety)
}
const deckLegs=l=>()=>{
 for(const x of both)for(const s of both){
  B(x*3.45,.86*s,-1.5,.2,.2,1.7,white,l?.02:0)
  B(x*3.45,.86*s,-2.43,.62,.5,.1,steel)
  if(l){beam([x*3.45,.86*s,-1.8],[x*2.4,.86*s,-.6],.08,.08,edge);B(x*3.45,.86*s,-.72,.3,.3,.12,safety)}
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
  piece('deck',top,()=>deckPlate(l))
  const folded=p.on!=null&&w.heavy?.some(t=>t.id===p.on&&t.kind==='carrier')
  if(!folded)piece('deckLegs',top,deckLegs(l))
  for(let i=0;i<n;i++)piece('crate',shift(top,middle(i%13)*.63,(middle(Math.floor(i/13)%6)+.5)*.66,Math.floor(i/78)*1.01),()=>packageCase(l),metal,96)
 }else{
  const layers=Math.ceil(n/9)||1
  piece('net',f,netting(l,.06+1.01*layers),metal,1,layers)
  for(let i=0;i<n;i++)piece('crate',shift(f,(i%3-1)*.66,(Math.floor(i/3)%3-1)*.66,Math.floor(i/9)*1.01+.06),()=>packageCase(l),metal,96)
 }
}
