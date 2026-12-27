// Horizontal geometry in local XR metres (x right, -z forward).
const tau=2*Math.PI
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const bearing=(dx,dz)=>Math.atan2(-dx,-dz)
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

export function inside(p,points){
 let yes=false,a=points.at(-1)
 for(const b of points){
  if((a.z>p.z)!==(b.z>p.z)&&p.x<a.x+(p.z-a.z)*(b.x-a.x)/(b.z-a.z))yes=!yes
  a=b
 }
 return yes
}
function nearest(p,a,b){
 const x=b.x-a.x,z=b.z-a.z,t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1)
 return {x:a.x+x*t,z:a.z+z*t}
}
function clearance(p,points){
 let d=Infinity,a=points.at(-1)
 for(const b of points){
  d=Math.min(d,distance(p,nearest(p,a,b)))
  a=b
 }
 return inside(p,points)?d:-d
}
// A polygon's centroid can lie in the cut-out of a concave room.
// In that case use an interior point with room to turn.
export function roomPolygon(points){
 if(!points||points.length<3)return null
 let area=0,x=0,z=0,a=points.at(-1)
 for(const b of points){
  const cross=a.x*b.z-a.z*b.x
  x+=(a.x+b.x)*cross;z+=(a.z+b.z)*cross;area+=cross
  a=b
 }
 if(!Number.isFinite(area)||Math.abs(area)<1e-6)return null
 let center={x:x/(3*area),z:z/(3*area)}
 if(!inside(center,points)){
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  const u=Math.min(...xs),v=Math.min(...zs),w=Math.max(...xs)-u,h=Math.max(...zs)-v
  let best=0
  for(let i=1;i<16;i++)for(let j=1;j<16;j++){
   const p={x:u+w*i/16,z:v+h*j/16},d=clearance(p,points)
   if(d>best){center=p;best=d}
  }
  if(!best)return null
 }
 return {center,points}
}
export function squareRoom({x,z},size){
 const r=size/2
 return roomPolygon([{x:x-r,z:z-r},{x:x+r,z:z-r},{x:x+r,z:z+r},{x:x-r,z:z+r}])
}
// XRRigidTransform.matrix is column-major. Do not assume a level floor
// or that the room's long side is parallel to the local axes.
export function floorRoom(geometry,m){
 if(!m||!(geometry?.length>2))return null
 return roomPolygon(Array.from(geometry,({x,y=0,z})=>({
  x:m[0]*x+m[4]*y+m[8]*z+m[12],z:m[2]*x+m[6]*y+m[10]*z+m[14]
 })))
}
// Test the entire look-ahead segment, including convex tips protruding
// into the path. Ignore a nearby boundary when travelling away from it.
function approaching(p,v,points){
 const end={x:p.x+.5*v.x,z:p.z+.5*v.z}
 let a=points.at(-1)
 for(const b of points){
  const q=nearest(p,a,b)
  if((q.x-p.x)*v.x+(q.z-p.z)*v.z>1e-8){
   const n=nearest(end,a,b)
   if(distance(p,q)<=.45||distance(end,n)<=.45||
     distance(a,nearest(a,p,end))<=.45||distance(b,nearest(b,p,end))<=.45)return true
   const cross=t=>(b.x-a.x)*(t.z-a.z)-(b.z-a.z)*(t.x-a.x)
   if(cross(p)*cross(end)<=0){
    const k=cross(p)/(cross(p)-cross(end))
    const hit={x:p.x+k*(end.x-p.x),z:p.z+k*(end.z-p.z)}
    if(distance(hit,nearest(hit,a,b))<1e-6)return true
   }
  }
  a=b
 }
 return false
}

// Signed accumulated real rotation selects one of two routes to centre.
// Returning to the starting angle exactly undoes the added rotation.
export function turnAngle(real,toCenter){
 const sign=real<0?-1:1
 const target=clamp((tau+sign*wrap(toCenter))%tau,tau/3,2*tau/3)
 const progress=Math.min(1,Math.abs(real)/target)
 return {extra:sign*progress*(tau-target),progress,target}
}
export function steerRoom(s,{room,head,v,speed,distance,dyaw}){
 const toward=room&&bearing(room.center.x-head.x,room.center.z-head.z)
 const heading=bearing(v.x,v.z)
 if(!s.turn&&room&&speed>.06&&approaching(head,v,room.points)){
  s.turn={x:head.x,z:head.z,v,heading,goal:toward-head.yaw,real:0,extra:0}
  dyaw=0
 }
 if(s.turn){
  const t=s.turn
  t.real+=dyaw
  const retreat=Math.sin(t.heading)*(head.x-t.x)+Math.cos(t.heading)*(head.z-t.z)
  if(!room||Math.abs(t.real)<Math.PI/4&&(retreat>.08||!approaching(t,t.v,room.points))){
   s.turn=null
   return {rotation:0-t.extra,freeze:false,cancel:true}
  }
  const {extra,progress}=turnAngle(t.real,t.goal)
  const rotation=extra-t.extra
  t.extra=extra
  if(progress===1)s.turn=null
  return {rotation,freeze:true,turn:s.turn&&{heading:t.heading,progress}}
 }
 if(!room||speed<=.06)return {rotation:0}
 // Positive az adds a leftward *visible* turn. A person keeping a
 // straight virtual course compensates by walking to the right.
 const side=Math.sin(toward-heading)
 if(Math.abs(side)>1e-6)s.side=Math.sign(side)
 const bend=-(s.side||1)*distance/22
 // Reward a real turn towards the centre with a longer physical arc.
 // No gain at rest, so a look away and back cannot accumulate yaw.
 const gain=dyaw*(s.side||1)>0?.67:1.24
 return {rotation:bend+(gain-1)*dyaw}
}
