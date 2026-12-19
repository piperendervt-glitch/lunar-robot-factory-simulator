import assert from 'node:assert/strict'
import {driverPoint,driverLength,driverEnergy,driverExpansion,driverDrop,driverSection,driverShot,
 driverFlight,driverPrediction,driverAim,driverCatch,driverMotion,driverMiss,driverSurvey,driverOptions} from '../src/driver-physics.mjs'
import {segmentBill,workLeg,pilot} from '../src/driver-work.mjs'
import {driverInterval,driverStep,charger} from '../src/driver.mjs'
import {dock} from '../src/realism.mjs'
const near=(v,ref,eps=1e-8)=>assert.ok(Math.abs(v-ref)<eps,v+' ≠ '+ref)
// 5,664,400 / (2 × 9.80665 × g). Each decade of g trades a decade of
// acceleration length. ½v² gives 2,832,200 J/kg at lunar escape.
for(const [g,L] of [[3,96268.00861320],[30,9626.80086132],[300,962.68008613]]){
 near(driverLength(2380,g),L)
}
for(const [m,v,e,joules] of [[1,2380,1,2832200],[2,1680,.5,5644800],[50,120,.72,500000]])
 near(driverEnergy(m,v,e)*3.6e6,joules)
// d²/3474800. Steel growth at 12 ppm/K, buckling depends on the
// allowance at each 1 m splice, not the allowance of a single joint.
for(const [d,K,mm,drop,growth,buckle] of [
 [1000,250,3,.287786347,3,false],[5000,100,1,7.194658686,6,true],[10000,200,4,28.778634742,24,false]
]){
 near(driverDrop(d),drop,1e-6)
 const q=driverExpansion(d,K,mm)
 near(q.metres,growth);near(q.mm,12*K/1000);assert.equal(q.buckled,buckle)
}
// Bench width 2 m. Lower a 10 m strip by .75 m, raise 8 m by .5 m,
// bridge 30 m at 12 m effective height on a 10 m pier pitch.
for(const [h,d,cut,fill,pier] of [[.25,10,15,0,0],[1.5,8,0,8,0],[13,30,0,0,36]]){
 const q=driverSection(h,d)
 near(q.cut,cut);near(q.fill,fill);near(q.pier,pier)
}
const flat={terrain:{estimated:true}},line={x:0,y:0,pitch:0,az:90}
// Three independent axes. A 3:4 grade on 5 m gives 3 m rise, 4 m run.
for(const [az,x,y] of [[0,0,4],[90,4,0],[225,-Math.SQRT2*2,-Math.SQRT2*2]]){
 const p=driverPoint(flat,{...line,az,pitch:Math.atan(.75)*180/Math.PI},5)
 near(p.x,x);near(p.y,y);near(p.z,4+16/3474800)
}
// Retained trials. Acceleration work m v²/2 = 100000, 12000, 600000 J.
// Add m × 1.624 × L²/3474800, divide by .72, .44, .64 respectively.
// Peak m v (a + 1.624 L/1737400) / eta. Return times are 25, 2√20,
// 45 s. Return energy: 20 W × time + [m speed²/2 + 1.624 m ×
// (.008 × 2L − (2L)²/3474800)] / .7. With no release all becomes heat.
for(const [kg,speed,acc,storage,switching,seconds,L,peak,cycle,energy,avg] of [
 [10,100,100,'capacitor','silicon',60,50,277.777907601,27,.038828625186,2.329717511],
 [5,40,80,'flywheel','local',600,10,109.090921837,1+2*Math.sqrt(20),.007686517781,.046119107],
 [20,200,200,'flywheel','silicon',3600,100,1875.000876309,47,.260846247824,.260846248]
]){
 const q=driverShot({kg,speed,g:acc/9.80665,storage,switching,seconds})
 near(q.length,L);near(q.total,2*L);near(q.peak,peak);near(q.energy,energy)
 near(q.heat,energy);near(q.average,avg);near(q.heatKW,avg);near(q.cycle,cycle)
 for(const [time,s] of [[q.release/2,L/4],[q.release,L],[1.5*q.release,1.75*L],
                         [q.stop,2*L],[(q.stop+q.cycle)/2,L],[q.cycle,0]]){
  const r=driverMotion(flat,line,q,time)
  near(r.bucket.s,s);near(r.payload.s,s)
 }
 const launch=driverShot({target:'surface',kg,speed,g:acc/9.80665,storage,switching,seconds})
 // Only the payload's mechanical energy leaves the station.
 near((launch.energy-launch.heat)*3.6e6,kg*(speed*speed/2+1.624*L*L/3474800))
}
// Manual two-body checks. Let k=rv²/mu. Release horizontally from a
// height h over a sphere of radius r-h. A launch at apoapsis has
// e=1-k, a=r/(2-k). 1-cos(theta)=kh/[(1-k)(r-h)]. From apoapsis,
// cos(E)=1-h/(a e) and t=(E+e sin(E))√(a³/mu).
const R=1737400,D=1739070.5,mu=4.9028e12,deg=Math.PI/180
const tangent=(h,k)=>[{...line,z0:h-1-1e4/3474800},
 {length:100,built:100,speed:Math.sqrt(k*mu/(D+h)),target:k>1?'orbit':'surface'}]
