// One persistent state per wearer. Hands are in local XR metres (+Y up,
// -Z forward), soles and body in metres on the ground (+Z up, +Y north).
// Only the caller moves the body, and supplies the actual result next time.
import {leanShare} from './vr-lean.mjs'
const {sin,cos,atan2,hypot,min,max,abs,sqrt,PI}=Math
const sides=['left','right'],toe=PI/9,stride=1.6
const wrap=a=>atan2(sin(a),cos(a))
const clamp=(x,a,b)=>max(a,min(b,x))
const smooth=t=>t*t*(3-2*t)
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const travel=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const point=({x,y,z,yaw=0})=>({x,y,z,yaw})
const flat=()=>0

// Unit slope at the start of the last 5 cm, zero at the stop. Never
// compress the take-off position, even if it is already near an edge.
function stop(d,room){
 const w=min(.05,max(0,room))
 if(d<=room-w)return d
 if(!w||d>=room+w)return max(0,room)
 return room-(room+w-d)**2/(4*w)
}
function range(d,lo,hi){
 return d<0?-stop(-d,-lo):stop(d,hi)
}

// The body is a mass on a critically damped spring, which also knows how
// fast its place moves (`s.drift`). Without that the body trails the boots
// by two time constants, and a walk becomes a creep with the legs out in
// front. Limit the speed, the acceleration and its rate against jerks.
const soft=3.5,feed=.8,top=.8,snap=30
export function feetVelocity(s,body,target,dt){
 const v=s.velocity??{x:0,y:0},a=s.accel??{x:0,y:0}
 if(!(dt>0))return v
 // Anything that takes the feet away also stops the view at once.
 const spring=s.hold?10:soft,push=s.hold?6:3
 const dx=target.x-body.x,dy=target.y-body.y,d=hypot(dx,dy)
 const w={x:feed*(s.drift?.x??0),y:feed*(s.drift?.y??0)}
 if(d<2e-4&&hypot(v.x,v.y)<1e-3&&hypot(w.x,w.y)<1e-3){
  s.accel=null
  return s.velocity={x:0,y:0}
 }
 // Ease towards a velocity of at most `top`. Below that limit this
 // is the spring itself. Look one interval ahead to stay stable.
 const lead=1+spring*dt/2,n=1/(2*spring)+dt
 let x=spring/2*dx/lead+w.x,y=spring/2*dy/lead+w.y
 let f=min(1,top/(hypot(x,y)||1))
 x=(f*x-v.x)/n;y=(f*y-v.y)/n
 f=min(1,push/(hypot(x,y)||1))
 x=f*x-a.x;y=f*y-a.y
 f=min(1,(s.hold?3:1)*snap*dt/(hypot(x,y)||1))
 x=v.x+(a.x+f*x)*dt;y=v.y+(a.y+f*y)*dt
 f=min(1,top/(hypot(x,y)||1))
 x*=f;y*=f
 s.accel={x:(x-v.x)/dt,y:(y-v.y)/dt}
 return s.velocity={x,y}
}

function stance({body,yaw=0,ground=flat,initial}){
 if(initial)return initial.map(({side,x,y,z,yaw})=>({side,x,y,z,yaw,planted:true}))
 return [-1,1].map(side=>{
  const x=body.x+.128*side*cos(yaw),y=body.y+.128*side*sin(yaw)
  return {side,x,y,z:ground(x,y),yaw,planted:true}
 })
}

