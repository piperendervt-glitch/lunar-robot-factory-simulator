import assert from 'node:assert/strict'
import {AU,DAY,SYNODIC,RYUGU_YEAR,ryuguPosition,lambert,propagate,lunarPatch,
 transfer,windows,maxAu,lightTime,ryuguBandwidth,ryuguSky} from '../src/ryugu-orbit.mjs'

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
const norm=a=>Math.hypot(...a)
const distance=(a,b)=>norm(a.map((x,i)=>x-b[i]))
// a=(.963+1.416)/2. Kepler III gives 365.25 a^(3/2) days.
// The beat period is the reciprocal of the difference in cycles per day.
near(RYUGU_YEAR/DAY,473.845646)
near(SYNODIC/DAY,1593.729849)
near(SYNODIC/(365.25*DAY),4.363395)
// E=0, π/2, π give r/a=1-e, 1, 1+e. M=E-e sin E.
// Speeds from vis-viva: 29785.25437 sqrt(2/r - 1/1.1895) with r in au.
const e=.453/2.379
for(const [M,r,v] of [[0,.963,33115.977073],[Math.PI/2-e,1.1895,27309.835874],[Math.PI,1.416,22521.670848]]){
 const p=ryuguPosition(M*RYUGU_YEAR/(2*Math.PI))
 near(norm(p.r)/AU,r,1e-12)
 near(norm(p.v),v)
 const [x,y]=p.r,[u,w]=p.v
 near((x*w-y*u)/Math.sqrt(1-e*e)/(AU*1.1895*27309.835874),Math.cos(5.9*Math.PI/180))
}

// Three Hohmann transfers from 1 au. With V=2π au/year, arc time is
// 182.625 ((1+r)/2)^(3/2) days. Speeds at opposite apses are
// V sqrt(2r/(1+r)) and the same divided by r. The target circular speed
// is V/sqrt(r). An inward transfer requires two retrograde impulses.
for(const [r,days,departure,arrival,dv1,dv2] of [
 [.963,177.580667803,29503.212335,30636.772934,-282.042030,-284.713095],
 [1.19,209.257680789,31050.438263,26092.805263,1265.183897,1211.292648],
 [1.416,242.471461603,32247.754051,22773.837606,2462.499685,2256.671710]
]){
 const {v1,v2}=lambert([AU,0,0],[-r*AU,0,0],days*DAY)
 near(v1[0],0);near(v1[1],departure)
 near(v2[0],0);near(v2[1],-arrival)
 near(norm(v1)-29785.25436559,dv1)
 near(29785.25436559/Math.sqrt(r)-norm(v2),dv2)
}

// Independent initial-value checks with unit radius at periapsis and
// mu=1. The circular quarter, half and three-quarter arcs take t=angle.
// Barker's parabolic equation uses D=tan(nu/2). A hyperbola with e=2
// and |a|=1 has initial speed sqrt(3), mean anomaly 2 sinh(H)-H.
function checkArc(dt,r,speed){
 const x=[1,0,0],v=[0,speed,0]
 const {v1,v2}=lambert(x,r,dt,1)
 near(distance(v1,v),0,1e-10)
 near(distance(propagate(x,v,dt,1),r),0,1e-10)
 near(distance(propagate(r,v2,-dt,1),x),0,1e-10)
}
checkArc(Math.PI/2,[0,1,0],1)
checkArc(Math.PI,[-1,0,0],1)
checkArc(3*Math.PI/2,[0,-1,0],1)
for(const d of [.5,1,2])checkArc(Math.SQRT2*(d+d**3/3),[1-d*d,2*d,0],Math.SQRT2)
for(const h of [.2,.5,1.2])checkArc(2*Math.sinh(h)-h,[2-Math.cosh(h),Math.sqrt(3)*Math.sinh(h),0],Math.sqrt(3))
assert.equal(lambert([1,0,0],[1,0,0],1,1),null)
assert.equal(transfer(211*DAY,60),null) // near-radial arc through the Sun

