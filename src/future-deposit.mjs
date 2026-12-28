// Projected ride only. The individual trajectories live on the GPU.
// Approximate the surface coverage of repeated impacts, not another
// source of grains. Distances are along the survey line in metres.
import {Vector3} from 'three'
import {clamp} from './physics.mjs'

// Three representative flat-ground throws, slow material first.
// Launch speed components (up, sideways, backwards) in m/s. The last
// band sets an outer bound, not a wind or a persistent airborne layer.
const g=1.62
export const landings=[[.5,.45,.21],[1,.77,.6],[1.8,1.1,1.35]].map(([up,across,back])=>{
 const time=2*up/g
 return {time,spread:time*across,lag:time*back,peak:up*up/(2*g)}
})
const triple=fn=>'vec3('+landings.map(b=>fn(b).toFixed(5)).join(',')+')'

export function passageDeposits({road,car,cars}){
 const axle=Math.abs(car.wheels[0][0]),start=cars[1].s
 const value=[new Vector3(),new Vector3()]
 function update(metres,p){
  const lead=p.metres!=null,front=value[lead?1:0]
  const rear=(lead?start:0)+metres-axle
  for(let i=0;i<landings.length;i++){
   const {time,lag}=landings[i]
   // Include distance driven during flight. This also advances the
   // last band as the rover coasts to rest. No history on a seek.
   front.setComponent(i,metres>0?rear-(p.v??0)*time-lag:0)
  }
  return Math.max(0,lead?metres:rear-road.threshold)
 }
 return {value,update}
}

export function depositedFines({car,cars}){
 const origin=cars[1].s-Math.abs(car.wheels[0][0])
 return `
    if(trackCentre>0.&&station<max(arrivals[0].x,arrivals[1].x)&&wear>0.){
     // Most fines stay close to the lip. Wider bands land later.
     // Reuse the actual bed and its pixel footprint at glancing angles.
     float offset=trackCentre-${car.tread/2}+.057*(rock-.58)+.026*(fine-.58);
     float loose=smoothstep(-.04-crossPixel*.5,.054+crossPixel*.5,offset);
     vec3 width=${triple(b=>b.spread)};
     vec3 coat=(vec3(1.)-smoothstep(vec3(0.),width,vec3(offset)))*vec3(.16,.072,.021);
     vec3 first=smoothstep(vec3(0.),vec3(.86),arrivals[0]-station);
     vec3 second=smoothstep(vec3(0.),vec3(.86),arrivals[1]-station)
      *smoothstep(vec3(0.),vec3(.86),vec3(station)-${triple(b=>origin-b.lag)});
     float cover=loose*dot(coat,first+second)*(.47+.53*fine);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.138,.137,.134),cover);
    }
 `
}

// Receive only on the exposed lower cargo rack and mudguard returns.
// The 1.8 m/s tail reaches 1 m in level flight, below the top of the
// strapped blanket. Keep all paint, polish and geometry unchanged.
export function soilReceiver(geometry,guards){
 const {position,normal,finish,dust,weather}=geometry.attributes
 const entries=[],ranges=[],ceiling=landings.at(-1).peak
 for(let i=0;i<position.count;i++){
  const z=position.getZ(i)
  if(z>=ceiling)continue
  const x=position.getX(i),y=position.getY(i)
  if(guards?(finish.getX(i)&31)!==17:x> -1.65||Math.abs(y)>.75||z<.59)continue
  // Facing into spray from below and inboard of the lips. The cargo
  // rack is inboard of the wheels, receiving spray from its outboard side.
  const side=normal.getY(i)*Math.sign(y)*(guards?-1:1)
  const facing=clamp(.56*normal.getX(i)+.44*side-.66*normal.getZ(i))
  const reach=clamp((ceiling-z)/.17)
  const sample=guards?.24:.29*clamp((Math.abs(y)-.14)/.43)
  const base=dust.getX(i)
  const gain=sample*reach*(.18+.82*facing)*(1-base)
  if(gain<=.001)continue
  entries.push(i,base,gain)
  // Omit long runs of completely unchanged seats and hardware from
  // the transfer. Merge neighbouring patches within 4 KiB of weather.
  const region=ranges.at(-1)
  if(!region||i-region.end>512)ranges.push({first:i,end:i})
  else region.end=i
 }
 let previous=0
 return distance=>{
  // Assumed 260 m for 63% of exposed sites to collect grains.
  // Quantise below the visible coverage increment. The record never
  // grows and seeking backwards restores the original clean values.
  const level=Math.round(256*(1-Math.exp(-distance/260)))/256
  if(level===previous||!entries.length)return
  previous=level
  for(let j=0;j<entries.length;j+=3){
   const i=entries[j],load=entries[j+1]+level*entries[j+2]
   dust.setX(i,load)
   weather.setX(i,load)
   weather.array[4*i+1]=(weather.array[4*i+1]&~1023)|Math.round(1023*load)
  }
  for(const attribute of [dust,weather]){
   attribute.clearUpdateRanges()
   for(const {first,end} of ranges)
    attribute.addUpdateRange(first*attribute.itemSize,(end-first+1)*attribute.itemSize)
   attribute.needsUpdate=true
  }
 }
}
