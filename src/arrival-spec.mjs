// The way a passenger takes from the shuttle to the base: a movable bridge,
// the hall at the edge of the pad and a long tube down to the homes. Metres.
// Own axes: x to the right, y from the shuttle to the base, z over the
// floor, which is level all the way and at the height of the shuttle's own.
import {plan,futureGround} from './future-plan.mjs'
import {berth} from './arrival-path.mjs'
import {shuttleSpec} from './shuttle-spec.mjs'

const {cos,sin,PI,hypot,ceil}=Math,rad=PI/180
// Compass bearing of the shuttle's hatch, and of the bridge behind the cab.
export const hatchBearing=67.5,bridgeBearing=106.7
export const craftYaw=(90-hatchBearing)*rad
const reach=9.2
export const origin={x:berth.x+reach*sin(hatchBearing*rad),y:berth.y+reach*cos(hatchBearing*rad),z:berth.z+shuttleSpec.floor}
export const turn=-bridgeBearing*rad
export const toWorld=(x,y,z=0)=>[origin.x+cos(turn)*x-sin(turn)*y,origin.y+sin(turn)*x+cos(turn)*y,origin.z+z]
export const toLocal=(x,y,z)=>{const a=x-origin.x,b=y-origin.y;return [cos(turn)*a+sin(turn)*b,-sin(turn)*a+cos(turn)*b,z-origin.z]}
// The cab turns about the origin. Its mouth looks back at the hatch.
export const cab={r:2.1,yaw:(bridgeBearing-hatchBearing)*rad+PI,out:reach-5.27,w:1.05,h:2.35}
// Three sleeves, one inside the other: from, to, half width, height inside.
export const sleeves=[{y0:1.8,y1:17,w:1.3,h:2.5},{y0:14.2,y1:31,w:1.46,h:2.64},{y0:28.2,y1:46,w:1.62,h:2.78}]
export const bridgeWindows=[5.2,8.8,12.3,19.6,23.2,26.7,33.6,37.4,41.2]
export const pane={w:2.5,z0:.72,z1:2.02}
export const hall={y0:46,y1:62,w:8,h:4.3,
 // Windows to the pad on both sides of the bridge, and along both flanks.
 front:[[-7.5,-2.5],[2.5,7.5]], // The base itself lies behind the hall, on both sides of the tube.
 rear:[[-7.3,-2.1],[2.1,7.3]],side:[[47.2,51.4],[51.9,56.1]],z0:.45,z1:3.45,lean:.55,
 lock:{y:59.4,side:1}}
export const tube={r:1.46,axis:1.02,y0:62,y1:79}
export const lift={x:hall.w+2.1,y:hall.lock.y}
// Down to the hub by the first homes. It passes over the road at x = 350
// and under the rail of the mass driver at x = 390.
export function tubeRoute(){
 const [x,y,z]=toWorld(0,tube.y1,tube.axis),node=(x,y,z)=>({x,y,z}),hub=plan.hubs.reduce((a,b)=>hypot(b.x-574,b.y+1839)<hypot(a.x-574,a.y+1839)?b:a)
 const at=[node(...toWorld(0,tube.y0,tube.axis)),node(x,y,z),node(362,-1500,-103),node(392,-1547,-108),node(hub.x,hub.y,hub.z)]
 const links=[],supports=[]
 for(let i=1;i<at.length;i++){
  const a=at[i-1],b=at[i],length=hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  links.push({a,b,length})
  for(let k=i>1?0:1,n=ceil(length/(i<2?9:18));k<n;k++){
   const t=k/n,q=node(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t)
   // No column on the road, nor in the bed of the rail.
   if(Math.abs(q.x-350)<9||Math.abs(q.x-390)<7)continue
   supports.push({...q,base:futureGround(q.x,q.y)})
  }
 }
 return {links,supports,elbows:at.slice(1,-1)}
}