// A held trigger ties one hand to one boot until it is let go, through any
// number of steps. Horizontal travel is a running total in world axes, and
// `ox, oy` is where the present push began. Contacts are judged on a short
// low-pass filter. The boot itself follows the hand without that delay.
function press(s,i,hand,time){
 const name=sides[i],base=point(hand),deep=s.deep[i]
 s.push[i]={base,last:base,time,peak:0,x:0,y:0,fx:0,fy:0,h:hand.y,ox:0,oy:0,
  ref:hand.y+(deep?.01+.05*deep:0),yaw:base.yaw,far:0,peakX:0,peakY:0,
  room:0,bx:0,by:0,stroke:null,want:null,past:[]}
 const level=s.locks[name]?.level??0
 s.locks[name]={time,from:level,level,weight:smooth(level)}
}
// A hand that drives a boot is no longer the hand in view. That arm hangs
// and swings with the walk (weight 1), and returns to the real hand on
// release. A short tap for a tool never lets go of the real hand.
export function armEase(lock,time){
 if(lock.release==null)lock.level=clamp(lock.from+max(0,time-lock.time-.25)/.4,0,1)
 else{
  lock.last??=lock.level
  lock.level=max(0,lock.last-(time-lock.release)/.35)
 }
 lock.weight=smooth(lock.level)
 return lock.release==null||lock.level>0
}
function track(p,hand,{az=0},time,dt){
 const dx=hand.x-p.last.x,df=p.last.z-hand.z
 p.x+=cos(az)*dx-sin(az)*df
 p.y+=sin(az)*dx+cos(az)*df
 p.last=point(hand)
 p.peak=max(p.peak,travel(hand,p.base))
 const k=1-Math.exp(-dt/.04)
 p.fx+=k*(p.x-p.fx);p.fy+=k*(p.y-p.fy);p.h+=k*(hand.y-p.h)
 // Speed over an eighth of a second, which is one cycle of hand tremor.
 p.past.push({time,x:p.x,y:p.y})
 while(p.past.length>2&&time-p.past[1].time>=.12)p.past.shift()
 const o=p.past[0]
 p.speed=time-o.time>=.1?distance(p,o)/(time-o.time):Infinity
}
// The hand goes back over the ground it has just covered to be ready for
// the next push. That part never moves a boot. Nor does an arm that swings
// against the step the other boot is taking.
function comeBack(p,swing){
 const x=p.x-p.ox,y=p.y-p.oy
 let c=min(p.room,x*p.bx+y*p.by)
 if(c>0){
  p.ox+=c*p.bx;p.oy+=c*p.by;p.room-=c
 }else if(swing&&(c=x*swing.x+y*swing.y)<0){
  p.ox+=c*swing.x;p.oy+=c*swing.y
 }
}
// End the present push at (x, y), and start to listen for the next one.
function finish(p,x,y){
 const stroke={x:x-p.ox,y:y-p.oy,turn:wrap(p.last.yaw-p.yaw)},d=hypot(stroke.x,stroke.y)
 p.ox=x;p.oy=y;p.ref=p.h;p.far=0;p.yaw=p.last.yaw
 if(d>.005){p.room=d;p.bx=-stroke.x/d;p.by=-stroke.y/d}
 return stroke
}
// The farthest point of a push, once the hand has clearly turned back. An arm
// swings on a shoulder, so it also rises by 5 to 12 cm at the end of a stride.
// Only a hand held higher than that keeps the boot up while it is adjusted.
const high=d=>d>=.08?.2:.04
function turned(p,gain){
 const x=p.fx-p.ox,y=p.fy-p.oy,d=hypot(x,y)
 if((p.h-p.ref)*gain>high(d)){p.far=d;p.peakX=p.fx;p.peakY=p.fy;return false}
 if(d>=p.far){p.far=d;p.peakX=p.fx;p.peakY=p.fy}
 return p.far>=.04&&d<p.far-.012
}

const pushed=p=>hypot(p.fx-p.ox,p.fy-p.oy)

function begin(s,i,body){
 const from=s.feet[i],p=s.push[i]
 s.move={i,from,yaw:s.heading,centre:{x:body.x,y:body.y},safe:from,trail:[from],
  goal:p.stroke,auto:0,lift:0,top:0,even:!!s.way&&s.landed!=null&&s.time-s.landed<.8}
 p.stroke=p.want=null
 s.share=i?0:1
 s.deep=[0,0];s.hold=false
}
function release(s,i,time,quiet){
 const name=sides[i],m=s.move,p=s.push[i]
 s.push[i]=null
 if(s.locks[name])s.locks[name].release??=time
 if(m?.i!==i)return
 if(quiet)m.quiet=true
 // A push that has already ended comes down as it would have done.
 // Let go in mid-air, it goes limp: on to where the hand led it, and down.
 if(!m.drop&&quiet)drop(s,time,0)
 else if(!m.goal){m.goal=finish(p,p.x,p.y);m.slow=1}
}
function drop(s,time,slow){
 const m=s.move,from=s.feet[m.i],h=travel(from,m.safe)
 m.drop={time,from,duration:slow?clamp(.3+2*h,.4,.6):clamp(h/.3,.05,.25),slow}
}
function approach(f,to,length){
 const d=travel(f,to)
 if(d<=length)return to
 const k=length/d
 return {...to,x:f.x+k*(to.x-f.x),y:f.y+k*(to.y-f.y),z:f.z+k*(to.z-f.z)}
}

