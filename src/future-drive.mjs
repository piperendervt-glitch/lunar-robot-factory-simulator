// Courses for the visitors' tender: the centre line, and the clock along it.
// Nothing here knows the site, so the survey itself can draw a road with it.
const {PI,sin,cos,atan,sqrt,min,max,ceil}=Math
export const cruise=15/3.6
// Lunar weight holds a loose tyre to about 1 m/s² sideways. Keep under it.
export const grip=.7,pull=.7
// Four seconds of uniform acceleration away from the airlock.
export const launch=cruise/4

export function survey(start){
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
    s+=Math.hypot(v-x,w-y);x=v;y=w
    const bend=left/length**2*60*u*(1-u)*(1-2*u)
    line.push({x:a.x+v*cos(a.yaw)-w*sin(a.yaw),y:a.y+v*sin(a.yaw)+w*cos(a.yaw),z:0,yaw:a.yaw+atan(slope),s,k:bend})
   }
   // A straight road again, without the last rounding of the heading.
   line.at(-1).yaw=a.yaw
   return api
  }}
 return api
}

// A uniform cubic B-spline replaces the step from straight to circular
// steering. The survey still fixes the road and all stops. Extrapolate
// its first and last tangents so a change of leg cannot move the seat.
const courses=new WeakMap()
export function drivingLine(line,axle,halfTrack){
 const start=line[0],end=line.at(-1),n=ceil((end.s-start.s)/1.9),ds=(end.s-start.s)/n
 const controls=[]
 let j=0
 for(let i=0;i<=n;i++){
  const s=start.s+ds*i
  while(j<line.length-2&&line[j+1].s<s)j++
  const a=line[j],b=line[j+1],d=b.s-a.s,u=(s-a.s)/d,v=1-u
  // Hermite interpolation keeps long survey chords out of the steering.
  const sample=(k,f)=>a[k]+(b[k]-a[k])*u*u*(3-2*u)+d*u*v*(v*f(a.yaw)-u*f(b.yaw))
  controls.push({x:sample('x',cos),y:sample('y',sin)})
 }
 // Keep the surveyed heading at every boarding point. Even the first
 // departure at s=0 has a small bend in its first interpolated chord.
 if(n>1){
  const dx=start.x+ds*cos(start.yaw)-controls[1].x,dy=start.y+ds*sin(start.yaw)-controls[1].y
  for(let i=1;i<min(n-1,7);i++){
   const u=(i-1)/6,f=i*(1-u)**2*(1+2*u)
   controls[i].x+=dx*f;controls[i].y+=dy*f
  }
 }
 const extend=(a,b)=>({x:2*a.x-b.x,y:2*a.y-b.y})
 controls.unshift(extend(controls[0],controls[1]))
 controls.push(extend(controls.at(-1),controls.at(-2)))
 function spline(i,t){
  const a=controls[i],b=controls[i+1],c=controls[i+2],d=controls[i+3],u=1-t
  const position=k=>b[k]+((a[k]-b[k])*u**3+(c[k]-b[k])*(4-6*u*u+3*u**3)+(d[k]-b[k])*t**3)/6
  const speed=k=>((b[k]-a[k])*u*u+(c[k]-b[k])*(1+2*t*u)+(d[k]-c[k])*t*t)/2
  const accel=k=>(a[k]-2*b[k]+c[k])*u+(b[k]-2*c[k]+d[k])*t
  const x=speed('x'),y=speed('y'),v=Math.hypot(x,y)
  const k=(x*accel('y')-y*accel('x'))/v**3
  return {x:position('x'),y:position('y'),yaw:Math.atan2(y,x),v,k}
 }
 // Integrate distance along both wheel paths as well as the centre.
 // A symmetric pair of steering axles gives equal travel front and rear.
 const stations=[{s:start.s,left:start.left??start.s,right:start.right??start.s}]
 const factor=(k,y)=>Math.hypot(1-y*k,axle*k)
 const knots=Array.from({length:n},(_,i)=>spline(i,0))
 function distance(i,t,c=spline(i,t)){
  const a=knots[i],b=spline(i,t/2)
  const travel=y=>t/6*(a.v*factor(a.k,y)+4*b.v*factor(b.k,y)+c.v*factor(c.k,y))
  const p=stations[i]
  return {s:p.s+t/6*(a.v+4*b.v+c.v),left:p.left+travel(halfTrack),right:p.right+travel(-halfTrack)}
 }
 for(let i=0;i<n;i++)stations.push(distance(i,1))
 function sample(i,t,yaw){
  const p=spline(i,t),d=distance(i,t,p)
  p.yaw+=2*PI*Math.round((yaw-p.yaw)/(2*PI))
  return {x:p.x,y:p.y,yaw:p.yaw,curvature:p.k,...d}
 }
 const result=line.map(p=>{
  const u=(p.s-start.s)/ds,i=min(n-1,Math.floor(u)),q=sample(i,u-i,p.yaw)
  // Keep the unpaved approach's launch clock shared with the soil pass.
  return {...p,...q,k:p.k===undefined?undefined:Math.max(Math.abs(p.k),Math.abs(q.curvature))}
 })
 courses.set(result,(s,yaw)=>{
  let lo=0,hi=n
  while(hi>lo+1){const mid=lo+hi>>1;if(stations[mid].s<=s)lo=mid;else hi=mid}
  let t=(s-stations[lo].s)/(stations[hi].s-stations[lo].s)
  // One Newton correction inverts the arc length. Only the final
  // sample needs the two wheel integrals.
  const v=spline(lo,t).v
  t+=(s-(stations[lo].s+t/6*(knots[lo].v+4*spline(lo,t/2).v+v)))/v
  return sample(lo,t,yaw)
 })
 return result
}
export function drivingPoint(line,s,yaw){
 return courses.get(line)?.(s,yaw)
}

