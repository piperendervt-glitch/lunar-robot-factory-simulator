// The excursion uses a separate survey. Coordinates are in metres.
import {clamp} from './physics.mjs'
import {serviceRows} from './future-terraces.mjs'
const {abs,hypot,PI,sin,cos,max,min}=Math
export function freightLine(stop,factory){
 // Tangent track and a 26 m quarter circle into the receiving bay.
 const points=[],piers=[],crossing={x:646,y:-2189,z:stop.z-.136,width:26}
 // The visitors' road comes in across the straight beside the court.
 const gate={x:684,y:-2219,z:stop.z-.136,width:10}
 const arc=26*PI/2,straight=238,south=crossing.y-26
 const end=straight+arc+south-(factory.y+factory.length/2)
 // Integrate the western parabola. Chainage s is distance along the
 // centre line in plan, q is easting on the approach from the quarry.
 const k=.00352
 const run=u=>(u*hypot(1,k*u)+Math.asinh(k*u)/k)/2
 const offset=run(171)-171,length=end+offset
 // Piers carry the quarry end. Between the two crossings the track lies
 // on sleepers in the yard, with its rails at the level of the paving.
 const rise=(x,q)=>{
  if(x<crossing.x)return 1.16*clamp((crossing.x-x-14)/19)
  const past=abs(q-straight-arc-(south-gate.y))
  return .24*clamp((min(x-crossing.x-14+max(0,q-straight),past-5.5))/3)*clamp((end-q)/12)
 }
 const height=q=>stop.z-.037*max(0,203-q)-.034*clamp(q-223,0,4)+.136*clamp((q-end)/16+1)
 function centre(q){
  const a=clamp((q-straight)/26,0,PI/2),u=max(0,171-q)
  const x=420+min(q,straight)+26*sin(a)
  const y=crossing.y+u*u*.00176-26*(1-cos(a))-max(0,q-straight-arc)
  const z=height(q)
  return {x,y,z,yaw:-a-Math.atan(k*u),pitch:Math.atan((height(q+.5)-height(q-.5))/hypot(1,k*u))}
 }
 function sample(s){
  let q=s-offset
  if(q<171){
   let u=171-q
   for(let i=0;i<3;i++)u-=(run(u)-(171-q))/hypot(1,k*u)
   q=171-u
  }
  const p=centre(q)
  return {...p,s,rise:rise(p.x,q)}
 }
 for(let i=0;i<=Math.ceil(length);i++)points.push(sample(min(length,i)))
 for(let i=3;i<length-4;i+=8){
  const p=sample(i)
  if(p.rise>=.88)piers.push({...p,height:p.rise-.28})
 }
 // The deck merges with the surface over both lanes of the level crossing.
 function bed(x,y,z){
  if(y<factory.y+84||y> -2110||x<383||x>715)return z
  const a=Math.atan2(max(0,x-658),max(0,y-south))
  const q=clamp(x<658?x-420:straight+26*a+max(0,south-y),0,end)
  const p=centre(q),d=hypot(x-p.x,y-p.y)
  if(d>35)return z
  const h=p.z-rise(p.x,q)
  const span=.55*max(0,d-2.7)
  return clamp(z,h-span,h+span)
 }
 return {points,piers,length,crossing,gate,bed,height,sample,offset,cars:6,tonnes:20,engine:36}
}

