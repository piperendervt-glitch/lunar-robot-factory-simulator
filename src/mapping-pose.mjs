import {carPoses} from './worm.mjs'
import {WORM as W,MAP,TENDER,PILLAR} from './mapping-spec.mjs'
import {pillarRadius} from './pillar.mjs'
import {knownRocks} from './mapping-record.mjs'

const {sin,cos,atan,atan2,hypot,PI}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
const mix=(x,y,f)=>x+(y-x)*f
const turn=(a,b,f)=>a+atan2(sin(b-a),cos(b-a))*f
function ease(t){
 const u=clamp(t)
 return u*u*(3-2*u)
}
const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const move=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d,p[2]+v[2]*d]
export function local(q,x,y,z){
 const {p,X,Y,Z}=q
 return [p[0]+x*X[0]+y*Y[0]+z*Z[0],p[1]+x*X[1]+y*Y[1]+z*Z[1],p[2]+x*X[2]+y*Y[2]+z*Z[2]]
}

// The visible world can be between two committed simulation boundaries.
function active(w,t){
 const span=w.span,job=span?.mapping?.find(o=>o.id===t.id)
 return job?.leg?{...job.leg,seconds:job.leg.seconds-(span.at-span.start)/30}:
  t.leg&&t.elapsed?{...t.leg,seconds:t.leg.seconds-t.elapsed}:t.leg
}

// Centre each staircase on its own time slot. An anchored car then has
// zero ground speed and never lags or leads the continuous path by 75 mm.
export function gait(sec,i,n){
 const u=sec/49%1,h=u*n-i
 const up=ease(h/.12)*ease((1-h)/.12)
 return {step:.15*(ease((h-.21)/.58)-u+(i+.5)/n-.5),
  lift:ease((h-.09)/.12)*ease((.91-h)/.12),up}
}

// No wheel encoder is persisted. Carry the mean slip in the odometer
// and match the ends of a leg modulo the symmetry of the spokes.
function spin(t,leg,r){
 const ref=r===.13?.14:.104
 let a=(t.metres||0)/(1-ref)/r
 if(leg?.from){
  const d=dist(t,leg.from),length=dist(leg,leg.from)
  if(length>0){
   const slip=leg.walk?0:leg.slip??ref,arc=2*PI/(r===.13?12:2)
   const diff=(1/(1-slip)-1/(1-ref))/r
   a+=d*diff-(length*diff-Math.round(length*diff/arc)*arc)*ease(d/length)
  }
 }
 return a
}

// Predict the replacement trail without committing a survey, discarding
// batteries or touching the mission's list of obstacles.
function bypass(w,t,{k,n}){
 const poses=carPoses(t)
 const left=poses.slice(k,k+n),before=poses[k-1],after=poses[k+n]
 const obstacles=[...left,...knownRocks(w,left[0].x,left[0].y,3+n)]
 for(const q of w.mapping.worms)if(q.id!==t.id&&q.id!==t.help){
  for(const {x,y} of carPoses(q))obstacles.push({x,y,d:.66})
 }
 for(const q of w.mapping.pillars||[])obstacles.push({x:q.x,y:q.y,d:2*pillarRadius(q)})
 for(const q of w.mapping.tenders||[])obstacles.push({x:q.x,y:q.y,d:2*TENDER.half})
 for(const side of [1,-1]){
  const path=left.map(p=>({x:p.x-side*W.offset*sin(p.a),y:p.y+side*W.offset*cos(p.a)}))
  let a=before,clear=true
  for(const b of [...path,after]){
   const x=b.x-a.x,y=b.y-a.y
   for(const p of obstacles){
    const f=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y))
    if(hypot(a.x+x*f-p.x,a.y+y*f-p.y)<((p.d??MAP.diameter)+MAP.diameter)/2)clear=false
   }
   a=b
  }
  if(!clear)continue
  const points=[]
  let d=0
  for(let j=t.trail.length-1;j>=0;j--){
   const p=t.trail[j],q=t.trail[j+1]
   if(q)d+=hypot(p[0]-q[0],p[1]-q[1])
   if(d<before.s||d>after.s)points.push([d,p])
  }
  for(const p of [before,after])points.push([p.s,[p.x,p.y]])
  path.forEach(({x,y},i)=>points.push([(k+i)*W.gap,[x,y]]))
  const trail=points.sort((a,b)=>b[0]-a[0]).map(a=>a[1])
  return {side,end:carPoses({...t,trail})}
 }
}

