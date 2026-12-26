// Low precision calendar for the film. All arguments below are degrees.
// IAU lunar pole and prime meridian, periodic terms E1..E13. The input
// vectors are in the J2000 equatorial frame, not the camera frame.
import {MOON} from './physics.mjs'
const rad=Math.PI/180,S=a=>Math.sin(a*rad),C=a=>Math.cos(a*rad)
const rx=([x,y,z],a)=>[x,y*C(a)-z*S(a),y*S(a)+z*C(a)]
const rz=([x,y,z],a)=>[x*C(a)-y*S(a),x*S(a)+y*C(a),z]
const unit=a=>a.map(x=>x/Math.hypot(...a))
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
export function lunarSky(utc){
 const d=(Date.parse(utc)-Date.UTC(2000,0,1,12))/86400000,T=d/36525
 const e=[125.045-.0529921*d,250.089-.1059842*d,260.008+13.0120009*d,
  176.625+13.3407154*d,357.529+.9856003*d,311.589+26.4057084*d,
  134.963+13.064993*d,276.617+.3287146*d,34.226+1.7484877*d,
  15.134-.1589763*d,119.743+.0036096*d,239.961+.1643573*d,25.053+12.9590088*d]
 const a=269.9949+.0031*T+dot([-3.8787,-.1204,.07,-.0172,0,.0072,0,0,0,-.0052,0,0,.0043],e.map(S))
 const b=66.5392+.013*T+dot([1.5419,.0239,-.0278,.0068,0,-.0029,0,0,0,.0009,0,0,-.0009],e.map(C))
 const w=38.3213+13.17635815*d-1.4e-12*d*d+dot([3.561,.1208,-.0642,.0158,.0252,-.0066,-.0047,-.0046,.0028,.0052,.004,.0019,-.0044],e.map(S))
 function local(v){
  const p=rz(rx(rz(v,-a-90),b-90),-w-MOON.lon/rad)
  return rx([p[1],p[2],p[0]],MOON.lat/rad)
 }
 // Truncated lunar longitude, latitude and range (Meeus, ch. 47).
 const L=218.31645+13.17639648*d,D=297.85019+12.19074912*d,M=e[4]
 const P=134.9634+13.06499295*d,F=93.2721+13.22935024*d
 const lon=L+6.289*S(P)+1.274*S(2*D-P)+.658*S(2*D)+.214*S(2*P)-.186*S(M)-.114*S(2*F)
  +.059*S(2*D-2*P)+.057*S(2*D-M-P)+.053*S(2*D+P)+.046*S(2*D-M)+.041*S(P-M)-.035*S(D)-.031*S(M+P)
 const lat=5.128*S(F)+.28*S(P+F)+.277*S(P-F)+.173*S(2*D-F)+.055*S(2*D-P+F)+.046*S(2*D-P-F)+.033*S(2*D+F)+.017*S(2*P+F)
 const range=385001-20905*C(P)-3699*C(2*D-P)-2956*C(2*D)-570*C(2*P)
 const polar=(l,h,r)=>local(rx(rz([r*C(h),0,r*S(h)],l-1.397*T),23.43929))
 const moon=polar(lon,lat,range)
 const sol=polar(280.46646+.98564736*d+1.9146*S(M)+.02*S(2*M),0,149597871*(1-.01671*C(M)))
 const eye=moon.map((x,i)=>x+(i===2?MOON.radius/1000:0))
 const earthDir=unit(eye.map(x=>-x)),sun=unit(sol.map((x,i)=>x-eye[i]))
 const [x,y,z]=sun
 return {x,y,z,el:Math.asin(z),az:Math.atan2(x,y),earthDir,earthEl:Math.asin(earthDir[2]),earth:(1-dot(earthDir,sun))/2}
}
