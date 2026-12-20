import assert from 'node:assert/strict'
import {launcherPayload,FIRST_ROCKETS,mission} from '../src/physics.mjs'
import {directLimit,lunarLimit} from '../src/ryugu-direct.mjs'
import {DAY,transfer,earthMoon,earthBurn,propagate} from '../src/ryugu-orbit.mjs'
import {expeditionPlan} from '../src/ryugu-flight.mjs'
import {fixture,plan} from './ryugu-campaign.mjs'
const near=(x,y,tol=.001)=>assert.ok(Math.abs(x-y)<tol,x+' / '+y)
for(const rocket of Object.values(FIRST_ROCKETS))near(launcherPayload(rocket.booster),rocket.tli,.00001)
// R=6,571,000 m. sqrt(vInfinity²+2 mu/R) - sqrt(mu/R).
// Reference delta-v: 8,747.869011 + 3,158.486281 + 488.121194 = 12,394.476486.
// I. For each outgoing arc solve the two log ratios with fairing drop:
// 315*g0*ln((542100+x)/(124100+x)) + 450*g0*ln((95600+x)/(95600+x-b))
// + 450*g0*ln((94000+x-b)/(7000+x)), b=26*1250000/(450*g0).
// II. m2 = x / exp((match+50)/(342*g0)), payload after detachment = m2−100.
for(const [day,days,burn,match,x,m2,moonBurn,handX] of [
 [1494,369,3606.50254,2580.01605,8068.26807,3683.14251,3616.20328,7926.12564],
 [1824,456,4144.89327,1100.69059,6191.94316,4393.63111,4128.23108,6153.66747],
 [1447,354,4107.07858,2113.83340,6315.15724,3312.74909,4118.55295,6184.98760]
]){
 const a=transfer(day*DAY,days,false,true),l=transfer(day*DAY,days)
 assert.deepEqual(a.r1,earthMoon(day*DAY).earth)
 assert.deepEqual(l.r1,earthMoon(day*DAY).moon)
 const end=propagate(a.r1,a.v1,days*DAY)
 near(Math.hypot(...end.map((v,i)=>v-a.r2[i])),0,.1)
 const q=directLimit(a,'heavy')
 near(q.injection,burn);near(a.arrival,match);near(q.wet,x);near(q.after,m2);near(q.ideal,m2-100)
 // The same 1,800 kg tank gives 1800/(exp((match+50)/3353.8743)-1) - 100.
 const tank={1494:1411.85101,1824:4297.75510,1447:1886.05522}[day]
 near(q.tank,tank);near(q.limit,Math.min(tank,m2-100))
 near(earthBurn(l.earthExcess),moonBurn);near(directLimit(l,'heavy',3130).wet,handX)
}
// Scale only the launcher, not the spacecraft's 100 kg stage.
const a=transfer(1494*DAY,369,false,true)
for(const [key,kg] of [['small',477.424357],['medium',1137.337908],['large',2539.654203]])
 near(directLimit(a,key).ideal,kg)
const dv=mission().dv
near(dv.ascent+dv.tli+dv.reserve,12394.476486)
const w=fixture()
for(const [day,days,limit] of [[19,386,247.39084],[1494,369,247.39084],[1447,354,245.126592],[1824,456,247.39084]]){
 const q=expeditionPlan(w,{...plan,day,days})
 // The 42 kg retrofit fills part of the 289.39084 kg cargo allowance.
 // At 1,447 the transfer and positioning tanks bind first:
 // (1900 / exp(927.8964/3353.8743) - 100) / (exp(5319.7541/3353.8743)-1) - 100.
 near(lunarLimit(q),limit)
}
console.log('PASS direct departures, launcher scaling and lunar mass bounds')
