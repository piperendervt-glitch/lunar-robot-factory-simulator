import assert from 'node:assert/strict'
import '../src/sim.mjs'
import {recoil,driverSupport} from '../src/driver-structure.mjs'
const near=(v,expected)=>assert.ok(Math.abs(v-expected)<1e-8,v+' vs '+expected)

// F=ma for acceleration or braking. For the inclined line sin=3/5,
// cos=4/5. Downward dead load is 16.24, 32.48 or 48.72 N.
const pitch=Math.atan(3/4)*180/Math.PI
for(const [mass,a,b,F,H,V] of [
 [10,100,0,1000,-1000,16.24],[20,50,pitch,1000,-800,632.48],[30,-50,pitch,-1500,1200,-851.28]
]){
 const q=recoil(mass,a,b)
 near(q.force,F);near(q.horizontal,H);near(q.down,V)
}
// Section thrust split over ten seats, arm h+1. A 100 kg deck and
// 100 kg/m pier, plus 300 kg below the cut. K/π=1400*.18+820000*.18².
// The more compressed pair takes (N+|M|/arm)/2, the other (N-|M|/arm)/2.
for(const [h,H,V,N,S,M,arm] of [
 [0,1000,0,649.6,100,100,4.82],[2,-100,40,978.4,-10,-30,.57],[5,250,-60,1455.6,25,150,.57]
]){
 const q=driverSupport(h,100,{horizontal:H,down:V})
 near(q.normal,N);near(q.axial,N-487.2);near(q.shear,S);near(q.moment,M)
 near(q.settlement,(N+Math.abs(M)/arm)/(4*26820*Math.PI))
 near(q.tilt,Math.atan(Math.abs(M)/(4*26820*Math.PI*arm**2))*180/Math.PI)
}
// A=1/22 m², I=1/5808 m⁴, Z=.03/22 m³. Compression is
// N/A+|M|/Z (no thermal strain), Euler load 15 GPa π²/(5808 (2h)²).
for(const [h,N,M] of [[1,324.8,20],[3,649.6,40],[9,1624,100]]){
 const q=driverSupport(h,100,{horizontal:100,down:0})
 near(q.mpa,(N*22+M*22/.03)/1e6)
 near(q.buckling,N*5808*(2*h)**2/(15e9*Math.PI**2))
}
// The same slide resistance with three different shear loads. Friction
// from 400 kg and cohesion 170 Pa acting on four 18 cm radius feet.
for(const H of [6000,7000,8000]){
 const q=driverSupport(0,100,{horizontal:H,down:0})
 assert.equal(q.mode,'slide')
 near(q.stress,H/10/(649.6*Math.tan(35*Math.PI/180)+170*4*Math.PI*.18**2))
}
console.log('PASS launcher reaction, seat pressure, overturning, buckling and slip')
