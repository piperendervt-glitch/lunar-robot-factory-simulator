// Local axes match the wheel frame. A camera turn adds to the chassis
// heading. Earth uses the same transform, with only the last reported fix.
export const cabOrigin=[1.25,0,3.25]
export function heavyEye(t,z=t.z||0){
 const a=t.a||0
 return {x:t.x+cabOrigin[0]*Math.cos(a),y:t.y+cabOrigin[0]*Math.sin(a),z:z+cabOrigin[2]-(t.sink||0),az:a-Math.PI/2}
}
export const heavySize=t=>t.kind==='shop'?{width:18,depth:12,h:8}:{width:10,depth:4.5,h:3.25}
