// Display-time metres (+Z up, forward = -sin(yaw), cos(yaw)). The clock
// and the fit are supplied by the caller. No scene or simulation state.
import {lope} from './vr-arms.mjs'
import {carrySuit} from './cinematic-gait.mjs'

const {abs,sin,cos,atan,atan2,hypot,sqrt,max,min,floor,PI}=Math
const rad=PI/180,sides=[-1,1],tread=3/16,loadTime=.21
const wrap=a=>atan2(sin(a),cos(a))
const clip=t=>min(1,max(0,t))
const mix=(a,b,t)=>a+(b-a)*t
function smooth(t){t=clip(t);return t*t*(3-2*t)}

// The origin of a print is the point on the sole below the ankle in
// boot coordinates. On a slope the ankle moves along the sole normal.
function boot(fit,side,x,y,z,yaw,pitch,roll,planted){
 const h=fit.ankleHeight,r=h*sin(roll),f=-h*sin(pitch)*cos(roll)
 const ankle={x:x+r*cos(yaw)-f*sin(yaw),y:y+r*sin(yaw)+f*cos(yaw),z:z+h*cos(pitch)*cos(roll)}
 return {side,x,y,z,yaw,pitch,roll,ankle,planted}
}
function plant(p,side,x,y,yaw){
 const {fit,ground,ladder}=p
 if(ladder){
  // The simulation walks a continuous incline. The rendered flight has
  // 16 horizontal rungs, 77.5 mm apart and 187.5 mm high.
  const base=ladder.z??p.base,level=p.z+p.dz
  const z=base+Math.round((level-base)/tread)*tread
  const up=ladder.yaw??p.up,shift=(z-level-tread/2)*1.24/3
  return boot(fit,side,x-shift*sin(up),y+shift*cos(up),z,yaw,0,0,true)
 }
 let z=ground?ground(x,y):p.z,shifted=false,pitch=0,roll=0
 if(ground){
  // A rigid outsole cannot straddle a vertical riser. Locate the lip
  // and choose the nearer clear landing, either below or above it.
  const slope=(dx,dy,front,back)=>{
   const sample=t=>ground(x+dx*t,y+dy*t)
   let a=sample(front)-z,b=z-sample(-back)
   if(abs(a)>.14||abs(b)>.14){
    const sign=abs(a)>.14?1:-1
    let lo=0,hi=sign>0?front:back
    for(let i=0;i<8;i++){
     const mid=(hi+lo)*.5
     if(abs(sample(sign*mid)-z)>.14)hi=mid
     else lo=mid
    }
    const away=lo-(sign>0?front:back)-.002,over=hi+(sign>0?back:front)+.002
    const shift=sign*(-away<over?away:over)
    x+=dx*shift;y+=dy*shift;shifted=true
    z=sample(0);a=sample(front)-z;b=z-sample(-back)
   }
   return abs(a-b)<.14?(a+b)/(front+back):0
  }
  const c=cos(yaw),s=sin(yaw)
  pitch=atan(slope(-s,c,.208,.104))
  roll=-atan(slope(c,s,.085,.085)*cos(pitch))
 }
 const foot=boot(fit,side,x,y,z,yaw,pitch,roll,true)
 if(shifted)foot.shifted=true
 return foot
}

// Forward kinematics of the asymmetric loaded/relaxed bind pose. Returning
// to two parallel boots here would cause a jump on the final idle frame.
function rest(p,side){
 const {fit,yaw}=p
 if(p.ladder||p.parallel)return plant(p,side,p.x+p.c*side*fit.walkTrack/2,p.y+p.s*side*fit.walkTrack/2,yaw)
 const a=fit.stance(side),heading=yaw-side*a.toe*rad
 const cross=-fit.shinLength*cos(a.shin*rad)*sin(a.lateral*rad)
 const f=fit.thighLength*sin(a.thigh*rad)+fit.shinLength*sin(a.shin*rad)
 const r=side*fit.hipHalf*cos(fit.bank)
 return plant(p,side,
  p.x+p.c*r-p.s*fit.hipY+cos(heading)*cross-sin(heading)*f,
  p.y+p.s*r+p.c*fit.hipY+sin(heading)*cross+cos(heading)*f,heading)
}

