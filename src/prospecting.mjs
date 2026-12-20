import {MOON,clamp,terrainLight} from './physics.mjs'
import {ground} from './terrain.mjs'
import {composition,MIX_DEPTH,ilmenite} from './geology.mjs'
import {clearSpectrum} from './solar.mjs'
import {ejectaSample} from './impact.mjs'

const eye=[-1,-2.1,1.633+.522]
export const OPTICAL_RANGE=4000
export const EXPOSURE=.2
// Shot-noise proxy for the illuminated column. A grazing beam still
// lights suspended grains when the horizontal slab would be dark.
export function spectralError(d,deep,light,z,damage=0,dose=0){
 return (1+d/OPTICAL_RANGE)*(deep?1.4:1)*Math.exp(dose/100)/
  Math.sqrt(light*Math.max(.001,z)*(1-damage))
}
const columnHeight=hit=>hit.z+ejectaSample(hit,.01).speed*EXPOSURE/Math.SQRT2-MOON.g*EXPOSURE**2/2

// Ray to the early ejecta at the height reached by the fastest 1% boundary.
// Trace against deck boxes and the same terrain used by the wheels. Include
// lunar curvature on long sight lines, using a local tangent at the camera.
export function visibility(w,body,hit,sun,powered){
 if(!w.equipment.science)return 'camera'
 if(!powered||w.tip||w.opticsDamage>=1)return 'offline'
 const o=body.point(...eye),dx=hit.x-o.x,dy=hit.y-o.y,d=Math.hypot(dx,dy)
 if(d>OPTICAL_RANGE)return 'distant'
 const z=columnHeight(hit)
 const p=body.local(hit.x,hit.y,z)
 if(!clearSpectrum(w,eye,[p.x,p.y,p.z],sun))return 'obscured'
 for(let l=.1;l<d;l+=l<60?.1:1){
  const f=l/d
  if(ground(o.x+dx*f,o.y+dy*f,w)>=o.z+(z-o.z)*f-l*(d-l)/(2*MOON.radius))return 'obscured'
 }
 if(terrainLight(sun,hit.x,hit.y,z,w)<.5)return 'dark'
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
  const light=terrainLight(w.sun,hit.x,hit.y,columnHeight(hit),w)
  const factor=spectralError(d,deep,light,w.sun.z,w.opticsDamage,w.opticsDose)
  const layer={from,to}
  for(const [key,floor] of Object.entries({water:4,fe:.5,ti:.3})){
   const error=floor*factor
   layer[key]={value:Math.max(0,rock[key]+noise()*error),error}
  }
  // Apply the same Ti proxy to the estimate and to its absolute bound.
  layer.ore={value:ilmenite(layer.ti.value),error:ilmenite(layer.ti.error)}
  layers.push(layer)
 }
 return {layers}
}
