import assert from 'node:assert/strict'
import {MOON,SUN_RADIUS} from '../src/physics.mjs'
import {spaceDoseRate} from '../src/reactor.mjs'
import {abrasive,boardWear,caseTemperature,cycles,efficiency,friction,playMm,
 hitProbability,hitDamage,upsetProbability,chargedTau,limitFor,lifeLeft,serviceTravel,cleanDust,repairPart} from '../src/reliability.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,String(a)+' != '+b)
// Uniform tolerance: the low end, centre and upper end of 1,000 m ±30%.
for(const [u,L] of [[0,700],[.5,1000],[1,1300]])close(limitFor(1000,u),L)

// Dust capture tau/(1+tau) = 0, 1/2, 3/4. Extra abrasion is half
// that. A 1,000 m bearing with 55% used has 450 equivalent m left.
for(const [tau,factor,metres] of [[0,1,450],[1,1.25,360],[3,1.375,3600/11]]){
 close(abrasive(tau),factor)
 const w={health:{r:{dust:tau,parts:{bearings:{wear:.55,limit:1000}}}}}
 close(lifeLeft(w,'r','bearings'),metres)
}
// Starting with 10% wear, a 100 m traverse on a nominal 1,000 m
// wheel consumes 10%, 12.5%, or 13.75% at those same dust levels.
for(const [dust,expected] of [[0,.2],[1,.225],[3,.2375]]){
 const wheels={used:100,wear:.1,limit:1000}
 const w={realism:{wear:true},health:{builder0:{worst:.1,dust,parts:{wheels}}}}
 serviceTravel(w,'builder0',100)
 close(wheels.wear,expected)
 close(wheels.used,200)
}
// Brushing leaves 1/10 of attached dust. A repair leaves 2/5 of the
// previous wear. These operations act on different quantities.
for(const [dust,wear,afterBrush,afterRepair] of [[.2,.2,.02,.08],[.5,.75,.05,.3],[2,1,.2,.4]]){
 const mesh={wear},sieve={kind:'sieve',dust,parts:{mesh}}
 const w={health:{sieve},dust:{hopper:Array(8).fill(dust)}}
 cleanDust(w,'sieve')
 close(sieve.dust,afterBrush);close(mesh.wear,wear)
 repairPart(w,'sieve','mesh')
 close(sieve.dust,afterBrush);close(mesh.wear,afterRepair)
}
// At wear .25/.75/.9 the uncompensated part of the stroke is 0/.5/.8.
// Speed penalty 30% of that, rolling drag +50%, lash 2 mm full scale.
for(const [worst,e,f,p] of [[.25,1,1,0],[.75,.85,1.25,1],[.9,.76,1.4,1.6]]){
 const w={health:{r:{worst}}}
 close(efficiency(w,'r'),e);close(friction(w,'r'),f);close(playMm(w,'r'),p)
}
// A 100 K up / 100 K down excursion is one thermal cycle.
close(cycles(0),0);close(cycles(-50),.25);close(cycles(200),1)
// 600 ln 2 s halves the distance to the surroundings. After two
// half-times only one quarter of the original difference remains.
close(caseTemperature(200,100,0),200)
close(caseTemperature(200,100,600*Math.LN2),150)
close(caseTemperature(80,160,1200*Math.LN2),140)
// Nominal board 20,000 h. Fractions from power, dose and temperature
// add: .1 + .2 + .3 = .6, .25 + .05 + .1 = .4, .5 + .4 + .1 = 1.
close(boardWear(2000,20000,20,300),.6)
close(boardWear(5000,20000,5,100),.4)
close(boardWear(10000,20000,40,100),1)

// One square metre of soil 0.5 m thick is 750 kg. It halves the GCR
// estimate and gives four 0.125 m half-layers for solar particles.
close(spaceDoseRate(false,0),.000013)
close(spaceDoseRate(false,750),.0000065)
close(spaceDoseRate(true,0),.030013)
close(spaceDoseRate(true,750),.0018815)
// Poisson upsets: doses 0, ln2/8 and ln4/8 give survival 1, 1/2, 1/4.
close(upsetProbability(0),0)
close(upsetProbability(Math.LN2/8),.5)
close(upsetProbability(Math.LN2/4),.75)
// 1.5 per m² year gives expected counts 0, 1/2, 1. Subtract the
// zero-arrival probabilities 1, .606530660 and .367879441.
close(hitProbability(0,MOON.year),0)
close(hitProbability(1,MOON.year/3),.393469340287)
close(hitProbability(2,MOON.year/3),.632120558829)
// Only surviving area can be lost. .8 x .9 = .72, .6 x .8 = .48.
close(hitDamage(0,.001),.001)
close(hitDamage(.2,.1),.28)
close(hitDamage(.4,.2),.52)
// Penumbra peak, half peak, beyond two radii. At maximum a 12 h
// exposure at twice the assumed deposition equals one nominal day.
close(chargedTau(0,86400),.0006)
close(chargedTau(-SUN_RADIUS,86400),.0003)
close(chargedTau(3*SUN_RADIUS,86400),0)
close(chargedTau(0,43200,2),.0006)
console.log('PASS hand checks for abrasive duty, thermal fatigue, electronics, impacts and charged dust')