// External soles are absolute contacts. Never run them through plant(),
// which is allowed to move a predicted automatic landing off a riser.
function manualPose(s,p,manual){
 const {fit,ground,time,x,y,z,dt}=p
 const yaw=p.replant?p.yaw:manual.yaw??p.yaw,c=cos(yaw),sn=sin(yaw)
 const feet=p.replant?s.feet.slice():manual.feet.map(({side,x,y,z,yaw,planted,level},i)=>{
  const old=s.feet?.[i]
  if(planted&&old?.planted&&old.x===x&&old.y===y&&old.z===z&&old.yaw===yaw)return old
  const a=cos(yaw),b=sin(yaw)
  function grade(dx,dy){
   if(!ground||level)return 0
   const rise=ground(x+.07*dx,y+.07*dy)-ground(x-.07*dx,y-.07*dy)
   return abs(rise)>.08?0:rise/.14
  }
  const height=planted?0:max(0,z-(ground?.(x,y)??p.z))
  // The heel leads up behind the body, and the toe in front of it, so that
  // the boot comes down heel first. A flat or hanging shoe tiptoes.
  const back=(x-p.x)*sn-(y-p.y)*c,behind=smooth(back/.24+.35),front=smooth(-back/.24)
  const tip=min(.44,5*height)*behind*(1-front)-min(.24,4*height)*front
  const pitch=atan(grade(-b,a))-(level?0:tip)
  const roll=-atan(grade(a,b)*cos(pitch))
  return boot(fit,side,x,y,z,yaw,pitch,roll,planted)
 })
 const swing=feet.find(f=>!f.planted)
 // The hips lean over the loaded boot. The view itself does not sway.
 const load=p.replant?0:(manual.share?.[1]??.5)*2-1
 const sway=mix(s.pose?.sway??0,.045*load,1-Math.exp(-dt/.105))
 // Bank the pelvis towards the lower foothold on a step, reducing
 // ankle flexion in the high leg without rolling the jacket or view.
 const levels=feet.map(f=>f.planted?f.z:ground?.(f.x,f.y)??p.z)
 // On level ground the relaxed side sinks by about 3 degrees.
 const bank=max(-.38,min(.38,1.5*(levels[0]-levels[1])-.05*load))
 const roll=mix(s.pose?.roll??0,bank,1-Math.exp(-dt/.09))
 // Keep a little knee flex even at full extension. Limit the return
 // stroke in world space, including when the body mounts a step.
 // On a descent the lower hip, not the pelvis centre, is above the
 // new floor. Leave the high leg room to flex with its heel planted.
 let hip=fit.hipHeight+fit.hipHalf*abs(sin(roll))
 const reach=fit.thighLength+fit.shinLength-.003
 for(const f of feet){
  const r=f.side*fit.hipHalf*cos(roll)+sway
  const dx=f.ankle.x-x-c*r+sn*fit.hipY,dy=f.ankle.y-y-sn*r-c*fit.hipY
  hip=min(hip,f.ankle.z-z+f.side*fit.hipHalf*sin(roll)+sqrt(max(0,reach**2-dx*dx-dy*dy)))
  if(manual.landing===(f.side<0?'left':'right')){p.landings.push(f);s.touch=time}
 }
 // The knees give by up to 1.5 cm as a boot meets the ground.
 const since=(time-(s.touch??-9))/.12
 if(since<9)hip-=.015*since*Math.exp(1-since)
 if(s.pose)hip=min(hip,s.pose.hip+s.pose.z-z+dt*1.1)
 if(!p.replant){
  s.feet=feet;s.air=[null,null];s.weight=1;s.moving=false;s.stopping=null
  s.transfer={time,feet:feet.slice(),sway,roll}
  s.facing=yaw;s.restX=x;s.restY=y;s.turning=true
  if(swing)s.last=swing.side===1?0:1
 }
 // The arms go against the legs: a full swing at a pace of 60 cm.
 const [l,r]=feet,swinging=max(-1,min(1,((r.x-l.x)*sn-(r.y-l.y)*c)/.6))
 return {time,x,y,z,yaw,feet,hip,sway,roll,standing:false,weight:1,
  swing:swinging,lean:0,phase:0,period:0,lift:0,landings:p.landings,reset:!s.pose}
}

