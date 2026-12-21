import assert from 'node:assert/strict'
import '../src/sim.mjs'
import {arcPoint,driverAxis,nextArc,verticalAcceleration} from '../src/driver-profile.mjs'
import {driverSection,driverShoulder} from '../src/driver-physics.mjs'
import {recoil,bracedLoad,driverStructure} from '../src/driver-structure.mjs'

const near=(actual,want)=>assert.ok(Math.abs(actual-want)<1e-8,actual+' vs '+want)

// The signed curvature is positive towards the sky. v²/Rc is in m/s².
// 2,380² = 5,664,400; compare both the rounded and model lunar radii.
for(const [v,r,a] of [[2380,57800,98],[2380,1737000,3.2610247553252734],
 [2380,-1737400,-3.26027397260274],[400,8000,20]]){
 near(verticalAcceleration(v,1/r),a)
}

// Circle with R=1000 m. The chord endpoints are (R sin u, R(1−cos u)).
// An arc of opposite curvature reverses only the vertical displacement.
for(const [deg,d,z] of [[30,500,1000-500*Math.sqrt(3)],[-45,500*Math.SQRT2,500*Math.SQRT2-1000],
 [60,500*Math.sqrt(3),500]]){
 const arc={d:0,z:0,b:0,k:Math.sign(deg)/1000}
 const q=arcPoint(arc,1000*Math.abs(deg)*Math.PI/180)
 near(q.beta,deg);near(q.d,d);near(q.z,z)
 near(q.h,z+d*d/3474800)
}

// For k=0, d=s cos b and z=s sin b. At each 100 m boundary there is
// no jump when taking the next section, even for an extension in progress.
for(const [deg,d,z] of [[0,100,0],[30,50*Math.sqrt(3),50],[-45,50*Math.SQRT2,-50*Math.SQRT2]]){
 const line={pitch:deg,sections:[{arc:{d:0,z:0,b:deg*Math.PI/180,k:0}}],
  job:{work:'extend',seg:{arc:{d,z,b:deg*Math.PI/180,k:0}}}}
 for(const m of [1,1.5,2]){
  const q=driverAxis(line,100*m)
  near(q.d,d*m);near(q.z,z*m);near(q.beta,deg)
 }
}

// On a level reference plane with the rail tangent initially horizontal,
// the farthest point (1,200 m) gives the least downward curvature.
// The radius from x² + (y-R)² = R² is (x² + y²)/(2y).
for(const z of [0,1,4]){
 const y=-5-z-1200**2/3474800
 const arc=nextArc({terrain:{estimated:true}},{x:0,y:0,az:0},{d:0,z,beta:0},0,0)
 near(arc.k,2*y/(1200**2+y*y))
}

// A 100 m pulse at 100 m/s² reaches v²=20,000. The normal component
// is then 20, 10 or 5 m/s²; transverse and axial accelerations add
// in quadrature, even though a descending arc reverses the sign.
for(const [r,n] of [[1000,20],[-2000,10],[4000,5]]){
 const seg={kg:1130,arc:{d:0,z:0,b:0,k:1/r}}
 const q=driverStructure({},{pitch:0},[seg],{kg:10,bucket:10,speed:Math.sqrt(20000),
  length:100,total:105,brake:5,g:100/9.80665})
 near(q.curve,n);near(q.payloadG,Math.sqrt(10000+n*n)/9.80665)
}

// Normal acceleration vector (−sin b, cos b) times v²/Rc.
// At tan b=3/4 and mass 10 kg, H = −8a+6c, V = 16.24+6a+8c.
for(const [a,c,H,V] of [[10,20,40,236.24],[-10,10,140,36.24],[50,-20,-520,156.24]]){
 const q=recoil(10,a,Math.atan(.75)*180/Math.PI,c)
 near(q.horizontal,H);near(q.down,V)
}

// A 3:4 vector (kN) carried first by 100 kN per brace. At 250 kN
// the unbraced, one- and two-brace residuals are 250, 150 and 50 kN.
for(const [n,H,V,use] of [[1,-150,200,0],[2,-90,120,1],[3,-30,40,1],[4,0,0,5/6]]){
 const q=bracedLoad({horizontal:-150000,down:200000},n)
 near(q.use,use);near(q.reaction.horizontal,H*1000);near(q.reaction.down,V*1000)
}

// Ten seats, 100 kg deck each. Static N=649.6 N. At 1 g lunar
// weight of a 20 kg car, +3.248 N per seat. Horizontal limit per
// seat = N tan(35°) + 4π × .18² × 170. Apply only the pulse here.
const slip=10*((649.6+3.248)*Math.tan(35*Math.PI/180)+4*Math.PI*.18**2*170)
for(const ratio of [.8,1.1,1.6]){
 const a=slip*ratio/20
 const q=driverStructure({},{pitch:0},[{kg:1130}],{
  kg:10,bucket:10,length:200,speed:Math.sqrt(400*a),g:a/9.80665,brake:1,total:201
 })
 near(q.stress,ratio)
 assert.equal(!!q.first,ratio>1)
}

// Two 35° shoulders of height H−1 beside the 2 m wide core.
// Each has area (H−1)²/(2 tan 35°). Use a 10 m long prism.
const run=1/Math.tan(35*Math.PI/180)
for(const [H,fill,width] of [[1,20,0],[2,40+10*run,run],[4,80+90*run,3*run]]){
 near(driverSection(1+H,10,4).fill,fill)
 near(driverShoulder(1+H,4),width)
 near(driverSection(1+H,10,0).pier,H)
}
console.log('PASS driver arcs, lunar datum, signed loads, brace sharing, slip and fill shoulders')