function repair(w,t,poses,leg){
 const {k,n,last,seconds,lead}=leg,start=k+n
 const duration=W.bypass/(leg.walk?W.walk:W.speed)
 const time=(last?0:W.detach+duration)+W.detach-seconds
 const off=ease(time/W.detach),on=last?0:ease(1-seconds/W.detach)
 const arc=last?null:bypass(w,t,leg)
 if(!last&&!arc)return
 const u=ease((time-W.detach)/duration)
 const release=off*(1-on)
 poses[k-1].open=last?1-ease((off-.65)/.35):lead?off:1-.38*release
 // An axle exactly at the turn can take its new heading from either
 // adjoining segment. Match the heading selected by the final trail.
 if(arc)for(let i=0;i<k;i++){
  const p=poses[i],q=arc.end[i]
  p.x=mix(p.x,q.x,u)
  p.y=mix(p.y,q.y,u)
  p.a=turn(p.a,q.a,u)
 }
 for(let i=k;i<start;i++){
  const p=poses[i]
  p.open=i===poses.length-1?0:1-ease((off-.65)/.35)
  if(!p.head)p.free=off
 }
 if(last)return
 const tail=poses[start]
 tail.free=release
 tail.to=u===1?k-1:k+n-1
 const roll=poses[0].roll
 for(let i=start;i<poses.length;i++){
  const p=poses[i],q=arc.end[i-n],c=cos(p.a),s=sin(p.a)
  // Resolve the sidestep in the axle frame. Staging a world X motion
  // before world Y would drive straight through the wreck on a northbound leg.
  const v=-(q.x-p.x)*s+(q.y-p.y)*c
  const cross=arc.side*W.offset*ease(u/.36)/(1+Math.max(0,i-start-n+1)*.82)
  const side=mix(cross,v,ease((u-.5)/.5))-v*u
  const advance=dist(p,q)
  p.x=mix(p.x,q.x,u)-s*side
  p.y=mix(p.y,q.y,u)+c*side
  p.a=turn(p.a,q.a,u)
  // A transferred trailer ends on the other train's encoder phase.
  const tooth=PI/6
  p.roll+=u*(roll-p.roll+tooth*Math.round((advance/.13+p.roll-roll)/tooth))
 }
 return u
}

// Find the intersection along the guide, including the horizontal
// displacement of its tip on a bank. Height is measured vertically.
function shift(p,Z,h,d){
 let b=h(p[0],p[1])+d-p[2]
 if(Math.abs(b)<1e-6||Z[2]>.999999)return b
 let u=b*Z[2]
 for(let i=0;i<2;i++)u+=(h(p[0]+u*Z[0],p[1]+u*Z[1])+d-p[2]-u*Z[2])*Z[2]
 return u
}

function chassis(q,front,back,curve,h){
 const {x,y,a,head,lean,lift,up}=q,c=cos(a),s=sin(a)
 const sample=(u,v)=>h(x+c*u-s*v,y+s*u+c*v)
 const track=head?.25:.18
 let grade=head?(sample(.36,0)-sample(-.02,0))/.38:(sample(.125,0)-sample(-.125,0))/.25
 if(!head&&front&&!lean){
  const pitch=(front.z-(back||q).z)/((back?2:1)*W.gap)
  grade=mix(grade,pitch,.32)
 }
 const angle=atan(grade)+.053*lean
 const bank=atan((sample(0,track)-sample(0,-track))*cos(angle)/(2*track))
 const f=cos(angle),g=sin(angle),b=cos(bank),d=sin(bank)
 q.X=[c*f,s*f,g]
 q.Y=[-s*b-c*g*d,c*b-s*g*d,f*d]
 const Z=q.Z=[s*d-c*g*b,-c*d-s*g*b,f*b]
 const drop=.09*(1-lift)
 q.p=move([x,y,q.z],Z,-drop)
 q.tip=local(q,.125,0,.175)
 q.socket=local(q,-.185,0,.175)
 q.wheels=[]
 q.spikes=[]
 for(const side of [-1,1]){
  const v=side*(head?.11:.1)
  for(const u of [-.145,head?.455:.145]){
   const p=local(q,u,v,.03-drop)
   q.spikes.push(move(p,Z,shift(p,Z,h,mix(-.10,.03,up))))
  }
  for(const j of head?[-1,1]:[0]){
   const u=head?.17+j*.19:0
   const pin=local(q,head?u:-.053619,(head?.163:.13)*side,.175)
   let p=local(q,u,side*track,drop)
   let height=shift(p,Z,h,0),swing=0
   if(!head){
    for(let i=0;i<2;i++){
     swing=Math.asin(Math.max(-1,Math.min(1,(height-.045+drop)/.07)))
     p=local(q,.07*cos(swing)-.053619,side*track,drop)
     height=shift(p,Z,h,0)
    }
   }
   const steer=j*atan(.38*curve/(1-side*track*curve))
   q.wheels.push({p:move(p,Z,height+.13),pin,side,steer,swing})
  }
 }
 return q
}

