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
export const headSpec={mass:2100,kw:120,height:1.56}
// Six independently sprung hubs. Width, length and height include the
// folded arrays, coupler flange, optical mast and wheel guards.
export const roverSpec={...running(8000,1.52,.57,[-1.948,0,1.948],2.052),
 length:6.24,width:4.85,height:4.85,port:2.58,diameter:2.2,
 seats:[[1.493,.642,2.86],[1.493,-.642,2.86]]}
