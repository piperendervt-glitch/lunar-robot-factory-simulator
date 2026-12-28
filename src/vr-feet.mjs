// One persistent state per wearer. Hands are in local XR metres (+Y up,
// -Z forward), soles and body in metres on the ground (+Z up, +Y north).
// Only the caller moves the body, and supplies the actual result next time.
const {sin,cos,atan2,hypot,min,max,abs,sqrt,PI}=Math
const sides=['left','right'],toe=PI/9
const wrap=a=>atan2(sin(a),cos(a))
const clamp=(x,a,b)=>max(a,min(b,x))
const smooth=t=>t*t*(3-2*t)
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const travel=(a,b)=>hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const middle=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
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

// One acceleration budget for the horizontal vector, including reversals.
// Reserve half a sample in the braking distance for discrete commands.
export function feetVelocity(s,body,target,dt){
 const dx=target.x-body.x,dy=target.y-body.y,d=hypot(dx,dy)
 const a=1.5*dt,v=s.velocity??{x:0,y:0}
 if(!(dt>0))return v
 const speed=min(.45,d/dt,sqrt(3*d+a*a/4)-a/2)
 const k=d>1e-8?speed/d:0
 const x=dx*k-v.x,y=dy*k-v.y,f=min(1,a/(hypot(x,y)||1))
 return s.velocity={x:v.x+f*x,y:v.y+f*y}
}

function stance({body,yaw=0,ground=flat,initial}){
 if(initial)return initial.map(({side,x,y,z,yaw})=>({side,x,y,z,yaw,planted:true}))
 return [-1,1].map(side=>{
  const x=body.x+.128*side*cos(yaw),y=body.y+.128*side*sin(yaw)
  return {side,x,y,z:ground(x,y),yaw,planted:true}
 })
}

function press(s,i,hand,time){
 const name=sides[i],base=point(hand)
 s.queue.push({i,base,last:base,time,x:0,y:0,peak:0})
 s.locks[name]={hand:base,previous:s.locks[name],weight:1}
}
// Track from the trigger edge, even during weight transfer. A snap turn
// rotates only subsequent travel, never an already accumulated push.
function track(m,hand,{gain=1.3,az=0}){
 const scale=clamp(gain,1,2),dx=hand.x-m.last.x,df=m.last.z-hand.z
 m.x+=scale*(cos(az)*dx-sin(az)*df)
 m.y+=scale*(sin(az)*dx+cos(az)*df)
 m.last=point(hand)
 m.peak=max(m.peak,travel(hand,m.base))
}
function begin(s,body){
 const m=s.queue.shift(),from=s.feet[m.i]
 s.move={...m,from,yaw:s.heading,centre:{x:body.x,y:body.y},safe:from,trail:[from]}
}
function release(s,time){
 const m=s.move
 if(!m||m.drop)return
 s.locks[sides[m.i]].release=time
 if(!m.lifted){s.move=null;return}
 m.drop={time,from:s.feet[m.i]}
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
 const {i,drop,quiet,trail}=s.move,f=s.feet[i]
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
  drop.from=s.feet[i]=approach(f,clear,1.2*dt)
  drop.time=time
  return
 }
 const h=travel(drop.from,safe)
 const t=min(1,(time-drop.time)/clamp(.18+h*.23,.18,.25))
 const target=approach(drop.from,safe,h*(h>.18?t:smooth(t)))
 const next=approach(f,target,1.2*dt)
 if(t>=1&&travel(next,safe)<1e-8){
  s.feet[i]={...safe,planted:true}
  s.move=null
  if(!quiet)out.landing=sides[i]
 }else s.feet[i]={...next,planted:false}
}