// The same side remains the support until the moving sole actually
// touches down. Keep a clear spot for withdrawal from a ledge or obstacle.
function lower(s,out,{time,canPlant},dt){
 const {i,quiet,trail}=s.move,f=s.feet[i]
 // No time to drift down when the other foot is waiting to go.
 if(s.move.drop.slow&&s.push[1-i]?.want!=null)drop(s,time,0)
 const fall=s.move.drop
 // Equipment can move underneath a hovering shoe. Recheck on descent.
 if(canPlant&&!canPlant(s.move.safe.x,s.move.safe.y)){
  while(trail.length>1&&!canPlant(trail.at(-1).x,trail.at(-1).y))trail.pop()
  s.move.safe=trail.at(-1)
 }
 const safe=s.move.safe
 if(distance(f,safe)>1e-8){
  // Withdraw over the lip before descending. Never interpolate through
  // the solid face, even when a retreat takes longer than a normal drop.
  const clear={...safe,z:max(f.z,safe.z),planted:false,level:true}
  fall.from=s.feet[i]=approach(f,clear,stride*dt)
  fall.time=time
  return
 }
 const h=travel(fall.from,safe),t=min(1,(time-fall.time)/fall.duration)
 const next=approach(f,approach(fall.from,safe,h*smooth(t)),stride*dt)
 if(t<1||travel(next,safe)>=1e-8){
  s.feet[i]={...next,planted:false}
  return
 }
 s.feet[i]={...safe,planted:true}
 if(s.move.way&&distance(safe,s.move.from)>.1)s.way=s.move.way
 else if(time-s.landed>.8)s.way=null
 s.landed=time
 s.move=null
 s.side=quiet?0:i?1:-1
 if(!quiet)out.landing=sides[i]
 // Both hands now start from where they are, except for a push that the
 // other one has already begun.
 for(const [j,p] of s.push.entries())if(p&&(j===i||p.want==null)&&p.h-p.ref<.02)p.ref=p.h
}

function desired(m,other,p,{gain=1.3}){
 const {from,centre,yaw}=m,push=m.goal??{x:p.x-p.ox,y:p.y-p.oy,turn:wrap(p.last.yaw-p.yaw)}
 const scale=clamp(gain,1,2),c=cos(yaw),sn=sin(yaw),side=from.side
 const {turn}=push,angle=yaw+clamp(wrap(from.yaw-yaw)+clamp(turn,-toe,toe),-toe,toe)
 let f=scale*(-sn*push.x+c*push.y)
 const r=scale*side*(c*push.x+sn*push.y)
 // Both limits are relative to the boot that carries the weight, and to
 // the stance at take-off. The moving waist would let a held hand ratchet.
 const start=-sn*(from.x-other.x)+c*(from.y-other.y)
 const across=q=>side*(c*(q.x-centre.x)+sn*(q.y-centre.y))
 // One foot that got ahead at the start would stay ahead, as in a limp. On
 // the way, even out the two paces: each lands half its travel in front.
 if(m.even&&f*start<0){const room=.3*abs(f);f+=clamp(-.5*(f/2+start),-room,room)}
 const forward=range(f,-.38-start,.45-start)
 const clearance=.19+.208*max(0,side*sin(angle-yaw))+.208*max(0,-side*sin(other.yaw-yaw))
 const lateral=range(r,across(other)+clearance-across(from),.35-across(from))
 const up=m.goal?0:scale*(p.last.y-p.ref),lift=clamp(stop(up,.30),0,.30)
 if(abs(f-forward)+abs(r-lateral)>.001||up>.30||abs(wrap(angle-from.yaw)-turn)>.001)m.limit=true
 return {x:from.x+c*side*lateral-sn*forward,y:from.y+sn*side*lateral+c*forward,
  yaw:angle,lift,moved:hypot(forward,lateral)}
}

