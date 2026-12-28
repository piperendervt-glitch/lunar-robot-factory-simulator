// Local axes match the wheel frame. A camera turn adds to the chassis
// heading. Earth uses the same transform, with only the last reported fix.
import {machine,EXCAVATOR,CARRIER,WORKS} from './heavy-spec.mjs'
const both=[-1,1]
export const cabOrigin=EXCAVATOR.cab
// The driver of the crane faces the jib, wherever it has slewed to.
export const cabTurn=t=>t.kind==='crane'?t.slew||0:0
const headed=new Set(['crane','carrier','paver'])
export const cabOf=t=>{
 let [u,v,z]=(machine(t)||EXCAVATOR).cab
 // These carry a camera head. The picture is taken just before its lenses.
 if(headed.has(t.kind))u+=.12
 // The camera of the crane stands on the deck that slews.
 if(t.kind==='crane'&&t.slew){const c=Math.cos(t.slew),s=Math.sin(t.slew);return [u*c-v*s,u*s+v*c,z]}
 return [u,v,t.kind==='carrier'?z-8+(t.height??8):z]
}
export function heavyEye(t,z=t.z||0){
 const a=t.a||0,[u,v,h]=cabOf(t)
 return {x:t.x+u*Math.cos(a)-v*Math.sin(a),y:t.y+u*Math.sin(a)+v*Math.cos(a),z:z+h-(t.sink||0),az:a+cabTurn(t)-Math.PI/2}
}
export function heavySize(t){
 if(t.ring)return {width:2*t.ring+1,depth:2*t.ring+1,h:1.4}
 if(t.boxes)return {width:t.width,depth:t.depth,h:2.6}
 const [width,depth,h]=(WORKS[t.kind]||machine(t)||EXCAVATOR).size
 return {width:width+(t.units>1?10*(t.units-1):0),depth,h}
}
// Rectangles a work covers on a map. A closed way bends round corners.
export const heavyAreas=t=>t.boxes?t.boxes.map(([u,v,a,b])=>({x:t.x+u,y:t.y+v,width:2*a,depth:2*b,h:2.6})):[{x:t.x,y:t.y,...heavySize(t)}]
// Where the wheels of any machine stand, in its own frame. The carrier
// moves its feet. `lift` is the height of a foot in the air.
export function carrierFeet(t){
 // Without a deck the halves are apart. Each then stands on a triangle,
 // because its middle wheel has stepped in beside the hip.
 const apart=t.ready&&!t.hang?1:0,list=[]
 for(const s of both)for(const [i,u] of CARRIER.axles.entries()){
  const n=(s<0?0:3)+i,order=[0,4,2,3,1,5][n]
  let du=0,lift=0
  if(t.walking){
   const f=((t.gait||0)+order/6)%1
   if(f<5/6)du=.45-f*1.08
   else{const g=(f-5/6)*6;du=-.45+.9*g*g*(3-2*g);lift=.55*Math.sin(Math.PI*g)}
  }
  list.push({u:u+du,v:s*(i===1&&apart?CARRIER.inner:CARRIER.track),s,x:u,lift})
 }
 return list
}
export function wheelsOf(t){
 if(t.kind==='carrier')return carrierFeet(t)
 const m=machine(t),list=[]
 for(const u of m.axles||both.map(s=>s*m.axle))for(const s of both)list.push({u,v:s*m.track,s,x:u,lift:0})
 return list
}
