// Read-only geometry for the surface camera and two schematic views.
// A station only reports surveyed plan coordinates, never the height field.
export const inkFor=line=>line.fault?'#ff8068':({
 road:'#c3b7a3',rail:'#ffb45e',rope:'#f39fd4',pipe:'#65d8ff',grid:'#e4eb76',driver:'#ffd071'
})[line.kind]

export function planPoints(points){
 const plan=[]
 for(let i=0;i<points.length;i++){
  const p=points[i],a=points[i-1],b=points[i+1]
  if(a&&b&&Math.abs((p.x-a.x)*(b.y-p.y)-(p.y-a.y)*(b.x-p.x))<1e-7&&
   (p.x-a.x)*(b.x-p.x)+(p.y-a.y)*(b.y-p.y)>0)continue
  plan.push({x:p.x,y:p.y,s:p.s})
 }
 return plan
}

export function routeAt(points,s){
 let lo=0,hi=points.length-1
 while(lo+1<hi){
  const i=(lo+hi)>>1
  if(points[i].s<s)lo=i
  else hi=i
 }
 const a=points[lo],b=points[hi],t=Math.min(1,Math.max(0,(s-a.s)/(b.s-a.s||1)))
 const x=b.x-a.x,y=b.y-a.y,z=(b.z??0)-(a.z??0)
 return {x:a.x+t*x,y:a.y+t*y,z:(a.z??0)+t*z,s,
  az:Math.atan2(y,x),pitch:Math.atan2(z,Math.hypot(x,y))}
}

export function laidRoute({points,built}){
 if(!points?.length||!built)return []
 if(built>=points.at(-1).s)return points
 const first=points.slice(0,points.findIndex(p=>p.s>=built))
 first.push(routeAt(points,built))
 return first
}
