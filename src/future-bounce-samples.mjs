// On a unit sphere dΩ = d(azimuth) d(z). Allocate more sectors near
// the horizon and proportionally thicker bands to keep equal weights.
function ray(a,z){
 const r=Math.sqrt(1-z*z)
 return [r*Math.cos(a),r*Math.sin(a),z]
}
export function directions(n=96){
 if(n!==48&&n!==96)return Array.from({length:n},(_,i)=>
  ray(i*Math.PI*(3-Math.sqrt(5)),-(i+.5)/n))
 const out=[]
 for(const count of [n/4,n/6,n/12])for(const shift of [0,.5]){
  const z=-(out.length+count/2)/n
  // Avoid hits exactly on axis-aligned shadow edges. Keep the offset
  // fixed between eyes and frames, staggering each successive pair.
  for(let i=0;i<count;i++)out.push(ray((i+shift+1/32)*2*Math.PI/count,z))
 }
 return out
}