// Cubic shoulders retain the end tangents even when a fold rides over a stone.
function hose(q,to,h){
 const free=q.free,a=q.tip,loose=clamp((free-.32)/.68)
 const nose=to?move(to.socket,to.X,-.02-.12*clamp(free/.32)):a
 const end=local(q,.53,-.086,.175)
 if(loose)end[2]=h(end[0],end[1])+.043
 const b=[],v=[]
 for(let j=0;j<3;j++){
  b[j]=mix(nose[j],end[j],loose)
  v[j]=mix((to||q).X[j],j===2?0:j?sin(q.a-.15):cos(q.a-.15),loose)
 }
 const len=hypot(...v)||1
 for(let j=0;j<3;j++)v[j]/=len
 const d=hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
 const path=[a],X=q.X
 for(let i=1;i<22;i++){
  const u=i/22,f=ease(u),r=u*(1-u),s=d*r*(1-u),t=-d*r*u
  const x=mix(a[0],b[0],f)+s*X[0]+t*v[0]
  const y=mix(a[1],b[1],f)+s*X[1]+t*v[1]
  const z=mix(a[2],b[2],f)+s*X[2]+t*v[2]-(.011+.076*loose)*16*r*r
  path.push([x,y,Math.max(z,h(x,y)+.039)])
 }
 path.push(b)
 q.hose=path
 q.cone=v
}

function line(t,leg,h){
 const poses=carPoses(t),roll=spin(t,leg,.13)
 const walk=leg?.walk&&leg.from
 const sec=walk?dist(t,leg.from)/W.walk:0
 const blend=walk?ease(Math.min(sec,leg.seconds)/1.2):0
 for(let i=0;i<poses.length;i++){
  const p=poses[i],car=t.cars[i]
  p.id=car.id
  p.number=i
  p.owner='worm:'+t.id
  p.head=i===0
  p.open=+(i<poses.length-1)
  p.lit=!car.fault&&t.kwh!==0
  p.lean=car.fault?1:0
  p.free=0
  p.lift=p.up=1
  p.roll=car.fault?0:roll
  if(blend&&!car.fault){
   // The trail is measured in plan. Reserve hose travel for the slope
   // before applying the visual advance of a lifted car.
   const dz=h(p.x+W.gap*cos(p.a),p.y+W.gap*sin(p.a))-h(p.x,p.y)
   const slack=clamp(1-(hypot(W.gap,dz)-W.gap)/.15)
   const g=gait(sec,i,poses.length),d=g.step*blend*slack
   p.x+=d*cos(p.a)
   p.y+=d*sin(p.a)
   p.lift=mix(1,g.lift,blend)
   p.up=mix(1,g.up,blend)
   p.roll+=d/.13
  }
 }
 return poses
}

