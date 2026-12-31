// Survey coordinates in metres. Flights of steps, their contact points
// and the work roster are functions of the excursion clock alone.
import * as T from 'three'
import {clamp,MOON} from './physics.mjs'
import {futureGround,cleared} from './future-plan.mjs'
import {trailStones} from './stones.mjs'
import {suitFit} from './suit-model.mjs'
import {footpathAt,pathLength,pathMark,pathService} from './future-footpath.mjs'
import {spotter} from './future-spotters.mjs'

const {PI,sin,cos,sqrt,atan,atan2,abs,min,max,floor,round}=Math
const {ankleHeight:h,hipHalf,hipHeight,hipY,thighLength:A,shinLength:B}=suitFit
const sides=[-1,1],rad=PI/180,track=.37,gap=2.10,cruise=.795
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
const mix=(a,b,f)=>a+(b-a)*f
const X=new T.Vector3(1,0,0)
const sinking=.001 // nominal tread intrusion into the raked 5 mm layer
// Effective pivots on the 4 mm rear rocker and the rounded toe.
const stance=.605,heel=-.088,toe=.175
export const casePeriod=2*PI*sqrt(.254/MOON.g)

// A boot is measured at the axle. Rotate about the same point on the
// ground even as the sole rocks, including the crossfall of this print.
export function rockFoot(print,angle,pivot){
 const {x,y,z,yaw,grade,bank}=print
 const flat=new T.Quaternion().setFromEuler(new T.Euler(grade,bank,yaw-PI/2,'ZXY'))
 const q=flat.clone().multiply(new T.Quaternion().setFromAxisAngle(X,angle))
 const a=new T.Vector3(0,-pivot,h).applyQuaternion(q)
 const contact=new T.Vector3(0,pivot,0).applyQuaternion(flat)
 a.add(contact)
 return {x:x+a.x,y:y+a.y,z:z+a.z,q,pivot,angle,ground:z+sinking,
  level:-sinking,swing:0,print}
}

// Select the flatter of three nearby positions when a chip or a hollow
// lies on the direct line. The route is on screened ground, so the
// alternatives need stay within the 20 mm tolerance on stance width.
const chips=new Map()
function stones(i,j){
 const key=i*8192+j
 if(!chips.has(key))chips.set(key,trailStones(i,j).filter(p=>p.d>=.045&&!cleared(p.x,p.y,false,p)))
 return chips.get(key)
}
function footing(p,s,index,seed,walking){
 const t=index+seed,yaw=p.yaw+(walking?4*sin(2.37*t):0)*rad
 const c=cos(yaw),d=sin(yaw),a=cos(p.yaw),b=sin(p.yaw)
 const lateral=track/2+.009*sin(1.78*t)*walking
 let best,loss=Infinity
 for(const width of walking?[lateral,.175,.195]:[track/2]){
  const x=p.x+hipY*a+s*width*b,y=p.y+hipY*b-s*width*a
  const ground=(u,v)=>futureGround(x+c*u+d*v,y+d*u-c*v)
  const z=ground(0,0),front=ground(.18,0),rear=ground(-.09,0)
  let score=abs(front+2*rear-3*z)+.1*abs(width-lateral)
  if(walking)for(let i=floor(x-.25);i<=x+.25;i++)for(let j=floor(y-.25);j<=y+.25;j++)
   for(const chip of stones(i,j)){
    const u=chip.x-x,v=chip.y-y
    const r=((u*c+v*d-.052)/(.15+chip.d/2))**2+((u*d-v*c)/(.08+chip.d/2))**2
    score+=max(0,1-r)*chip.d
   }
  if(score>=loss)continue
  const grade=atan((front-rear)/.27),bank=atan((ground(0,-.08)-ground(0,.08))/.16*cos(grade))
  let pad=z
  if(score>.0004){
   // A rigid shoe bridges a depression, bearing on its high edges.
   for(const u of [-.085,.055,.175])for(const v of [-.069,.069])
    pad=max(pad,ground(u,v)-u*Math.tan(grade)+v*Math.tan(bank)/cos(grade))
  }
  best={x,y,z:pad-sinking,yaw,grade,bank,s,index,width,
   up:(11.5+1.75*sin(1.23*t))*rad,off:-(12.8+1.25*sin(2.19*t))*rad}
  loss=score
  if(score<.0004)break
 }
 return best
}