// Fastest admissible speed at every chainage, then the clock along it.
// `away` is the acceleration from the very first standstill.
export function timed(line,halts=[],away=pull){
 const n=line.length,v=line.map(p=>min(cruise,p.k?sqrt(grip/Math.abs(p.k)):cruise)),wait=new Array(n).fill(0)
 v[0]=v[n-1]=0
 for(const h of halts){
  let i=0
  while(i<n-1&&line[i].s<h.s)i++
  v[i]=0;wait[i]=h.wait;h.at=i
 }
 for(let i=1,a=away;i<n;i++){
  const free=sqrt(v[i-1]**2+2*a*(line[i].s-line[i-1].s))
  if(free>=v[i])a=pull
  v[i]=min(v[i],free)
 }
 for(let i=n-2;i>=0;i--)v[i]=min(v[i],sqrt(v[i+1]**2+2*pull*(line[i+1].s-line[i].s)))
 const clock=[0]
 for(let i=1;i<n;i++)clock[i]=clock[i-1]+wait[i-1]+2*(line[i].s-line[i-1].s)/(v[i]+v[i-1])
 for(const h of halts)h.time=clock[h.at]
 const duration=clock[n-1]
 function at(t){
  t=max(0,min(duration,t))
  let lo=0,hi=n-1
  while(lo+1<hi){const m=(lo+hi)>>1;if(clock[m]<=t)lo=m;else hi=m}
  // Constant acceleration within the interval, after any halt at its start.
  const u=max(0,t-clock[lo]-wait[lo]),d=clock[hi]-clock[lo]-wait[lo],a=(v[hi]-v[lo])/d
  return {s:min(line[hi].s,line[lo].s+v[lo]*u+a*u*u/2),v:t<duration?max(0,v[lo]+a*u):0}
 }
 // The moment at which a chainage is first reached.
 function when(s){
  let lo=0,hi=n-1
  while(lo+1<hi){const m=(lo+hi)>>1;if(line[m].s<s)lo=m;else hi=m}
  let a=clock[lo],b=clock[hi]
  for(let i=0;i<40;i++){const m=(a+b)/2;if(at(m).s<s)a=m;else b=m}
  return b
 }
 return {duration,at,when}
}