// Ease into the predicted swing. In particular, its .49 m radius and
// ballistic lift must not be applied to a held boot in a single frame.
function handoff(s,p){
 const {time,feet,sway,roll}=s.transfer
 const t=smooth((p.time-time)/.12)
 if(t===1){s.transfer=null;return}
 p.sway=sway*(1-t)
 p.bank=mix(roll,p.fit.bank*(1-p.weight),t)
 for(const [i,a] of feet.entries()){
  const b=s.feet[i]
  if(b.planted)continue
  const x=mix(a.x,b.x,t),y=mix(a.y,b.y,t)
  const z=max(mix(a.z,b.z,t),p.ground?.(x,y)??-Infinity)
  s.feet[i]=boot(p.fit,a.side,x,y,z,a.yaw+t*wrap(b.yaw-a.yaw),
   mix(a.pitch,b.pitch,t),mix(a.roll,b.roll,t),false)
 }
}
function target(p,side,remaining,air){
 const {fit,vx,vy,period,c,s}=p
 // A fast first step may land before the pelvis has settled into its stride.
 const load=smooth(p.loading+max(0,remaining)*period/loadTime)
 const lead=min(.5,.38/(period*p.speed))*load,t=period*(remaining+lead)
 // A side step opens before the trailing boot closes the gap. Reserve
 // the boot's whole width plus clearance at *both* ends of support.
 const lateral=(vx*c+vy*s)*period,half=lateral*p.contact*.5
 const r=side*max(fit.walkTrack/2,.10+abs(half)+.043*p.corner)+half-lateral*lead
 const x=p.x+c*r+vx*t,y=p.y+s*r+vy*t
 const b=air?.goal
 if(!p.ladder&&b&&abs(x-air.x)+abs(y-air.y)+abs(p.yaw-b.yaw)<1e-6)return b
 p.dz=p.vz*t
 const goal=plant(p,side,x,y,p.yaw)
 if(air){air.goal=goal;air.x=x;air.y=y}
 return goal
}

function arc(p,a,b,t,h,delay){
 // Clear a riser before advancing the boot. Keep it up until the heel
 // has passed the edge on descent.
 const rise=b.z-a.z+((a.ankle.x-a.x)*(b.x-a.x)+(a.ankle.y-a.y)*(b.y-a.y))/(a.ankle.z-a.z)
 const q=rise>.14?smooth((t-.38)/.62):rise<-.14?smooth(t/.62):smooth((t-delay)/(1-delay))
 const up=sin(PI*t)**2
 const {fit,c,s}=p,side=a.side
 let x=mix(a.x,b.x,q),y=mix(a.y,b.y,q)
 // During a sudden change of direction the old takeoff point may be
 // well behind us. Only the airborne boot can be brought under the hip.
 const across=side*((x-p.x)*c+(y-p.y)*s)
 const transfer=p.replant?0:p.corner==null?1:smooth(t/.16)
 const out=side*max(0,.088+.045*(p.corner||0)-across)*transfer
 x+=out*c;y+=out*s
 const dx=x-p.x,dy=y-p.y,d=hypot(dx,dy)
 if(!p.replant&&d>.49){x=p.x+dx*.49/d;y=p.y+dy*.49/d}
 let yaw=a.yaw+wrap(b.yaw-a.yaw)*smooth(t)
 if(p.corner!=null){
  const twist=wrap(yaw-p.yaw)
  yaw+=transfer*(max(-.26,min(.26,twist))-twist)
 }
 // Let the rear overshoe follow the receding shin. Ease off before
 // passing the other ankle and arrive parallel to the next foothold.
 const rear=smooth((.045+dx*s-dy*c)/.27)
 // Release the heel behind the hips, then extend the toes on the
 // forward reach. This also reverses correctly when backing away.
 const toe=p.cinematic?smooth((dy*c-dx*s)/.22):0
 const pitch=mix(a.pitch,b.pitch,q)-h*(1.8+2.5*rear-3.4*toe)*up
 const progress=rise>.14?smooth(t/.38):rise<-.14?smooth((t-.62)/.38):q
 let z=mix(a.z,b.z,progress)
 if(p.ground&&!p.ladder)z=max(z,p.ground(x,y))
 z+=up*h+max(0,p.lift)
 if(p.ground&&!p.ladder){
  const forward=cos(pitch),dx=sin(yaw)*forward,dy=cos(yaw)*forward
  const toe=p.ground(x-.207*dx,y+.207*dy)-.207*sin(pitch)
  const heel=p.ground(x+.101*dx,y-.101*dy)+.101*sin(pitch)
  z=max(z,max(toe,heel)+.005*up)
 }
 return boot(fit,side,x,y,z,yaw,pitch,mix(a.roll,b.roll,q),false)
}
function land(s,p,i,foot){
 s.last=i
 p.landings.push(foot)
 s.feet[i]=foot
 s.air[i]=null
}