function sole(ground,x,y,yaw){
 const h=ground(x,y),c=cos(yaw),s=sin(yaw)
 const sample=(r,f)=>ground(x+c*r-s*f,y+s*r+c*f)
 const a=sample(-.085,.208),b=sample(.085,.208),u=sample(-.085,-.104),v=sample(.085,-.104)
 const high=max(h,a,b,u,v),low=min(h,a,b,u,v)
 // A slope is handled by the boot normal. A vertical step needs the
 // entire sole level and above the higher of the two surfaces.
 // On a plane the centre and both ends lie on the same line, even
 // when the ground rises by more than 10 cm over the boot length.
 const level=high-low>.025&&(abs((a+b)/2+u+v-3*h)>.024||abs(a-b-u+v)>.024)
 return {h,level,lip:level?high:h}
}

function raise(s,out,input,dt){
 const {ground=flat,canPlant,time,gain=1.3}=input,m=s.move,{i,from}=m,name=sides[i],p=s.push[i]
 const f=s.feet[i],other=s.feet[1-i]
 if(!m.goal){
  // Down again: the hand has turned back, come to rest, or been lowered.
  const rise=p.h-p.ref
  m.top=max(m.top,rise)
  const low=p.ref
  if(turned(p,clamp(gain,1,2)))m.goal=finish(p,p.peakX,p.peakY)
  else if(p.speed<.05&&rise*1.3<high(pushed(p))/2||rise<-.04||m.top>=.03&&rise<.008&&p.speed<.3)m.goal=finish(p,p.x,p.y)
  // The rest of the way down is not a press of the hand.
  if(m.goal&&p.h>low)p.low=low
 }
 const push=m.goal??{x:p.x-p.ox,y:p.y-p.oy},far=hypot(push.x,push.y)
 m.way=far>.04?{x:push.x/far,y:push.y/far}:null
 m.limit=false
 const goal=desired(m,other,p,input)
 const dx=goal.x-f.x,dy=goal.y-f.y,d=hypot(dx,dy),length=stride*dt
 // A level push clears the ground by 5 cm. A raised hand sets the height
 // itself. After the push the boot stays up until it is over its place.
 // As the hand comes to rest the boot sinks towards the ground in front,
 // instead of being held out there.
 const ahead=m.way?(f.x-other.x)*m.way.x+(f.y-other.y)*m.way.y:0
 const sink=1-.7*smooth(clamp(ahead/.15,0,1))*(1-smooth(clamp((p?.speed??0)/.3,0,1)))
 const clear=m.goal?d>.02?.05:0:.05*sink*smooth(clamp(goal.moved/.03,0,1))*(1-smooth(clamp((m.top-.02)/.04,0,1)))
 m.auto+=clamp(clear-m.auto,-.4*dt,.5*dt)
 // After the trigger goes, stay at this height until the boot arrives.
 const lift=m.slow?max(m.auto,m.lift):max(m.auto,goal.lift)
 m.lift=lift
 let yaw=f.yaw+clamp(wrap(goal.yaw-f.yaw),-2.5*dt,2.5*dt)
 const span=from.side*((f.x-other.x)*cos(m.yaw)+(f.y-other.y)*sin(m.yaw))
 const inward=(span-.18)/.208-max(0,-from.side*sin(other.yaw-m.yaw))
 if(from.side*sin(yaw-m.yaw)>max(0,inward)){
  yaw=m.yaw+from.side*Math.asin(max(0,inward));m.limit=true
 }
 let x=f.x,y=f.y
 let site=sole(ground,x,y,yaw),height=site.lip,ceiling=min(other.z,site.h)+.30
 let riser=false,stuck=false
 // A slow display frame can cross a narrow obstacle. Test the entire
 // swept path, stopping on the near side. Raise the toe before a riser.
 const n=max(1,Math.ceil(min(length,d)/.018))
 for(let j=1;j<=n;j++){
  const k=min(1,length/(d||1))*j/n,u=f.x+k*dx,v=f.y+k*dy
  const next=sole(ground,u,v,yaw)
  if(!Number.isFinite(next.h)||abs(next.h-other.z)>.260001||next.lip>other.z+.260001||
     canPlant&&!canPlant(u,v)){
   m.limit=stuck=true
   break
  }
  ceiling=min(other.z,next.h)+.30
  height=next.lip
  if(f.z>ceiling+1e-8||next.level&&height>f.z+1e-8){
   riser=next.level
   break
  }
  x=u;y=v;site=next
 }
 const dest={side:from.side,x,y,yaw,z:min(height+lift,ceiling),planted:false,level:site.level}
 const next=approach(f,dest,length)
 const floor=sole(ground,next.x,next.y,yaw)
 next.level=floor.level||riser
 if(next.z+1e-9<floor.lip){
  next.x=f.x;next.y=f.y;next.yaw=f.yaw
 }else if(floor.lip===floor.h){
  m.safe={...next,z:floor.h,level:floor.level}
  if(distance(m.safe,m.trail.at(-1))>.02){
   m.trail.push(m.safe)
   if(m.trail.length>48)m.trail.splice(1,1)
  }
 }
 s.feet[i]=next
 if(m.limit&&!m.warned){out.limit=name;m.warned=true}
 if(!m.goal)return
 // Don't hover for ever at a lip that the raised toe cannot clear.
 m.since??=time
 if(stuck||distance(next,goal)<1e-6||time-m.since>1.2)drop(s,time,m.slow)
}

