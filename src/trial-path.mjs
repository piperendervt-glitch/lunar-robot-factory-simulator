// The guided tour in the visitors' tender. One closed drive in two halves:
// from the stop to the gate of pad 3, and from there back to the stop.
// Chainage continues that of the approach road, so a wheel never runs back.
import {plan,rideAt} from './future-plan.mjs'
import {carriage} from './future-suspension.mjs'
import {riderMotion} from './future-rider-motion.mjs'

const {PI,sin,cos,sqrt,min,max,hypot,ceil}=Math
export const cruise=15/3.6
// Lunar weight holds a loose tyre to about 1 m/s² sideways. Keep under it.
const grip=.7,pull=.7
const from=plan.route.at(-1).s

function survey(start){
 const line=[{...start}]
 const api={line,
  go(length,turn=0){
   const a=line.at(-1),n=max(1,ceil(length/.5))
   for(let i=1;i<=n;i++){
    const u=i/n,b=turn*u/2,d=length*u*(b?sin(b)/b:1)
    line.push({x:a.x+d*cos(a.yaw+b),y:a.y+d*sin(a.yaw+b),z:0,yaw:a.yaw+2*b,s:a.s+length*u,k:turn/length})
   }
   return api
  },
  // Drive straight until the road at right angles is one radius away.
  to(x,y,radius,turn){
   const a=line.at(-1),d=(x-a.x)*cos(a.yaw)+(y-a.y)*sin(a.yaw)-(turn?radius:0)
   if(d>1e-6)api.go(d)
   if(turn)api.go(radius*PI/2,turn*PI/2)
   return api
  },
  // Change to a parallel line, `left` metres over, within `length`.
  shift(length,left){
   const a=line.at(-1),n=ceil(length/.5)
   let s=a.s,x=0,y=0
   for(let i=1;i<=n;i++){
    const u=i/n,v=length*u,w=left*(u*u*u*(10+u*(6*u-15))),slope=left/length*30*u*u*(1-u)**2
    s+=hypot(v-x,w-y);x=v;y=w
    const bend=left/length**2*60*u*(1-u)*(1-2*u)
    line.push({x:a.x+v*cos(a.yaw)-w*sin(a.yaw),y:a.y+v*sin(a.yaw)+w*cos(a.yaw),z:0,yaw:a.yaw+Math.atan(slope),s,k:bend})
   }
   // A straight road again, without the last rounding of the heading.
   line.at(-1).yaw=a.yaw
   return api
  }}
 return api
}
const {stop}=plan,left=1,right=-1
// Three excavators stand on the ramp with their noses at the west road.
// Pass them on their left with one metre between.
const pass=647.4
function outward(){
 return survey({x:stop.x,y:stop.y,z:stop.z,yaw:stop.yaw,s:from,k:0})
  .go(6*PI,PI).to(652,-2184).shift(24,652-pass).to(pass,-2118,7,left)
  .to(350,-2118,7,right).to(350,-1550,7,left).to(192,-1550,7,right).to(192,-1493)
}
function homeward(start){
 return survey(start)
  .to(192,-1452).go(7*PI/2,-PI/2).go(7*PI*1.5,PI*1.5)
  .to(192,-1550,7,left).to(350,-1550,7,right).to(350,-2118,7,left)
  .to(pass,-2118,7,right).to(pass,-2160).shift(24,-(pass-stop.x)).to(stop.x,stop.y)
}

// Fastest admissible speed at every chainage, then the clock along it.
function timed(line,halts){
 const n=line.length,v=line.map(p=>min(cruise,p.k?sqrt(grip/Math.abs(p.k)):cruise)),wait=new Array(n).fill(0)
 v[0]=v[n-1]=0
 for(const h of halts){
  const s=h.s
  let i=0
  while(line[i].s<s)i++
  v[i]=0;wait[i]=h.wait;h.at=i
 }
 for(let i=1;i<n;i++)v[i]=min(v[i],sqrt(v[i-1]**2+2*pull*(line[i].s-line[i-1].s)))
 for(let i=n-2;i>=0;i--)v[i]=min(v[i],sqrt(v[i+1]**2+2*pull*(line[i+1].s-line[i].s)))
 const clock=[0]
 for(let i=1;i<n;i++)clock[i]=clock[i-1]+wait[i-1]+2*(line[i].s-line[i-1].s)/(v[i]+v[i-1])
 for(const h of halts)h.time=clock[h.at]
 return {duration:clock[n-1],at(t){
  t=max(0,min(clock[n-1],t))
  let lo=0,hi=n-1
  while(lo+1<hi){const m=(lo+hi)>>1;if(clock[m]<=t)lo=m;else hi=m}
  // Constant acceleration within the interval, after any halt at its start.
  const u=max(0,t-clock[lo]-wait[lo]),d=clock[hi]-clock[lo]-wait[lo],a=(v[hi]-v[lo])/d
  return {s:min(line[hi].s,line[lo].s+v[lo]*u+a*u*u/2),v:u>0&&t<clock[n-1]?max(0,v[lo]+a*u):0}
 }}
}

// The point on this half of the drive nearest a place beside the road.
function near(line,x,y){
 return line.reduce((a,b)=>hypot(a.x-x,a.y-y)<hypot(b.x-x,b.y-y)?a:b).s
}
function half(line,marks){
 const cues=marks.map(m=>({...m,s:near(line,...m.by)}))
 const halts=cues.filter(m=>m.wait)
 const time=timed(line,halts),body=carriage(line)
 // The first pose must equal the last one of the drive before it.
 for(const c of cues)if(c.wait)c.t=c.time
 for(const c of cues)if(!c.wait){
  let lo=0,hi=time.duration
  for(let i=0;i<40;i++){const m=(lo+hi)/2;if(time.at(m).s<c.s)lo=m;else hi=m}
  c.t=hi
 }
 cues.sort((a,b)=>a.t-b.t)
 const crew=riderMotion(t=>time.at(t).s,time.duration,0,false,line,body.chassis)
 return {line,cues,duration:time.duration,end:line.at(-1),
  // The place alone, for looking ahead along the timetable.
  sample(t){return rideAt(time.at(t).s,line)},
  car(t){
   const {s,v}=time.at(t),p=body.suspension(s)
   p.crew=crew(t);p.v=v;p.line=line;p.at=body.suspension
   return p
  }}
}
const out=outward().line
export const drives=[
 half(out,[
  {id:'tour-works',by:[646,-2216]},
  {id:'tour-rail',by:[652,-2199]},
  {id:'tour-diggers',by:[pass,-2158]},
  {id:'tour-hall',by:[633,-2118],wait:17},
  {id:'tour-domes',by:[582,-2118],wait:16},
  {id:'tour-terraces',by:[520,-2118]},
  {id:'tour-print',by:[446,-2118]},
  {id:'tour-driver',by:[350,-1995],wait:15},
  {id:'tour-homes',by:[350,-1880]},
  {id:'tour-tanks',by:[350,-1650],wait:16},
  {id:'tour-pads',by:[262,-1550]}
 ]),
 half(homeward({...out.at(-1)}).line,[
  {id:'tour-lander',by:[192,-1460]},
  {id:'tour-sun',by:[262,-1550]},
  {id:'tour-control',by:[350,-1720]},
  {id:'tour-people',by:[350,-1960]},
  {id:'tour-earth',by:[430,-2118]},
  {id:'tour-end',by:[600,-2118]}
 ])
]
