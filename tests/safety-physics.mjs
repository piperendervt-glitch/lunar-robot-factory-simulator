import assert from 'node:assert/strict'
import {HAB_DAY,airMass} from '../src/habitat-physics.mjs'
import {metabolism,partials,roomLeak,pressureSeconds,leakConstant,exposure,dosePerHour,forecastDose,
 combustion,fireIndex,sealWear} from '../src/safety-physics.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)

// C = .021 m³/s per 100 mm². C/V = .003, .012, .00075 /s.
// Declines by factors 2, 4, 8 take ln(2), 2ln(2), 3ln(2) time constants.
for(const [volume,area,limit,k,seconds] of [
 [7,100,40,.003,231.04906018665],[3.5,200,20,.012,115.52453009332],[14,50,10,.00075,2772.58872223978]
]){
 close(leakConstant(volume,area),k)
 close(roomLeak({volume,hole:true,areaMM2:area})-.002/HAB_DAY,k)
 close(pressureSeconds(80,limit,k),seconds)
}
// With consumption r/k = 10 kPa the remaining pressure plus 10 halves
// in ln(2)/k. A zero-leak compartment loses 2 kPa/s for 10 seconds.
close(pressureSeconds(30,10,.01,.1),69.31471805599)
close(pressureSeconds(70,10,.01,.1),138.62943611199)
close(pressureSeconds(30,10,0,2),10)

// Six hours × 1,2,4 residents. O₂ withdrawn .21,.42,.84 kg.
// CO₂ returned .25,.5,1 kg. At V=8.314 m³, T=352 K each kg produces
// 352/32=11 or 352/44=8 kPa. Starting at 2.4 kg O₂ and .125 kg CO₂.
for(const [n,o,co2,food,water,recovered,heat,po,pc] of [
 [1,.21,.25,.2,.075,.675,95,24.09,3],
 [2,.42,.5,.4,.15,1.35,190,21.78,5],
 [4,.84,1,.8,.3,2.7,380,17.16,9]
]){
 const m=metabolism(n,21600,.9)
 close(m.oxygen,o);close(m.co2,co2);close(m.food,food)
 close(m.water,water);close(m.recovered,recovered);close(m.watts,heat)
 const q=partials({o:2.4-m.oxygen,co2:.125+m.co2,kelvin:352,volume:8.314})
 close(q.o2,po);close(q.co2,pc)
}

// One, two or three hours. Shielding divides the background by 1,2,4
// and the particle increment by 1,16,256. Per year use 8760 hours
// plus 29.2 storm increments, e.g. .013×8760+30×29.2 = 989.88 mSv.
for(const [sand,hours,background,total,year] of [
 [0,1,.013,30.013,989.88],[.5,2,.0065,3.763,111.69],[1,3,.00325,.3613125,31.891875]
]){
 close(dosePerHour({},null,sand,false),background)
 close(exposure(dosePerHour({},null,sand,true),hours*3600),total)
 close(forecastDose({},null,sand),year)
}
// Double and quadruple the pressure from 35 kPa. Forty-five days
// use 1/4 of nominal life multiplied by (1/2)^2, 1² and 2².
for(const [p,wear] of [[35,.0625],[70,.25],[140,1]])close(sealWear(p,45*HAB_DAY),wear)
// At 70, 85 and 100% life, nominal leakage is multiplied by 1,13,25.
// A separate vent removes .12 m³/s; its fractional rate is inversely
// proportional to the volume of the evacuated chamber.
for(const [wear,volume,base,vent] of [[.7,4,.002,.03],[.85,6,.026,.02],[1,12,.05,.01]]){
 close(roomLeak({wear,volume})*HAB_DAY,base)
 close(roomLeak({wear,volume,vent:true}),base/HAB_DAY+vent)
}
// Unshielded 10 kW reactor, r=100,200,500 m. 1000 mSv/Gy times
// 10/r² plus .013 mSv/h from the sky.
for(const [x,rate] of [[100,1.013],[200,.263],[500,.053]]){
 close(dosePerHour({fission:{x:0,y:0,shield:0,running:true}},{x,y:0},0,false),rate)
}

// At 101.325 kPa, doubling or tripling oxygen fraction multiplies burn
// rate by 4 or 9. Over 60 s at 50 mg/s reference, burn 3,12,27 g C.
// Each 12 g C removes 32 g O₂, yields 44 g CO₂ and releases 384 kJ.
for(const [fraction,index,carbon,o,co2,energy] of [
 [.21,1,.003,.008,.011,96000],[.42,4,.012,.032,.044,384000],[.63,9,.027,.072,.099,864000]
]){
 const h={...airMass(101.325,7,293,fraction),co2:0,vapour:0,volume:7,kelvin:293}
 close(fireIndex(h),index)
 const q=combustion(index,60,.1,1)
 close(q.carbon,carbon);close(q.oxygen,o);close(q.co2,co2);close(q.joules,energy)
}
// At fixed oxygen fraction and temperature, pressure is linear.
for(const [p,index] of [[50.6625,.5],[101.325,1],[151.9875,1.5]]){
 close(fireIndex({...airMass(p,7,293,.21),co2:0,vapour:0,volume:7,kelvin:293}),index)
}
console.log('PASS leak conductance and time, metabolism, partial pressures, dose, seal life and oxygen-dependent fire')
