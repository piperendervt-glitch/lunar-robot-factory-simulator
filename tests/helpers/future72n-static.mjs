// Survey metres, local +X along l. Separate the uprights, roofs and suspended
// services so a vehicle can pass under a span or through an open doorway.
import {plan as site,futureGround as ground,cleared} from '../../src/future-plan.mjs'
import {lightingLayout} from '../../src/future-network.mjs'
import {serviceRows} from '../../src/future-terraces.mjs'
import {signLayout} from '../../src/future-signs.mjs'
import {landingFlood,padMarkers} from '../../src/future-lighting.mjs'
import {deliveries} from '../../src/future-ports.mjs'
import {lockLoads,halfDoor} from '../../src/future-airlock-spec.mjs'
import {inspection} from '../../src/future-factory.mjs'
import {inspectionBays,inspectionPoint,deliveryPoint} from '../../src/future-stages.mjs'
import {jigs,dispatchYaw} from '../../src/future-room-light.mjs'
import {columns} from '../../src/heavy-shop-view.mjs'
import {lineIds} from '../../src/machines.mjs'
import {pack} from '../../src/assemblies.mjs'
import {plant} from '../../src/hardware.mjs'
import {hoist} from '../../src/future-machines.mjs'
import {trailStones} from '../../src/stones.mjs'
import {blockTile} from '../../src/future-blocks.mjs'
import {lunarSky} from '../../src/future-sky.mjs'

const {atan2,cos,sin,hypot,min,max,PI,floor}=Math
const sides=[-1,1],half=PI/2

// Inspect the road shoulders as well as the centre line. Keep intact rocks
// at their full near-view size. Use the civil clearance mask, which
// excludes the loose dressing between tyre marks on screened roads.
function roadsideRocks(p,add){
 const sun=lunarSky(p.utc),cells=new Set(),tiles=new Set()
 for(const line of [p.route,p.roads[1],...p.transport,p.rail.points])for(const q of line){
  for(let i=floor(q.x)-7;i<=floor(q.x)+7;i++)
   for(let j=floor(q.y)-7;j<=floor(q.y)+7;j++)cells.add(i*65536+j)
  const x=floor(q.x/12),y=floor(q.y/12)
  for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)tiles.add(i*65536+j)
 }
 for(const key of cells){
  const i=Math.round(key/65536),j=key-i*65536
  for(const q of trailStones(i,j)){
   const {x,y,d,long,flat,turn}=q
   if(cleared(x,y))continue
   const z=ground(x,y)
   add('stone',{x,y,z},d,d*long,d*flat,turn)
  }
 }
 for(const key of tiles){
  const i=Math.round(key/65536),j=key-i*65536
  for(const q of blockTile(p,sun,i,j)){
   const {x,y,d,aspect,h,c,s}=q
   add('block',{x,y,z:ground(x,y)},d,d*aspect,h,atan2(s,c))
  }
 }
}

