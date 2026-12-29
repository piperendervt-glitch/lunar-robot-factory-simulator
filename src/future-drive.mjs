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
  return {s:min(line[hi].s,line[lo].s+v[lo]*u+a*u*u/2),v:u>0&&t<duration?max(0,v[lo]+a*u):0}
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