// The integer part counts touchdowns. Odd subdivisions in developer
// mode preserve the correct opposite hand at every real reversal.
function stepClock(s,p,gait){
 const {speed,dt}=p
 const normal=speed<.9?mix(.714,.556,clip((speed-.42)/.48)):
  speed<1.25?mix(.556,.5,(speed-.9)/.35):mix(.5,.417,clip((speed-1.25)/.55))
 // Shorter, lower steps in a room. Keep the same lunar acceleration.
 const period=gait?.period||(p.indoor?.86*normal:normal),lock=gait?.foot&&Number.isFinite(gait.phase)&&!p.ladder
 const limit=.76/max(speed,.001)
 // Crossing the reach limit on a vigorous swing must not triple the
 // clock. Shorten the lead instead, and keep the hand's own period.
 const split=(p.triple??speed>1.9)?3:1
 p.period=p.ladder?tread/max(.01,abs(p.vz)):lock?period/split:min(limit,period)
 const signal=lock?((gait.foot==='right'?1:0)+gait.phase*split):null
 if(!s.moving){
  const first=min(.44,.29/max(.001,speed*p.period))
  const opening=p.vx*p.c+p.vy*p.s<-.01?1:0
  s.step=signal??((s.last??opening)+1-first)
  s.next=floor(s.step)+1
  s.first=s.step
  const i=s.next%2
  s.air[i]={start:s.step,end:s.next,from:s.feet[i]}
  s.air[1-i]=s.feet[1-i].planted?null:{start:s.step,end:s.next+1,from:s.feet[1-i]}
  s.moving=true
  s.turning=false
  s.stopping=null
 }else{
  const advance=dt/p.period
  s.step+=advance
  if(lock){
   const error=wrap((signal-s.step)*PI)/PI
   s.step+=max(-.4*advance,min(.4*advance,error))
  }
  if(abs(s.step-s.next)<1e-10)s.step=s.next
 }
}
function walk(s,p,gait){
 // Redirect the pelvis over several frames on a snap turn. The head
 // and body translation still follow the supplied position exactly.
 const delta=wrap(p.yaw-s.pose.yaw),limit=4*p.dt
 const angle=max(-limit,min(limit,delta))
 p.yaw=s.pose.yaw+angle;p.c=cos(p.yaw);p.s=sin(p.yaw)
 const w=1-Math.exp(-p.dt/.12)
 p.corner=s.corner=mix(s.moving?s.corner:0,abs(angle)/limit,w)
 // Re-aim only the flight prediction. Abruptly reversing a stick must
 // not move an airborne foot across the entire stride in one frame.
 if(s.moving){
  p.vx=mix(s.vx,p.vx,w);p.vy=mix(s.vy,p.vy,w)
 }
 s.vx=p.vx;s.vy=p.vy
 stepClock(s,p,gait)
 const {speed,period,dt}=p
 const flight=p.ladder?0:smooth((speed-.4)/.02)
 const contact=p.contact=mix(1.04,.3,flight)
 const i=s.next%2
 if(!flight&&s.step<s.next&&s.air[0]&&s.air[1]){
  // A stop can be requested in mid-flight. Shorten this transfer and
  // accept weight where the leading shoe already is, never skid it.
  const f=s.feet[i]
  land(s,p,i,plant(p,f.side,f.x,f.y,f.yaw))
  s.step=s.next++
  s.air[1-i]={start:s.step,end:s.next,from:s.feet[1-i]}
 }
 p.loading=s.weight=min(1,s.weight+dt/loadTime)
 p.weight=smooth(s.weight)
 p.phase=s.step-floor(s.step)
 // Ease out of a bound over the remaining time to walking speed.
 // The lag of the filtered velocity estimates the speed drop in 120 ms.
 const braking=max(.02,hypot(p.vx,p.vy)-speed)
 p.lift=lope(p.phase,period)*p.weight*(p.ladder?0:smooth((speed-.4)/braking))
 p.swing=cos(PI*s.step)
 p.lean=rad*min(8,4.5*speed)*p.weight
 if(s.step>=s.next){
  land(s,p,i,target(p,sides[i],s.next-s.step))
  s.next++
 }
 for(let j=0;j<2;j++){
  const side=sides[j],end=s.next+((s.next+j)%2)
  let start=max(s.first+.15,end-2+contact)
  if(flight&&p.corner>.05&&!s.air[j]){
   // Release a planted shoe early if the turn would carry its hip
   // over the other leg. Never drag the support across the ground.
   const f=s.feet[j]
   if(side*((f.x-p.x)*p.c+(f.y-p.y)*p.s)<.11)start=min(start,s.step-.027)
  }
  if(!s.air[j]&&s.step>=start&&!p.landings.includes(s.feet[j])){
   s.air[j]={start,end,from:s.feet[j]}
  }
  const a=s.air[j]
  if(a){
   const t=clip((s.step-a.start)/(a.end-a.start))
   const h=p.ladder?.086:(.027+min(.099,.087*speed))*(p.indoor?.74:1)
   const delay=max(0,.40-max(0,speed*period-.76))*clip((a.end-a.start-1)/.7)
   s.feet[j]=arc(p,a.from,target(p,side,a.end-s.step,a),t,h,delay)
  }
 }
}

