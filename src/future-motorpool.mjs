import {lane} from './future-lanes.mjs'
// A cross aisle behind the hall serves two opposing lines of parking
// spurs. The straddles can crab across their loading positions. Travel
// dimensions are for the lowered and latched booms.
export function motorPool(lanes,trunk,westRoad,rideAt,cranes,carriers,pavers,excavators,shuttle){
 const add=(width,...points)=>{
  const track=lane(width,points)
  track.depot=true
  lanes.push(track)
  return track
 }
 const y=-1986,z=rideAt(y-trunk[0].y,trunk).z
 const west=-184.4,east=-183
 const aisle=add(14,[435,y,west],[551,y,west],[584,y,z],[596,y,z],[634,y,east],[763,y,east])
 const bays=[]
 const park=(machine,x,front,width,depth=13)=>{
  const level=x<590?west:east
  Object.assign(machine,{x,y:y-front*depth,z:level,yaw:front*Math.PI/2})
  const spur=add(width,[x,machine.y-front*4.7,level],[x,y,level])
  bays.push({machine,spur})
 }
 carriers.forEach((m,i)=>park(m,[451,497,514,533,698,716,735,754][i],-1,14))
 cranes.slice(2).forEach((m,i)=>park(m,[502,515,433,726,741,756][i],1,9))
 pavers.forEach((m,i)=>park(m,456+11*i,1,7.2))
 park(shuttle,447,1,6)
 park(excavators[0],696,1,9)
 park(excavators[1],711,1,9)
 // Both erection cranes return to the western site road behind the
 // works. The branches meet beyond both lowered counterweights.
 const a=cranes[0],b=cranes[1],cross=-1913,joint=rideAt(cross-westRoad[0].y,westRoad)
 const road=add(9,[joint.x,cross,joint.z],[joint.x+6,cross,joint.z],[462,cross,a.z],[a.x,cross,a.z])
 const bypass=add(9,[a.x,a.y,a.z],[b.x,b.y,b.z])
 // Loading pocket beside the transfer bridge. A low hauler approaches
 // from the east round the outside of the solar bank.
 const transfer=add(6,[724,-2118,-198.3],[776,-2118,-198.3],[776,-2114,-198.3],[776,-2075,-195.75],[776,-2071,-195.75],[717.5,-2071,-195.75],[717.5,-2078,-195.75])
 return {aisle,bays,road,bypass,transfer}
}