function train(w,t,h,cars){
 let leg=active(w,t)
 const poses=line(t,leg,h)
 if(leg?.lead){
  const q=w.mapping.worms.find(p=>p.id===t.help)
  if(q?.cars[0]?.fault){
   leg={...leg,k:poses.length,n:1}
   poses.push(...line(q,active(w,q),h))
   t={...t,trail:[...q.trail,[t.x,t.y]],cars:t.cars.concat(q.cars)}
  }
 }
 const u=leg?.k>0?repair(w,t,poses,leg):0
 for(const p of poses)p.z=h(p.x,p.y)
 for(let i=0;i<poses.length;i++){
  const p=poses[i]
  let front=poses[i-1],back=poses[i+1]
  if(u&&i===leg.k+leg.n)front={z:mix(front.z,poses[leg.k-1].z,u)}
  if(u&&i===leg.k-1){
   const tail=poses[leg.k+leg.n]
   back={z:mix(back.z,tail.z,u),a:turn(back.a,tail.a,u)}
  }
  const curve=p.head&&back&&!p.lean?Math.max(-1/W.turn,Math.min(1/W.turn,turn(0,p.a-back.a,1)/W.gap)):0
  chassis(p,front,back,curve,h)
  if(!p.head)hose(p,poses[p.to??i-1],h)
  cars.push(p)
 }
}

function tower(w,t,h){
 const {x,y,a=0,mast=0,size=3,fault}=t,z=h(x,y)
 const spread=ease((mast-.04)/.29),extend=ease((mast-.5)*2)
 const radius=mix(.6,pillarRadius(t,1),spread)
 const steer=ease((mast-.33)/.17)
 const eye=mix(size===5?2.15:size===3?1.95:1.8,size,extend)
 // The stops retain overlap at full extension. Stage lengths are constant.
 const tubes=size===5?[[.13,.30,1.74],[.11,.34+1.45*extend,1.68],[.09,.37+2.85*extend,1.67]]:
  size===3?[[.12,.30,1.15],[.10,eye-1.63,1.52]]:[[.12,.30,1.39]]
 // The short tower has no telescoping section to carry the outer frame.
 // Slide the pair sideways, leaving the corners open for the braces.
 const panels=size===1.8?[[.20,-.145*spread,1.08,.12],[.229,.145*spread,1.08,.12]]:
  [[.136,0,1.02,tubes[0][0]],[.165,0,eye-.86,tubes.at(-1)[0]]]
 const wheels=[],roll=spin(t,active(w,t),.2)
 for(let i=0;i<3;i++){
  const theta=i*2*PI/3,c=cos(theta+a),s=sin(theta+a)
  const r=x+c*radius,v=y+s*radius
  const tilt=!i&&fault==='wheel'?PI/9:0
  const yaw=turn(a,a+theta+PI/2,steer)
  const p=[r,v,h(r,v)+.2*cos(tilt)+.06*sin(tilt)],pin=[x+c*.22,y+s*.22,z+.42]
  const end=[r+.27*sin(tilt)*sin(yaw),v-.27*sin(tilt)*cos(yaw),p[2]+.27*cos(tilt)]
  const root=[x+c*.16,y+s*.16,z+.75]
  const brace=pin.map((x,i)=>mix(x,end[i],.58))
  wheels.push({p,pin,end,root,brace,steer:yaw,tilt})
 }
 const asleep=t.sleep||t.kwh===0||fault==='eye'
 const look=t.next?t.next-PILLAR.period:0
 const scan=asleep||mast<1?0:clamp(((w.t||0)-look)/26)
 return {id:t.id,owner:'pillar:'+t.id,x,y,a,z,eye,wheels,roll,tubes,panels,
  scan:2*PI*scan,dip:asleep?.34:0,dark:fault==='eye',aerial:fault==='radio'?PI/2:0,
  flash:!fault&&!asleep&&mast>=1&&w.t%4<.15}
}

export function mappingPose(w,h){
 if(!w?.mapping)return
 const cars=[],pillars=[]
 for(const t of w.mapping.worms||[]){
  if(t.cars[0]?.fault&&w.mapping.worms.some(q=>q.help===t.id&&active(w,q)?.lead))continue
  train(w,t,h,cars)
 }
 for(const t of w.mapping.left||[]){
  const p=chassis({...t,owner:'left:'+t.id,z:h(t.x,t.y),head:!!t.lead,roll:0,
   up:1,lift:1,open:0,lean:1,free:1,lit:false},null,null,0,h)
  if(!p.head)hose(p,null,h)
  cars.push(p)
 }
 for(const t of w.mapping.pillars||[])pillars.push(tower(w,t,h))
 return {cars,pillars}
}
