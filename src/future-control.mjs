// Control cabin to the north-west of the operating apron. Its forward
// axis is local -Y. The ground plan includes a turnout below the hatch.
import {clamp} from './physics.mjs'
import {lane} from './future-lanes.mjs'

const {PI,hypot,sin,cos,max,min,abs,atan2}=Math
export const control={x:110,y:-1270,z:-80,width:16,length:16,height:29,
 yaw:atan2(82,130),window:25.5,antenna:28}

export function watchNetwork(pads,ground){
 const post=(x,y,height)=>({x,y,z:ground(x,y),height})
 const watchPoles=[[9,51,0],[220,567,1],[520,167,3]].map(([x,y,pad])=>({
  ...post(x,y,12),pad,yaw:atan2(pads[pad].y-y,pads[pad].x-x)
 }))
 return {watchPoles,radioPoles:[post(0,-660,20)]}
}

// West from the gate, a tangent quarter circle outside the berm,
// then north to the parking strip. Delay the climb until the last
// 176 m to limit the depth of fill at the western toe of the berm.
export function towerRoad(pad){
 const radius=96.5,cx=pad.x,cy=pad.y+radius-84,west=cx-radius
 const turn=radius*PI/2,end=control.y-21,run=turn+end-cy
 const rise=(control.z-pad.z)/176
 const height=s=>pad.z+rise*max(0,min(run,s)-run+176)
 const points=[]
 for(let i=0;i<=72;i++){
  const a=i*PI/144
  points.push([cx-radius*sin(a),cy-radius*cos(a),height(a*radius)])
 }
 points.push([west,end,control.z],[west,control.y-15,control.z])
 const access=lane(7,points)
 access.tower=true
 function bed(x,y,z){
  if(x<50||x>cx-5||y<-1550||y>-1230)return z
  const a=atan2(max(0,cx-x),max(0,cy-y))
  const d=y<cy?abs(hypot(x-cx,y-cy)-radius):hypot(x-west,max(0,y-end))
  const q=max(abs(x-control.x)-10,abs(y-control.y)-10)
  const parking=max(abs(x-west-3)-8,abs(y-end-6)-6)
  const edge=min(d-3.5,q,parking)
  if(z===undefined)return edge<=0
  const s=y<cy?radius*a:turn+y-cy
  const level=min(q,parking)<d-3.5?control.z:height(s)
  const span=.6*max(0,edge)
  // The western shoulder meets the existing level gate. Preserve
  // the north-south profile of the road beyond that landing.
  const approach=.162*min(0,y-pad.y+85)*clamp((x-cx+14)/9)
  return clamp(z,level+approach-span,level+approach+span)
 }
 return {access,bed}
}