// Two short transfers also serve as a turn in place. Do not interpolate
// a planted foot towards the standing pose, even for a centimetre.
function settle(s,p){
 const moved=hypot(p.x-s.restX,p.y-s.restY)
 const bearing=s.moving?s.pose.yaw:s.facing,turn=wrap(p.yaw-bearing)
 if(s.moving||!s.stopping&&(abs(turn)>35*rad||s.turning||moved>.06||p.replant)){
  // Divide a snap turn into short arcs. Sending a boot directly across
  // a half turn would pass through the opposite ankle.
  const parts=max(1,Math.ceil(abs(turn)/(60*rad)-1e-10))
  s.turning=parts>1
  let yaw=bearing+turn/parts
  if(p.replant){
   // Close a long stride before turning across it. At the handover
   // the pelvis has rotated halfway and one shoe is still at its start.
   const mid=(bearing+yaw)/2,[l,r]=s.feet
   if((r.x-l.x)*cos(mid)+(r.y-l.y)*sin(mid)<.17){
    // Beside a ledge the closed stance can stay narrow, because its
    // landings are shifted off the lip. Turn on from it in smaller arcs.
    yaw=s.closed===bearing?bearing+turn/parts/3:bearing
    if(yaw!==bearing)s.turning=true
    s.closed=bearing
   }
  }
  const goal={...p,yaw,c:cos(yaw),s:sin(yaw)}
  const first=s.moving?s.next%2:1-(s.last??(turn<0?1:0))
  s.stopping={first,start:p.time,from:s.feet.slice(),yaw,x:p.x,y:p.y,
   heading:s.pose.yaw,duration:abs(turn)>35*rad?.132:.185,goals:sides.map(side=>rest(goal,side)),
   weight:s.weight,swing:s.pose.swing,lean:s.pose.lean,hip:s.pose.hip}
  if(p.replant){
   // A goal shifted off a ledge can bring the knees together. Move
   // the other side first if that gives more room at the handover.
   const stop=s.stopping
   const mid=(bearing+yaw)/2
   const gap=(l,r)=>(r.x-l.x)*cos(mid)+(r.y-l.y)*sin(mid)
   const left=gap(stop.goals[0],stop.from[1]),right=gap(stop.from[0],stop.goals[1])
   if(abs(left-right)>.01)stop.first=left>right?0:1
   // Bound the combined smoothstep travel and sin² lift by 1.2 m/s.
   for(const [i,a] of stop.from.entries()){
    const b=stop.goals[i]
    const speed=hypot(1.5*(a.x-b.x),1.5*(a.y-b.y),1.5*abs(a.z-b.z)+PI*.047)
    stop.duration=max(stop.duration,speed/1.2)
   }
  }
  s.moving=false
  s.air=[null,null]
 }
 const stop=s.stopping
 if(!stop)return
 const elapsed=(p.time-stop.start)/stop.duration
 const fade=1-smooth(elapsed*.5)
 p.yaw=stop.heading+wrap(stop.yaw-stop.heading)*(1-fade)
 p.c=cos(p.yaw);p.s=sin(p.yaw)
 s.weight=stop.weight*fade
 p.weight=smooth(s.weight);p.lean=stop.lean*fade;p.swing=stop.swing
 p.settling=(stop.hip-p.fit.hipHeight)*fade
 for(let n=0;n<2;n++){
  const i=(stop.first+n)%2,a=stop.from[i],t=a.planted?elapsed-n:elapsed/(1+n)
  if(t<0||n===0&&s.feet[i].planted&&elapsed>1&&s.last===i)continue
  const b=stop.goals[i],next=t>=1?b:arc(p,a,b,t,.047,0)
  if(p.replant){
   // A toe can meet a vertical lip even when both endpoints are on
   // the same level. Hold the turn clock (and the other boot) while
   // clearing it. Approach touchdown with the same distance budget.
   const f=s.feet[i],length=1.2*p.dt
   const d=hypot(next.x-f.x,next.y-f.y,next.z-f.z)
   if(d>length){
    const up=next.z-f.z>length,k=up?0:length/d
    s.feet[i]=boot(p.fit,f.side,mix(f.x,next.x,k),mix(f.y,next.y,k),
     up?f.z+length:mix(f.z,next.z,k),f.yaw+k*wrap(next.yaw-f.yaw),
     mix(f.pitch,next.pitch,k),mix(f.roll,next.roll,k),false)
    stop.start+=p.dt
    return
   }
  }
  if(t>=1)land(s,p,i,b)
  else s.feet[i]=next
 }
 if(elapsed>=2){
  s.facing=stop.yaw;s.restX=stop.x;s.restY=stop.y
  s.stopping=null
 }
}

