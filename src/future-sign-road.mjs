// Chainage starts inside the lock. Mileposts count from the outer sill as
// far as the paving, the two green boards from the gate of the works.
import {lookout} from './future-growth.mjs'
export const siteNames=['FIRST LANDER','FRAME SHOP','FIRST FURNACE','SOIL BLOCKS','PAVER SHOP','WHEEL WORKS']
// Before the bend, on the side to which the summit road turns off.
const lookoutTurn={x:343.6,y:lookout.turn-19}
export function roadside(plan,rideAt,ground){
 const {cos,sin,PI}=Math,boards=[]
 function place(key,s,side,offset,w,h,metres,post=false){
  const p=rideAt(s),yaw=p.yaw+PI+side*(key==='road70'?37:25)*PI/180
  const x=p.x-side*offset*sin(p.yaw),y=p.y+side*offset*cos(p.yaw)
  const z=ground(x,y)+(post?1.1-h/2:1+h/2)
  // Each strut has its own bearing in the sloping verge. u runs across
  // the panel to the reader's right, v towards the approaching vehicle.
  function foot(u,v){
   const a=x-u*sin(yaw)+v*cos(yaw),b=y+u*cos(yaw)+v*sin(yaw)
   return {x:a,y:b,z:ground(a,b),u,v}
  }
  const feet=post?[foot(0,0)]:[-.32*w,.32*w].flatMap(u=>[foot(u,.3),foot(u,-.3)])
  boards.push({key,x,y,z,yaw,w,h,feet,s,side,metres,pole:post?.055:.085})
 }
 // Seen from the road the Sun stands behind most of these boards on
 // the day of the visit. A strip under the hood lights each of them.
 const lamp=b=>Object.assign(b,{cd:1050,duty:.22})
 const paved=plan.track.at(-1).s,gate=paved+plan.track.at(-1).x-plan.stop.x
 place('road70',70,1,5,2.6,1,gate-70)
 place('road230',230,-1,5,3.2,1.4,gate-230)
 boards.forEach(lamp)
 for(let m=100;m+plan.road.threshold<=paved;m+=100){
  for(const side of [-1,1])place('post'+m,m+plan.road.threshold,side,4.15,.3,.45,m,true)
 }
 // One board on the front edge of each platform, at the end which the
 // visitors reach first. Local +X of the board looks onto the street.
 for(const p of plan.stages){
  const w=3.9,h=.72,yaw=p.yaw+PI/2,c=cos(p.yaw),d=sin(p.yaw)
  const wide=p.yaw===PI?p.width:p.length,deep=p.yaw===PI?p.length:p.width
  const u=-(wide/2-w/2-.35),v=deep/2-.45
  const x=p.x+u*c-v*d,y=p.y+u*d+v*c
  const feet=[-.36*w,.36*w].map(a=>({x:x-a*sin(yaw),y:y+a*cos(yaw),z:p.z,u:a,v:0}))
  lamp(boards[boards.push({key:'site'+p.stage,x,y,z:p.z+.42+h/2,yaw,w,h,feet,pole:.07})-1])
 }
 {
  const w=2.6,h=.8,x=lookoutTurn.x,y=lookoutTurn.y,yaw=-PI/2
  const feet=[-.34*w,.34*w].map(a=>({x:x+a,y,z:ground(x+a,y),u:a,v:0}))
  lamp(boards[boards.push({key:'lookout',x,y,z:Math.max(...feet.map(p=>p.z))+1.1+h/2,yaw,w,h,feet,pole:.075})-1])
 }
 return boards
}
