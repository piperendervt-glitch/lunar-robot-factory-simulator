import {domeSpec} from './future-dome-spec.mjs'

// One sixth of the cutter schedule for the 28 m cap. Pairs are azimuth
// in degrees and arc length down the meridian in metres. Relaxed on a
// sphere with the crown pinned and a regular 36-sided compression ring,
// then mirrored and rounded to a tenth of a degree and a centimetre.
const sector=[
 [[0,2.05]],
 [[0,4.12],[30,4.06]],
 [[0,6.24],[19.8,6.04],[40.2,6.04]],
 [[0,8.29],[15,8.06],[30,8.15],[45,8.06]],
 [[0,10.5],[11.8,10.04],[23.9,10.24],[36.1,10.24],[48.2,10.04]],
 [[0,12.82],[9.4,12.04],[19.9,12.14],[30,12.54],[40.1,12.14],[50.6,12.04]],
 [[5.7,14.46],[15,14.2],[24.8,14.27],[35.2,14.27],[45,14.2],[54.3,14.46]],
 [[10],[20],[30],[40],[50],[60]]
]
export function glazing(){
 const {radius:r,height,span}=domeSpec
 const points=[[0,0,height]],faces=[],edges=[]
 let previous=[0]
 for(const course of sector){
  const ring=[]
  for(let j=0;j<6;j++)for(const [degrees,arc] of course){
   const a=(degrees+60*j)*Math.PI/180
   const rho=arc?r*Math.sin(arc/r):span,z=arc?height+r*(Math.cos(arc/r)-1):0
   ring.push(points.push([rho*Math.cos(a),rho*Math.sin(a),z])-1)
  }
  // Each rim edge and each radial strut is visited exactly once.
  // The last two courses retain 36 nodes and advance half a pitch.
  const n=ring.length,m=previous.length
  for(let j=0;j<n;j++)edges.push([ring[j],ring[(j+1)%n]])
  for(let i=0,j=0;i<m||j<n;){
   const a=previous[i%m],b=ring[j%n]
   edges.push([a,b])
   if(m===1||(j+.5)*m<(i+.5)*n){
    faces.push([a,b,ring[++j%n]])
    if(m===1&&j===n)break
   }else faces.push([a,b,previous[++i%m]])
  }
  previous=ring
 }
 return {points,faces,edges}
}