function pelvis(s,p){
 const {fit,weight,period,speed}=p
 const {hipHalf,hipY,hipHeight,ankleHeight,thighLength,shinLength}=fit
 const reach=thighLength+shinLength
 const stride=min(.76,speed*period)
 // Reserve enough flexion for touchdown. This constant offset keeps
 // the entire lunar arc, including its initial downward velocity.
 const base=ankleHeight+sqrt((reach-.005)**2-(stride*.5+hipY)**2)
 let hip=min(hipHeight,base),roll=p.bank??fit.bank*(1-weight)
 hip=mix(hipHeight,hip,weight)+(p.settling??p.lift)
 if(s.pose&&(s.lowering||s.pose.z-p.z>.14)){
  const h=s.pose.z+s.pose.hip-p.z-p.dt*(1.1+abs(p.vz))
  s.lowering=h>hip
  hip=max(hip,h)
 }
 // Keep the hips moving through a change from flight to support.
 // Rate-limit in world space. Steps and ladders have their own transition.
 const rise=s.pose?p.z-s.pose.z:0
 const level=s.pose&&!p.ladder&&abs(rise)<.14&&
  s.feet.every(f=>!f.planted||(abs(f.z-p.z)<.14&&max(abs(f.pitch),abs(f.roll))<10*rad))
 const low=level?s.pose.hip-rise-1.5*p.dt:-Infinity
 hip=max(hip,low)
 const feet=s.feet.slice()
 for(let i=0;i<2;i++){
  const f=feet[i],{side,ankle}=f
  const r=side*hipHalf*cos(roll)+(p.sway??0)
  const x=p.x+p.c*r-p.s*hipY,y=p.y+p.s*r+p.c*hipY
  const d2=(ankle.x-x)**2+(ankle.y-y)**2
  const drop=sqrt(max(0,reach**2-d2))
  const highest=ankle.z-p.z+drop+side*hipHalf*sin(roll)
  if(highest<low){
   // Lift an unreachable boot vertically. A planted shoe can leave
   // early, but never slide. A new print waits until actual touchdown.
   feet[i]=boot(fit,side,f.x,f.y,f.z+low-highest,f.yaw,f.pitch,f.roll,false)
   if(f.planted){
    const landing=p.landings.indexOf(f)
    if(landing>=0)p.landings.splice(landing,1)
    else if(s.pose.feet[i].planted&&s.moving){
     s.air[i]={start:s.step,end:s.next+((s.next+i)%2),from:feet[i]}
    }
   }
   hip=low
  }else{
   hip=min(hip,highest)
   if(f.planted&&s.pose&&!s.pose.feet[i].planted&&!p.landings.includes(f))p.landings.push(f)
  }
 }
 // Limit the upstroke when a loaded boot leaves a lower step.
 if(s.pose){
  const limit=p.dt*1.1+(p.ladder||rise<.14?max(0,rise):0)
  hip=min(hip,s.pose.hip-rise+limit)
 }
 const standing=!p.parallel&&!s.moving&&!s.stopping&&!p.ladder&&abs(hip-hipHeight)<1e-7&&abs(wrap(p.yaw-s.facing))<1e-8&&
  abs(s.restX-p.x)+abs(s.restY-p.y)<1e-8&&
  feet.every(f=>!f.shifted&&abs(f.z-p.z)+abs(f.pitch)+abs(f.roll)<1e-7)
 return {hip:standing?hipHeight:hip,roll,standing,feet,...(p.sway?{sway:p.sway}:null)}
}