// Each number labels a mid-stance, preceded by heel strike and followed
// by toe-off. Extend the table by one print for the two level starts.
// Normalise both sums to the same destination and rendezvous time.
function schedule(from,to,side,seed,facing,turn=0){
 const distance=abs(to-from),dir=Math.sign(to-from)
 const n=turn?8:round(distance/(side<0?.583:.618))+2
 const length=turn?6.8:distance/cruise+1.11
 const points=[{s:0,t:0}]
 for(let i=1;i<=n;i++){
  const j=i+seed,prev=points.at(-1),edge=min(i,n+1-i)
  const shorten=edge===1?.33:edge===2?.72:edge===3?.94:1
  const dt=.019*sin(1.47*j)+.012*sin(.83*j)
  const ds=.71*dt+.004*sin(2.43*j)
  points.push({s:prev.s+shorten*(1+ds),t:prev.t+1+dt})
 }
 const total=points.at(-1),scale=distance/total.s,period=length/total.t
 const at=(s,u)=>{
  const p=footpathAt(s)
  p.metres=s
  p.yaw+=facing+turn*smooth(u)
  if(to===pathLength-headway&&!turn)p.yaw-=PI/6*smooth((u*n-n+4)/4)
  return p
 }
 for(const [i,p] of points.entries()){
  const f=i/n
  // A gradual change of separation over tens of metres, vanishing
  // before the partners take their own places at a service point.
  const space=.144*sin(.113*p.s*scale)*sin(PI*f)**2
  p.s=from+side*gap/2+dir*p.s*scale+side*space
  p.t*=period
  p.pose=at(p.s,f)
 }
 const support=i=>i%2?-side:side
 const prints=[]
 for(let i=-1;i<=n+1;i++){
  const j=clamp(i,0,n)
  prints[i+1]=footing(points[j].pose,support(i),i,seed,i>0&&i<n&&!turn)
  // Take small shuffling steps when facing the next work station.
  if(turn||j<=1||j>=n-1)prints[i+1].off*=.35
 }
 for(let i=0;i<=n;i++){
  const a=points[max(0,i-1)],b=points[min(n,i+1)]
  points[i].v=i&&i<n?(b.s-a.s)/(b.t-a.t):0
 }
 function sample(time){
  let i=clamp(floor(time/period),0,n-1)
  while(i>0&&time<points[i].t)i--
  while(i<n-1&&time>points[i+1].t)i++
  const a=points[i],b=points[i+1],dt=b.t-a.t
  const u=(time-a.t)/dt,f=clamp(u),phase=i+u
  const dv=(b.s-a.s)/dt
  const l=3*dv-2*a.v-b.v,r=a.v+b.v-2*dv
  const s=a.s+dt*f*(a.v+f*(l+f*r))
  const p=at(s,phase/n)
  p.z=futureGround(p.x,p.y)
  p.speed=u>1?0:abs(a.v+f*(2*l+3*r*f))
  p.phase=phase
  p.load=smooth((phase+.5)/1.8)*smooth((n+.5-phase)/1.8)
  p.ready=smooth((phase+1.65)/1.25)*smooth((n+1.65-phase)/1.25)
  p.place=to===pathLength-headway&&!turn?smooth((phase-n+5)/3)*smooth((n-phase)/1.4):0
  p.turning=!!turn
  p.slope=dir&&(futureGround(p.x+.55*cos(p.yaw),p.y+.55*sin(p.yaw))-
   futureGround(p.x-.55*cos(p.yaw),p.y-.55*sin(p.yaw)))/1.1
  p.feet=sides.map(s=>{
   // Relative phase is zero over the supporting boot, one over its
   // airborne partner. Once past a boundary keep both soles at rest.
   const j=clamp(round(phase),0,n),k=support(j)===s?j:j+(phase>j?1:-1)
   const print=prints[k+1],age=phase-k
   if(abs(age)<=stance||phase<=stance-1||phase>=n+1-stance){
    const up=k>0&&k<=n?print.up*clamp((-age-.35)/(stance-.35))**2:0
    const off=k>=0&&k<n?print.off*clamp((age-.37)/(stance-.37))**2:0
    return rockFoot(print,up+off,up?heel:off?toe:0)
   }
   const left=k-(age<0?2:0),start=prints[left+1],end=prints[left+3]
   const span=2-2*stance,t=(phase-left-stance)/span,q=smooth(t)
   const a=rockFoot(start,left<0?0:start.off,toe),b=rockFoot(end,left+2>n?0:end.up,heel)
   // Match the axle velocity on both sides of each contact. The
   // derivative of a rotation about the local X axis is X cross r.
   const da=2*a.angle*span/(stance-.37),db=-2*b.angle*span/(stance-.35)
   const va=new T.Vector3(0,-h,-toe).applyQuaternion(a.q).multiplyScalar(da)
   const vb=new T.Vector3(0,-h,-heel).applyQuaternion(b.q).multiplyScalar(db)
   const u=t*(1-t)**2,v=-t*t*(1-t),arch=(4*t*(1-t))**2
   const x=mix(a.x,b.x,q)+u*va.x+v*vb.x,y=mix(a.y,b.y,q)+u*va.y+v*vb.y
   const ground=futureGround(x,y)
   const apex=p.z+.166+.002*sin(seed+left)
   const top=.5*(a.z+b.z)+.125*(va.z-vb.z)
   const z=mix(a.z,b.z,q)+u*va.z+v*vb.z+(apex-top)*arch
   const roll=u*da+v*db,angle=mix(a.angle,b.angle,q)+roll
   const rotation=a.q.slerp(b.q,q).multiply(new T.Quaternion().setFromAxisAngle(X,roll))
   let level=Infinity
   for(const v of [-.092,.119,.192]){
    const bottom=new T.Vector3(0,v,-h+(v>.18?.006:v<0?.002:0)).applyQuaternion(rotation)
    level=min(level,z+bottom.z-futureGround(x+bottom.x,y+bottom.y))
   }
   // Leave room for the outer edge of the sole as it crosses a rut.
   // Fade the margin to zero at both ends, preserving rolling contact.
   const lift=max(0,.006-level)*smooth(arch/.14)
   return {x,y,z:z+lift,q:rotation,angle,ground,level:level+lift,swing:arch}
  })
  return p
 }
 // Uniform cubic B-spline in world height. Position, velocity and
 // acceleration are continuous across heel strikes and terrain cells.
 // Fit once at 24 control points per step. Each segment's vertical
 // acceleration interpolates the adjacent second differences.
 const dt=period/24,pad=24,end=24*n+2*pad,heights=[],lo=[],hi=[]
 for(let j=0;j<=end;j++){
  const p=sample((j-pad)*dt),b=balance({...p,side})
  heights.push(p.z+b.hip)
  lo.push(p.z+b.low)
  hi.push(p.z+b.high)
 }
 const lower=-1.58*dt*dt,upper=1.9*dt*dt
 for(let pass=0;pass<36;pass++){
  for(let j=1;j<end;j++){
   const a=heights[j-1]-2*heights[j]+heights[j+1]
   const z=heights[j]+a/6,dz=clamp(z,lo[j],hi[j])-z
   // Spread a reach correction over almost a step to avoid a sharp
   // change of height at toe-off or when either knee takes the load.
   if(dz)for(let k=-10;k<=10;k++)if(j+k>=0&&j+k<=end)
    heights[j+k]+=dz*(1+cos(PI*k/11))*.5
  }
  for(let j=1;j<end;j++){
   const a=heights[j-1]-2*heights[j]+heights[j+1]
   const d=(clamp(a,lower,upper)-a)/6
   heights[j-1]+=d;heights[j]-=2*d;heights[j+1]+=d
  }
 }
 function fitted(t){
  const p=sample(t)
  // Look a little over one footfall ahead, including the first small
  // step of a turn on the spot. Use the same survey tangents as the
  // planted boots. This also works on the return trip and at a seek.
  const next=clamp(p.phase+1.2,0,n),i=min(n-1,floor(next))
  p.lead=clamp(mix(points[i].pose.yaw,points[i+1].pose.yaw,next-i)-p.yaw,-.36,.36)
  const u=clamp(t/dt+pad,1,end-2),j=floor(u),f=u-j,g=1-f
  p.belt=(heights[j-1]*g**3+heights[j]*(4-6*f*f+3*f**3)+
   heights[j+1]*(4-6*g*g+3*g**3)+heights[j+2]*f**3)/6-p.z
  return p
 }
 return {length,points,prints,sample:fitted}
}

