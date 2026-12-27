import assert from 'node:assert/strict'
import {portPSF,inspection} from '../src/future-factory.mjs'
import {beaconWing} from '../src/future-depot.mjs'
import {incandescence} from '../src/metal-view.mjs'
import {SHOP} from '../src/heavy-shop.mjs'
import {glass,workBeam,auxiliary} from '../src/future-room-light.mjs'
import {rideState} from '../src/future-ride.mjs'
import {plan} from '../src/future-plan.mjs'
import {travel} from '../src/future-airlock-spec.mjs'
import {lunarSky} from '../src/future-sky.mjs'
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,[a,b].join(' / '))
for(const [n,I] of [[650,2.080964],[550,.492818],[450,.060975]])near(glass*incandescence(SHOP.hot,n),I)
const psf=r=>portPSF*(.65*Math.exp(-53*r*r)+beaconWing*Math.exp(-6*r*r))
let flux=0
for(let k=0;k<20000;k++){
 const r=(k+.5)/10000
 flux+=psf(r)*2*Math.PI*2.3**2*r/10000
 assert.ok(psf(r)>psf(r+.0001))
}
near(flux,.329*.015,1e-8)
assert.ok(psf(2)<1e-12)
assert.equal(inspection.length,2)
const [x,y,z,a,b,c]=inspection[1],t=(90-y)/(b-y)
assert.ok(t>0&&t<1&&Math.abs(x+t*(a-x))<10&&z+t*(c-z)<16)
const R=Math.hypot(x-a,y-b,z-c)
const peak=workBeam(auxiliary.inspection,.89)*136000
const lux=peak*(y-b)/R**3*(1-(R/64)**4)**2
assert.ok(lux>900&&lux<1500,lux)
const ride=rideState(plan.car),sun=lunarSky(plan.utc)
ride.sit()
for(const [time,width] of [[2,0],[4,1.71072],[6,4.35456],[8,4.86]]){
 const f=ride.advance(2)
 near(f.time,time)
 near(2*travel*f.door,width)
}
near(-sun.y/sun.x*(9.727-5),.7084,.001)
console.log('PASS furnace spread, inspection beam and leaf travel',flux,lux)