// Test ellipse a=1.25, e=.2 with radii 1, 1.25 and 1.5 au. At E=±π/2,
// x=−ae, y=±a sqrt(1−e²), M=±(π/2−.2). The two equal-end-radius
// arcs through perihelion and aphelion have different peak distances.
const period=1.25**1.5*365.25*DAY,quarter=period*(.25-.2/(2*Math.PI))
const velocity=2*Math.PI*AU/(365.25*DAY)
const top=[-.25*AU,Math.sqrt(1.5)*AU,0],bottom=[top[0],-top[1],0]
const vx=velocity/Math.sqrt(1.25)
near(maxAu({r1:[AU,0,0],r2:top,v1:[0,velocity*Math.sqrt(1.2),0],start:0,end:quarter}),1.25)
near(maxAu({r1:top,r2:bottom,v1:[-vx,0,0],start:quarter,end:period-quarter}),1.5)
near(maxAu({r1:bottom,r2:top,v1:[vx,0,0],start:-quarter,end:quarter}),1.25)

// Earth patch using a circular lunar test velocity U=sqrt(muEarth/D).
// For transverse excess U(m-1/m) the geocentric speeds are U/m radial
// and mU transverse. Moon-relative speed U sqrt(1/m²+(m-1)²) then
// falls to R or R+100 km. Subtract circular speed at the parking orbit.
for(const [excess,relative,surface,capture] of [
 [1527.455112502,1138.497821378,2634.390423935,941.927630530],
 [2715.475755559,2064.699272231,3147.509920745,1464.826802121],
 [3818.637781254,3065.499200342,3878.288406467,2204.979535536]
]){
 const patch=lunarPatch([0,excess,0],[1,0,0],[0,1018.303408334,0])
 near(patch.moonExcess,relative)
 near(patch.surface,surface)
 near(patch.capture,capture)
}
// Nearly radial encounter. The perigee tends to 2D/(1+sqrt(1+2(V/U)²)),
// or ~26,700 km at 20 km/s and ~5,500 km at 100 km/s.
assert.ok(lunarPatch([-20000,1,0],[1,0,0],[0,1000,0]))
assert.equal(lunarPatch([-100000,1,0],[1,0,0],[0,1000,0]),null)

// One-way 149597870700 / 299792458 s per au and 2048/d² bit/s.
for(const [d,seconds,bps] of [
 [.1,49.900478,64000],[.5,249.502392,8192],[1,499.004784,2048],[2.416,1205.595558,350.861804]
]){
 near(lightTime(d*AU),seconds)
 near(ryuguBandwidth(d*AU),bps)
}
assert.ok(ryuguSky(4034*DAY).delay>1200)
for(const back of [false,true]){
 const after=back?405*DAY:4*DAY
 const rows=windows(after,back)
 assert.equal(rows.length,16)
 assert.ok(rows.some(t=>t.dv<6000)&&rows.some(t=>t.dv>(back?13000:21000)))
 assert.ok(transfer(800*DAY,180,back).dv>15000)
 const best=rows.reduce((a,b)=>a.dv<b.dv?a:b)
 assert.equal(best.start/DAY,back?1032:19)
 assert.equal(best.days,back?440:386)
 near(best.dv,back?5919.182573:5657.501003)
 for(const t of rows){
  assert.ok(t.start>=after&&t.start<after+SYNODIC)
  near(t.dv,t.departure+t.arrival)
  if(back)near(t.arrival,t.capture+1900)
  near(distance(propagate(t.r1,t.v1,t.end-t.start),t.r2),0,.1)
  near(distance(propagate(t.r2,t.v2,t.start-t.end),t.r1),0,.1)
  const sky=ryuguSky((t.start+t.end)/2,t)
  assert.ok(sky.au<=maxAu(t))
  for(const dir of [sky.sun,sky.earth,sky.moon])near(norm(dir),1)
  near(distance(sky.toEarth,sky.toMoon),384400000,.001)
  near(sky.distance,norm(sky.toMoon))
  near(ryuguSky(back?t.end:t.start,t).distance,0)
  near(norm(ryuguSky(back?t.start:t.end,t).toRyugu),0)
 }
}
console.log('PASS Ryugu Kepler orbit, Lambert, lunar escape/capture, windows, light time and sky')
