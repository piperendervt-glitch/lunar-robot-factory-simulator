// Rigid transforms use the same XYZ Euler convention as the deck in view.mjs.
// The origin is that of the body itself, for the lander and for a yard alike.
export function pose(w){
 const cr=Math.cos(w.roll||0),sr=Math.sin(w.roll||0),cp=Math.cos(w.pitch||0),sp=Math.sin(w.pitch||0)
 const tip=w.tip,C=tip?Math.cos(tip.angle):1,S=tip?Math.sin(tip.angle):0
 const point=(x,y,z)=>{
  const X=cp*x+sp*z,Y=cr*y-sr*(cp*z-sp*x),Z=sr*y+cr*(cp*z-sp*x)-(w.sink||0)
  if(!tip)return {x:X,y:Y,z:Z}
  const d=tip.nx*(X-tip.x)+tip.ny*(Y-tip.y),u=d*(C-1)+(Z-tip.z)*S
  return {x:X+tip.nx*u,y:Y+tip.ny*u,z:tip.z+(Z-tip.z)*C-d*S}
 }
 const o=point(0,0,0)
 const gx=o.z-point(1,0,0).z,gy=o.z-point(0,1,0).z,normal=point(0,0,1).z-o.z
 const local=(x,y,z)=>{
  const dot=p=>(p.x-o.x)*(x-o.x)+(p.y-o.y)*(y-o.y)+(p.z-o.z)*(z-o.z)
  return {x:dot(point(1,0,0)),y:dot(point(0,1,0)),z:dot(point(0,0,1))}
 }
 return {point,local,gx,gy,normal}
}
