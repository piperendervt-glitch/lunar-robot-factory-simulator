// Ground contact is deliberately separate from the swept volume of the
// receiver. A rover can get between the diagonal outriggers to service it.
export const standingPark=t=>!!(t.ready||t.installedKg||t.fallen||t.foundation)
// Grab bar in the frame of the north-east bin, measured from the foot.
export const parkHandle={y:.941,z:.64}
export function parkContact(w,x,y,r=0,from,pad=0){
 const units=w.park?.units
 if(!units?.length)return
 for(const t of units){
  const X=x-t.x,Y=y-t.y
  if(Math.abs(X)>(t.fallen?40:5)+r||Math.abs(Y)>(t.fallen?40:5)+r||!standingPark(t))continue
  const d=clearance(t,X,Y,pad)
  if(d<r&&(!from||d<clearance(t,from.x-t.x,from.y-t.y)))return t
 }
}
function clearance(t,x,y,pad=0){
 const a=Math.abs(x),b=Math.abs(y),u=Math.min(4,(a+b)/2)
 const d=Math.min(Math.hypot(x,y)-1.35,Math.hypot(a-4,b-4)-1.04,Math.hypot(a-u,b-u)-.2)
 if(!t.fallen)return d
 const l=x*t.fallX+y*t.fallY,v=Math.abs(y*t.fallX-x*t.fallY)
 // A clearance preview may straddle the abrupt start of a fallen panel.
 // Only that broad search includes pad. Physical contacts use l >= 4.
 return Math.min(d,Math.hypot(l-Math.max(0,Math.min(l,t.reach)),v)-(t.panels&&l>=4-pad?6.2:1))
}
export const parkFootprint=(w,x,y,r=0)=>!!parkContact(w,x,y,r)
export const parksAndTowers=w=>w.park?.units.length?[...(w.winter?.towers||[]),...w.park.units]:w.winter?.towers||[]
export function parkObstacles(w){
 const list=[]
 for(const t of w.park?.units||[])if(standingPark(t)){
  list.push({...t,radius:1.35})
  for(const dx of [-1,1])for(const dy of [-1,1]){
   list.push({x:t.x+4*dx,y:t.y+4*dy,radius:1.04})
   for(let i=1;i<=3;i++)list.push({x:t.x+i*dx,y:t.y+i*dy,radius:.55})
  }
  if(t.fallen)for(let l=2;l<=t.reach+1;l+=2)
   list.push({x:t.x+l*t.fallX,y:t.y+l*t.fallY,radius:t.panels&&l>=4?6.2:1})
 }
 return list
}
// Rectangles in the plane normal to the sun, in metres along east-of-ray
// and upwards. Installation works from the middle out, four to a row.
const full=[[0,6,10,30]]
export function panelSections(t){
 const n=t.panels??40
 if(n===40)return full
 const k=n%4,z=30-2*Math.floor(n/4),rows=z<30?[[0,6,z,30]]:[]
 if(k)rows.push([k===2?0:1.5,1.5*k,z-2,z])
 return rows
}
// Panel plane used by the rover, terrain receivers and deck ray tests.
export function parkShade(w,x,y,z,sun){
 if(!w.park?.units.length)return false
 const c=Math.hypot(sun.x,sun.y)
 if(!c)return false
 const a=sun.x/c,b=sun.y/c
 for(const t of w.park.units){
  if(t.fallen||!t.panels&&!t.ready)continue
  const u=t.x+20*(t.tiltX||0)-x,v=t.y+20*(t.tiltY||0)-y
  const d=u*a+v*b+1.2
  if(d<=0||Math.abs(u*b-v*a)>6)continue
  const h=z+d*sun.z/c-t.baseZ
  for(const [mid,r,low,high] of panelSections(t))
   if(h<=high&&h>=low&&Math.abs(v*a-u*b-mid)<=r)return true
 }
 return false
}