const headway=gap/2,work=206,buffer=1.1
export const startWalk=43-(pathMark-headway)/cruise-.555
// Keep the knees compliant even on the crossfall. The two shanks
// impose an interval of viable pelvis heights at each support exchange.
const reach2=angle=>A*A+B*B+2*A*B*cos(angle*rad)
const long=reach2(17),short=reach2(43.5)
const roster=[]
function move(from,to,facing,turn=0){
 const pair=sides.map(side=>schedule(from,to,side,roster.length*79+side*23,facing,turn))
 const start=roster.at(-1)?.end??startWalk-buffer
 const end=start+pair[0].length+2*buffer
 roster.push({start,end,from,to,pair,turn})
}
move(headway,pathLength-headway,0)
function service(){
 const last=roster.at(-1)
 roster.push({start:last.end,end:last.end+work,last})
}
service()
move(pathLength-headway,pathLength-headway,-PI/6,-5*PI/6)
move(pathLength-headway,pathService,-PI)
service()
move(pathService,headway,-PI)
service()
move(headway,headway,-PI,PI)
export const dutyPeriod=roster.at(-1).end-roster[0].start
export const delivery=roster[0]

// At the endpoints the workers lower and recover the cases. The longer
// inspection is a sequence of different glances, reaches and checks.
function job(t,side){
 // One carrier is already watching the place for their case while
 // the other settles after the last step. Reverse for the lift.
 const delay=.36*(side+1),edge=min(t,work-t)-delay,local=t-delay
 const glance=smooth((edge-.12)/1.22)
 const down=smooth((edge-1)/2.2)
 const free=smooth((edge-3.6)/2.3)
 let inspect=0,reach=0,turn=0
 for(const [start,duration,depth] of [[5,12,.8],[24,7,.55],[42,17,1],[68,10,.6],
  [83,22,.84],[116,14,.62],[138,9,.93],[159,18,.7],[186,11,.87]]){
  const u=(local-start-.15*side*duration)/duration
  if(u<=0||u>=1)continue
  inspect=depth*smooth(u*4)*smooth((1-u)*3)
  reach=inspect*smooth((u-.23)*5)*smooth((.89-u)*6)
  // Inspect the far edge, then turn the wrist to check the near side.
  turn=reach*sin(2*PI*(u-.27))
 }
 return {down,free,glance:glance*(1-free),inspect:inspect*free,reach:reach*free,turn:turn*free,t}
}
function carrier(t,side,i){
 const base=delivery.start
 const clock=base+((t-base)%dutyPeriod+dutyPeriod)%dutyPeriod
 const shift=roster.find(a=>clock<a.end)||roster[0]
 const {last,start}=shift
 const a=last??shift,steps=a.pair[i]
 const time=last?steps.length+buffer:clock-start-buffer
 const p=steps.sample(time)
 if(last){
  p.job=job(clock-start,side)
 }
 return {...p,side,pair:0,task:'carry'}
}

