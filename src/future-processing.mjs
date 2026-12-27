// Equipment is built into the same static batch as its bearing walls.
// SI coordinates relative to the service face of each process block.
import {box as B,cyl as C,group,rod as R,lathe,along,tilt} from './mesh.mjs'
import {beam,both,ring} from './heavy-geometry.mjs'
import {drain} from './future-bond.mjs'
const steel='989491',iron='46494a',lag='a3acb8',frost='b9b8b3',oxide='824823'
export function panels(plan){
 const locate=(x,name,w,h,z,depth)=>{
  const q=plan.terraces.find(r=>r.x===x&&r.tier===2)
  return {x,y:q.y-q.length/2-depth,z:q.z+z,w,h,name}
 }
 return [locate(408,'HANGAR 2',26,5,59.3,6.73),locate(471,'WATER PLANT',22,4,51.6,7.86),
  {...locate(441,'OXYGEN PLANT',19,3,60.5,4.86),x:446}]
}
function valve(x,y,z,r){
 B(x,y,z,2.7*r,2.6*r,2*r,steel,.32*r)
 C(x,y,z+r,r*.63,2*r,frost,8)
 C(x,y,z+2*r,.84*r,.33*r,oxide,9)
 for(const s of both)R([x+1.4*r*s,y,z],[x+1.6*r*s,y,z],1.16*r,frost,12)
}
function coldBox(){
 // Two insulated buffer spheres on annular cradles.
 for(const x of [-7.2,6.42]){
  C(x,6,1.45,2.95,2.9,steel,12)
  group([x,6,5.08],0,()=>{
   lathe(Array.from({length:13},(_,i)=>{
    const a=Math.PI*(i/12-.5)
    return [3.9*Math.sin(a),3.9*Math.cos(a)]
   }),lag,18)
   ring(-.12,.12,3.942,.07,iron,18)
   C(0,0,4.01,.71,.55,steel,9)
   R([0,0,4.29],[0,0,5.58],.28,lag,9)
  })
 }
 R([-7.23,6,10.66],[6.42,6,10.66],.27,steel,10)
 valve(-.5,6,10.66,.35)
 for(let i=0;i<9;i++){
  const u=-12+i*3
  B(u,16,2.7,.36,6.86,5.4,iron)
  for(const s of both)B(u+.19*s,16,2.64,.13,6.53,5.04,'535959')
 }
}
function separation(){
 B(0,0,.13,11.5,6.2,.26,iron,.48)
 for(const dx of [-4.75,4.75]){
  B(dx,4,-.13,.57,14,.26,steel)
  beam([dx,11,-8.84],[dx,.1,-.34],.52,.81,iron)
 }
 C(0,0,13.57,2.3,26.48,lag,18,.88)
 C(0,0,26.83,1.08,.76,frost,12)
 for(let k=0;k<10;k++){
  const v=1.46+k*2.55
  C(0,0,v,2.343,.142,k%4?steel:iron,18)
  for(const x of [1.9,2.3]){
   C(x,-1.69,v,.18,2.63,k%3?steel:lag,8)
   C(x,-1.69,v+1.17,.25,.137,iron,8)
  }
 }
 for(const s of both){
  C(2.72*s,0,12.87,.334,25.16,s>0?frost:iron,10)
  for(const v of [4.7,18.6,24]){
   R([0,0,v],[4.19*s,0,v],.348,lag,8)
   valve(3.42*s,0,v,.36)
  }
  C(s*.52,-2.53,13.27,.066,26,steel,6)
 }
 for(let j=1;j<53;j++)R([-.52,-2.53,j*.5],[.52,-2.53,j*.5],.051,iron,5)
 for(const z of [1.2,13,25])group([0,0,z],0,()=>ring(0,.23,3.82,1.51,iron,18))
}
function water(){
 for(const s of both){
  C(s*9,8,3.43,2.16,6.86,steel,18,.54)
  for(const z of [1.1,4.6,6.41])C(s*9,8,z,2.21,.14,iron,18)
  R([s*9,8,5.42],[s*9,-3.65,5.42],.54,lag,10)
  R([s*9,-3.65,5.42],[s*9,-3.65,-2.05],.54,lag,10)
  R([s*9,-3.65,-2.05],[s*9,0,-2.05],.54,steel,10)
 }
 B(0,4,2.47,6.66,6.47,4.94,steel,.32)
 C(0,4,5.15,2.83,1.23,iron,10)
 along([-14,19,.62],[0,4,7.32],h=>{
  B(0,0,h/2,2.7,1.25,h,iron)
  for(let i=.35;i<h;i+=1.54)B(0,0,i,2.92,1.38,.168,steel)
  for(const s of both)C(s*1.37,.36,h/2,.092,h,lag,6)
 })
 R([-9,-3.65,5.42],[9,-3.65,5.42],.54,lag,10)
 for(const x of [-5,2])valve(x,-3.65,5.42,.52)
}
// One cold-room exchanger. The mounting feet, ground connections and
// two short feeds enter the fired backing. The cassette clears the
// 2.70 m printed rib. Its seven leaves radiate from both faces.
export function storeCooling(depot){
 group([0,5.64,0],Math.PI/2,()=>drain(depot))
 R([2.79,5.64,2.5],[2.79,14.39,2.5],.032,steel,6)
 for(let y=7.12;y<14;y+=1.48)B(2.56,y,2.5,.58,.116,.14,iron)
 group([2.83,21.17,1.56],Math.PI/2,()=>{
  B(0,0,0,12.84,.105,2.57,'aaa99f')
  for(const s of both){
   B(0,-.21,s*1.236,13.03,.542,.137,steel)
   B(s*6.42,-.211,0,.184,.545,2.39,lag)
   for(const u of [-6.16,-2.05,2.05,6.16])
    B(u,.266,s*1.17,.347,.567,.22,iron)
   const x=s*6.784
   R([x,.63,-.94],[x,-.13,-.94],.108,steel,8)
   R([x,-.13,-.94],[x,-.13,.94],.106,steel,8)
   R([x,-.13,.94],[6.41*s,-.13,.94],.108,steel,8)
   B(x,-.13,.27,.318,.28,.34,iron)
   R([x,-.23,.27],[x,-.402,.27],.114,oxide,8)
  }
  // Fold the lip close to the backing so the same cast edge meets
  // each shallow fin within a fraction of its projected pitch.
  for(let k=-3;k<=3;k++)tilt([0,-.095,k*.314],.21,()=>{
   B(0,0,0,12.72,.08,.029,'535959')
   B(0,-.04,0,12.72,.025,.031,steel)
  })
  for(const u of [-2.05,2.05])B(u,-.248,0,.081,.372,2.37,steel)
 })
}
export function processing(plan){
 const depot=plan.store
 group([depot.x,depot.y-depot.length/2,depot.z],0,()=>{
  B(0,.25,1.23,2.26,.54,2.5,steel)
  for(const s of both)B(1.17*s,.08,1.29,.226,.83,2.59,iron)
  for(let i=0;i<10;i++)B(0,-.058,.11+.25*i,2.13,.109,.213,
   i===3||i===7?steel:i<3?'5c5752':'999995')
  B(0,-.135,3.08,3.18,.486,.83,iron)
  B(0,-.14,2.56,2.73,.763,.21,steel)
  B(0,-.24,.099,2.29,.25,.18,oxide)
 })
 if(plan.liquefier){
  const {x,y,z}=plan.liquefier
  group([x,y,z],0,separation)
 }
 for(const {x,y,z,w,h,name} of panels(plan)){
  B(x,y+.338,z,w+.43,.284,h+.42,iron)
  const q=plan.terraces.find(r=>Math.abs(r.x-x)<r.width/2&&r.tier===2)
  const front=q.y-q.length/2
  // Wrap the luminous face with channels. The lower strut carries
  // the cantilever load back into an anchor below the roof line.
  for(const s of both){
   B(x,y+.18,z+s*(h/2+.122),w+.62,.54,.235,lag)
   B(x+s*(w/2+.135),y+.18,z,.262,.54,h,steel)
   const a=x+s*.39*w,seat=Math.min(z-h/2,q.z+q.height-.42)
   B(a,y+.58,z,.37,.295,h+.59,steel)
   for(const k of both){
    const end=seat-2.85+2.85*k
    beam([a,y+.57,z+k*(h/2-.21)],[a,front,end],.337,.365,steel)
    B(a,front-.12,end,.69,.32,.89,iron)
   }
  }
  if(name!=='HANGAR 2')group([q.x,front,q.z+q.height],0,name==='WATER PLANT'?water:coldBox)
 }
}
