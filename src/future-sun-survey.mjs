import {tangents} from './future-highlands.mjs'
import {futureGround} from './future-plan.mjs'
import {MOON} from './physics.mjs'

// Axes parallel and perpendicular to the horizontal component of sunlight.
// This survey stays in site coordinates when the detailed mesh follows
// the viewer. The guard extends past all four corners of the road atlas.
export const centre=[500,-1900],posts=1792,pitch=1
export const solarRadius=.265*Math.PI/180

// The area of a circular segment, including a possible solar eclipse
// by the regional horizon. daylightAt already dims the source for that
// horizon, so store visibility conditional on the remaining segment.
export function visibleDisc(s){
 if(s<=-1)return 0
 if(s>=1)return 1
 return .5+(Math.asin(s)+s*Math.sqrt(1-s*s))/Math.PI
}
export function discPoints(count,edge=-1){
 const points=[],step=(Math.sqrt(5)-1)/2
 for(let i=0;i<count;i++){
  const area=visibleDisc(edge)+(1-visibleDisc(edge))*(i+.5)/count
  let lo=-1,hi=1
  for(let j=0;j<22;j++){
   const y=(lo+hi)/2
   if(visibleDisc(y)<area)lo=y
   else hi=y
  }
  const y=(lo+hi)/2
  points.push([2*(((i*step+.5)%1)-.5)*Math.sqrt(1-y*y),y])
 }
 return points
}

export function surveySun({u,v,el,edge},height=futureGround,n=posts){
 const surface=new Float32Array(2*n*n)
 const row=new Float32Array(n),stack=new Int32Array(n),slopes=new Float32Array(n)
 const inv=1/Math.max(1e-8,visibleDisc((el-edge)/solarRadius))
 for(let j=0;j<n;j++){
  const b=(j+.5-n/2)*pitch
  for(let i=0;i<n;i++){
   const a=(i+.5-n/2)*pitch
   const z=height(centre[0]+a*u-b*v,centre[1]+a*v+b*u)
   surface[2*(i+n*j)]=z
   row[i]=(z-a*a/(2*MOON.radius))/pitch
  }
  tangents(row,slopes,stack)
  for(let i=0;i<n;i++){
   const a=(i+.5-n/2)*pitch
   const angle=Math.atan(slopes[i]+a/MOON.radius)
   surface[2*(i+n*j)+1]=Math.min(1,visibleDisc((el-angle)/solarRadius)*inv)
  }
 }
 return surface
}
