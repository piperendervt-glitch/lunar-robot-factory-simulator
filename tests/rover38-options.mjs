import {solarWatts,trackerWatts} from '../src/rover.mjs'

// Keep the 16 mounting options and the three low-Sun tests from 37
// identical across the local, shadow and freight comparisons.
export const options=[{mount:'none'}]
for(const area of [.2,.4,.6]){
 for(const mount of ['top','track'])options.push({mount,area})
 for(const panels of [1,2,3])options.push({mount:'side',panels,area})
}
export function firmPower(m,front=false){
 const el=Math.PI/90
 const directions=[Math.PI,Math.PI/2,-Math.PI/2]
 if(front)directions.push(0)
 return Math.min(...directions.map(a=>{
  const gross=solarWatts(m,{x:Math.cos(el),y:0,z:Math.sin(el),vis:1},a)
  return gross-trackerWatts(m,gross)
 }))
}
