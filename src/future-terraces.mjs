// Metres in the excursion survey. At the west end, step the frontage
// behind the approach sight line and between the existing docked rovers.
function row(tier,west,south,z,bays,length,height,extra=4,hangar=false){
 const width=bays*6
 return {tier,x:west+width/2,y:south+length/2,z,width,length,height,extra,hangar}
}
// A setback at the rear of the water plant leaves a 4 m inspection
// aisle beside the hot section and clears the sight line to the apron.
// Keep the full bearing slab and hold the south facade at its station.
export function envelope(q){
 return q.tier===2&&q.x===471?{...q,y:q.y-2,length:q.length-4}:q
}
// Set two equipment courts into the unpressurised process blocks.
// Keep the shell and service walk at the full width of the bench.
export function serviceCourt(q){
 if(q.hangar&&q.width>30){
  const pitch=(q.height-22.5)/3
  return {depth:9.6,width:24,low:pitch,high:pitch*2}
 }
 if(q.tier!==2||!(q.x===441||q.x===471))return null
 const pitch=q.height/Math.round(q.height/12)
 const west=q.x===441
 return {depth:west?7.8:11.4,low:pitch*(west?2:1),high:pitch*4,width:18}
}
export function shelfLevels(q){
 if(q.height<35)return []
 const bottom=q.height-(q.hangar?23:12),n=Math.floor(bottom/8)
 const levels=[]
 for(let j=0;j<n;j++){
  if((Math.floor(q.x/3)+j)%3===1||(q.hangar&&j===3))continue
  levels.push({j,z:q.z+bottom-(j+.4)*bottom/n,reach:2.49+((q.x+7*j)%4)*.62})
 }
 return levels
}
// Two shielded optics per six-metre bay. The strip under the landing
// faces the brackets below. The handrail diffuser faces the pipe bank.
export const inspection={under:480,rail:180,foot:1200,efficacy:120,width:2.24}
export function inspectionRows(rows=[]){
 return rows.flatMap(q=>{
  const levels=shelfLevels(q)
  // Cantilevered over the water and oxygen valve stations, below
  // the first service deck. Each has one broad down-facing lens.
  if(q.tier===2){
   if(q.x===441||q.x===471){
    levels.push({z:q.z+4.26,reach:3.12,foot:true})
    // A second rack serves the valves below the service opening.
    levels.push({z:q.z+serviceCourt(q).low-.36,reach:5.4,foot:true})
   }
   // Maintenance apron at the smaller shed and its adjoining bays.
   if(q.height<35)levels.push({z:q.z+Math.min(q.height-.65,8.44),reach:3.12,foot:true})
  }
  return levels.map(({z,reach,foot})=>({
   x:q.x-q.width/2+3,y:q.y-q.length/2,z,reach,foot,count:q.width/6,ground:q.z
  }))
 })
}
// The opaque intermediate floor separates the compressor maintenance
// area from the upper gallery. Its lamps must be below that slab.
export function compressorLights(rows=[]){
 return rows.flatMap(q=>{
  if(q.tier!==2||!(q.x===441||q.x===471))return []
  const {low,high}=serviceCourt(q)
  return [-6,0,6].map(dx=>({x:q.x+dx,y:q.y-q.length/2+1.2,
   z:q.z+low+.52*(high-low)-.85}))
 })
}
export const inspectionKW=rows=>inspectionRows(rows).reduce((s,q)=>
 s+q.count*(q.foot?inspection.foot:inspection.under+inspection.rail)/1000,
 compressorLights(rows).length*inspection.foot/1000)
const terraces=[
 row(1,439,-2050,-203,4,14,8),
 row(1,482,-2064,-200,2,14,7),
 row(1,513,-2073,-198,2,14,8),
 row(1,545,-2083,-196,2,12,7),
 row(1,569,-2090,-195,2,8,7,2),
 row(1,598,-2097,-194,3,13,7),
 row(1,664,-2099,-195,4,14,7,4.8),
 row(1,700,-2096,-198,4,14,7,3.4),

 row(2,312,-1958,-205,5,27,50,6),
 row(2,360,-1951,-200,5,26,50,6),
 row(2,390,-1969,-197,6,27,63,3,true),
 row(2,426,-1958,-194,5,26,57,2),
 row(2,456,-1967,-195,5,28,55,0),
 // Leave a notch on the sight line to the landing apron.
 row(2,486,-1965,-185,6,25,12,2),
 row(2,522,-1967,-183,5,18,31,0,true),
 row(2,552,-1975,-181,3,25,24,2),

 row(3,312,-1872,-189,5,17,50,6),
 row(3,360,-1889,-187,4,18,41,1),
 row(3,402,-1884,-181,7,17,49,5),
 row(3,478,-1884,-175,5,12,33,3),
 row(3,508,-1886,-172,5,14,26,4),
 row(3,538,-1886,-169,5,16,21,2)
]