const pitch=-100/R/deg
for(const [k,h,run,time] of [[.2,1,931.593030,1.241839064],[.5,2,2634.943216,2.221470502],[.8,3,6454.269472,4.301863252]]){
 const [l,q]=tangent(h,k)
 const f=(dv=0,da=0,dp=0)=>driverFlight(flat,l,q,dv,da,pitch+dp)
 const p=f()
 near(p.range-100,run,1e-5);near(p.time,time);near(p.z,0)
 assert.ok(p.impact&&!p.escape&&!p.capture)
 // Differentiate the cosine relation w.r.t fractional speed:
 // d(theta)/d(log v) = 2kh/[(1-k)² D sin(theta)].
 // Elevation derivative k/(1-k). A 1° azimuth shift spans the
 // chord of the 1° arc on the local x,y map.
 const u=1e-5
 const speedDelta=(f(u*q.speed).range-f(-u*q.speed).range)/2
 near(speedDelta,2*k*h*R*u/((1-k)**2*D*Math.sin(run/R)),1e-6)
 near((f(0,0,u).range-f(0,0,-u).range)/2,R*u*deg*k/(1-k),1e-6)
 near(driverMiss(p,f(0,1)),2*run*Math.sin(deg/2),1e-6)
}
// Launch from periapsis. e=k-1, r(90°)=k r0, E=acos(e).
// Quarter-turn time (E-e sin E)√(a³/mu). Without a catcher the
// spacecraft returns to the launch radius one revolution later.
for(const [k,h,z,t] of [[1.001,1,1740.0715,1627.317892975],[1.2,2,347816.5,1698.614660865],[1.5,3,869539.75,1799.280651871]]){
 const [l,q]=tangent(h,k)
 const p=driverFlight(flat,l,q,0,0,pitch)
 near(p.perilune,1670.5+h);near(p.z,z);near(p.time,t)
 near(p.returnRange,100+2*Math.PI*R)
 near(p.returnFlight.time,2*Math.PI*Math.sqrt(((D+h)/(2-k))**3/mu))
 near(p.returnFlight.z,h);near(p.returnFlight.arrival,q.speed)
 assert.ok(p.capture&&!p.escape&&!p.impact)
 const off=driverFlight(flat,l,q,0,1,pitch)
 near(driverMiss(p,off),2*(D+z)*Math.sin(deg/2))
}
// Tilt the same tangential velocity (k=1.2, h=1) above horizontal.
// p=1.2r, e²=.04+(1.2 tan i)², a=p/(1-e²). The next intersection
// with the mean sphere is at true anomaly 2π-acos((p/R-1)/e).
// E0=acos((1-r/a)/e), E1=2π-acos((1-R/a)/e). The difference of
// E-e sin E in each pair, times √(a³/mu), includes both flight legs.
for(const [angle,range,time] of [
 [5,9256119.955113,8375.753594896],[10,8099067.937732,8378.303671201],[15,7398084.004279,9192.765892083]
]){
 const [l,q]=tangent(1,1.2)
 q.speed/=Math.cos(angle*deg)
 const p=driverFlight(flat,l,q,0,0,pitch+angle)
 const f=p.returnFlight
 assert.ok(f.impact&&!f.capture&&p.capture&&f.time>p.time)
 near(f.z,-1670.5);near(f.time,time);near(f.range,range,1e-5)
}
// At 300 g, braking stroke v²/5883.99. At 30 g a tenfold increase.
for(const [speed,g,d] of [[100,300,10000/5883.99],[200,300,40000/5883.99],[120,30,14400/588.399]]){
 const ref={x:0,y:0,z:0},p={x:3,y:4,z:0,impact:true,arrival:speed}
 const q=driverCatch(ref,p,g)
 near(q.miss,5);near(q.brake,d);assert.equal(q.caught,d<=10)
 assert.equal(driverCatch(ref,p,g,100,4).caught,false)
}
// Three 100 m works orders. Per bank: 25 kg switch plus 100 kg
// rotor or 23 kg generator plus 1.1 kg relays plus 100 kg rotor.
// The 990 kg coil kit is also 600+90×3.7+45+12 kg locally.
// At 1.5 t/m³ the borrow balances are +3000, -3000 and +4000 kg.
// Excavation plus fill: 3000, 9000, 10000 kg at 2500 J/kg.
// Firing 3000, 3000, 4000 kg at 1.5 MJ/kg. Installation .02 kWh/kg.
for(const [cut,fill,pier,local,banks,kg,lunar,borrow,trips,work] of [
 [0,0,0,false,1,1245,0,3000,12,1276.983333333],
 [5,1,0,false,2,1370,0,-3000,13,1283.65],
 [2,2,10,true,2,1368.2,1032.2,4000,13,1700.975111111]
]){
 const l={...pilot,banks,switching:local?'local':'silicon'}
 const q=segmentBill({cut,fill,pier},l,true,local)
 near(q.kg,kg);near(q.lunar,lunar);near(q.borrow-q.spoil,borrow);near(q.trips,trips);near(q.work,work)
}
// Trip n=0, 1, 3 of four. Each advances 25 m. The train drives
// at .5 m/s with 60 s at each end, applies one quarter of 60 kWh.
for(const [length,trip,out,back] of [[0,0,60,110],[100,1,310,360],[900,3,2010,2060]]){
 const leg=phase=>workLeg({length,job:{seg:{work:60},trip,trips:4,phase}})
 near(leg('out').seconds,out);near(leg('back').seconds,back)
 near(leg('lay').seconds,9000);near(leg('lay').kw,6);near(leg('out').kw,.6)
}
// 5000 V on a pair of 5 mm² Al wires, R=.01128 L, loss
// I²R at 1.6, .8 and .4 A. A 10 kWh charge takes 4500 s at 8 kW
// before line losses. 10 W/m rejects 1, 5 and 10 kWh per hour.
for(const [length,fraction,loss,cooling] of [[100,1,2.88768,1],[500,.5,3.6096,5],[1000,.25,1.8048,10]]){
 const w={t:0,driver:{...dock,length,hot:15,energy:0,loss:0,switching:'silicon',shot:{phase:'charge',energy:10,elapsed:0}}}
 const s={rates:{loads:[{id:'driver',kw:8,fraction}]}}
 driverInterval(w,s,t=>near(t,36000/(8*fraction-loss/1000)))
 driverStep(w,s,3600,false)
 near(w.driver.energy,8*fraction);near(w.driver.loss,loss/1000);near(w.driver.hot,15-cooling)
}
// Each parallel feeder carries 8 kW at 1.6 A. Across 1 km its loss
// is 28.8768 W. Local charging has an additional 350 W/machine cap.
for(const [feeds,banks,local] of [[2,1,3.5],[4,12,32],[8,8,28]]){
 const d={...pilot,...dock,feeds,banks,length:1000,shot:{phase:'charge',elapsed:0,energy:20}}
 const kw=charger(d)
 near(kw,8*feeds);near(charger({...d,switching:'local'}),local)
 const s={rates:{loads:[{id:'driver',kw,fraction:1}]}}
 driverInterval({t:0,driver:d},s,t=>near(t,72000/((8-.0288768)*feeds)))
 near(s.driver.net,(8-.0288768)*feeds)
 const base=segmentBill({cut:0,fill:0,pier:0},{...d,feeds:1},true)
 const extra=segmentBill({cut:0,fill:0,pier:0},d,true)
 near(extra.kg-base.kg,(feeds-1)*13.7)
 near(extra.lunar-base.lunar,(feeds-1)*11.7)
}
// On the actual site, the first intercept must be the chosen point.
const aimed=driverAim(null,pilot),shot=driverShot({...pilot,target:'surface',speed:aimed})
const p=driverPrediction(null,pilot,shot)
near(p.nominal.range,10000,1e-5)
assert.ok(p.failure.range<1000&&p.nominal.impact&&driverCatch(p.nominal,p.short).caught)
assert.equal(p.envelope.length,8)
near(p.failureMiss,Math.max(...p.envelope.map(a=>Math.hypot(a.x-p.failure.x,a.y-p.failure.y,a.z-p.failure.z))))
near(driverMotion(null,pilot,shot,shot.release+p.nominal.time).payload.range,p.nominal.range,1e-5)
assert.ok(driverSurvey(null,pilot,100).ok)
assert.ok(!driverSurvey(null,pilot,10000).ok)
assert.ok(driverOptions(null,pilot).some(r=>r.length>=10000))
for(const target of ['l1','escape','asteroid']){
 const l={...pilot,az:45},shot=driverShot({...l,target}),p=driverFlight(null,l,shot)
 assert.equal(p.escape,target!=='l1')
 if(target==='l1')assert.ok(p.returnFlight.time>p.time&&p.returnFlight.impact)
 else assert.equal(p.returnFlight,undefined)
 near(p.z+D,target==='l1'?58e6:60e6,.001)
 near(driverMotion(null,l,shot,shot.release+p.time).payload.range,p.range,.001)
}
console.log('PASS driver earthworks, duty, pulse and heat, track expansion, targeting, conics, recovery and receiver')
