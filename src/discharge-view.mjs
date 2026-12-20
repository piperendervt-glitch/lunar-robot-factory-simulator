// Display only. The collector owns position, timing, impact and inventory.
import {MOON,clamp} from './physics.mjs'
import {ROVER} from './power.mjs'
import {parcelAt} from './collector.mjs'

// The visible crown sits on the grate. At one truckload the grate is
// covered. Further material is inside the hopper, not a taller obstacle.
export const intakeScale=raw=>Math.cbrt(clamp(raw/ROVER.cap))
export const fragments=share=>32+2*Math.round(48*clamp(share))

// Symmetric samples: each pair follows the same ballistic centre, with
// the vertical spread pinched at the outlet and the receiving plane.
export function shower(p,t,count,emit){
 const {x,y,z}=parcelAt(p,t)
 const spread=Math.min(1,Math.cbrt(p.kg))
 const room=p.drop==null?Infinity:Math.max(0,MOON.g*(p.drop*p.drop-t*t)/2)
 const vertical=spread*Math.min(p.z-z,.13*t,room)
 const start=17.4*p.start+71*p.x+31*p.y
 for(let j=0;j<count/2;j++){
  const a=start+2.4*j
  const dx=spread*(.027*Math.cos(a)+.024*t*Math.sin(5.2*a))
  const dy=spread*(.027*Math.sin(2.3*a)+.024*t*Math.cos(6.3*a))
  const dz=vertical*Math.sin(3.7*a)
  const size=spread*(1+.36*Math.cos(4.7*a))
  emit(x+dx,y+dy,z+dz,size)
  emit(x-dx,y-dy,z-dz,size)
 }
}