// Each end turns north from the truss into a service floor. Reserve
// room for the two eaves and the lower chord in the sight-line survey.
function gallery(tier,left,right,deck,reach){
 function anchor(x){
  const r=terraces.find(q=>q.tier===tier&&Math.abs(q.x-x)<q.width/2)
  return {x,y:r.y-r.length/2-reach}
 }
 const a=anchor(left),b=anchor(right),span=Math.hypot(b.x-a.x,b.y-a.y)
 return {a,b,span,deck,reach,x:(a.x+b.x)/2,y:(a.y+b.y+reach)/2,z:deck-3.25,
  width:right-left+6,length:Math.abs(a.y-b.y)+reach+6,height:7}
}
function yard(x,y,z,width,length,height){
 const count=Math.round(width/Math.min(length,6.82)),radius=Math.min(width/count,length)*.435
 return {x,y,z,width,length,height,count,radius}
}
// The beam and its services span the pressure passages. The two legs
// land at the ends so the upper rack can cross a tube independently.
function rack(west,east,y,top,height,panels){
 return {x:(west+east)/2,y,z:top-height,width:east-west,length:3,height,panels}
}
// Step the backing down towards the low eastern sun. Each bent
// carries five columns, on the existing 42 x 13 m flat footing.
export const standHeight=2.15
export function solarSteps(q){
 const rises=[q.height,4.95,3.64,standHeight],width=q.width/rises.length
 return rises.map((height,i)=>({...q,height,width,columns:q.columns/rises.length,
  x:q.x-q.width/2+(i+.5)*width}))
}
// West workshops, and the inspection rail over each adjoining
// airlock. Coordinates refer to the centre of the first diffuser.
export function serviceRows(plan){
 const doors=(plan.terraces||[]).filter(q=>q.tier===1&&q.x<=519)
  .map(q=>({x:q.x-q.width/2+3,y:q.y-q.length/2-2.34,z:q.z+5.66,n:q.width/6,span:6,watts:1500}))
 const rails=(plan.homes||[]).filter(q=>q.y< -2000&&q.x<600)
  .map(q=>{
   // The west rail follows the tangent of the round end cap on
   // the approach side, keeping the cantilever clear of the road.
   const west=q.x===473,yaw=west?-Math.atan(1/3):0
   return {x:q.x-5*Math.cos(yaw),y:q.y-q.length/2-(west?1.05:2.2)-5*Math.sin(yaw),
    z:q.z+5.52,n:3,span:5,watts:500,yaw}
  })
 return doors.concat(rails)
}
const galleries=[gallery(2,333,379,-163,7),gallery(2,434,479,-165,12),
 gallery(3,376,424,-147,6.5),gallery(3,499,550,-158,5.5)]
import {control} from './future-control.mjs'
// The liquefier reuses the reinforced landing of the second bridge.
const west=galleries[1]
export const terraceSite={
 terraces,galleries,terraceTower:control,
 liquefier:{x:west.a.x,y:west.a.y+1,z:west.deck+3.4,width:16,length:16,height:29},
 terraceDishes:[{x:694,y:-2091,z:-194,width:10,length:10,height:8.5},
  {x:717,y:-2047.7,z:-192.5,width:8,length:8,height:8.7}],
 terraceSolar:{x:746,y:-2082.5,z:-195.1,width:42,length:13,height:6.36,rows:6,columns:20},
 terraceTanks:[
  yard(669.5,-2050,-189.5,11,7,9),
  yard(717,-2061,-193,15,6.5,8.4),
  yard(751,-2060,-194,15,7,4.8)
 ],
 terraceRacks:[
  rack(664,690,-2080,-180.68,3.8,false),
  rack(665,675,-2063,-177,4.2,true),
  rack(683,691,-2060,-178.6,3.6,false),
  rack(687,703,-2076.5,-182.1,4.8,true),
  rack(709,725,-2054,-182.8,3.2,false),
  rack(744,757,-2051,-187.1,3.4,true),
  rack(595,609,-2070,-173.4,4.35,false)
 ],
 // Keep the west crane below the ray to the centre of the apron.
 terraceCranes:[{x:557,y:-2065,z:-192,width:24,length:8.8,height:9.6},
  {x:714,y:-2078,z:-195.75,width:21,length:7.7,height:8.4}]
}

// Keep the cut face within the retaining wall. Extend the level floor
// past each threshold, grading the approach over the next few metres.
export function terraceBed(x,y,z){
 if(x<310||x>810||y< -2108||y> -1850)return z
 for(const r of earthworks){
  const d=r.width/2-Math.abs(x-r.x),t=y-r.y+r.length/2
  const apron=r.tier===1?6:r.tier===2?1.25:2
  if(d<=0||t<=-apron||t>=r.length)continue
  if(z===undefined)return true
  const w=Math.min(1,d,r.length-t,(apron+t)/(apron-1))
  return z+w*w*(3-2*w)*(r.z-z)
 }
 return z
}
const earthworks=[...terraces,...terraceSite.terraceCranes,...terraceSite.terraceTanks,
 terraceSite.terraceSolar,...terraceSite.terraceDishes]
