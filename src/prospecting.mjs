import {MOON,clamp} from './physics.mjs'
import {ground} from './terrain.mjs'
import {composition,MIX_DEPTH} from './geology.mjs'
import {clearSpectrum} from './solar.mjs'
import {ejectaSample} from './impact.mjs'

const eye=[-1,-2.1,1.633+.522]
export const OPTICAL_RANGE=4000
export const EXPOSURE=.2

// Ray to the early ejecta at the height reached by the fastest 1% boundary.
// Trace against deck boxes and the same terrain used by the wheels. Include
// lunar curvature on long sight lines, using a local tangent at the camera.
export function visibility(w,body,hit,sun,powered){
 if(!w.equipment.science)return 'camera'
 if(!powered||w.tip)return 'offline'
 if(sun.vis<.5)return 'dark'
 const o=body.point(...eye),dx=hit.x-o.x,dy=hit.y-o.y,d=Math.hypot(dx,dy)
 if(d>OPTICAL_RANGE)return 'distant'
 const up=ejectaSample(hit,.01).speed/Math.SQRT2
 const z=hit.z+up*EXPOSURE-MOON.g*EXPOSURE**2/2
 const p=body.local(hit.x,hit.y,z)
 if(!clearSpectrum(w,eye,[p.x,p.y,p.z],sun))return 'obscured'
 for(let l=.1;l<d;l+=l<60?.1:1){
  const f=l/d
  if(ground(o.x+dx*f,o.y+dy*f,w)>=o.z+(z-o.z)*f-l*(d-l)/(2*MOON.radius))return 'obscured'
 }
 // Beyond 150 m even the lowest visible Sun clears the local relief.
 for(let l=.1;l<150;l+=.25){
  if(ground(hit.x+l*sun.x,hit.y+l*sun.y,w)>=z+l*sun.z)return 'dark'
 }
 return ''
}

// Inferred grades, never a material source. Archive only estimates and
// bounds. The error stream is local to this observation, independent of fps.
export function observe(w,body,hit,powered){
 const reason=visibility(w,body,hit,w.sun,powered)
 if(reason)return {reason}
 const camera=body.point(...eye),d=Math.hypot(hit.x-camera.x,hit.y-camera.y)
 let seed=(w.seed^Math.round(hit.t*30)^Math.round(hit.x*100)^Math.imul(7759,Math.round(hit.y*100)))>>>0
 const noise=()=>2*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-1
 const layers=[]
 if(hit.depth<=0)return {reason:'mixed'}
 const boundary=clamp(MIX_DEPTH-hit.top,0,hit.depth)
 for(const [from,to] of [[0,boundary],[boundary,hit.depth]]){
  if(to<=from)continue
  const depth=hit.top+(from+to)/2
  const rock=composition(w,hit.x,hit.y,depth)
  const deep=depth>=MIX_DEPTH
  const factor=(1+d/OPTICAL_RANGE)*(deep?1.4:1)/Math.sqrt(w.sun.vis*w.sun.z)
  const layer={from,to}
  for(const [key,floor] of Object.entries({water:4,fe:.5,ti:.3})){
   const error=floor*factor
   layer[key]={value:Math.max(0,rock[key]+noise()*error),error}
  }
  // The remote spectrum cannot count He-3 atoms. Invert the game's
  // basalt and exposure proxies with the measured values and propagate
  // worst-case error, including a residual for the proxy calibration.
  const B=(layer.fe.value+layer.ti.value-(deep?20.5:19))/3
  const E=(layer.water.value*(deep?2:1)-50)/20
  const scale=deep?.65:1,residual=.4*factor
  const error=scale*(2*(layer.fe.error+layer.ti.error)/3+layer.water.error*(deep?2:1)/20)+residual
  layer.he3={value:Math.max(0,(10+2*B+E)*scale+noise()*residual),error}
  layers.push(layer)
 }
 return {layers}
}