const stations=new WeakMap()
function station(plan,side,i,t){
 const anchor=plan.pairs[1]
 if(!stations.has(anchor))stations.set(anchor,[])
 const row=stations.get(anchor)
 if(!row[i]){
  const x=anchor.x-.16*side,y=anchor.y+.92*side
  const p={side,x,y,z:futureGround(x,y),yaw:(-63+2*side)*rad,pair:1,task:'signal',
   speed:0,metres:0,phase:0,load:0}
  p.feet=sides.map(s=>rockFoot(footing(p,s,0,0,false),0,0))
  row[i]=p
 }
 return {...row[i],gesture:spotter(row[i],t)}
}

export function crewAt(plan,t){
 return [carrier(t,-1,0),carrier(t,1,1),station(plan,-1,0,t),station(plan,1,1,t)]
}
export const bootAt=(p,s)=>p.feet[s>0?1:0]


// Inclination of the upper arm is absolute, measured from vertical.
// A loaded hand hangs outside the knee and the case pivots at the grip.
export function armFrame(s,angle,out,elbow,inward){
 const arm=new T.Quaternion().setFromEuler(new T.Euler(angle,-s*out,0,'XYZ'))
 const fore=new T.Quaternion().setFromEuler(new T.Euler(elbow,s*inward,0,'XYZ'))
 return {arm,fore}
}
const pitchDown=47*rad
// Bring the grip just outside the loaded thigh. The glove turns around
// the handle while rounding the last bend, without abducting the shoulder.
export const gloveAngle=(s,place=0,free=0)=>-s*(60+18*place)*(1-free)*rad
const loadedArm=(s,f,weight=0,place=0,flex=0)=>armFrame(s,(-5+f+8*place)*rad,
 (19.1+.7*weight)*rad,(13+flex)*rad,-10*rad)
