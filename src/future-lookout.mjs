// Rope rail along the edge of the lookout, on the side of the base.
import {box as B,cyl as C,rod as R,group} from './mesh.mjs'
import {alloy,steel,dark,seal} from './heavy-geometry.mjs'
import {lookout} from './future-growth.mjs'
const orange='c8551b',edge=lookout.east+2.9
// Posts from the bend of the road to a little beyond the parked cars.
export const railPosts=Array.from({length:17},(_,i)=>[edge,lookout.south+4+i*2.4])
export function lookoutRail(plan,kit,ground){
 const [ox,oy]=railPosts[8],oz=ground(ox,oy)
 const o=kit.mesh(()=>{
  const top=railPosts.map(([x,y])=>[x-ox,y-oy,ground(x,y)-oz])
  for(const [i,[x,y,z]] of top.entries()){
   C(x,y,z+.045,.17,.09,dark,12)
   R([x,y,z+.02],[x,y,z+1.12],.03,alloy,10)
   C(x,y,z+1.13,.043,.05,orange,10)
   for(const h of [.62,1.05])R([x,y-.045,z+h],[x,y+.045,z+h],.045,steel,8)
   if(!i)continue
   const [,a,b]=top[i-1]
   // Two slack ropes, and a cloth tab halfway along the upper one.
   for(const h of [.62,1.05]){
    let last=[x,a,b+h]
    for(let k=1;k<=6;k++){
     const u=k/6,next=[x,a+(y-a)*u,b+(z-b)*u+h-.22*u*(1-u)]
     R(last,next,.012,h>1?orange:seal,6)
     last=next
    }
   }
   group([x,(a+y)/2,(b+z)/2+.995],0,()=>B(0,0,-.075,.008,.16,.15,orange))
  }
 })
 o.name='lookoutRail'
 o.position.set(ox,oy,oz)
 o.castShadow=o.receiveShadow=true
 return o
}
