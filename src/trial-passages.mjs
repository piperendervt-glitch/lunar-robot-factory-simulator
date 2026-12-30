// Walkable axes of the pressurised cross passages. The terminals of a
// connecting tube meet a landing at each end. Unfold the short elbows at
// the depot into a straight run, retaining each chord's rise and length.
import {annexStops,office,deck} from './trial-annex.mjs'
import {plan} from './future-plan.mjs'
import {doors} from './trial-doors.mjs'

const half=1.06
export const wall=half
const {abs,hypot,atan2,PI}=Math
const name=['Indoor passage · homes and greenhouses','連絡通路　住まい・温室']
export const rearRails=[-.56,.56].map(x=>[x,11.63,1.1,2])
export const rearSpawn={x:0,y:10.48,z:0,yaw:-PI/2}
export const domeRail=[-1.78,-11.57,1.2,2]
// Two high front sills have no walkable exterior landing. The eight
// sealed crop cylinders have a lamp window rather than an EVA hatch.
export const indoorOnly=[
 ...[2,3].map(i=>({room:'home',stop:'H'+i,name:['Home '+i,i+' 号棟（住まい）']})),
 ...plan.greenhouses.map((p,i)=>({room:'crop',stop:'G'+(i+1),name:['Greenhouse '+(i+1),'温室 '+(i+1)]}))
]
const moon=['Outside · lunar surface','外の月面']
export function roomExits(d,room,arrival){
 const out={name:moon,to:null,out:d.out,rails:[[...room.grip,2]]}
 const inside={name:[d.name[0]+' · '+name[0],d.name[1].replace(/（.*/,'')+'　'+name[1]],to:{room:arrival?'arrival-passage':'passage',name,at:d.stop}}
 if(d.room==='crop')return [{...inside,rails:[[...room.grip,2]]}]
 if(d.room==='home')return [...d.out?[out]:[],{...inside,rails:rearRails}]
 const [x,y,z]=d.back[1],grip=room.grip
 out.rails=[d.back[1]]
 return [out,{...inside,rails:[[x+domeRail[0]-grip[0],y+domeRail[1]-grip[1],z+domeRail[2]-grip[2],2]]}]
}
export function passages(terminal){
 const nodes=[],runs=[],exits=[],ports=new Map()
 function hub(x,y,z){
  const n={x,y,z,ways:[]}
  nodes.push(n)
  return n
 }
 function join(a,b){
  const length=hypot(b.x-a.x,b.y-a.y)
  const dx=(b.x-a.x)/length,dy=(b.y-a.y)/length
  const distance=hypot(length-2*half,b.z-a.z)+2*half
  a.ways.push({dx,dy,to:b,distance})
  b.ways.push({dx:-dx,dy:-dy,to:a,distance})
  runs.push({a,b,dx,dy,length})
  return b
 }
 function stop(a,id,dx,dy){
  const door=id==='PAD 3'?terminal:doors.find(d=>d.stop===id)??indoorOnly.find(d=>d.stop===id)??annexStops.find(d=>d.stop===id)
  if(!door)throw Error('No room for '+id)
  const to=id==='PAD 3'?{...door,at:'tube'}:{...door,at:'passage'}
  const rails=[-.57,.57].map(t=>[a.x+dx*(half-.18)-dy*t,a.y+dy*(half-.18)+dx*t,a.z+1.1,2])
  const exit={name:door.name,to,rails,id}
  exits.push(exit)
  a.ways.push({dx,dy,exit})
  ports.set(id,a)
 }
 const [west,,,,east]=plan.hubs
 const origin=west.z
 const w=hub(0,0,0),hall=join(w,hub(office.x-west.x,0,office.z-origin))
 const e=join(hall,hub(east.x-west.x,0,east.z-origin))
 stop(hall,'B1',0,1)
 // Route below the west service yard and turn beyond the housing.
 // The final stop is the lower landing of the vacuum lift, not the
 // high handling deck of the kiln.
 const below=join(w,hub(-75,0,-24))
 const bend=join(below,hub(-75,deck.y-west.y,-24))
 stop(join(bend,hub(deck.x-west.x,bend.y,-24)),'B2',-1,0)
 // The hall connects both runs. The upper crossing rises above the
 // depot aisle. Its elbows have no exits, only a change of gradient.
 for(const [start,side,base] of [[w,-1,0],[e,1,17]]){
  function branch(a,i,id){
   const link=plan.links[base+i]
   // At the west grow house the port is almost directly underneath
   // the hub. Include the internal access ramp in this short span.
   const span=hypot(link.a.x-link.b.x,link.a.y-link.b.y)+(id==='G4'?8:0)
   const b=join(a,hub(a.x+side*span,a.y,link.b.z-origin))
   stop(b,id,0,1)
   return b
  }
  let n=start
  for(const i of [1,5,6,7,8]){
   const {b}=plan.links[base+i]
   n=join(n,hub(n.x,b.y-west.y,b.z-origin))
   if(i===1){
    const first=branch(n,2,side<0?'H7':'H1')
    if(side>0)branch(branch(first,3,'H2'),4,'H3')
   }
  }
  if(side<0){
   const ten=branch(n,9,'H10')
   branch(ten,10,'H11')
   if(terminal)stop(ten,'PAD 3',0,-1)
  }else branch(branch(branch(n,9,'H4'),10,'H5'),11,'H6')
  const upper=plan.links[base+12]
  n=join(n,hub(n.x,n.y+hypot(upper.b.y-upper.a.y,upper.b.x-upper.a.x),upper.b.z-origin))
  for(let i=0;i<4;i++)n=branch(n,13+i,'G'+(side<0?4-i:5+i))
 }
 // The two glazed domes have no exposed tube. Assume a buried
 // service gallery from the west trunk, ending at the entrance lifts.
 const [g9,g10]=plan.domes
 const crossing=join(w,hub(0,g10.y-west.y,-19))
 stop(join(crossing,hub(g9.x-west.x,crossing.y,-19)),'G9',1,0)
 stop(join(crossing,hub(g10.x-west.x,crossing.y,-19)),'G10',-1,0)
 function door(id){
  const a=ports.get(id),dir=a.ways.find(w=>w.to)
  return {x:a.x,y:a.y,z:a.z,yaw:atan2(dir.dy,dir.dx)}
 }
 function support(x,y){
  for(const p of nodes)if(abs(x-p.x)<=half&&abs(y-p.y)<=half)return p.z
  for(const {a,b,dx,dy,length} of runs){
   const s=(x-a.x)*dx+(y-a.y)*dy
   if(s>=half-1e-7&&s<=length-half+1e-7&&abs((y-a.y)*dx-(x-a.x)*dy)<=half)
    return a.z+(b.z-a.z)*(s-half)/(length-2*half)
  }
  return null
 }
 const ground={support,solid(x,y,z,r){
  const d=r+.1
  return support(x-d,y-d)==null||support(x-d,y+d)==null||support(x+d,y-d)==null||support(x+d,y+d)==null
 }}
 return {nodes,runs,exits,door,ground}
}

// The occupied part of the network is a tree. Include the first
// destination and the routes beyond it on each overhead sign.
export function destinations(a,way){
 const list=[]
 function visit(from,w,m){
  if(w.exit)list.push([w.exit.id,Math.round(m)])
  else for(const next of w.to.ways)if(next.to!==from)visit(w.to,next,m+w.distance)
 }
 visit(a,way,0)
 return list.sort((a,b)=>a[1]-b[1])
}