// Supply one persistent {} per body. Input time is in seconds. If world
// velocity isn't known, the rendered positions must already be interpolated.
export function suitGait(s,input,fit){
 const {time,x,y,z,yaw,ground,ladder,gait,triple}=input
 const dt=time-s.time,prev=s.pose
 const hidden=!!input.fallen||input.visible===false
 const reset=!prev||input.reset||hidden||s.hidden||!!ladder!==s.ladder||dt<0||dt>.25||
  hypot(x-prev.x,y-prev.y,z-prev.z)>.3
 if(!reset&&!dt)return {...prev,landings:[]}
 const vx=reset?0:input.vx??(x-prev.x)/dt,vy=reset?0:input.vy??(y-prev.y)/dt
 const vz=ladder&&!reset?(z-prev.z)/dt:0,speed=hypot(vx,vy,vz)
 const p={time,x,y,z,yaw,ground,ladder,fit,c:cos(yaw),s:sin(yaw),vx,vy,vz,speed,triple,
  dt:reset?0:dt,landings:[],swing:0,lift:0,phase:0,period:0,lean:0,weight:0,dz:0}
 s.time=time;s.hidden=hidden;s.ladder=!!ladder
 if(reset){
  s.pose=null;s.weight=0;s.moving=false;s.stopping=null;s.turning=false;s.facing=yaw;s.last=null
  s.base=z;s.up=yaw;s.restX=x;s.restY=y;s.lowering=false
  s.air=[null,null];s.transfer=null
 }
 p.base=s.base;p.up=s.up
 p.parallel=input.parallel
 p.cinematic=input.cinematic&&!hidden&&!ladder
 p.indoor=p.cinematic&&input.indoor
 if(input.manual&&!hidden&&!ladder){
  // The turn supplies the swing, but keep the same pelvis fit and
  // knee flexion throughout a change of stance, including on stairs.
  if(!reset&&input.manual.turning){
   p.replant=true;s.transfer=null
   settle(s,p)
  }
  return s.pose=manualPose(s,p,input.manual)
 }
 if(reset)s.feet=sides.map(side=>rest(p,side))
 else if(speed>.01)walk(s,p,gait)
 else settle(s,p)
 if(s.transfer)handoff(s,p)
 const carry=p.cinematic?carrySuit(s,p):null
 const {swing,lean,weight,phase,period,lift,landings}=p
 const pose=s.pose={x,y,z,yaw:p.yaw,...pelvis(s,p),swing,lean,weight,phase,period,lift,landings,reset}
 if(carry)pose.carry=carry
 return pose
}
