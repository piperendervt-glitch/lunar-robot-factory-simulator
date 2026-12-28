// Local axes match the wheel frame. A camera turn adds to the chassis
// heading. Earth uses the same transform, with only the last reported fix.
import {machine,EXCAVATOR} from './heavy-spec.mjs'
export const cabOrigin=EXCAVATOR.cab
export const cabOf=t=>{
 const [u,v,z]=(machine(t)||EXCAVATOR).cab
 return [u,v,t.kind==='carrier'?z-8+(t.height??8):z]
}
export function heavyEye(t,z=t.z||0){
 const a=t.a||0,[u,v,h]=cabOf(t)
 return {x:t.x+u*Math.cos(a)-v*Math.sin(a),y:t.y+u*Math.sin(a)+v*Math.cos(a),z:z+h-(t.sink||0),az:a-Math.PI/2}
}
export function heavySize(t){
 if(t.kind==='shop')return {width:18,depth:12,h:8}
 const [width,depth,h]=(machine(t)||EXCAVATOR).size
 return {width,depth,h}
}
