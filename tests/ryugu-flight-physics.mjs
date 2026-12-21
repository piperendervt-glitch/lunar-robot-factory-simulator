import assert from 'node:assert/strict'
import '../src/sim.mjs'
import {economy} from '../src/economy.mjs'
import {atIntercept,cruiseLoad,cruisePower,payloadCapacity,podBudget,upperBudget,upperLimit,expeditionPlan,returnBurns} from '../src/ryugu-flight.mjs'
import {craftDraft,craftLoad} from '../src/ryugu-craft.mjs'

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
// At 60,000 km the gravitational contribution to v² is
// 2 × 4902800000000 / 60000000 = 163426.666667 m²/s².
for(const [excess,speed] of [[0,404.260642],[500,642.982633],[1000,1078.622578],[2500,2532.474416]])
 near(atIntercept(excess),speed)
// 1361 W/m² on 0.4 m² at 20% efficiency gives 108.88 W at 1 au.
for(const [au,W] of [[.5,435.52],[1,108.88],[1.5,48.391111111],[2,27.22]])
 near(cruisePower(au),W)
// The same 25 W cooler and 8 W radio as at the site. At 2 au
// the array can supply only 27.22 W out of those 33 W.
for(const [au,margin] of [[1,75.88],[1.5,15.391111111],[2,-5.78]])
 near(cruisePower(au)-cruiseLoad,margin)

// Pod wet/dry ratios of 1.5, 2, 3 and 4. At ve=4118.793 m/s the
// itinerary excludes 50 m/s for trim. Dry mass includes the 8 kg pod.
for(const [dv,cargo,kg] of [
 [1620.026849020,0,4],[2804.929755260,1,9],[4474.956604280,3,22],[5659.859510520,5,39]
]){
 near(podBudget(cargo,dv),kg)
 near(payloadCapacity(kg,dv),cargo)
 near(payloadCapacity(kg+40,dv),5)
}

// A mass ratio of 2 per impulse. Each burn consumes as much as the
// post-burn mass. Departure includes 50 m/s of targeting corrections.
for(const [kg,departure,capture,descent] of [[0,32,16,8],[1,36,18,9],[5,52,26,13]]){
 const dv=2854.929755260
 const burns=returnBurns(kg,{departure:dv-50,capture:dv,descent:dv})
 near(burns.departure,departure);near(burns.capture,capture);near(burns.descent,descent)
 near(podBudget(kg,3*dv-50),departure+capture+descent)
}
// Upper stage ve=3353.8743 m/s. Wet/dry ratios outbound / positioning
// are 1.25 / 1.5, 1.5 / 2, 2 / 1.25. The lunar robot joins only after
// positioning. For example 200 × .25 = 50, (100+50) × .5 = 75,
// then TLI needs (100+50+75)/.996 kg including Earth trim.
for(const [mass,dv,match,fuel,positioning,tli] of [
 [100,748.395421963,1359.879005631,50,75,225.903614458],
 [150,1359.879005631,2324.728514997,125,225,451.807228916],
 [200,2324.728514997,748.395421963,300,100,502.008032129]
]){
 const u=upperBudget(mass,dv,match)
 near(u.dry,100);near(u.fuel,fuel);near(u.positioning,positioning);near(u.tli,tli)
}