export function utilities(p,ground){
 const links=[],hubs=[],elbows=[],supports=[],lamps=[]
 const node=(x,y,z)=>({x,y,z})
 const junction=(x,y,z)=>{
  const a=node(x,y,z)
  a.lockYaw=[-30,90,90,90,30,-90,-77,-90][hubs.length]*PI/180
  hubs.push(a)
  return a
 }
 function pipe(a,b){
  const length=hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  const at=t=>node(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t)
  const link={a,b,length,at}
  links.push(link)
  const count=Math.ceil(length/10)
  for(let i=1;i<count;i++){
   const q=at(i/count)
   if(abs(q.x-590)<6.5||abs(q.y+1987)<8.5)continue
   supports.push({...q,base:ground(q.x,q.y)})
  }
 }
 const {hall,homes,greenhouses}=p
 for(const side of [-1,1]){
  const rows=side<0?[homes.slice(6,9),homes.slice(9),greenhouses.slice(0,4).reverse()]:
   [homes.slice(0,3),homes.slice(3,6),greenhouses.slice(4)]
  const x=side<0?574:679
  let last=junction(x,-2074,side<0?-184:-186)
  pipe(node(hall.x+side*22.7,-2074,hall.z+6),last)
  for(const [j,row] of rows.entries()){
   const first=row[0],port=(o,s)=>node(o.x+s*7.7,o.y,o.z+(o===homes[6]?6.5:4.25))
   // Branch through the wall at the spring line of the cylindrical roof.
   const next=junction(j===2&&side>0?642:x,first.y,first.z+(side<0||j===2?9:5.1))
   // Span the full depot aisle with a raised chord for the 8 m
   // straddle carriers. Keep both piers beyond the swept paths.
   if(j===1){
    const south=node(x,-1996.5,-170),north=node(x,-1977.5,-170)
    const approach=node(x,-2019,side===1?-181.8:-181)
    elbows.push(approach,south,north)
    pipe(last,approach);pipe(approach,south);pipe(south,north);pipe(north,next)
    for(const q of [south,north])supports.push({...q,base:ground(q.x,q.y)})
   }else pipe(last,next)
   pipe(next,port(first,-side))
   for(let i=1;i<row.length;i++)pipe(port(row[i-1],side),port(row[i],-side))
   last=next
  }
 }
 const mast=(x,y)=>lamps.push({...node(x,y,ground(x,y)),height:13.5,watts:30000})
 for(const [x,y] of [[690,-2205],[692,-2229],[590,-2162],[732,-2152],[550,-2166],
  [479,-1788],[548,-1787],[652,-1784],[747,-1785],[561,-2098],
  [554,-2057],[497,-2070],[435,-2067],[714,-2010],[772,-2064],
  [583,-2005],[607,-1959],[667,-1953],[779,-1980],[427,-1982],
  [458,-1929],[550,-2000],[690,-1931],[754,-1930],[602,-1894],
  [452,-1866],[519,-1860],[567,-1891],[634,-1868],[712,-1860],[774,-1857],
  [560,-2109],[497,-2109],[418.5,-2086],[361,-2059],[361,-1976],[361,-1810],
  [361,-1669],[326,-1541],[181,-1494]])mast(x,y)
 // The signal crew stand above the break in the southern slope,
 // clear of both the return lane and the railway curve.
 const pairs=[{x:634,y:-2199,task:'carry'},{x:670,y:-2159,task:'signal'}]
 // Light the crossing from beyond the eastern rail curve. The
 // shadows follow the low sun instead of filling the opposite heel.
 const cross=lamps[0]
 cross.aimX=Math.round(.5*(pairs[0].x+p.stop.x-p.car.width/2)-cross.x)
 cross.aimY=Math.round(.5*(pairs[0].y+p.stop.y)-cross.y)
 // Local inspector stations and occupied seats. The viewer is the
 // observation point on the right rear seat and has no extra suit.
 const teams={
  hall:[[8.361,-hall.length/2-3.612,-.015,.432],[6.28,-hall.length/2-3.876,-.015,-.53]],
  factory:[[12.54,81.4,.003,1.13],[13.76,81.16,.003,1.94]],
  car:[0,3],lead:[0,3]
 }
 const seam=links[0].at(20/links[0].length)
 const welder={...node(seam.x,seam.y-7,ground(seam.x,seam.y-7)),seam}
 // The supply pair emerges from its duct on the shoulder south of
 // the cross street, clear of the ramps and of the heavy lane.
 const feed=Array.from({length:17},(_,i)=>{
  const x=662+4*i,y=-2127,z=ground(x,y)
  const h=max(z,ground(x,y+.45),ground(x,y-.45))+.61
  return {x,y,z,h,valve:i===5||i===12}
 })
 return {links,hubs,elbows,supports,lamps,pairs,teams,welder,feed}
}

// Four circuits feed eight stands and the new inspection strips.
// The original construction schedule and supply are unchanged.
export function lightingLayout(site,ground){
 const lamps=site.lamps.slice()
 const service=serviceRows(site).reduce((sum,r)=>sum+r.n*(r.watts+(r.span===6?225:1300)),0)
 for(const [a,b,x,y] of [[435,-2067,465,-2067],[561,-2098,528,-2081],
  [427,-1982,451,-2011],[550,-2000,492,-2011]]){
  const i=lamps.findIndex(p=>p.x===a&&p.y===b),q=lamps[i]
  lamps[i]={...q,watts:q.watts/2-service/8}
  lamps.push({...lamps[i],x,y,z:ground(x,y)})
 }
 return {...site,lamps}
}
