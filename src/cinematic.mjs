// Art direction of the lookout film. Keep the date ephemeris immutable.
// Base axes are east, north, up. Azimuth is measured clockwise from north.
import {daylightAt,rideDay} from './future-date.mjs'
export function cinematicDay(){
 const {sky}=daylightAt(rideDay),az=131*Math.PI/180,el=20.5*Math.PI/180
 const x=Math.sin(az)*Math.cos(el),y=Math.cos(az)*Math.cos(el),z=Math.sin(el)
 const direction=[x,y,z],earthSun=direction.slice()
 const earth=.5*(1-sky.earthDir.reduce((sum,v,i)=>sum+v*direction[i],0))
 return {direction,edge:0,lit:1,sky:{...sky,x,y,z,el,az,earthSun,earth}}
}
// The 125 degree rectilinear lens. Limit vertical stretch on narrow windows.
export const cinematicFov=aspect=>360/Math.PI*Math.atan(Math.tan(62.5*Math.PI/180)/Math.max(4/3,aspect))
export const lookoutStart={x:318,y:-2043.45,z:-192.5,yaw:.05}
