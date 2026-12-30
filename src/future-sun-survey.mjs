import {tangents} from './future-highlands.mjs'
import {futureGround} from './future-plan.mjs'
import {MOON} from './physics.mjs'

// Axes parallel and perpendicular to the horizontal component of sunlight.
// This survey stays in site coordinates when the detailed mesh follows
// the viewer. The guard extends past all four corners of the road atlas.
export const centre=[500,-1900],posts=1792,pitch=1
export const solarRadius=.265*Math.PI/180
export const samples=15,sections=128,spacing=12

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

// A vertical section perpendicular to the horizontal solar direction,
// every 12 m. Each column stores its datum and the minimum world Z
// clearing the terrain for each strip of the Sun. Query the upper hull
// in order of increasing slope. Only the live maps resolve the last
// section of the ray, so neither endpoint can occlude its own receiver.
export function sunSections(surface,{el,edge}){
 const step=samples+1,data=new Float32Array(posts*sections*step)
 const rise=discPoints(samples,(edge-el)/solarRadius).map(([,y])=>Math.tan(el+y*solarRadius))
 const z=new Float64Array(posts),stack=new Int32Array(posts)
 const radius=MOON.radius
 for(let j=0;j<posts;j++){
  const base=j*posts
  let top=-1,i=posts
  for(let k=sections-1;k>=0;k--){
   const a=(k+.5-sections/2)*spacing
   const x=posts/2+a,b=(j*sections+k)*step
   data[b]=.5*(surface[2*(base+x-1)]+surface[2*(base+x)])
   while(i>x+spacing){
    i--
    const t=i+.5-posts/2
    z[i]=surface[2*(base+i)]-t*t/(2*radius)
    while(top>0){
     const p=stack[top],q=stack[top-1]
     if((z[p]-z[i])*(q-i)>(z[q]-z[i])*(p-i))break
     top--
    }
    stack[++top]=i
   }
   let n=0
   for(let s=0;s<samples;s++){
    const slope=rise[s]-a/radius
    while(n<top&&z[stack[n]]-z[stack[n+1]]<=slope*(stack[n]-stack[n+1]))n++
    const p=stack[n],d=p+.5-x
    data[b+1+s]=z[p]-slope*d+a*a/(2*radius)
   }
  }
 }
 return data
}