// Three dated transfers independently exercised in ryugu-orbit.mjs.
// Moon: 78 kg builder, 28 kg PV, optional 19 kg mirror. Earth: 24 kg
// kit, 8 kg pod, 25 g processor, optional 6 kg grapple. Add 2 kg for
// attitude and the return reserve. A lander never needs a rail brace.
// Ascent at 1900 m/s consumes 0.58613492418 × (410.846585 + cargo)
// kg of hydrolox. The unloaded ascent charge of 240.8115317 kg is
// already on the ship. Only the extra and flight fuel come from stock.
const w={t:0,economy:economy({preset:'standard'}),terrain:{}}
for(const [day,days,gear,mirror,reserve,kg,extra,ascent,injection,dv,minW,fuel,pos,tli,tier,fee] of [
 [19,386,true,true,35,200.025,117.241638,358.053170,2625.548980,4038.088110,59.389123,
  700.092525,255.008092,1059.337969,'small',131.477525],
 [374,534,true,true,51,216.025,126.619797,367.431329,3563.233397,5316.259243,37.387701,
  1226.122478,422.666070,1755.811796,'medium',183.963908],
 [1494,369,false,false,67,207.025,121.344583,362.156114,1866.585224,4524.742190,72.425766,
  876.246375,311.152420,1292.569072,'small',135.658893]
]){
 const o={route:'lander',day,days,gear,mirror,reserve,g:90,brace:true}
 const q=expeditionPlan(w,o),u=q.upper
 assert.equal(q.err,'');assert.equal(q.brace,false)
 near(q.local,mirror?125:106);near(q.imports,gear?38.025:32.025)
 near(q.mass,kg);near(q.extra,extra);near(q.ascent,ascent);near(q.fuel,extra+2+reserve)
 near(q.start,day*86400-3600);near(q.minimumWatts,minW)
 near(q.injection,injection);near(u.dv,dv);near(u.match,927.8964)
 near(u.fuel,fuel);near(u.positioning,pos);near(u.tli,tli)
 // Small/medium launch: 34.5/62.5 million USD divided by 700,000.
 // Plus 65 Cr for the stage and .018 Cr per kg of stage fuel.
 assert.equal(u.tier,tier);near(u.fee,fee)
 const custom={...w,economy:economy({preset:'realistic',multipliers:{price:1.5}})}
 near(expeditionPlan(custom,o).upper.fee,1.5*fee)
}

// Level rail, zero datum. L = 2600²/(2g·9.80665) gives the three
// release radii 1739075.721, 1739073.874, 1739109.486 m after adding
// 1737400+1670.5+1+L²/(2·1737400). Use vis-viva at 60000 km and
// hyperbolic time sqrt(a³/μ)·Δ(e sinh H−H), cosh H=(1+r/a)/e.
// Lead in ticks = ceil[30 × (2600/(g·9.80665)+coast seconds)].
// Incoming Earth stage speed sqrt(μ(2/60e6+1/4536153.8604))=1115.46143.
for(const [day,days,g,length,reserve,mirror,gear,kg,speed,coast,ticks,injection,dv,fee] of [
 [19,386,90,4200,35,true,true,212.025,1133.591319,47934.083836,1438111,2467.281983,3879.821113,139.944552],
 [1494,369,120,3300,67,false,true,225.025,1133.588679,47934.812078,1438111,1526.746011,4184.902977,184.406020],
 [50,176,30,11900,15,true,false,174.025,1133.639603,47927.270966,1438084,1120.261701,4263.361647,180.745105]
]){
 const driver={x:-5,y:-18,az:45,z0:0,pitch:0,length,banks:12,bucket:25,storage:'capacitor',switching:'silicon'}
 const q=expeditionPlan({...w,driver},{route:'driver',day,days,g,gear,mirror,reserve,brace:g>30})
 assert.equal(q.err,'')
 const a=q.shot.prediction.nominal
 assert.ok(a.capture&&a.escape&&!a.impact)
 near(q.mass,kg);near(q.shot.kg,kg);near(q.rating,g>30?120:30)
 near(q.extra,0);near(q.ascent,0);near(q.fuel,2+reserve)
 near(a.arrival,speed);near(a.time,coast);near(q.start,day*86400-ticks/30)
 near(q.upper.match,1115.461430397+speed)
 near(q.injection,injection);near(q.upper.dv,dv);near(q.upper.fee,fee)
}
// A loaded Earth stage weighs 1,900 kg after trim, dry mass 100 kg.
// Undo positioning by factors 2, 1.25, 1.5. The 850, 1420, 1166 2/3
// kg remaining are divided by the transfer ratios minus one, then dry
// mass is deducted. These are receiver limits before checking the rail.
for(const [match,dv,limit] of [
 [2324.728514997,2324.728514997,750],
 [748.395421963,1359.879005631,2740],
 [1359.879005631,748.395421963,4566+2/3]
])near(upperLimit({dv,match}),limit)
// The 196.525 kg standard machine gains 12 kg and 90 g per cradle
// supplied. A legacy single checkbox is equivalent to one cradle.
for(const [braces,rating,kg] of [[0,30,196.525],[1,120,208.525],[2,210,220.525],[4,390,244.525]]){
 const o={route:'driver',...craftDraft(),day:19,days:386,g:90,braces}
 const q=expeditionPlan(w,o)
 near(q.rating,rating);near(q.mass,kg);near(craftLoad(o).mass,kg)
 near(q.parts.launchBrace||0,braces)
}
console.log('PASS Ryugu upper stage, pod budget, cruise power, lander and driver departure')