function desired(m,other,hand,{gain=1.3}){
 const {from,centre,yaw,base}=m
 const scale=clamp(gain,1,2),c=cos(yaw),sn=sin(yaw),side=from.side
 const turn=wrap((hand.yaw??0)-base.yaw)
 const angle=yaw+clamp(wrap(from.yaw-yaw)+clamp(turn,-toe,toe),-toe,toe)
 const f=-sn*m.x+c*m.y,r=side*(c*m.x+sn*m.y)
 const ahead=p=>-sn*(p.x-centre.x)+c*(p.y-centre.y)
 const across=p=>side*(c*(p.x-centre.x)+sn*(p.y-centre.y))
 const start=ahead(from),support=ahead(other)
 // Both limits are relative to the stance at take-off. Following the
 // moving waist here would let a held hand ratchet beyond 45 cm.
 const forward=range(f,max(-.38,support-.60)-start,min(.45,support+.60)-start)
 const clearance=.19+.208*max(0,side*sin(angle-yaw))+.208*max(0,-side*sin(other.yaw-yaw))
 const lateral=range(r,across(other)+clearance-across(from),.35-across(from))
 const auto=.05*smooth(clamp(hypot(forward,lateral)/.03,0,1))
 const up=auto+(hand.y-base.y)*scale
 const lift=clamp(stop(up,.30),0,.30)
 if(abs(f-forward)+abs(r-lateral)>.001||up>.30||abs(wrap(angle-from.yaw)-turn)>.001)m.limit=true
 return {x:from.x+c*side*lateral-sn*forward,y:from.y+sn*side*lateral+c*forward,
  yaw:angle,lift}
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
 const {ground=flat,canPlant}=input,m=s.move,{i,from}=m,name=sides[i]
 const f=s.feet[i],other=s.feet[1-i]
 m.limit=false
 const goal=desired(m,other,input[name],input)
 const dx=goal.x-f.x,dy=goal.y-f.y,d=hypot(dx,dy),length=1.2*dt
 let yaw=f.yaw+clamp(wrap(goal.yaw-f.yaw),-2.5*dt,2.5*dt)
 const span=from.side*((f.x-other.x)*cos(m.yaw)+(f.y-other.y)*sin(m.yaw))
 const inward=(span-.18)/.208-max(0,-from.side*sin(other.yaw-m.yaw))
 if(from.side*sin(yaw-m.yaw)>max(0,inward)){
  yaw=m.yaw+from.side*Math.asin(max(0,inward));m.limit=true
 }
 let x=f.x,y=f.y
 let site=sole(ground,x,y,yaw),height=site.lip,ceiling=min(other.z,site.h)+.30
 let riser=false
 // A slow display frame can cross a narrow obstacle. Test the entire
 // swept path, stopping on the near side. Raise the toe before a riser.
 const n=max(1,Math.ceil(min(length,d)/.018))
 for(let j=1;j<=n;j++){
  const k=min(1,length/(d||1))*j/n,u=f.x+k*dx,v=f.y+k*dy
  const next=sole(ground,u,v,yaw)
  if(!Number.isFinite(next.h)||abs(next.h-other.z)>.260001||next.lip>other.z+.260001||
     canPlant&&!canPlant(u,v)){
   m.limit=true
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
 const dest={side:from.side,x,y,yaw,z:min(height+goal.lift,ceiling),planted:false,level:site.level}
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
}

// Pass null for a missing hand. Only the active press can become a tap.
export function feetStep(s,input){
 const {time,body,blocked,reset}=input
 const dt=time-s.time
 const restart=!s.feet||reset||dt<0||dt>.25
 if(restart){
  s.target={x:body.x,y:body.y}
  s.move=s.velocity=null;s.locks={};s.down=[false,false];s.queue=[]
 }
 // The stance axes change with the contacts, never with a head turn
 // alone. The suit supplies both new contacts after a turn in place.
 if(restart||input.replant){
  s.feet=stance(input)
  s.heading=input.yaw??0
 }
 s.time=time
 const out={tap:null,landing:null,limit:null}
 const m=s.move,hand=m&&input[sides[m.i]]
 const lost=m&&!m.drop&&!hand
 if((blocked||lost)&&m){m.quiet=true;release(s,time)}
 for(const pending of s.queue){
  const name=sides[pending.i],h=input[name]
  if(blocked||lost||!h?.pressed){
   s.locks[name].release=time
   s.queue=s.queue.filter(q=>q!==pending)
  }else track(pending,h,input)
 }
 for(const [i,name] of sides.entries()){
  const h=input[name],down=!!h?.pressed
  if(down&&!s.down[i]&&!blocked&&!lost)press(s,i,h,time)
  s.down[i]=down
  const lock=s.locks[name]
  if(lock?.release!=null){
   lock.weight=1-smooth(clamp((time-lock.release)/.25,0,1))
   if(!lock.weight)delete s.locks[name]
  }
 }
 if(s.move&&!m.drop){
  track(m,hand,input)
  const elapsed=time-m.time,moved=m.peak>=.03-1e-10
  if(!hand.pressed){
   if(elapsed<=.25+1e-10&&!moved)out.tap=sides[m.i]
   release(s,time)
  }else if(moved||elapsed>.12){
   // Arm at 120 ms. While this can still be a tap, don't display
   // small tracker jitter as a step that would need to be undone.
   const twist=abs(wrap((hand.yaw??0)-m.base.yaw))
   if(m.lifted||moved||elapsed>.25&&(m.peak>.001||twist>.01)){
    m.lifted=true
    raise(s,out,input,dt)
   }
  }
 }
 if(s.move?.drop)lower(s,out,input,dt)
 const a=s.move
 if(blocked||lost||m?.quiet)s.target={x:body.x,y:body.y}
 else if(a?.lifted){
  const mid=middle(s.feet)
  s.target={x:(a.centre.x+mid.x)/2,y:(a.centre.y+mid.y)/2}
 }else if(out.landing)s.target=middle(s.feet)
 if(!a&&!input.wait&&s.queue.length&&distance(body,s.target)<=.05)begin(s,body)
 return {...out,feet:s.feet.slice(),target:s.target,locks:{...s.locks},
  active:s.move?sides[s.move.i]:null,yaw:s.heading}
}