function grip(s,upper,arm,fore){
 // Port, socket, two sleeves and glove, in the frame of the belt.
 return new T.Vector3(0,0,-suitFit.forearmLength).applyQuaternion(fore)
  .add(new T.Vector3(0,0,-suitFit.upperLength)).applyQuaternion(arm)
  .add(new T.Vector3(s*(.167+.049*sin(54*rad)),.033,.403-.049*cos(54*rad)).applyQuaternion(upper))
  .add(new T.Vector3(-s*.049,0,-.104).applyAxisAngle(new T.Vector3(0,1,0),gloveAngle(s)))
}
const lowerings=new WeakMap()
function setDown(p){
 const key=p.feet[0].print
 if(lowerings.has(key))return lowerings.get(key)
 const s=p.side,{arm,fore}=loadedArm(s,0)
 const upper=new T.Quaternion().setFromAxisAngle(X,-pitchDown)
 const centre=grip(s,upper,arm,fore)
 // Garment's belt datum (the standing cut includes a small lateral
 // offset). Place the two steel runners on the local tangent plane.
 const belt=new T.Vector3(-.006249919,0,1.007242505-hipHeight)
  .applyAxisAngle(new T.Vector3(0,1,0),-suitFit.bank)
 centre.add(belt).y+=hipY-.107
 const a=cos(p.yaw),b=sin(p.yaw)
 const surface=(u,v)=>futureGround(p.x+a*(centre.y+u)+b*(centre.x+v),
  p.y+b*(centre.y+u)-a*(centre.x+v))-p.z
 const z=surface(0,0)+.395,hip=z-centre.z
 const pitch=atan((surface(.169,0)-surface(-.169,0))/.338)
 const roll=atan((surface(0,-.1)-surface(0,.1))/.2)
 const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,roll,0))
 let rise=0
 for(const u of [-.169,.169])for(const v of [-.103,.103]){
  const runner=new T.Vector3(v,u,-.395).applyQuaternion(q)
  rise=max(rise,surface(runner.y,runner.x)-runner.z-z)
 }
 const placement={hip:hip+rise,centre:centre.setZ(z+rise),q}
 lowerings.set(key,placement)
 return placement
}

export function balance(p){
 const {load,side,phase,gesture:g,job}=p,k=PI*phase
 const free=job?.free||0,inspect=job?.inspect||0,down=job?job.down-free:0
 const bench=job&&setDown(p)
 const rest=free?free*sin((.47+.05*side)*job.t+side):0
 const sway=g?.sway??(.040*side*cos(k)*load+.030*rest)
 const turn=g?g.turn/3:-.106*side*sin(k)*load
 // At rest the high hip follows the supporting foot. Keep the original
 // double-support frame at the instant the steel runners meet the ground.
 const bank=g?-.9*g.sway:-4*rad*side*cos(k)*load-.034*rest
 const pelvis=new T.Quaternion().setFromEuler(new T.Euler(0,bank,turn,'ZXY'))
 const y=hipY-.107*down-.048*inspect+load*(.019-.70*(p.slope||0))
 const c=cos(p.yaw),d=sin(p.yaw)
 let low=-Infinity,high=Infinity
 const legs=sides.map((s,i)=>{
  const f=p.feet[i],base=new T.Vector3(s*hipHalf,0,0).applyQuaternion(pelvis)
  const dx=f.x-p.x,dy=f.y-p.y
  const lateral=dx*d-dy*c-base.x-sway,forward=dx*c+dy*d-base.y-y,z=f.z-p.z-base.z
  const r2=lateral*lateral+forward*forward
  if(p.belt===undefined&&!g){
   high=min(high,z+sqrt(long-r2))
   low=max(low,z+sqrt(short-r2)-.10*sqrt(f.swing))
  }
  return {lateral,forward,z}
 })
 const neutral=.866-load*(.005+.033*sin(k)**2)
 let hip=p.belt??neutral
 if(job)hip=mix(hip,bench.hip,down)-.12*inspect+.006*rest*rest
 if(g)hip+=5*g.sway*g.sway-.009*g.wave
 return {hip,low,high,legs,pelvis,sway,y,turn,bank,down,free,inspect,bench}
}
export const hipOffset=p=>balance(p).hip-hipHeight

