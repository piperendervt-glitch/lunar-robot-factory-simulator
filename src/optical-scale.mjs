// Apparent size relative to a vertical 60 degree field. Headsets keep
// their fixed proximity bands even when their two projections differ.
export const detailScale=(fov=60,vr=false)=>vr?1:Math.tan(fov*Math.PI/360)*Math.sqrt(3)
export const shutter=1/48
export const sweep=(speed,radius)=>speed*shutter/radius