export function staticBoxes(){
 const p=lightingLayout(site,ground),out=[],counts=new Map()
 function add(name,q,l,w,h,yaw=q.yaw??0,group,person=false){
  const i=counts.get(name)??0
  counts.set(name,i+1)
  out.push({id:name+'#'+i,x:q.x,y:q.y,yaw,l,w,z0:q.z,z1:q.z+h,group,person})
 }
 const at=(q,x,y,z=0)=>({x:q.x+x,y:q.y+y,z:q.z+z})
 const {hall,factory:f,airlock:a}=p
 for(const b of signLayout(p)){
  const lip=min(.046,.05*b.h)
  add(b.key,at(b,0,0,-b.h/2-lip),b.cd?.52:.37,b.w+2*lip,b.h+2*lip+.018,b.yaw)
  for(const q of b.feet??[]){
   const d=-.085-q.v
   add('sign leg',at(q,d*cos(b.yaw)/2,d*sin(b.yaw)/2),Math.abs(d)+b.pole,b.pole,b.z-b.h/2-q.z,b.yaw)
   add('sign foot',q,b.pole*3.6,b.pole*3.6,.163,b.yaw)
  }
 }
 for(const q of p.lamps){
  add('lamp base',q,2.08,2.08,.44)
  add('lamp shaft',q,1.324,1.324,q.height)
  add('lamp head',at(q,0,0,q.height-6.33),4.89,1.5,6.5,q.aimX?atan2(q.aimX,-q.aimY):.41)
 }
 for(const q of p.laneLights)add('street light',q,.26,.26,.76)
 for(const q of serviceRows(p)){
  const d=q.span*(q.n-1)/2,yaw=q.yaw??0
  add('service lights',at(q,d*cos(yaw),d*sin(yaw),-.25),2*d+2.5,.7,.5,yaw)
 }
 for(const q of [...p.watchPoles,...p.radioPoles])add('antenna',q,2,2,q.height)
 for(const [x,y,z] of inspection){
  add('inspection mast',at(f,x,y),2.61,2.58,z)
  add('inspection head',at(f,x,y,6.3),5.33,1.7,z-5)
 }
 for(const q of p.pads){
  const {rim,lane}=padMarkers(q,ground)
  for(const [x,y,z] of rim)add('rim light',at(q,x,y,z-2.207),1.06,1.06,2.63)
  for(const [x,y,z] of lane)add('taxi light',at(q,x,y,z-.72),.52,.52,.88)
 }
 const pad=p.pads[p.lander.pad]
 for(const {a,x,y,z} of landingFlood(pad).poles){
  const u=x+.49*cos(a),v=y+.49*sin(a)
  add('flood mast',at(pad,u,v),1.88,1.88,z,a)
  add('flood bank',at(pad,x,y,z-5.74),4.92,1.91,7.36,a-half)
 }
 // Stationary suited staff. The seated occupants travel inside the cars.
 for(const [name,base,team] of [['hall',hall,p.teams.hall],['factory',f,p.teams.factory],
  ['boarder',at(p.homes[0],0,-p.homes[0].length/2),[[-.34,-6.47,.211,-.29],[.56,-7.89,0,.51]]]])
  for(const [x,y,z,yaw] of team)add(name+' crew',at(base,x,y,z),.91,1.04,2.1,yaw+half,undefined,true)
 const keeper=at(p.domes[0],3.18,-16.91)
 keeper.z=ground(keeper.x,keeper.y)
 add('keeper',keeper,.91,1.04,2.1,1.01+half,undefined,true)
 for(const q of p.cars.slice(2))add('parked car',q,p.car.length,p.car.width,p.car.height)
 for(const q of p.excavators)if(!q.moving)add('parked excavator',q,q.length,4.612,3.49)
 for(const q of p.rovers)if(!q.transit){
  add('rover',q,q.length,q.width,q.height)
  if(q.charging)add('charging stand',at(q,4.12,0),.84,1,1.68)
 }
 for(const q of p.carriers)add('carrier',q,9.3,11.72,q.height)
 for(const q of p.pavers)add('paver',q,7.6,5,4)
 for(const q of p.heads)add('sinter head',q,3,3,q.height)
 for(const [i,q] of p.cranes.entries()){
  add('crane chassis',q,8.4,6.4,8.2)
  const yaw=q.target?atan2(q.target.y-q.y,q.target.x-q.x):q.yaw
  const reach=q.target?hoist(q,0).reach:q.arm*cos(q.parkAngle)
  const rise=Math.sqrt(q.arm**2-reach**2)
  add('ballast',at(q,-4*cos(yaw),-4*sin(yaw),2.5),7.4,3.4,3,yaw)
  for(let j=0;j<25;j++){
   const d=reach*(j+.5)/25
   add('boom',at(q,d*cos(yaw),d*sin(yaw),q.pin+rise*j/25-1),reach/25+2,2,2+rise/25,yaw,'crane'+i)
  }
 }
 // Decks and running rails support the traffic. Only the piers are obstacles.
 for(const q of p.rail.piers)add('rail pier',{...q,z:q.z-q.rise},1.3,2.64,q.height)
 for(const q of p.supports)add('column',{...q,z:q.base},1.96,1.96,q.z-q.base-1.16)
 for(const q of p.hubs){
  const z=ground(q.x,q.y)
  add('hub',{...q,z},6.34,6.34,q.z-z+2.62)
 }
 for(const [i,link] of p.links.entries()){
  const n=Math.ceil(link.length/2),yaw=atan2(link.b.y-link.a.y,link.b.x-link.a.x)
  for(let j=0;j<n;j++){
   const u=link.at(j/n),v=link.at((j+1)/n)
   add('tube',{x:(u.x+v.x)/2,y:(u.y+v.y)/2,z:min(u.z,v.z)-1.72},
    hypot(v.x-u.x,v.y-u.y)+.2,3.44,Math.abs(u.z-v.z)+3.44,yaw,i===0?'pipe':undefined)
  }
 }
 for(const [i,q] of p.feed.entries()){
  add('saddle',q,.72,1.49,q.h+.9-q.z)
  if(!i)continue
  const u=p.feed[i-1]
  add('feed',{x:(u.x+q.x)/2,y:q.y,z:min(u.h,q.h)-.23},q.x-u.x,1.24,Math.abs(q.h-u.h)+.55)
 }
 for(const q of [...p.homes,...p.greenhouses,...p.domes,p.store,...p.terraces,...p.terraceCranes,
   ...p.terraceTanks,...p.terraceDishes,...p.terraceRacks,p.terraceSolar,p.terraceTower,p.liquefier])
  add('structure',q,q.width,q.length,q.height)
 for(const q of p.galleries){
  // The road crosses under the raised bridge, between the abutments.
  const {a,b}=q
  add('gallery',{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:q.z},q.span,4.8,q.height,atan2(b.y-a.y,b.x-a.x))
  for(const v of [a,b])add('gallery end',{x:v.x,y:v.y+q.reach/2,z:q.z},4,q.reach,q.height)
 }
 for(const q of p.terraceRacks)for(const s of sides){
  const x=q.x+s*(q.width/2-1),z=ground(x,q.y)
  add('rack foot',{x,y:q.y,z},1.44,1.44,q.z-z)
 }
 for(const q of [...p.homes,...p.greenhouses])add('vestibule',at(q,0,-q.length/2-2.7),5,5.6,5)
 for(const [x,y,n] of deliveries)add('delivery',{x,y,z:ground(x,y)-.12},2.32,.82,.586*n+.4)
 for(const [x,s,n] of lockLoads)add('lock pallet',at(a,x,s*2.679),1.98,.816,.586*n+.17)
 for(const s of sides){
  add('lock wall',at(a,0,s*3.56),a.length-1.2,1.2,6)
  add('door pocket',at(a,a.length/2-.27,s*(halfDoor+1.4)),.8,2.8,6,0,'airlock')
  for(const x of sides)add('guard',at(a,x*5.72,s*2.14),6.5,.07,1.13)
  add('hall wall',at(hall,s*21.5,0),3,hall.length,hall.height)
  add('hall doors',at(hall,s*11,-hall.length/2),4,6,14)
  for(let j=-3;j<=3;j++){
   add('hall pier',at(hall,s*14.41,j*(hall.length/2-hall.radius-.71)/3),1.481,1.787,15.35)
   for(const x of [f.aisle/2+.68,f.width/2-.882]){
    const y=j*(f.length-3.18)/6
    const lower=f.height-.225-3.794
    // Column web and flanges at bridge height. The wider collars are
    // below and above the travelling wheels. Split each diagonal brace.
    add('works pillar',at(f,s*x,y),1.172,1.331,lower)
    for(const z of [1.82,6,12,16.44,lower-.39])add('collar',at(f,s*x,y,z-.22),1.284,1.52,.44)
    for(let k=0;k<8;k++){
     const u=(k+.5)/8,dx=3.721,dz=4.382,t=.642/hypot(dx,dz)
     add('brace',at(f,s*(x-u*dx),y,lower-dz+(k*dz/8)-dx*t/2),dx/8+dz*t,.53,dz/8+dx*t)
    }
    add('pillar base',at(f,s*(x<f.width/3?f.aisle/2+1.484:f.width/2-1.484),y),2.944,2.824,1.7)
   }
  }
  add('hall light strip',at(hall,s*6.36,-.55,10.33),.85,94.9,.44)
  add('hall track',at(hall,s*14.41,0,15.17),.86,60,1.182,0,'hall')
  add('assembly track',at(f,s*(f.aisle/2+.68),0,16.1),.86,176,1.162,0,'factory')
 }
 add('lock lintel',at(a,0,0,4.6),a.length-1.2,6,1.7)
 add('hall lintel',at(hall,0,-hall.length/2-1,hall.opening.height),20.39,4,3)
 add('works roof',at(f,0,0,f.height-.7),f.width,f.length,.7)
 for(const y of [-9.3,11.6])add('hall stock',at(hall,0,y),9.37,4.18,3.55)
 for(const y of [-20,-14,-8])add('drum cradle',at(hall,9.96,y),4.961,4.271,2.5)
 for(const y of [-18,-12,2,14,25])add('wheel cradle',at(hall,-10.233,y),4.543,4.138,2.7)
 for(const y of [2,16,28])add('girder stock',at(hall,9.889,y),4.874,10,1.62)
 for(const s of sides)for(const [,y] of jigs){
  add('jig rail',at(f,s*6.72,y),.714,13.2,.327)
  add('jig post',at(f,s*6.72,y+s*4.971),.457,.628,7.41)
  add('jig cross head',at(f,s*5.562,y+s*4.971,6.87),2.82,.87,.65)
 }
 for(const [i,[x,y]] of jigs.entries())add('assembly jig',at(f,x,y),10,6.8,5,i===3?dispatchYaw:half)
 // The small service rovers have an off-centre body and a forward arm.
 function tender(base,x,y,yaw){
  add('tender',at(base,x+.119*cos(yaw),y+.119*sin(yaw),-.005),1.394,1.058,1.31,yaw)
 }
 for(const [x,y] of [[-3.76,57.24],[-3.864,-4.14],[14,82.73]])tender(f,x,y,PI)
 tender(hall,-5.3,-26.61,1.36)
 // Each relocated tender stays put. Include both trays, the full arm
 // sweep and the pitch/bank allowance, including the off-centre camera.
 for(const q of inspectionBays.map(inspectionPoint))
  add('tender',at(q,.25*cos(q.yaw),.25*sin(q.yaw),-.23),2.14,1.66,1.79,q.yaw)
 for(const [i,q] of [...p.stages.flatMap(s=>s.shops),...p.shops].entries()){
  for(const s of sides){
   for(const x of columns)add('shop column',at(q,x,s*5.61),.68,.67,7)
   add('shop track',at(q,0,s*5.61,6.65),18,.47,.73,0,'shop'+i)
  }
  add('furnace',at(q,4.6,0),4,4,5)
  add('mill',at(q,-3,0),10,9.8,3.5)
 }
 for(const [i,[x,y,l]] of [[-9.31,-.31,5],[-5.5,1,12],[-4.76,7.42,9]].entries())
  add('service rail',at(p.stages[i],x+(l-1)/2,y),l,.96,.944,0,'fitter'+i)
 // The first lander's low bridge extends past the nose towards the rail.
 const [first,second,third,fourth]=p.stages
 add('nose',at(first,-4.705,-.32,.627),1.034,2.638,.565)
 add('first lander',at(first,.54,-.2),9.46,5.68,6.1)
 for(const [q,x,ys] of [[first,8,[-6,-2,2,6]],[second,8,[-5.6,-1.6,2.4,6.4]],[third,12,[-4,0,4]]])
  for(const y of ys)add('array',at(q,x,y),2.4,3.6,4)
 for(const y of [-6,6])add('trolley',at(fourth,0,y),10,4.612,3.49,half)
 for(const s of sides){
  add('wheel rack',at(fourth,s*4.893,16.13),3.43,2.17,2.526)
  add('frame rack',at(second,s*2.6,5.73),4.52,1.21,1.23)
  add('line trestle',at(second,s*5.27,4.48),2.8,1.5,5.75)
 }
 add('frame lifting rail',at(second,0,4.48,5.265),10.01,.374,.338,0,'lineHoist')
 for(const x of [5.77,8.02])add('drive bench',at(third,x,7.56),2.073,1.54,1.391,.32)
 add('mandrel',at(third,-3.28,9.62),2.954,1.35,1.37)
 add('shop trusses',at(third,0,5.982,4.425),17.2,.28,.902)
 for(const x of [-5.43,-3.27])add('part rack',at(first,x,5.79),1.8,1.216,1,-.49)
 const delivery=deliveryPoint()
 add('part rack',at(delivery,0,0,-.18),2,1.6,1.38,delivery.yaw)
 add('bar rack',at(first,2.1,3.98),3.88,1.36,.748)
 // Stage two. The rotating wrist can pass over the tray but must clear
 // the plant above it. Use all triangles crossing the split height.
 for(const [i,id] of lineIds.entries()){
  const x=i-5.5,g=pack(()=>plant(id)).attributes.position
  let edge=-Infinity,top=0
  for(let j=0;j<g.count;j+=3){
   const h=max(g.getZ(j),g.getZ(j+1),g.getZ(j+2))
   if(h<=.4)continue
   edge=max(edge,-g.getY(j),-g.getY(j+1),-g.getY(j+2))
   top=max(top,h)
  }
  add('plant base',at(second,x,0),.916,.916,1.33)
  add('plant head',at(second,x,(edge-.458)/2,1.33),.916,edge+.458,top-.4)
 }
 for(const x of [-4,0,4]){
  add('bench post',at(second,x,-.44,.889),.14,.14,2.62)
  add('bench light',at(second,x,.2,3.29),1.1,1.47,.23)
 }
 for(const x of [-9.5,-3.25,3]){
  add('tank',at(p.tanks,x,3),5,6,16)
  add('pump',at(p.tanks,x,-2),1.64,1.19,1.51)
  add('valve',at(p.tanks,x,-2.8,.914),.64,.5,.632,0,x===3?'depot':undefined)
 }
 add('coupling',{x:p.transport[1][0].x-5.3,y:p.tanks.y,z:ground(p.transport[1][0].x-5.3,p.tanks.y)},.82,1.18,3.5,0,'tanker')
 roadsideRocks(p,add)
 return out
}