// Share the weight between the boots, 0 on the left and 1 on the right.
// A boot that has landed takes most of it, which frees the other one. The
// loaded boot stays where it is, whatever its hand does, until the wearer
// steps with the other, presses the other hand down or leans over to it.
const rest=.2,loaded=.55
function onward(s,i){
 const p=s.push[i]
 return p?-sin(s.heading)*(p.fx-p.ox)+cos(s.heading)*(p.fy-p.oy):0
}
function balance(s,out,{time,body,wait,lean},dt){
 const free=[0,0],lock=[1-s.share,s.share].map((w,i)=>w>loaded||s.side===(i?1:-1))
 for(const [i,p] of s.push.entries()){
  if(!p||s.move?.i===i)continue
  // Between steps, a low hand keeps to the way the wearer is walking.
  // Rest for a moment or raise the hand to step the other way.
  const lately=(s.move||time-s.landed<.8)&&p.h-p.ref<.03?s.way:null
  comeBack(p,lately??s.move?.way)
  if(turned(p,1.3)){
   // Keep the longest of the strokes that wait. A remnant of the hand's way
   // back is not a step the other way.
   const stroke=finish(p,p.peakX,p.peakY),d=hypot(stroke.x,stroke.y)
   if(d>=.04&&!(lately&&stroke.x*lately.x+stroke.y*lately.y<0)&&
      !(p.stroke&&hypot(p.stroke.x,p.stroke.y)>=d))p.stroke=stroke
  }
  // Pressing down is a deliberate move, not the low end of an arm swing.
  if(p.low!=null){
   // Nor is lowering a hand that the loaded boot refused a press.
   p.ref=max(p.low,min(p.ref,p.h))
   if(p.ref<=p.low)p.low=null
  }
  if(s.move||p.speed>.3){
   p.ref=min(p.ref,p.h);p.rest=null
   if(s.move)p.low=null
  }
  else if(p.ref-p.h>.06){p.rest=max(p.rest??p.ref,p.ref);p.ref=p.h+.06}
  else if(p.rest!=null){
   // Coming up again to where it was pressed from does not lift the boot.
   p.rest+=(1-Math.exp(-dt))*(p.ref-p.rest)
   p.ref=max(p.ref,min(p.h,p.rest))
   if(p.h>=p.rest)p.rest=null
  }
  const push=hypot(p.fx-p.ox,p.fy-p.oy)
  const u=p.stroke?1:max(smooth(clamp((p.h-p.ref-.02)/.015,0,1)),smooth(clamp((push-.015)/.025,0,1)))
  if(!s.move&&lock[i]&&!wait&&time-(s.landed??-9)>.4){
   if(u>=1&&!p.held){out.limit=sides[i];p.held=true}
   else if(u<.5)p.held=false
   // A pull on the loaded boot is not saved up for later.
   const k=1-Math.exp(-dt/.25)
   p.ox+=k*(p.x-p.ox);p.oy+=k*(p.y-p.oy);p.far=0;p.stroke=null
   if(p.h-p.ref>.01){p.low??=p.ref;p.ref+=k*(p.h-p.ref)}
  }
  if(u>=1)p.want??=time
  else if(u<.5)p.want=null
  // Forget a slow drift of a resting hand.
  if(!u&&p.speed<.05){
   const k=1-Math.exp(-dt/.6)
   p.ox+=k*(p.x-p.ox);p.oy+=k*(p.y-p.oy);p.far=0
  }
  if(!s.move){
   free[i]=wait||lock[i]?0:u
   s.deep[i]=clamp((p.ref-p.h-.01)/.05,0,1)
  }
 }
 if(s.move)return
 // Two arms that start to swing together: the one going ahead steps.
 const [ahead,behind]=[0,1].sort((i,j)=>onward(s,j)-onward(s,i))
 if(!(time-s.landed<.8)&&onward(s,ahead)>.01&&onward(s,behind)<-.01&&s.push[behind].h-s.push[behind].ref<.03){
  lock[behind]=true;free[behind]=0
 }
 const [a,b]=s.push.map((p,i)=>wait||lock[i]?null:p?.want??null)
 // The first hand to ask goes first. The other boot takes the weight.
 const next=a==null?b==null?-1:1:b==null||a<=b?0:1
 if(next>=0)free[1-next]=0
 // The wearer's own lean and a hand pressed down do the same.
 const [a0,b0]=s.feet,gap=-sin(s.heading)*(b0.x-a0.x)+cos(s.heading)*(b0.y-a0.y)
 const over=lean?leanShare(lean,gap):0
 const l=max(s.deep[0],-over),r=max(s.deep[1],over)
 if(abs(r-l)>.5)s.side=r>l?1:-1
 const base=.5+rest*s.side
 let goal=base+r*(.85-base)-l*(base-.15)
 goal+=free[0]*(1-goal)
 goal-=free[1]*goal
 s.share+=clamp((goal-s.share)*(1-Math.exp(-dt/.05)),-6*dt,6*dt)
 if(next>=0&&(next?s.share:1-s.share)<.02)begin(s,next,body)
 else if(dt&&s.hold&&abs(goal-s.share)<.002)s.hold=false
}

