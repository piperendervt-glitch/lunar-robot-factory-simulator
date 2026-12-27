// Unpaved links have their own cross sections. They do not consume
// swaths from the 10 km of fired paving.
const {hypot,atan2,floor,min,max,abs}=Math
export function lane(width,vertices){
 let s=0,yaw
 const points=vertices.map(([x,y,z],i)=>{
  if(i){
   const [a,b]=vertices[i-1]
   s+=hypot(x-a,y-b)
   yaw=atan2(y-b,x-a)
  }else yaw=atan2(vertices[1][1]-y,vertices[1][0]-x)
  return {x,y,z,s,yaw}
 })
 return {width,points}
}

// A level stop line at the cross street, a short flat apron at the
// door and a constant grade between. Keep each two-door floor level
// across its full width. Only intervening stretches of the trunk rise.
export function streets(homes,hall,terraces,west,rideAt){
 const lanes=[],marks=[]
 const add=(width,...vertices)=>{
  const link=lane(width,vertices)
  lanes.push(link)
  return link
 }
 const east=add(9,[652,-2118,west[0].z],[657,-2118,west[0].z],[664,-2118,-194.1],
  [688,-2118,-195.6],[700,-2118,-197.4],[724,-2118,-198.3])
 const level=x=>x<=652?rideAt(652-x,west).z:rideAt(x-652,east.points).z
 function spur(x,y,z,width,flat){
  const end=-2113
  const link=add(width,[x,y,z],[x,y-flat,z],[x,end,level(x)],[x,end-5,level(x)])
  link.junction=level
  return link
 }
 const frontage=q=>q.y-q.length/2
 for(const h of homes)if(h.rover){
  const dock=spur(h.x,frontage(h),h.z,7,14)
  for(const side of [-1,1])for(const s of [9,14,19]){
   const a=rideAt(s,dock.points)
   marks.push({x:a.x+side*4.17,y:a.y})
  }
 }
 spur(hall.x,frontage(hall),hall.z,14,2)
 for(const r of terraces)if(r.tier===1){
  for(let x=r.x-r.width/2+3;x<r.x+r.width/2;x+=6){
   const dock=x===448||x===516||x===578
   const t=spur(x,frontage(r),r.z,dock?7:6,r.x===451||r.x===519||r.x===575?9:2)
   t.garage=true
  }
 }
 const step=i=>{
  const p=homes[i]
  return [p.x,frontage(p)-5.6,p.z]
 }
 const walk=(...v)=>add(2,...v)
 walk(step(0),[700,-2073,-189],[704,-2073,-189],[711,-2066,-189.31],step(1))
 walk(step(1),[742,-2066,-190.5],[763,-2066,-191.72],step(2))
 walk(step(3),step(4))
 walk(step(4),step(5))
 const loading=y=>-198+(level(525)+198)*(-2082-y)/31
 const crossing=walk(step(6),[535,-2092.9,-197.22],[535,-2094,-197.22],[533.9,-2094,-197.22],
  [525,-2094,loading(-2094)])
 crossing.merge=loading
 walk(step(9),[526.1,-1940.6,-175],step(10))
 walk(step(11),[524,-1937.5,-175],[525,-1937.5,-175],step(10))
 const track=add(4,[552,-2169,-200.105],[609,-2169,-197.882])
 track.service=true
 // A quarter circle turns the service cart into the cross street
 // west of the pressure vessels. Retain two metres of inside shoulder.
 const curve=Array.from({length:13},(_,i)=>{
  const a=i*Math.PI/24
  return [552-12*Math.sin(a),-2157-12*Math.cos(a),-200.105]
 })
 add(4,...curve)
 const tie=add(4,curve.at(-1),[540,-2154,-200.105],[540,-2123,level(540)],[540,-2118,level(540)])
 tie.junction=level
 return {lanes,laneLights:marks}
}

// Index only the part of a link visible to each patch of the survey.
// At a tee the approach takes up the gradient across the trunk over
// the complete descent, avoiding a lip beside the outer tyre.
export function passageBed(lanes){
 const index=new Map(),key=(x,y)=>floor(x/16)+floor(y/16)*512
 for(const {width,points,junction,service,merge} of lanes){
  if(service)continue
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],l=b.s-a.s,w=width/2
   const part={a,b,l,w,c:(b.x-a.x)/l,s:(b.y-a.y)/l,junction:i>=2&&junction,tie:i===3,
    merge:i===points.length-1&&merge}
   const reach=w+9
   for(let x=floor((min(a.x,b.x)-reach)/16);x<=floor((max(a.x,b.x)+reach)/16);x++)
    for(let y=floor((min(a.y,b.y)-reach)/16);y<=floor((max(a.y,b.y)+reach)/16);y++){
     const k=x+512*y
     if(!index.has(k))index.set(k,[])
     index.get(k).push(part)
    }
  }
 }
 return (x,y,z)=>{
  const parts=index.get(key(x,y))
  if(!parts)return z
  let best=9,level
  for(const {a,b,l,w,c,s,junction,tie,merge} of parts){
   const u=x-a.x,v=y-a.y,d=u*c+v*s,t=min(1,max(0,d/l))
   const side=v*c-u*s,offset=max(0,abs(side)-w)
   if(offset>best)continue
   const gap=Math.sqrt((d-l*t)**2+offset*offset)
   if(gap>=best)continue
   best=gap
   if(z===undefined&&best<=.01)return true
   level=a.z+t*(b.z-a.z)
   if(junction)level+=(tie?1:t)*(junction(x)-b.z)
   if(merge)level+=t*(merge(y)-b.z)
  }
  if(z===undefined)return false
  if(best===9)return z
  const t=min(1,best/4),weight=1-t*t*(3-2*t)
  return z+(level-z)*weight
 }
}
