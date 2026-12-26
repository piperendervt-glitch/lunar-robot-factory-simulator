// Assembly dimensions shared by the site plan, the shop jigs and the
// pressure samples. Pins use the same local (+X forward) frame as the car.
function running(mass,D,b,axles,track){
 const wheels=axles.flatMap(x=>[-1,1].map(s=>[x,s*track,D/2]))
 return {mass,D,b,axles,track,wheels,n:wheels.length}
}
export const craneSpec={...running(12000,1.8,.6,[-3.15,-1.05,1.05,3.15],2.79),
 arm:25,pin:3.15,counter:4,tray:30,parkAngle:75*Math.PI/180}
export const carrierSpec={...running(4000,1.6,.6,[-3.7,0,3.7],5.5),
 height:8,spread:3,limit:20000}
export const paverSpec={...running(14000,1.8,.8,[-2.4,0,2.4],1.98),swath:4,kw:120}
export const haulSpec={...running(5000,1.4,.48,[-2.28,0,2.28],1.45),
 length:6.4,width:3.4,axle:2.28,limit:10000,speed:3.5,acceleration:.25}
export const headSpec={mass:2100,kw:120,height:1.56}
// Six independently sprung hubs. Width, length and height include the
// folded arrays, coupler flange, optical mast and wheel guards.
export const roverSpec={...running(8000,1.52,.57,[-1.948,0,1.948],2.052),
 length:6.24,width:4.85,height:4.85,port:2.58,diameter:2.2,
 seats:[[1.493,.642,2.86],[1.493,-.642,2.86]]}

// Departure and docking check on the short level apron. The first
// cabin undocks for eight seconds, waits fourteen, then backs into its
// collar. The same distance drives the wheels and the contact record.
export function roverAt(plan,t){
 const m=plan.rovers[0],u=((t-8)%72+72)%72
 const a=Math.PI*Math.max(0,Math.min(8,u,30-u))/8
 const s=1.8*(1-Math.cos(a)),v=1.8*Math.PI/8*Math.sin(a)*(u<15?1:-1)
 return {...m,x:m.x+s*Math.cos(m.yaw),y:m.y+s*Math.sin(m.yaw),s,v}
}
