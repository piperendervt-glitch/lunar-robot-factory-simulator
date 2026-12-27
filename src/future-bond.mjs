// Charge drain on the outside of a vault. The conductor connects the
// crown to a test link at hand height. Local -Y points out of the wall.
import {box,rod,cyl} from './mesh.mjs'
import {printDepth} from './future-print-spec.mjs'

export function drain({radius:r,wall:h,store},detail=true){
 const steel='767674',strap='a6a099',boot='383737'
 const hall=r===23
 const tips=store?printDepth.store:hall?printDepth.hall:printDepth.home
 const foot=tips-.15+(hall?.11:.09),shoulder=hall?.72:foot+.02
 const low=r+foot,high=store?low:r+shoulder
 const strapAt=(a,b)=>rod(a,b,.036,strap,5)
 const bracket=(a,b)=>rod(a,b,.068,steel,6)
 const under=[0,-low,0],rise=[0,-low,2.85]
 const stop=store?h-.12:h
 if(store)strapAt(under,[0,-high,stop])
 else{
  strapAt(under,rise)
  strapAt(rise,[0,-high,3.45])
  strapAt([0,-high,3.45],[0,-high,stop])
 }
 bracket([0,-high,3.58],[0,-r+.18,3.58])
 if(detail)for(let z=2.51;z<h-.19;z+=1.44){
  const d=z<2.85?low:high
  box(0,-d,z,.16,.128,.072,boot)
  bracket([0,-d,z],[0,-r+.17,z])
 }
 // The fall in standoff follows the retreat of the printed tips.
 const steps=store?0:Math.ceil(r*.62)+2
 function at(a,d){
  return [0,-d*Math.cos(a),h+d*Math.sin(a)]
 }
 let prev=[0,-high,stop]
 for(let i=1;i<=steps;i++){
  const a=Math.PI*.5*i/steps
  const next=at(a,r+.14+(shoulder-.14)*Math.cos(a)**2)
  strapAt(prev,next)
  if(i<steps&&(detail||!(i%2)))bracket(next,at(a,r-.19))
  prev=next
 }
 // The cold store circuit terminates at the exchanger's wall plate.
 if(store)bracket(prev,[0,-r+.18,stop])
 else if(!hall)cyl(0,0,h+r,.135,.31,steel,8)
 // Recessed inspection cover with dark gasket, hinges and a latch.
 const block=(x,d,z,w,b,t,c)=>box(x,-low-d,z,w,b,t,c)
 block(0,-foot/2,1.37,.92,foot+.13,1.31,boot)
 block(0,.094,1.37,.81,.09,1.20,steel)
 for(const z of [.98,1.76])block(-.39,.14,z,.103,.125,.185,strap)
 block(.272,.163,1.37,.081,.107,.288,boot)
 if(!detail)return
 block(.272,.216,1.37,.037,.026,.197,strap)
 block(-.072,.144,1.155,.395,.024,.061,'904429')
 for(const x of [-.32,.32])for(const z of [.851,1.889])
  rod([x,-low-.127,z],[x,-low-.161,z],.024,boot,6)
}
