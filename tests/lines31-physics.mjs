import assert from 'node:assert/strict'
import {localMPa,pipeHead,sublimationRate} from '../src/line-physics.mjs'
import {pipeStep} from '../src/line-pipe.mjs'

const close=(a,b,tol=1e-12)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
// ρ g Δz in Pa. H₂O: 1000×1.624×10=16240. O₂: 64×1.624×(-25)=-2598.4.
// H₂: 8×1.624×50=649.6. Densities are those at the supply pressure.
for(const [fluid,p,z,out] of [
 ['water',.5,10,.48376],['oxygen',5,-25,5.0025984],['hydrogen',10,50,9.9993504]
])close(localMPa({fluid,pressure:p},z),out)

// At 10 kPa, a crest 6 m above the inlet leaves 256 Pa. A return
// from z=2 only climbs 4 m, leaving 3504 Pa. A 7 m crest is dry.
for(const [z,out,min,max,exit,blocked] of [
 [6,true,.000256,.01,.006752,true],
 [6,false,.003504,.013248,.013248,false],
 [7,true,-.001368,.01,.006752,true]
]){
 const q=pipeHead({options:{fluid:'water',pressure:.01},points:[{z:0},{z},{z:2}]},out)
 close(q.min,min);close(q.max,max);close(q.exit,exit)
 assert.equal(q.blocked,blocked)
}

// A = π(0.005)² × 0.0005 = 3.9269908e-8 m². Ice vapour pressure
// in Pa / sqrt(2πRT) in m/s at 180, 220, 250 K. A × quotient = kg/s.
for(const [K,p,v] of [
 [180,.005412070619,722.4570599],[220,2.674467482,798.7063317],[250,76.19548012,851.4238103]
])close(sublimationRate(K),3.926990817e-8*p/v,1e-18)
assert.equal(sublimationRate(273.15),0)

// At the three rates above, 10 s in a 1 m probe with C=400 J/K
// removes 8.337e-6, 0.003727 and 0.09960 J from the pipe wall.
for(const [K,kg] of [[180,2.941787519e-12],[220,1.314952546e-9],[250,3.514336187e-8]]){
 const l={options:{fluid:'water'},length:2,probes:[{s:0},{s:2}],ambient:[K,K],mode:'off'}
 const a={ice:{i:0,kg:1,total:0,rate:sublimationRate(K)},wall:0,temp:[K,K],
  f:0,trace:0,traceKwh:0,heat:0,kw:0,exchange:0}
 pipeStep({},l,a,10,true)
 close(l.sublimed,kg,1e-17)
 close(400*(K-l.temperatures[0]),kg*2834000,1e-10)
 close(l.temperatures[1],K)
}

// ΔU = m g Δz for a charge moving the last 10 m. 0.5×1.624×2 =
// 1.624 J, 0.2×1.624×(-5) = -1.624 J, 0.1×1.624×(-1) = -0.1624 J.
for(const [direction,kg,z,J] of [['out',.5,2,1.624],['out',.2,-5,-1.624],['in',.1,1,-.1624]]){
 const points=[{x:0,y:0,z:0,s:0},{x:0,y:Math.sqrt(100-z*z),z,s:10}]
 const l={options:{fluid:'oxygen'},length:10,transit:kg,direction,points,probes:points,ambient:[290,290]}
 const a={f:1,kw:1,heat:0,trace:0,traceKwh:0,exchange:0,temp:[290,290],wall:0,run:true,
  stroke:0,s:0,speed:1,lift:0}
 pipeStep({},l,a,10,false)
 close(l.lift*3.6e6,J);close((l.heat+l.lift)*3.6e6,10000,1e-10)
}
console.log('PASS static pressure, crest, sublimation to vacuum, local latent heat and pump work')