// Where the body settles. Fore and aft it is over the shared weight. The
// view must not sway from foot to foot, so sideways each boot stands for
// the centre of the stance, which moves only with a step to the side.
function carry(s,{time,body,blocked,hold},dt){
 const c=cos(s.heading),sn=sin(s.heading),[l,r]=s.feet
 const ahead=f=>-sn*f.x+c*f.y,across=f=>c*f.x+sn*f.y
 const half=(across(r)-across(l))/2
 s.half??=half
 if(!s.move)s.half+=(1-Math.exp(-dt/.15))*(half-s.half)
 // Walking is a controlled fall: while a boot is on its way, the body goes
 // along half as fast and is about midway between the two as it lands.
 // Waiting over the loaded boot until then would look like stealing along.
 let w=s.share
 if(s.move?.way){
  const i=s.move.i,d=ahead(s.feet[i])-ahead(s.feet[1-i]),room=d>0?.25:.10
  const way=s.move.way,out=(-sn*way.x+c*way.y)*d>0
  // On a stair, wait for the boot instead of leaning over the riser.
  const level=1-smooth(clamp(abs(s.move.safe.z-s.feet[1-i].z)/.12,0,1))
  const go=level*(out?min(.5,room/max(abs(d),.01)):.15)
  w=i?go:1-go
 }
 s.bear??=w
 w=s.bear+=(1-Math.exp(-dt/.08))*(w-s.bear)
 const y=(1-w)*ahead(l)+w*ahead(r)
 const x=(1-s.share)*(across(l)+s.half)+s.share*(across(r)-s.half)
 const target={x:c*x-sn*y,y:sn*x+c*y}
 if(s.hold||hold||blocked||s.move?.quiet){
  s.hold=true
  s.offset={x:body.x-target.x,y:body.y-target.y}
 }else if(s.move){
  // Take up the difference left by another way of walking on a step.
  const k=Math.exp(-dt/.5)
  s.offset={x:k*s.offset.x,y:k*s.offset.y}
 }
 // Going one way, the body never drifts back for a boot that comes down
 // short, or for the weight on its way between the two.
 const walk=s.move?.way??(time-s.landed<.8?s.way:null)
 if(!walk||s.hold||s.course&&walk.x*s.course.x+walk.y*s.course.y<.7){
  s.course=s.hold?null:walk;s.best=null
 }else s.course??=walk
 s.ahead??=0
 if(s.course&&walk&&!s.hold){
  const at=target.x*s.course.x+target.y*s.course.y
  s.ahead=s.best==null?s.ahead:clamp(s.best-at,0,.12)
  s.best=at+s.ahead;s.along=s.course
 }else s.ahead*=Math.exp(-dt/.5)
 if(s.hold)s.ahead=0
 if(s.ahead){target.x+=s.ahead*s.along.x;target.y+=s.ahead*s.along.y}
 const old=s.target,to=s.target={x:target.x+s.offset.x,y:target.y+s.offset.y}
 s.drift??={x:0,y:0}
 if(dt){
  // At the first step pick up speed at once. Later on, average it over a
  // whole step, so that the view glides on between the two boots.
  const walking=s.move||time-s.landed<.4
  s.going=walking?(s.going||0)+dt:0
  const k=1-Math.exp(-dt/(walking?clamp(s.going*.2,.06,.6):.06)),still=s.hold||!old
  s.drift={x:s.drift.x+k*((still?0:(to.x-old.x)/dt)-s.drift.x),y:s.drift.y+k*((still?0:(to.y-old.y)/dt)-s.drift.y)}
 }
}

