// A vertical circular arc per 100 m. Its direction b is measured in the
// launch tangent plane, before adding the curved lunar height datum.
import {MOON,clamp} from './physics.mjs'
import {ground} from './terrain.mjs'
import {surveyed} from './lola.mjs'

const rad=Math.PI/180
// Size of the whole cross-section. 1 is the first line: a bore of 0.7 m on
// a bed 2 m wide, with cargo of about 150 kg filling the cradle. Lengths
// across the track grow with it, areas with its square, masses that are
// long as well as wide with its cube.
export const bore=l=>l?.bore??1
export const headUnits=l=>bore(l)**3
export const headKg=l=>130*headUnits(l)
export const frameKg=l=>10*headUnits(l)
export const fitKg=l=>150*headUnits(l)
export const driverDrop=d=>d*d/(2*MOON.radius)
export const verticalAcceleration=(v,k)=>v*v*k

// Integrate the unit tangent exactly. The sinc form is well conditioned
// for the straight limit as well as for an arbitrarily shallow bend.
export function arcPoint(arc,s){
 const {b,k}=arc,t=k*s/2,r=t?s*Math.sin(t)/t:s
 const d=arc.d+r*Math.cos(b+t),z=arc.z+r*Math.sin(b+t)
 return {d,z,h:z+driverDrop(d),beta:(b+2*t)/rad,k}
}
export function nextArc(w,line,prev,z0,start){
 const {d,z,beta}=prev,b=beta*rad
 // Target the tangent-plane elevation a little ahead. Do not use
 // extrapolated ground outside the measured map to steer the guideway.
 const a=line.az*rad,look=1200
 const target=r=>{
  const x=line.x+r*Math.sin(a),y=line.y+r*Math.cos(a)
  return surveyed(x,y)?ground(x,y,w)-z0-driverDrop(r):null
 }
 let bend=-Infinity
 for(let r=100;r<=look;r+=100){
  const goalZ=target(d+r)
  if(goalZ==null)break
  const dz=goalZ-5-z
  const goal=Math.atan2(dz,r)
  bend=Math.max(bend,2*Math.sin(goal-b)/Math.hypot(r,dz))
 }
 const rc=line.rc??9000
 // At a selected station the player can ask for a horizontal tangent.
 // Reserve the angle still removable on the remaining circular arcs.
 const room=line.levelAt?Math.max(0,line.levelAt-start-100)/rc:Math.PI/4
 const limit=Math.min(Math.PI/4,room)
 const angle=clamp(b+100*(bend===-Infinity?0:bend),-limit,limit)
 const k=clamp((angle-b)/100,-1/rc,1/rc)||0
 return {d,z,b,k}
}
export function driverAxis(line,s){
 const i=Math.max(0,Math.floor(s/100)),n=line.sections?.length||0
 const extension=line.job?.work==='extend'&&line.job.seg?.arc
 const arc=line.sections?.[i]?.arc??(i===n?extension:null)
 if(arc)return arcPoint(arc,s-100*i)
 // The last built arc ends at the tangent used for extrapolation. It
 // must not wind in circles when a requested shot is longer than the line.
 const last=extension||line.sections?.[n-1]?.arc
 if(last&&i>=n){
  const {d,z,beta}=arcPoint(last,100)
  return arcPoint({d,z,b:beta*rad,k:0},s-100*(n+Number(!!extension)))
 }
 return arcPoint({d:0,z:0,b:line.pitch*rad,k:0},s)
}
