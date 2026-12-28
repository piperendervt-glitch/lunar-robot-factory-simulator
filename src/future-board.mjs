// Positions in the tender's local axes, in metres. Both shoulders and
// both feet turn independently of the observer's look direction.
export const boardSeconds=14.6,fadeSeconds=.88
const clamp=u=>Math.min(1,Math.max(0,u))
const step=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u**3*(10+u*(-15+6*u))}
function path(t) {
 return [-5+1.54*step(t,0,5.96)+3.01*step(t,3.31,8.4),1.65-3.32*step(t,0,5.85)]
}
function eyePath(t,target){
 const [x,y]=path(t)
 const rise=step(t,8.11,12.24),turn=step(t,11.21,12.91),sit=step(t,11.85,13.4)
 return [x+(target[0]+.45)*turn,y+.982*step(t,7.92,12.32)+(target[1]+.688)*turn,
  1.64+.965*rise+(target[2]-2.605)*sit]
}
const mix=(a,b,q)=>a.map((x,i)=>x+(b[i]-x)*q)
const half=Math.PI/2
const heading=t=>-1.15+1.15*step(t,2.75,5.96)+half*step(t,6.73,8.26)
function local(p,yaw,x,y,z){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return [p[0]+c*x-s*y,p[1]+s*x+c*y,p[2]+z]
}
// Strike times along the approach. Keep each boot planted during
// support, including the turn at the bottom of the steps.
const strikes=[0,1.54,2.12,2.65,3.14,3.65,4.19,4.78,5.32,5.83,6.37,6.99,7.58,8.08]
function footmarks(side){
 const marks=[]
 function plant(time,t,advance){
  const yaw=heading(t),xy=path(t)
  marks.push([time,...local([...xy,0],yaw,advance,.125*side,0),yaw])
 }
 plant(0,0,0)
 for(let i=side===1?1:2;i<strikes.length;i+=2){
  const last=i>=strikes.length-2
  plant(strikes[i],last?8.4:strikes[i]+.19,last?.052:.065)
 }
 // A boot overhangs the narrow tread on the heel side. Leave the
 // toe short of the riser above, resting on the raised metal ridges.
 const h=.92/3
 if(side===1)marks.push([8.68,-.555,-1.339,h+.004,half],
  [10.46,-.565,-.707,.9255,half],[12.36,-.60,-.352,.9255,0])
 else marks.push([9.56,-.304,-1.224,2*h+.004,half],
  [11.35,-.433,-.66,.9255,.21],[12.94,-.609,-.62,.9255,0])
 return marks
}
const feet=[footmarks(1),footmarks(-1)]
function boot(t,marks){
 let i=0
 while(i+1<marks.length&&marks[i+1][0]<=t)i++
 const [time,...a]=marks[i]
 if(!marks[i+1])return a
 const [end,...b]=marks[i+1]
 const start=Math.max(time,end-(end>8.1?(end<11.96?.87:.76):i===0?1.23:.63))
 const u=clamp((t-start)/(end-start)),up=b[2]>a[2]
 const sole=mix(a,b,step(u,up?.47:0,1))
 sole[2]=a[2]+(b[2]-a[2])*step(u,b[2]-a[2]>.5?.23:0,b[2]-a[2]>.5?.751:.64)+(up?.067:.085)*Math.sin(Math.PI*u)**2
 return sole
}
export function boarding(t,target,fade=false){
 if(fade){
  const inSeat=t>=fadeSeconds/2
  return {eye:inSeat?target:[-5,1.65,1.64],inSeat,fade:step(t,0,.33)-step(t,.55,fadeSeconds)}
 }
 const eye=eyePath(t,target),turn=step(t,11.21,12.91),seated=step(t,11.85,13.4)
 const yaw=heading(t)-half*turn
 const crouch=.024*(step(t,4,4.66)-step(t,6.49,7.41))+.037*step(t,11.75,12.29)*(1-step(t,12.66,13.17))
 const hip=local(eye,yaw,-.136*turn,0,-.811+.053*seated-crouch)
 const grip=step(t,7.43,8.49)-step(t,10.04,10.98)
 const belt=step(t,13.22,14.26)
 const hands=[1,-1].map(side=>{
  const drift=.164*Math.sin(5.74*t)*step(t,0,2)*(1-step(t,6,7.9))
  const walking=local(hip,yaw,.13+side*drift,.311*side,.055)
  const climbing=local(hip,yaw,.392,.28*side,.31)
  const hand=mix(walking,climbing,step(t,7.5,8.67))
  // The glove approaches the upright from the side, with the thumb
  // already under the rail. Open the fingers before moving away again.
  const reach=1-(1-grip)**2
  const palm=side===1?mix(hand,[-.704-.11*step(grip,.47,.88),-1.015,1.601],reach):hand
  const latch=local(hip,yaw,.073+.166*belt,side*(.29-.241*belt),.055+.063*Math.sin(Math.PI*belt))
  return mix(mix(palm,latch,step(t,11.33,13.22)),local(hip,yaw,.353,.156*side,.006),step(t,14.26,boardSeconds))
 })
 const poses=feet.map(marks=>boot(t,marks))
 return {eye,hip,yaw,hands,grip,belt,seated,soles:poses.map(x=>x.slice(0,3)),toes:poses.map(x=>x[3])}
}