// Pass null for a missing hand.
export function feetStep(s,input){
 const {time,body,blocked,reset}=input
 const dt=time-s.time
 const restart=!s.feet||reset||dt<0||dt>.25
 if(restart){
  s.move=s.velocity=s.accel=s.way=s.drift=s.target=null;s.locks={};s.down=[false,false];s.push=[null,null]
 }
 // The stance axes change with the contacts, never with a head turn
 // alone. The suit supplies both new contacts after a turn in place.
 if(restart||input.replant){
  s.feet=stance(input)
  s.heading=input.yaw??0
  s.share=.5;s.side=0;s.deep=[0,0];s.half=s.bear=null;s.hold=true
 }
 s.time=time
 const step=restart?0:dt
 const out={tap:null,landing:null,limit:null}
 for(const [i,name] of sides.entries()){
  const h=input[name],down=!!h?.pressed,p=s.push[i]
  if(p){
   if(h)track(p,h,input,time,step)
   if(blocked||!down){
    if(h&&!blocked&&!s.move&&!s.push[1-i]&&time-p.time<=.25+1e-10&&p.peak<.03-1e-10)out.tap=name
    release(s,i,time,blocked||!h)
   }
  }else if(down&&!s.down[i]&&!blocked)press(s,i,h,time)
  s.down[i]=down
  const lock=s.locks[name]
  if(lock&&!armEase(lock,time))delete s.locks[name]
 }
 if(blocked&&s.move&&!s.move.quiet)release(s,s.move.i,time,true)
 if(s.move&&!s.move.drop)raise(s,out,input,step)
 else if(s.move)lower(s,out,input,step)
 balance(s,out,input,step)
 carry(s,input,step)
 return {...out,feet:s.feet.slice(),target:s.target,locks:{...s.locks},
  share:[1-s.share,s.share],active:s.move?sides[s.move.i]:null,wanted:s.push.some(p=>p?.want!=null),yaw:s.heading}
}