// Angles of a relaxed wrist in the forearm frame. The palm of a
// carrier still supporting the case is solved at the handle instead.
function sleeve(s,lift,out,bend,inward,wrist,roll){
 const a=armFrame(s,lift*rad,out*rad,bend*rad,inward*rad)
 a.wrist=wrist*rad
 a.roll=s*roll*rad
 return a
}

export function bearing(p,b,t){
 const {side,load,phase,gesture:g,ready=0,lead=0,job}=p,k=PI*phase
 const {down,free,inspect}=b
 const check=job?.turn||0,reach=job?.reach||0
 // Independent breaths and shifts of attention for the two partners.
 // Unload the shoulders before raising the hands to inspect the work.
 const breath=sin((1.31+.11*side)*t+side+.24*sin(.48*t))
 const settle=sin((.62+.06*side)*t+1.1*side)
 // The upper shell follows the hips with a lag of about 80 ms.
 const turn=g?.turn??(.047*side*sin(k-.45)*load+.16*lead+
  free*(-.21*side+.105*settle)-.092*side*check)
 const lean=g?(8+.72*breath+2*g.wave)*rad:
  mix((9+3.5*ready+.89*cos(2*k-.25)*load+.43*breath)*rad,pitchDown,down)+.33*inspect
 const roll=g?-.45*g.sway:-side*(3.45+.61*sin(k-.27)*load)*rad*(1-down-free)-.55*free*b.sway
 const upper=new T.Quaternion().setFromEuler(new T.Euler(-lean,roll,turn,'ZXY'))
 // Cancel the shell's nod and twist. Normally fixate the ground about
 // six metres ahead. Look up at the lane and the job, or across to a mate.
 const glance=(start,duration)=>smooth((t-start)/.68)*smooth((start+duration-t)/.73)
 const mate=glance(-39+side,2.53)+glance(9.8+side,2.14)+glance(37+side,2.62)
 const road=glance(42+side,2.9),goal=glance(53+.53*side,4.8)
 const look=g?.look??(-turn*(1-free)+.57*lead-.135*side*mate-.14*road-.098*goal+
  .035*sin(.57*t+side)-side*(.126*(job?.glance||0)+.09*check))
 const nod=g?.nod??(mix(lean-atan2(1.54,6+.61*cos(.38*t+side))+.065*(road+goal+mate),
  -.13,job?.glance||0)*(1-free)+free*(-.024-.094*reach+.048*settle))
 const level=g?0:-roll
 const scale=min(1,.196/Math.hypot(look,nod,level))
 const head=new T.Quaternion().setFromEuler(new T.Euler(scale*nod,scale*level,scale*look,'ZXY'))
 // The forearm and then the glove trail the retreating shoulder.
 // Avoid a marching arm swing during the short shuffles at a turn.
 const stride=p.turning?.31*load:load
 const swing=side*sin(k-.31)*stride,follow=side*sin(k-.82)*stride
 const trail=side*sin(k-1.19)*stride
 const arms=sides.map(s=>{
  if(g){
   const active=s===side,wave=active?g.wave:0
   const elbow=active?g.elbow:0,palm=active?g.palm:0
   // Rest one arm at a time. Do not invent any signal when there is
   // no approaching traffic; guard the other arm against the rising one.
   const ease=smooth((s*settle-.32)/.66)*(1-g.wave)
   const brace=active?0:g.wave
   return sleeve(s,6+1.8*s*breath+84*wave+4*ease-6*brace,
    19+14*wave+3*ease+2*brace,24+36*elbow+16*ease+6*brace,
    22+(active?g.sweep/rad:0),-11+7*palm+4*ease,22+8*ease-21*palm)
  }
  if(s===side){
   if(!free)return loadedArm(s,2*s*swing,(.55+.45*load)*(1-down),p.place,.95*s*follow)
   return sleeve(s,-5+(16+5*settle)*free+32*reach,19.1-.1*free+3*check,
    13+(28+5*breath)*free+16*reach-6*check,-10+24*free+6*check,
    -12+9*reach,18+24*check)
  }
  // The other arm counterbalances a lowering case and then steadies
  // the inspection. Drop it between actions rather than holding a pose.
  return sleeve(s,2+(14+side)*s*swing+18*down+15*reach+3*settle,
   19+6*down+2*inspect,37+23*load+8*s*follow+18*down+15*inspect+3*breath,
   17+2*check,-11+6*s*trail+4*breath,24+8*s*trail+8*settle)
 })
 const pendulum=.071*load*sin(2*PI*t/casePeriod+side)
 return {upper,head,arms,pendulum}
}
